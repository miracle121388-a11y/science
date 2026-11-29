import {
  forceSimulation,
  forceLink,
  forceManyBody,
  forceCollide,
  forceX,
  forceY,
} from 'd3-force';

const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

export function measureTextWidth(text, fontSize = 11) {
  let units = 0;
  for (const ch of String(text || '')) {
    const code = ch.codePointAt(0);
    if (code > 255) units += 1.02;
    else if (ch === ' ') units += 0.34;
    else if (/[A-ZWM]/.test(ch)) units += 0.68;
    else units += 0.54;
  }
  return units * fontSize;
}

export function compactLabel(label, maxChars = 11) {
  const text = String(label || '').trim();
  let units = 0;
  let out = '';
  for (const ch of text) {
    const add = ch.codePointAt(0) > 255 ? 1 : 0.56;
    if (units + add > maxChars && out) {
      return out.trim() + '…';
    }
    out += ch;
    units += add;
  }
  return out;
}

export function computeDensityProfile(items) {
  const count = items.length;
  let tier = 'airy';
  if (count >= 36) tier = 'dense';
  else if (count >= 18) tier = 'balanced';

  const presets = {
    airy: {
      tier: 'airy',
      nodeRadius: 4.4,
      accentRadius: 5.8,
      methodSize: 8.4,
      fontSize: 12.6,
      maxChars: 16,
      rowPitch: 64,
      minColPitch: 148,
      zoneGap: 84,
      emptyGap: 118,
      maxRowsPerCol: 6,
    },
    balanced: {
      tier: 'balanced',
      nodeRadius: 4.0,
      accentRadius: 5.4,
      methodSize: 7.8,
      fontSize: 12.2,
      maxChars: 12,
      rowPitch: 56,
      minColPitch: 136,
      zoneGap: 76,
      emptyGap: 102,
      maxRowsPerCol: 7,
    },
    dense: {
      tier: 'dense',
      nodeRadius: 3.6,
      accentRadius: 4.9,
      methodSize: 7.2,
      fontSize: 11.4,
      maxChars: 9,
      rowPitch: 50,
      minColPitch: 126,
      zoneGap: 72,
      emptyGap: 90,
      maxRowsPerCol: 8,
    },
  };

  return {
    ...presets[tier],
    count,
  };
}

export function computeLineage(focusId, edges) {
  const activeNodes = new Set();
  const activeEdges = new Set();
  const ancestors = new Set();
  const descendants = new Set();
  if (!focusId) return {activeNodes, activeEdges, ancestors, descendants};

  activeNodes.add(focusId);
  const incoming = new Map();
  const outgoing = new Map();
  edges.forEach((e, idx) => {
    if (!incoming.has(e.to)) incoming.set(e.to, []);
    if (!outgoing.has(e.from)) outgoing.set(e.from, []);
    incoming.get(e.to).push({node: e.from, idx});
    outgoing.get(e.from).push({node: e.to, idx});
  });

  const upQueue = [{id: focusId, depth: 0}];
  const upSeen = new Set([focusId]);
  while (upQueue.length) {
    const {id, depth} = upQueue.shift();
    if (depth >= 4) continue;
    for (const {node, idx} of incoming.get(id) || []) {
      activeEdges.add(idx);
      activeNodes.add(node);
      ancestors.add(node);
      if (!upSeen.has(node)) {
        upSeen.add(node);
        upQueue.push({id: node, depth: depth + 1});
      }
    }
  }

  const downQueue = [{id: focusId, depth: 0}];
  const downSeen = new Set([focusId]);
  while (downQueue.length) {
    const {id, depth} = downQueue.shift();
    if (depth >= 4) continue;
    for (const {node, idx} of outgoing.get(id) || []) {
      activeEdges.add(idx);
      activeNodes.add(node);
      descendants.add(node);
      if (!downSeen.has(node)) {
        downSeen.add(node);
        downQueue.push({id: node, depth: depth + 1});
      }
    }
  }

  return {activeNodes, activeEdges, ancestors, descendants};
}

/**
 * Computes a spacious world-space layout using Sugiyama barycenter ordering
 * and d3-force relaxation with explicit label-envelope separation so every node
 * naturally displays its label without overlap or boxed-in clutter.
 */
export function computeGraphLayout(items, edges) {
  const density = computeDensityProfile(items);
  if (!items.length) {
    return {
      density,
      positions: new Map(),
      priorities: new Map(),
      shortLabels: new Map(),
      worldBounds: {minX: 0, minY: 0, maxX: 600, maxY: 320},
    };
  }

  const neighbors = new Map(items.map((n) => [n.id, []]));
  const inCount = new Map(items.map((n) => [n.id, 0]));
  const outCount = new Map(items.map((n) => [n.id, 0]));
  for (const e of edges) {
    if (neighbors.has(e.from) && neighbors.has(e.to)) {
      neighbors.get(e.from).push(e.to);
      neighbors.get(e.to).push(e.from);
      outCount.set(e.from, (outCount.get(e.from) || 0) + 1);
      inCount.set(e.to, (inCount.get(e.to) || 0) + 1);
    }
  }

  const shortLabels = new Map();
  const labelDims = new Map();
  for (const n of items) {
    const shortText = compactLabel(n.label, density.maxChars);
    shortLabels.set(n.id, shortText);
    const w = Math.max(46, measureTextWidth(shortText, density.fontSize) + 12);
    const h = density.fontSize + 8;
    labelDims.set(n.id, {w, h});
  }

  const laneGroups = [new Map(), new Map(), new Map()];
  for (const n of items) {
    const lane = clamp(Math.trunc(Number(n.lane) || 0), 0, 2);
    const col = clamp(Math.trunc(Number(n.col) || 0), 0, 2);
    if (!laneGroups[lane].has(col)) laneGroups[lane].set(col, []);
    laneGroups[lane].get(col).push(n);
  }

  const columnSlots = [];
  for (let lane = 0; lane < 3; lane++) {
    const cols = [...laneGroups[lane].keys()].sort((a, b) => a - b);
    for (const col of cols) {
      const members = laneGroups[lane]
        .get(col)
        .slice()
        .sort((a, b) => (a.order ?? a.index) - (b.order ?? b.index) || a.index - b.index);

      const subCols = members.length > density.maxRowsPerCol ? Math.ceil(members.length / density.maxRowsPerCol) : 1;
      if (subCols === 1) {
        columnSlots.push({lane, col, members});
      } else {
        const buckets = Array.from({length: subCols}, () => []);
        members.forEach((m, idx) => {
          buckets[idx % subCols].push(m);
        });
        for (const b of buckets) {
          if (b.length) columnSlots.push({lane, col, members: b});
        }
      }
    }
  }

  const maxColRows = Math.max(1, ...columnSlots.map((s) => s.members.length));
  const worldH = Math.max(250, (maxColRows - 1) * density.rowPitch + 110);

  let cursorX = 48;
  let prevLane = null;
  const laneMinX = [Infinity, Infinity, Infinity];
  const laneMaxX = [-Infinity, -Infinity, -Infinity];

  for (const slot of columnSlots) {
    const slotMaxW = Math.max(...slot.members.map((m) => labelDims.get(m.id).w), 76);
    const colHalfW = slotMaxW * 0.5;
    if (prevLane !== null) {
      if (slot.lane !== prevLane) {
        const skippedMiddle = prevLane === 0 && slot.lane === 2;
        cursorX += skippedMiddle ? density.emptyGap : density.zoneGap;
      } else {
        cursorX += Math.max(38, density.minColPitch - 96);
      }
    }
    slot.x = cursorX + colHalfW;
    slot.halfW = colHalfW;
    laneMinX[slot.lane] = Math.min(laneMinX[slot.lane], slot.x - colHalfW);
    laneMaxX[slot.lane] = Math.max(laneMaxX[slot.lane], slot.x + colHalfW);
    cursorX = slot.x + colHalfW;
    prevLane = slot.lane;
  }

  const rankY = new Map();
  const assignSlotY = (slot) => {
    const m = slot.members;
    const span = (m.length - 1) * density.rowPitch;
    const startY = (worldH - span) / 2;
    m.forEach((n, i) => {
      rankY.set(n.id, m.length === 1 ? worldH * 0.5 : startY + i * density.rowPitch);
    });
  };
  columnSlots.forEach(assignSlotY);

  for (let sweep = 0; sweep < 2; sweep++) {
    const order = sweep % 2 === 0 ? columnSlots : [...columnSlots].reverse();
    for (const slot of order) {
      if (slot.members.length <= 2) continue;
      slot.members.sort((a, b) => {
        const bary = (node) => {
          const linked = neighbors.get(node.id) || [];
          const orig = rankY.get(node.id) ?? worldH * 0.5;
          if (!linked.length) return orig;
          let sum = 0;
          let cnt = 0;
          for (const nb of linked) {
            if (rankY.has(nb)) {
              sum += rankY.get(nb);
              cnt++;
            }
          }
          return cnt ? (sum / cnt) * 0.76 + orig * 0.24 : orig;
        };
        return bary(a) - bary(b) || (a.order ?? a.index) - (b.order ?? b.index);
      });
      assignSlotY(slot);
    }
  }

  const simNodes = [];
  const simById = new Map();
  for (const slot of columnSlots) {
    slot.members.forEach((n, rowIdx) => {
      const dims = labelDims.get(n.id);
      const deg = (inCount.get(n.id) || 0) + (outCount.get(n.id) || 0);
      const isAccent = !!n.source?.accent;
      const isRejected = !!n.source?.rejected;
      const isNew = !!n.source?.isNew || !!n.source?.groundedNew;
      const priority =
        (isAccent ? 100 : 0) +
        (isNew ? 45 : 0) +
        (isRejected ? 30 : 0) +
        (slot.lane === 2 ? 40 : slot.lane === 1 ? 35 : 0) +
        (n.source?.kind === 'method' ? 18 : 0) +
        Math.min(24, deg * 3.5);

      const staggerX = slot.members.length >= 5 ? (rowIdx % 2 === 0 ? -7 : 7) : 0;
      const targetX = slot.x + staggerX;
      const targetY = rankY.get(n.id) ?? worldH * 0.5;

      const simNode = {
        id: n.id,
        lane: slot.lane,
        x: targetX,
        y: targetY,
        targetX,
        targetY,
        halfW: dims.w * 0.5 + 10,
        halfH: density.rowPitch * 0.44,
        minZoneX: laneMinX[slot.lane] - 14,
        maxZoneX: laneMaxX[slot.lane] + 14,
        radius: isAccent ? density.accentRadius : density.nodeRadius,
        degree: deg,
        priority,
      };
      simNodes.push(simNode);
      simById.set(n.id, simNode);
    });
  }

  const simLinks = edges
    .filter((e) => simById.has(e.from) && simById.has(e.to))
    .map((e) => ({
      source: e.from,
      target: e.to,
      crossLane: simById.get(e.from).lane !== simById.get(e.to).lane,
    }));

  function labelSeparationForce() {
    let nodes = [];
    function force(alpha) {
      const k = Math.max(0.35, alpha * 1.4);
      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i];
        for (let j = i + 1; j < nodes.length; j++) {
          const b = nodes[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const minDx = a.halfW + b.halfW;
          const minDy = a.halfH + b.halfH;
          const overlapX = minDx - Math.abs(dx);
          const overlapY = minDy - Math.abs(dy);
          if (overlapX > 0 && overlapY > 0) {
            if (overlapY <= overlapX * 1.15) {
              const pushY = overlapY * 0.52 * k * (dy >= 0 ? 1 : -1);
              a.y -= pushY;
              b.y += pushY;
            } else {
              const pushX = overlapX * 0.4 * k * (dx >= 0 ? 1 : -1);
              a.x -= pushX;
              b.x += pushX;
            }
          }
        }
      }
    }
    force.initialize = (n) => {
      nodes = n;
    };
    return force;
  }

  function semanticZoneGuard() {
    let nodes = [];
    function force() {
      for (const d of nodes) {
        d.x = clamp(d.x, d.minZoneX, d.maxZoneX);
      }
    }
    force.initialize = (n) => {
      nodes = n;
    };
    return force;
  }

  if (simNodes.length > 1) {
    const sim = forceSimulation(simNodes)
      .stop()
      .force('x', forceX((d) => d.targetX).strength(0.74))
      .force('y', forceY((d) => d.targetY).strength(0.36))
      .force(
        'link',
        forceLink(simLinks)
          .id((d) => d.id)
          .strength((l) => (l.crossLane ? 0.04 : 0.09))
          .distance((l) => (l.crossLane ? 170 : 132)),
      )
      .force('charge', forceManyBody().strength(-26).distanceMax(130))
      .force('collide', forceCollide((d) => d.radius + 18).strength(0.9).iterations(2))
      .force('labelSep', labelSeparationForce())
      .force('zoneGuard', semanticZoneGuard());

    for (let i = 0; i < 95; i++) sim.tick();
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const d of simNodes) {
    minX = Math.min(minX, d.x - d.halfW);
    maxX = Math.max(maxX, d.x + d.halfW);
    minY = Math.min(minY, d.y - 26);
    maxY = Math.max(maxY, d.y + 34);
  }
  const shiftX = 40 - minX;
  const shiftY = 52 - minY;

  const positions = new Map();
  const priorities = new Map();
  for (const d of simNodes) {
    positions.set(d.id, {
      x: Number((d.x + shiftX).toFixed(1)),
      y: Number((d.y + shiftY).toFixed(1)),
    });
    priorities.set(d.id, d.priority);
  }

  return {
    density,
    positions,
    priorities,
    shortLabels,
    worldBounds: {
      minX: 40,
      minY: 52,
      maxX: Number((maxX + shiftX).toFixed(1)),
      maxY: Number((maxY + shiftY).toFixed(1)),
    },
  };
}

function rectsOverlap(a, b, pad = 0) {
  return !(
    a.x + a.w + pad <= b.x ||
    b.x + b.w + pad <= a.x ||
    a.y + a.h + pad <= b.y ||
    b.y + b.h + pad <= a.y
  );
}

function cubicPoint(c, t) {
  const s = 1 - t;
  return {
    x: c[0] * s * s * s + 3 * c[2] * s * s * t + 3 * c[4] * s * t * t + c[6] * t * t * t,
    y: c[1] * s * s * s + 3 * c[3] * s * s * t + 3 * c[5] * s * t * t + c[7] * t * t * t,
  };
}

/**
 * Sample points along a 1-segment or 2-segment cubic Bezier route.
 */
function sampleRoute(segments, stepsPerSeg = 6) {
  const pts = [];
  for (const seg of segments) {
    for (let i = 1; i < stepsPerSeg; i++) {
      pts.push(cubicPoint(seg, i / stepsPerSeg));
    }
  }
  return pts;
}

function formatRoutePath(segments) {
  const first = segments[0];
  let d = `M${first[0].toFixed(1)} ${first[1].toFixed(1)}`;
  for (const seg of segments) {
    d += ` C${seg[2].toFixed(1)} ${seg[3].toFixed(1)} ${seg[4].toFixed(1)} ${seg[5].toFixed(1)} ${seg[6].toFixed(1)} ${seg[7].toFixed(1)}`;
  }
  return d;
}

/**
 * Unified-tangent, obstacle-avoiding edge router:
 * - Arrowheads sit crisply right next to the target node ring (tight standoff).
 * - ALL incoming edges on the same flow axis share the EXACT same arrival tangent
 *   (pure horizontal 0°/180° for cross-column edges, pure vertical ±90° for
 *   same-column edges), even when curving around intermediate nodes via C1-smooth
 *   two-segment cubic detours. Zero splayed or conflicting arrowheads!
 */
export function routeEdges(_nodesById, edges, positions, radiusById) {
  const obstacles = [];
  for (const [id, p] of positions) {
    obstacles.push({
      id,
      x: p.x,
      y: p.y + 4,
      rx: 40,
      ry: 20,
    });
  }

  const routed = new Map();
  edges.forEach((e, idx) => {
    const start = positions.get(e.from);
    const end = positions.get(e.to);
    if (!start || !end) return;

    // Tight, precise clearance so the arrowhead kisses cleanly outside the node ring
    const rA = (radiusById.get(e.from) || 4.5) + 2.2;
    const rB = (radiusById.get(e.to) || 4.5) + 3.0;

    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const sameColumn = Math.abs(dx) < 38;

    let bestSegments;
    let arrivalAngle;

    if (sameColumn) {
      const vDir = dy >= 0 ? 1 : -1;
      const sx = start.x;
      const sy = start.y + vDir * rA;
      const ex = end.x;
      const ey = end.y - vDir * rB;
      const spanY = ey - sy;
      const handleY = Math.max(18, Math.min(Math.abs(spanY) * 0.45, 72)) * vDir;
      arrivalAngle = vDir > 0 ? Math.PI / 2 : -Math.PI / 2;

      const makeVert = (sway) => {
        if (Math.abs(sway) < 1) {
          return [[sx, sy, sx, sy + handleY, ex, ey - handleY, ex, ey]];
        }
        const midX = (sx + ex) / 2 + sway;
        const midY = (sy + ey) / 2;
        const h = Math.max(14, Math.abs(midY - sy) * 0.5) * vDir;
        // C1-smooth 2-segment vertical detour: arrives vertically at (ex, ey) with cp2.x === ex!
        return [
          [sx, sy, sx, sy + h, midX, midY - h, midX, midY],
          [midX, midY, midX, midY + h, ex, ey - h, ex, ey],
        ];
      };

      const score = (segs, sway) => {
        let p = Math.abs(sway) * 0.14;
        for (const pt of sampleRoute(segs, 6)) {
          for (const ob of obstacles) {
            if (ob.id === e.from || ob.id === e.to) continue;
            const nx = (pt.x - ob.x) / ob.rx;
            const ny = (pt.y - ob.y) / ob.ry;
            const d2 = nx * nx + ny * ny;
            if (d2 < 1.1) p += (1.2 - d2) * 260;
          }
        }
        return p;
      };

      const base = makeVert(0);
      bestSegments = base;
      let bestScore = score(base, 0);
      if (bestScore > 12) {
        for (const sway of [42, -42, 74, -74]) {
          const cand = makeVert(sway);
          const sc = score(cand, sway);
          if (sc < bestScore) {
            bestScore = sc;
            bestSegments = cand;
          }
        }
      }
    } else {
      const dir = dx >= 0 ? 1 : -1;
      const sx = start.x + dir * rA;
      const sy = start.y;
      const ex = end.x - dir * rB;
      const ey = end.y;
      const spanX = Math.abs(ex - sx);
      arrivalAngle = dir > 0 ? 0 : Math.PI;

      const makeHoriz = (bow) => {
        if (Math.abs(bow) < 1) {
          const handle = Math.max(22, Math.min(spanX * 0.45, 130)) * dir;
          return [[sx, sy, sx + handle, sy, ex - handle, ey, ex, ey]];
        }
        // C1-smooth 2-segment cubic through horizontal midpoint (midX, midY):
        // Guarantee: cp2.y === ey so the arrowhead ALWAYS points purely horizontally (0° / 180°)!
        const midX = (sx + ex) / 2;
        const midY = (sy + ey) / 2 + bow;
        const h = Math.max(18, Math.min(Math.abs(midX - sx) * 0.52, 95)) * dir;
        return [
          [sx, sy, sx + h, sy, midX - h, midY, midX, midY],
          [midX, midY, midX + h, midY, ex - h, ey, ex, ey],
        ];
      };

      const score = (segs, bow) => {
        let p = Math.abs(bow) * 0.14;
        for (const pt of sampleRoute(segs, 6)) {
          for (const ob of obstacles) {
            if (ob.id === e.from || ob.id === e.to) continue;
            const nx = (pt.x - ob.x) / ob.rx;
            const ny = (pt.y - ob.y) / ob.ry;
            const d2 = nx * nx + ny * ny;
            if (d2 < 1.12) p += (1.22 - d2) * 260;
          }
        }
        return p;
      };

      const base = makeHoriz(0);
      bestSegments = base;
      let bestScore = score(base, 0);
      if (bestScore > 14 && spanX > 55) {
        for (const bow of [-40, 40, -72, 72, -108, 108]) {
          const cand = makeHoriz(bow);
          const sc = score(cand, bow);
          if (sc < bestScore) {
            bestScore = sc;
            bestSegments = cand;
          }
        }
      }
    }

    const lastSeg = bestSegments[bestSegments.length - 1];
    const samples = sampleRoute(bestSegments, 7);
    const midPt =
      bestSegments.length === 2
        ? {x: bestSegments[0][6], y: bestSegments[0][7]}
        : cubicPoint(bestSegments[0], 0.5);

    routed.set(idx, {
      d: formatRoutePath(bestSegments),
      segments: bestSegments,
      samples,
      midPt,
      start: {x: bestSegments[0][0], y: bestSegments[0][1]},
      end: {x: lastSeg[6], y: lastSeg[7]},
      arrivalAngle,
      length: Math.hypot(lastSeg[6] - bestSegments[0][0], lastSeg[7] - bestSegments[0][1]),
    });
  });

  return routed;
}

/**
 * Places ALL node labels visibly while choosing the clearest anchor side
 * (below / above / right / left) to avoid other nodes, labels, and arrows.
 */
export function resolveLabelPlacement(nodes, opts = {}) {
  const routedEdges = opts.routedEdges || null;
  const edgeSamples = [];
  if (routedEdges) {
    for (const r of routedEdges.values()) {
      if (Array.isArray(r.samples)) {
        for (const pt of r.samples) edgeSamples.push(pt);
      }
    }
  }

  const markerBoxes = nodes.map((n) => {
    const r = (n.radius || 4.4) + 4;
    return {id: n.id, x: n.x - r, y: n.y - r, w: r * 2, h: r * 2};
  });

  const ordered = nodes.slice().sort((a, b) => (b.priority || 0) - (a.priority || 0));

  const placedLabels = [];
  const placements = new Map();

  for (const n of ordered) {
    const fontSize = n.fontSize || 11;
    const textW = Math.max(24, measureTextWidth(n.shortText, fontSize) + 6);
    const textH = fontSize + 4;
    const r = (n.radius || 4.4) + 6.5;

    const candidates = [
      {dx: 0, dy: r + textH * 0.56, anchor: 'middle', bx: -textW / 2, by: r, baseCost: 0},
      {dx: 0, dy: -(r + textH * 0.44), anchor: 'middle', bx: -textW / 2, by: -(r + textH), baseCost: 3},
      {dx: r + 5, dy: 0.5, anchor: 'start', bx: r + 4, by: -textH / 2, baseCost: 8},
      {dx: -(r + 5), dy: 0.5, anchor: 'end', bx: -(r + 4 + textW), by: -textH / 2, baseCost: 9},
    ];

    let best = null;
    let bestCost = Infinity;

    for (const c of candidates) {
      const box = {
        x: n.x + c.bx,
        y: n.y + c.by,
        w: textW,
        h: textH,
      };
      let cost = c.baseCost;

      for (const m of markerBoxes) {
        if (m.id !== n.id && rectsOverlap(box, m, 2)) cost += 500;
      }
      for (const p of placedLabels) {
        if (rectsOverlap(box, p, 3)) cost += 350;
      }
      for (const pt of edgeSamples) {
        if (
          pt.x >= box.x - 3 &&
          pt.x <= box.x + box.w + 3 &&
          pt.y >= box.y - 2 &&
          pt.y <= box.y + box.h + 2
        ) {
          cost += 12;
        }
      }

      if (cost < bestCost) {
        bestCost = cost;
        best = {
          visible: true,
          dx: c.dx,
          dy: c.dy,
          anchor: c.anchor,
          box,
        };
      }
    }

    placedLabels.push(best.box);
    placements.set(n.id, best);
  }

  return placements;
}

/**
 * Computes open, box-free semantic section spans in world space for clean
 * architectural top headers and effortless auto-fit framing.
 */
export function computeZoneEnvelopes(items, positions, placements) {
  const envelopes = [null, null, null];
  for (const n of items) {
    const p = positions.get(n.id);
    if (!p) continue;
    const pl = placements?.get(n.id);
    const box = pl?.box || {x: p.x - 32, y: p.y - 12, w: 64, h: 28};
    const minX = Math.min(p.x - 16, box.x);
    const maxX = Math.max(p.x + 16, box.x + box.w);
    const minY = Math.min(p.y - 16, box.y);
    const maxY = Math.max(p.y + 16, box.y + box.h);

    const lane = clamp(Math.trunc(Number(n.lane) || 0), 0, 2);
    if (!envelopes[lane]) {
      envelopes[lane] = {lane, count: 0, minX, maxX, minY, maxY};
    } else {
      const env = envelopes[lane];
      env.minX = Math.min(env.minX, minX);
      env.maxX = Math.max(env.maxX, maxX);
      env.minY = Math.min(env.minY, minY);
      env.maxY = Math.max(env.maxY, maxY);
    }
    envelopes[lane].count++;
  }

  const populated = envelopes.filter(Boolean);
  if (!populated.length) return envelopes;
  const globalMinY = Math.min(...populated.map((e) => e.minY));
  const globalMaxY = Math.max(...populated.map((e) => e.maxY));

  for (const env of populated) {
    env.x = env.minX - 10;
    env.y = globalMinY - 12;
    env.width = Math.max(96, env.maxX - env.minX + 20);
    env.height = Math.max(100, globalMaxY - globalMinY + 24);
  }

  const minGap = 20;
  for (let i = 0; i < populated.length - 1; i++) {
    const leftEnv = populated[i];
    const rightEnv = populated[i + 1];
    const overlap = leftEnv.x + leftEnv.width + minGap - rightEnv.x;
    if (overlap > 0) {
      const trim = overlap / 2;
      leftEnv.width = Math.max(82, leftEnv.width - trim);
      rightEnv.x += trim;
      rightEnv.width = Math.max(82, rightEnv.width - trim);
    }
  }
  return envelopes;
}

/**
 * Computes a commanding, balanced auto-fit camera transform centering the open
 * graph scene inside the viewport while reserving clear space for the fixed
 * top stage header rail and bottom-right controls.
 */
export function computeFitTransform(envelopes, viewportW, viewportH, padding = {}) {
  const padLeft = padding.left ?? 18;
  const padRight = padding.right ?? 18;
  const padTop = padding.top ?? 42;
  const padBottom = padding.bottom ?? 40;

  const populated = (envelopes || []).filter(Boolean);
  if (!populated.length) {
    return {scale: 1, tx: 0, ty: 0};
  }

  const minX = Math.min(...populated.map((e) => e.x));
  const maxX = Math.max(...populated.map((e) => e.x + e.width));
  const minY = Math.min(...populated.map((e) => e.y));
  const maxY = Math.max(...populated.map((e) => e.y + e.height));

  const contentW = Math.max(100, maxX - minX);
  const contentH = Math.max(100, maxY - minY);
  const availW = Math.max(120, viewportW - padLeft - padRight);
  const availH = Math.max(100, viewportH - padTop - padBottom);

  const rawScale = Math.min(availW / contentW, availH / contentH);
  const scale = clamp(rawScale, 0.24, 1.14);

  const tx = padLeft + (availW - contentW * scale) / 2 - minX * scale;
  const ty = padTop + (availH - contentH * scale) / 2 - minY * scale;

  return {
    scale: Number(scale.toFixed(4)),
    tx: Number(tx.toFixed(1)),
    ty: Number(ty.toFixed(1)),
  };
}

/**
 * Clamps camera translation (tx, ty) so the graph can never be panned past its
 * leftmost, rightmost, topmost, or bottommost content edges inside the viewport.
 */
export function clampCamera(camera, envelopes, viewportW, viewportH, padding = {}) {
  const scale = Number(camera?.scale) || 1;
  const rawTx = Number(camera?.tx) || 0;
  const rawTy = Number(camera?.ty) || 0;
  const populated = (envelopes || []).filter(Boolean);
  if (!populated.length) {
    return {scale, tx: rawTx, ty: rawTy};
  }

  const padLeft = padding.left ?? 18;
  const padRight = padding.right ?? 18;
  const padTop = padding.top ?? 42;
  const padBottom = padding.bottom ?? 40;

  const vw = Math.max(120, Number(viewportW) || 640);
  const vh = Math.max(100, Number(viewportH) || 360);

  const minX = Math.min(...populated.map((e) => e.x));
  const maxX = Math.max(...populated.map((e) => e.x + e.width));
  const minY = Math.min(...populated.map((e) => e.y));
  const maxY = Math.max(...populated.map((e) => e.y + e.height));

  const txAtLeft = padLeft - minX * scale;
  const txAtRight = vw - padRight - maxX * scale;
  const minTx = Math.min(txAtLeft, txAtRight);
  const maxTx = Math.max(txAtLeft, txAtRight);

  const tyAtTop = padTop - minY * scale;
  const tyAtBottom = vh - padBottom - maxY * scale;
  const minTy = Math.min(tyAtTop, tyAtBottom);
  const maxTy = Math.max(tyAtTop, tyAtBottom);

  return {
    scale,
    tx: Number(clamp(rawTx, minTx, maxTx).toFixed(1)),
    ty: Number(clamp(rawTy, minTy, maxTy).toFixed(1)),
  };
}

/**
 * Semantic zoom helper: hides node labels cleanly when rendered font size
 * drops below legibility threshold (e.g. dense overview or narrow pane).
 */
export function shouldHideLabels(fontSize, scale, threshold = 6.8) {
  return (Number(fontSize) || 11) * (Number(scale) || 1) < threshold;
}

/**
 * Projects world-space stage envelopes onto the fixed top header rail in
 * screen coordinates, pinning labels cleanly inside visible bands with zero
 * overlap across any pan or zoom level.
 */
export function projectStageHeaders(envelopes, camera, viewportW) {
  const vw = Math.max(120, Number(viewportW) || 640);
  const scale = Number(camera?.scale) || 1;
  const tx = Number(camera?.tx) || 0;
  const out = [];

  for (let lane = 0; lane < 3; lane++) {
    const env = envelopes?.[lane];
    if (!env) {
      out.push({lane, count: 0, left: 0, width: 0, visible: false, compact: false});
      continue;
    }
    const rawLeft = env.x * scale + tx;
    const rawRight = (env.x + env.width) * scale + tx;
    const visLeft = clamp(rawLeft, 0, vw);
    const visRight = clamp(rawRight, 0, vw);
    const visWidth = visRight - visLeft;
    if (visWidth < 20) {
      out.push({lane, count: env.count, left: visLeft, width: 0, visible: false, compact: true, pinnedLeft: false});
    } else {
      out.push({
        lane,
        count: env.count,
        left: Number(visLeft.toFixed(1)),
        width: Number(visWidth.toFixed(1)),
        visible: true,
        compact: visWidth < 74,
        pinnedLeft: rawLeft < 10,
      });
    }
  }

  const visible = out.filter((item) => item.visible);
  const gap = 4;
  for (let i = 0; i < visible.length - 1; i++) {
    const a = visible[i];
    const b = visible[i + 1];
    const overlap = a.left + a.width + gap - b.left;
    if (overlap > 0) {
      const mid = (a.left + a.width + b.left) / 2;
      a.width = Math.max(20, Number((mid - gap / 2 - a.left).toFixed(1)));
      const nextLeft = Number((mid + gap / 2).toFixed(1));
      const rightEdge = b.left + b.width;
      b.left = nextLeft;
      b.width = Math.max(20, Number((rightEdge - nextLeft).toFixed(1)));
      a.compact = a.width < 74;
      b.compact = b.width < 74;
    }
  }

  return out;
}

export function createLiveRelaxer(nodes, edges, opts = {}) {
  const sim = forceSimulation(nodes)
    .alpha(0.24)
    .alphaDecay(0.085)
    .velocityDecay(0.5)
    .force('x', forceX((d) => d.targetX).strength(0.58))
    .force('y', forceY((d) => d.targetY).strength(0.54))
    .force('collide', forceCollide((d) => d.collideRadius || 22).strength(0.85).iterations(2));

  if (edges.length) {
    sim.force(
      'link',
      forceLink(edges)
        .id((d) => d.id)
        .strength(0.025)
        .distance(130),
    );
  }

  sim.on('tick', () => {
    opts.onTick?.();
  });

  if (opts.onEnd) sim.on('end', opts.onEnd);
  return sim;
}

const api = {
  computeDensityProfile,
  measureTextWidth,
  compactLabel,
  computeLineage,
  computeGraphLayout,
  routeEdges,
  resolveLabelPlacement,
  computeZoneEnvelopes,
  computeFitTransform,
  clampCamera,
  shouldHideLabels,
  projectStageHeaders,
  createLiveRelaxer,
};

if (typeof globalThis !== 'undefined') {
  globalThis.XiangliGraphEngine = api;
}

export default api;
