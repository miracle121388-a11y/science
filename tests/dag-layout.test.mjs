import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {
  computeGraphLayout,
  routeEdges,
  resolveLabelPlacement,
  computeZoneEnvelopes,
  computeFitTransform,
  clampCamera,
  computeLineage,
  shouldHideLabels,
  projectStageHeaders,
} from '../graph-engine.mjs';
import {neptuneCase} from '../public/neptune-case.js';
import {plutoCase} from '../public/pluto-case.js';

function boxesOverlap(a, b) {
  return !(
    a.x + a.w <= b.x ||
    b.x + b.w <= a.x ||
    a.y + a.h <= b.y ||
    b.y + b.h <= a.y
  );
}

function toItems(nodes) {
  return nodes.map((source, index) => ({
    source,
    index,
    id: source.id,
    label: String(source.label || source.id),
    lane: Math.max(0, Math.min(2, Math.trunc(Number(source.lane) || 0))),
    col: Math.max(0, Math.min(2, Math.trunc(Number(source.col) || 0))),
    order: Number.isFinite(source.order) ? source.order : index,
  }));
}

test('world-space d3-force layout + resolveLabelPlacement displays 100% of labels with zero overlaps on Neptune & Pluto', () => {
  for (const state of [
    neptuneCase.states[0],
    neptuneCase.states[6],
    neptuneCase.states.at(-1),
    plutoCase.states[0],
    plutoCase.states.at(-1),
  ]) {
    const items = toItems(state.graph.nodes);
    const byId = new Map(items.map((n) => [n.id, n]));
    const layout = computeGraphLayout(items, state.graph.edges);
    assert.equal(layout.positions.size, items.length);

    const radiusById = new Map(items.map((n) => [n.id, n.source.accent ? 6 : 4.5]));
    const routed = routeEdges(byId, state.graph.edges, layout.positions, radiusById);

    const labelInputs = items.map((n) => {
      const p = layout.positions.get(n.id);
      return {
        id: n.id,
        x: p.x,
        y: p.y,
        lane: n.lane,
        radius: radiusById.get(n.id),
        fontSize: layout.density.fontSize,
        shortText: layout.shortLabels.get(n.id),
        priority: layout.priorities.get(n.id),
      };
    });

    const placements = resolveLabelPlacement(labelInputs, {routedEdges: routed});
    const visibleBoxes = [];
    for (const item of labelInputs) {
      const pl = placements.get(item.id);
      assert.equal(pl.visible, true, `state ${state.id}: node ${item.id} label must be visible`);
      visibleBoxes.push({id: item.id, box: pl.box});
    }

    for (let i = 0; i < visibleBoxes.length; i++) {
      for (let j = i + 1; j < visibleBoxes.length; j++) {
        assert.equal(
          boxesOverlap(visibleBoxes[i].box, visibleBoxes[j].box),
          false,
          `state ${state.id}: labels ${visibleBoxes[i].id} and ${visibleBoxes[j].id} overlap`,
        );
      }
    }
  }
});

test('soft semantic zone envelopes skip empty Lane 1 cleanly and fit inside viewport', () => {
  const s0Items = toItems(neptuneCase.states[0].graph.nodes);
  const layout = computeGraphLayout(s0Items, neptuneCase.states[0].graph.edges);
  const labelInputs = s0Items.map((n) => ({
    id: n.id,
    x: layout.positions.get(n.id).x,
    y: layout.positions.get(n.id).y,
    lane: n.lane,
    radius: 5,
    fontSize: layout.density.fontSize,
    shortText: layout.shortLabels.get(n.id),
    priority: layout.priorities.get(n.id),
  }));
  const placements = resolveLabelPlacement(labelInputs);
  const envelopes = computeZoneEnvelopes(s0Items, layout.positions, placements);

  assert.ok(envelopes[0], 'Lane 0 envelope exists');
  assert.equal(envelopes[1], null, 'Empty Lane 1 renders no empty slab');
  assert.ok(envelopes[2], 'Lane 2 envelope exists');
  assert.ok(envelopes[2].x > envelopes[0].x + envelopes[0].width, 'Lane 2 sits cleanly right of Lane 0');

  const fit = computeFitTransform(envelopes, 700, 380);
  assert.ok(fit.scale >= 0.34 && fit.scale <= 1.06, `expected valid fit scale, got ${fit.scale}`);
  const leftScreen = envelopes[0].x * fit.scale + fit.tx;
  const rightScreen = (envelopes[2].x + envelopes[2].width) * fit.scale + fit.tx;
  assert.ok(leftScreen >= 12 && rightScreen <= 688, 'entire graph fits comfortably inside viewport');

  // Verify 3 populated zones maintain crisp non-overlapping visual corridors on Pluto S13
  const s13 = plutoCase.states.at(-1);
  const s13Items = toItems(s13.graph.nodes);
  const s13Layout = computeGraphLayout(s13Items, s13.graph.edges);
  const s13Placements = resolveLabelPlacement(
    s13Items.map((n) => ({
      id: n.id,
      x: s13Layout.positions.get(n.id).x,
      y: s13Layout.positions.get(n.id).y,
      lane: n.lane,
      radius: 5,
      fontSize: s13Layout.density.fontSize,
      shortText: s13Layout.shortLabels.get(n.id),
      priority: s13Layout.priorities.get(n.id),
    })),
  );
  const s13Envs = computeZoneEnvelopes(s13Items, s13Layout.positions, s13Placements);
  assert.ok(s13Envs[0] && s13Envs[1] && s13Envs[2], 'Pluto S13 has all 3 populated zones');
  assert.ok(s13Envs[0].x + s13Envs[0].width + 10 <= s13Envs[1].x, 'Zone 0 and Zone 1 keep clean corridor');
  assert.ok(s13Envs[1].x + s13Envs[1].width + 10 <= s13Envs[2].x, 'Zone 1 and Zone 2 keep clean corridor');
});

test('routeEdges keeps tight arrowhead standoffs, avoids intermediate nodes, and aligns converging arrowheads', () => {
  const nodes = [
    {id: 'a1', label: '源1', lane: 0, col: 0},
    {id: 'a2', label: '源2', lane: 0, col: 0},
    {id: 'a3', label: '源3', lane: 0, col: 0},
    {id: 'a4', label: '源4', lane: 0, col: 0},
    {id: 'mid', label: '中间节点', lane: 1, col: 0},
    {id: 'b', label: '汇入目标', lane: 2, col: 0},
  ];
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const positions = new Map([
    ['a1', {x: 100, y: 80}],
    ['a2', {x: 100, y: 150}],
    ['a3', {x: 100, y: 200}],
    ['a4', {x: 100, y: 310}],
    ['mid', {x: 260, y: 200}],
    ['b', {x: 420, y: 200}],
  ]);
  const radii = new Map(nodes.map((n) => [n.id, 5]));
  const edges = [
    {from: 'a1', to: 'b'},
    {from: 'a2', to: 'b'},
    {from: 'a3', to: 'b'},
    {from: 'a4', to: 'b'},
  ];
  const routed = routeEdges(byId, edges, positions, radii);

  const arrivalAngles = [];
  for (let i = 0; i < edges.length; i++) {
    const r = routed.get(i);
    assert.ok(r && r.d.startsWith('M'), 'routed path exists');
    // Tight arrowhead standoff: sits cleanly ~3px outside the 5px radius (dist ~8px, not 19px!)
    const endDist = Math.hypot(r.end.x - 420, r.end.y - 200);
    assert.ok(endDist >= 6.5 && endDist <= 10, `expected crisp tight standoff [6.5..10], got ${endDist}`);
    // Verify actual Bezier end tangent from last segment's (cp2 -> end)
    const lastSeg = r.segments[r.segments.length - 1];
    const tangentAngle = Math.atan2(lastSeg[7] - lastSeg[5], lastSeg[6] - lastSeg[4]);
    arrivalAngles.push(tangentAngle);
  }

  // Every converging edge must arrive at the EXACT same angle (0 rad horizontal)
  for (const ang of arrivalAngles) {
    assert.ok(Math.abs(ang) < 0.001, `expected unified horizontal arrival angle 0, got ${ang}`);
  }

  // Edge a3 -> b (collinear with mid at y=200) must detour cleanly around mid
  const rDetour = routed.get(2);
  assert.ok(Math.abs(rDetour.midPt.y - 200) >= 24, `expected obstacle detour around mid, got midY=${rDetour.midPt.y}`);
});

test('extreme 64-node stress graph keeps 100% visible labels collision-free and auto-fits cleanly', () => {
  const nodes = [];
  const edges = [];
  for (let i = 0; i < 64; i++) {
    const lane = i < 34 ? 0 : i < 50 ? 1 : 2;
    const col = lane === 0 ? i % 3 : lane === 1 ? i % 2 : i % 2;
    nodes.push({
      id: `n_${i}`,
      label: `知识节点 ${i + 1}`,
      lane,
      col,
      order: i,
      accent: i === 63,
    });
    if (i > 0 && i % 2 === 0) edges.push({from: `n_${i - 1}`, to: `n_${i}`});
    if (i >= 34 && i < 50) edges.push({from: `n_${i - 20}`, to: `n_${i}`});
    if (i >= 50) edges.push({from: `n_${34 + (i % 16)}`, to: `n_${i}`});
  }

  const items = toItems(nodes);
  const byId = new Map(items.map((n) => [n.id, n]));
  const layout = computeGraphLayout(items, edges);
  assert.equal(layout.density.tier, 'dense');
  const radii = new Map(items.map((n) => [n.id, 4.5]));
  const routed = routeEdges(byId, edges, layout.positions, radii);

  const labelInputs = items.map((n) => ({
    id: n.id,
    x: layout.positions.get(n.id).x,
    y: layout.positions.get(n.id).y,
    lane: n.lane,
    radius: 4.5,
    fontSize: layout.density.fontSize,
    shortText: layout.shortLabels.get(n.id),
    priority: layout.priorities.get(n.id),
  }));

  const placements = resolveLabelPlacement(labelInputs, {routedEdges: routed});
  const boxes = labelInputs.map((n) => placements.get(n.id));
  assert.equal(boxes.every((b) => b.visible), true, 'every node keeps its visible label');

  let overlaps = 0;
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      if (boxesOverlap(boxes[i].box, boxes[j].box)) overlaps++;
    }
  }
  assert.equal(overlaps, 0, `expected 0 overlapping labels across 64 nodes, got ${overlaps}`);

  const envelopes = computeZoneEnvelopes(items, layout.positions, placements);
  const fit = computeFitTransform(envelopes, 700, 380);
  assert.ok(fit.scale >= 0.34, `expected readable overview scale, got ${fit.scale}`);
});

test('computeLineage traces upstream ancestors and downstream descendants cleanly', () => {
  const edges = [
    {from: 'a', to: 'b'},
    {from: 'b', to: 'c'},
    {from: 'c', to: 'd'},
    {from: 'x', to: 'y'},
  ];
  const lineage = computeLineage('b', edges);
  assert.deepEqual([...lineage.activeNodes].sort(), ['a', 'b', 'c', 'd']);
  assert.deepEqual([...lineage.activeEdges].sort(), [0, 1, 2]);
  assert.equal(lineage.activeNodes.has('x'), false);
});

test('shouldHideLabels hides dense tiny text and restores labels on zoom-in', () => {
  assert.equal(shouldHideLabels(11, 0.72), false);
  assert.equal(shouldHideLabels(10.4, 0.54), true);
  assert.equal(shouldHideLabels(10.4, 0.85), false);
});

test('projectStageHeaders aligns fixed top rail tabs with live screen bands without overlap', () => {
  const envs = [
    {lane: 0, count: 20, x: 40, width: 420, y: 0, height: 300},
    {lane: 1, count: 3, x: 480, width: 120, y: 0, height: 300},
    {lane: 2, count: 4, x: 620, width: 140, y: 0, height: 300},
  ];
  // Full overview fit
  const overview = projectStageHeaders(envs, {scale: 0.8, tx: 20}, 700);
  assert.equal(overview.every((h) => h.visible), true);
  assert.ok(overview[0].left + overview[0].width <= overview[1].left);
  assert.ok(overview[1].left + overview[1].width <= overview[2].left);

  // Zoomed-in and panned right so Lane 0 scrolls off-screen left while Lane 1 pins to left edge
  const zoomed = projectStageHeaders(envs, {scale: 1.8, tx: -880}, 700);
  assert.equal(zoomed[0].visible, false);
  assert.equal(zoomed[1].visible, true);
  assert.equal(zoomed[1].left, 0);
  assert.equal(zoomed[2].visible, true);
  assert.ok(zoomed[1].left + zoomed[1].width < zoomed[2].left);
});

test('clampCamera prevents panning past leftmost, rightmost, topmost, and bottommost graph edges', () => {
  const envs = [
    {lane: 0, count: 10, x: 40, width: 320, y: 50, height: 220},
    {lane: 2, count: 4, x: 400, width: 200, y: 50, height: 220},
  ];
  const vw = 700;
  const vh = 360;

  // At 100% fit scale: extreme pan attempts stay strictly inside viewport margins
  const fit = computeFitTransform(envs, vw, vh);
  const clampedRightPull = clampCamera({scale: fit.scale, tx: 5000, ty: 5000}, envs, vw, vh);
  const clampedLeftPull = clampCamera({scale: fit.scale, tx: -5000, ty: -5000}, envs, vw, vh);
  assert.ok(40 * fit.scale + clampedRightPull.tx >= 17.9, 'left edge never crosses past padLeft');
  assert.ok(600 * fit.scale + clampedRightPull.tx <= vw - 17.9, 'right edge stays inside viewport on right pull');
  assert.ok(40 * fit.scale + clampedLeftPull.tx >= 17.9, 'left edge stays inside viewport on left pull');
  assert.ok(600 * fit.scale + clampedLeftPull.tx <= vw - 17.9, 'right edge never crosses past padRight');

  // Zoomed in (2x): panning far right stops at leftmost edge (padLeft=18), far left stops at rightmost edge (vw-18)
  const scale = 2.0;
  const farLeftView = clampCamera({scale, tx: 2000, ty: 2000}, envs, vw, vh);
  assert.equal(40 * scale + farLeftView.tx, 18, 'panning right stops exactly at leftmost content edge');
  assert.equal(50 * scale + farLeftView.ty, 42, 'panning down stops exactly at topmost content edge');

  const farRightView = clampCamera({scale, tx: -5000, ty: -5000}, envs, vw, vh);
  assert.equal(600 * scale + farRightView.tx, vw - 18, 'panning left stops exactly at rightmost content edge');
  assert.equal(270 * scale + farRightView.ty, vh - 40, 'panning up stops exactly at bottommost content edge');

  // Interior pan within valid range is preserved verbatim
  const midTx = (farLeftView.tx + farRightView.tx) / 2;
  const midTy = (farLeftView.ty + farRightView.ty) / 2;
  const interior = clampCamera({scale, tx: midTx, ty: midTy}, envs, vw, vh);
  assert.equal(interior.tx, Number(midTx.toFixed(1)));
  assert.equal(interior.ty, Number(midTy.toFixed(1)));

  // Empty envelopes return camera unchanged
  const empty = clampCamera({scale: 1.5, tx: 12, ty: -8}, [null, null, null], vw, vh);
  assert.deepEqual(empty, {scale: 1.5, tx: 12, ty: -8});
});

test('public/dag-view.js stays compatible with case-archive offlineView bundling', async () => {
  const script = await readFile(new URL('../public/dag-view.js', import.meta.url), 'utf8');
  const relative = "new URL('./dag-view.css', import.meta.url).href";
  assert.ok(script.includes('export function mountGraph('));
  assert.ok(script.includes(relative));
  const transformed = script
    .replace('export function mountGraph(', 'function mountGraph(')
    .replace(relative, '""');
  assert.equal(
    /\bimport\s*(?:\(|\.|\{|["'])|^\s*(?:import|export)\b/m.test(transformed),
    false,
    'dag-view.js must remain free of top-level import/export syntax for offline HTML export',
  );
  assert.equal(/<\/script/i.test(script), false);
});
