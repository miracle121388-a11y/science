const NS = 'http://www.w3.org/2000/svg';
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const node = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
};
function svg(tag, attrs = {}, text) {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  if (text !== undefined) n.textContent = text;
  return n;
}
function ensureStyle() {
  const url = new URL('./dag-view.css', import.meta.url).href;
  if (
    !Array.from(document.styleSheets).some((s) => s.href === url) &&
    !Array.from(document.querySelectorAll('link[rel="stylesheet"]')).some((l) => l.href === url)
  ) {
    const link = node('link');
    link.rel = 'stylesheet';
    link.href = url;
    document.head.append(link);
  }
}
function tool(label, paths, cls) {
  const b = node('button', 'dag-tool ' + (cls || ''));
  b.type = 'button';
  b.title = label;
  b.setAttribute('aria-label', label);
  const icon = svg('svg', {viewBox: '0 0 20 20', 'aria-hidden': 'true'});
  paths.forEach((d) => icon.append(svg('path', {d})));
  b.append(icon);
  return b;
}
function hudBtn(label, paths, textLabel) {
  const b = node('button', 'dag-hud-btn');
  b.type = 'button';
  b.title = label;
  b.setAttribute('aria-label', label);
  const icon = svg('svg', {viewBox: '0 0 20 20', 'aria-hidden': 'true'});
  paths.forEach((d) => icon.append(svg('path', {d})));
  b.append(icon);
  if (textLabel) b.append(node('span', 'dag-hud-label', textLabel));
  return b;
}
function cubic(p, t) {
  const s = 1 - t;
  return {
    x: p[0] * s ** 3 + 3 * p[2] * s * s * t + 3 * p[4] * s * t * t + p[6] * t ** 3,
    y: p[1] * s ** 3 + 3 * p[3] * s * s * t + 3 * p[5] * s * t * t + p[7] * t ** 3,
  };
}
function overlaps(a, b, pad = 0) {
  const w = Math.min(a.x + a.w + pad, b.x + b.w) - Math.max(a.x - pad, b.x);
  const h = Math.min(a.y + a.h + pad, b.y + b.h) - Math.max(a.y - pad, b.y);
  return w > 0 && h > 0 ? w * h : 0;
}

// Lightweight built-in fallback used only in standalone offline HTML exports
// when /graph-engine.js (d3-force) is not attached to globalThis.
function fallbackEngine() {
  const measureTextWidth = (text, fontSize = 11) => {
    let units = 0;
    for (const ch of String(text || '')) {
      units += ch.codePointAt(0) > 255 ? 1.02 : ch === ' ' ? 0.34 : 0.58;
    }
    return units * fontSize;
  };
  const compactLabel = (label, maxChars = 11) => {
    let units = 0;
    let out = '';
    for (const ch of String(label || '').trim()) {
      const add = ch.codePointAt(0) > 255 ? 1 : 0.56;
      if (units + add > maxChars && out) return out.trim() + '…';
      out += ch;
      units += add;
    }
    return out;
  };
  const computeDensityProfile = (items) => {
    const count = items.length;
    const tier = count >= 36 ? 'dense' : count >= 18 ? 'balanced' : 'airy';
    if (tier === 'dense')
      return {tier, nodeRadius: 4.4, accentRadius: 5.6, methodSize: 7.2, fontSize: 11.4, maxChars: 9, rowPitch: 50, minColPitch: 126, zoneGap: 72, emptyGap: 90};
    if (tier === 'balanced')
      return {tier, nodeRadius: 4.8, accentRadius: 6.0, methodSize: 7.8, fontSize: 12.2, maxChars: 12, rowPitch: 56, minColPitch: 136, zoneGap: 76, emptyGap: 102};
    return {tier, nodeRadius: 5.2, accentRadius: 6.4, methodSize: 8.4, fontSize: 12.6, maxChars: 16, rowPitch: 64, minColPitch: 148, zoneGap: 84, emptyGap: 118};
  };
  const computeLineage = (focusId, edges) => {
    const activeNodes = new Set();
    const activeEdges = new Set();
    if (!focusId) return {activeNodes, activeEdges};
    activeNodes.add(focusId);
    edges.forEach((e, idx) => {
      if (e.from === focusId || e.to === focusId) {
        activeEdges.add(idx);
        activeNodes.add(e.from);
        activeNodes.add(e.to);
      }
    });
    return {activeNodes, activeEdges};
  };
  const computeGraphLayout = (items) => {
    const density = computeDensityProfile(items);
    const shortLabels = new Map();
    const lanes = [new Map(), new Map(), new Map()];
    items.forEach((n) => {
      shortLabels.set(n.id, compactLabel(n.label, density.maxChars));
      const g = lanes[n.lane];
      if (!g.has(n.col)) g.set(n.col, []);
      g.get(n.col).push(n);
    });
    const positions = new Map();
    const priorities = new Map();
    let x = 90;
    let prevLane = null;
    let maxRows = 1;
    lanes.forEach((g) => g.forEach((m) => (maxRows = Math.max(maxRows, m.length))));
    const worldH = Math.max(250, (maxRows - 1) * density.rowPitch + 110);
    lanes.forEach((g, lane) => {
      const cols = [...g.keys()].sort((a, b) => a - b);
      cols.forEach((col) => {
        if (prevLane !== null) {
          x += prevLane !== lane ? (prevLane === 0 && lane === 2 ? density.emptyGap : density.zoneGap) : density.minColPitch;
        }
        const members = g.get(col).slice().sort((a, b) => a.order - b.order || a.index - b.index);
        const span = (members.length - 1) * density.rowPitch;
        const startY = (worldH - span) / 2;
        members.forEach((n, i) => {
          positions.set(n.id, {x, y: members.length === 1 ? worldH * 0.5 : startY + i * density.rowPitch});
          priorities.set(n.id, (n.source?.accent ? 100 : 0) + (lane > 0 ? 35 : 0));
        });
        prevLane = lane;
      });
    });
    return {density, positions, priorities, shortLabels};
  };
  const routeEdges = (_nodesById, edges, positions, radiusById) => {
    const routed = new Map();
    edges.forEach((e, idx) => {
      const a = positions.get(e.from);
      const b = positions.get(e.to);
      if (!a || !b) return;
      const rA = (radiusById.get(e.from) || 4.5) + 2.2;
      const rB = (radiusById.get(e.to) || 4.5) + 3.0;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      let seg;
      if (Math.abs(dx) < 38) {
        const vDir = dy >= 0 ? 1 : -1;
        const sy = a.y + vDir * rA;
        const ey = b.y - vDir * rB;
        const h = Math.max(18, Math.abs(ey - sy) * 0.44) * vDir;
        seg = [a.x, sy, a.x, sy + h, b.x, ey - h, b.x, ey];
      } else {
        const dir = dx >= 0 ? 1 : -1;
        const sx = a.x + dir * rA;
        const ex = b.x - dir * rB;
        const handle = Math.max(22, Math.abs(ex - sx) * 0.44) * dir;
        seg = [sx, a.y, sx + handle, a.y, ex - handle, b.y, ex, b.y];
      }
      const samples = [0.25, 0.5, 0.75].map((t) => cubic(seg, t));
      routed.set(idx, {
        d: `M${seg[0].toFixed(1)} ${seg[1].toFixed(1)} C${seg.slice(2).map((v) => v.toFixed(1)).join(' ')}`,
        segments: [seg],
        samples,
        midPt: samples[1],
        start: {x: seg[0], y: seg[1]},
        end: {x: seg[6], y: seg[7]},
        length: Math.hypot(seg[6] - seg[0], seg[7] - seg[1]),
      });
    });
    return routed;
  };
  const resolveLabelPlacement = (nodes) => {
    const out = new Map();
    for (const n of nodes) {
      const w = Math.max(24, measureTextWidth(n.shortText, n.fontSize || 11) + 6);
      const h = (n.fontSize || 11) + 4;
      const r = (n.radius || 4.4) + 6.5;
      const box = {x: n.x - w / 2, y: n.y + r, w, h};
      out.set(n.id, {visible: true, dx: 0, dy: r + h * 0.56, anchor: 'middle', box});
    }
    return out;
  };
  const computeZoneEnvelopes = (items, positions, placements) => {
    const envs = [null, null, null];
    for (const n of items) {
      const p = positions.get(n.id);
      if (!p) continue;
      const box = placements?.get(n.id)?.box || {x: p.x - 32, y: p.y - 12, w: 64, h: 28};
      const minX = Math.min(p.x - 16, box.x);
      const maxX = Math.max(p.x + 16, box.x + box.w);
      const minY = Math.min(p.y - 16, box.y);
      const maxY = Math.max(p.y + 16, box.y + box.h);
      if (!envs[n.lane]) envs[n.lane] = {lane: n.lane, count: 0, minX, maxX, minY, maxY};
      else {
        envs[n.lane].minX = Math.min(envs[n.lane].minX, minX);
        envs[n.lane].maxX = Math.max(envs[n.lane].maxX, maxX);
        envs[n.lane].minY = Math.min(envs[n.lane].minY, minY);
        envs[n.lane].maxY = Math.max(envs[n.lane].maxY, maxY);
      }
      envs[n.lane].count++;
    }
    const pop = envs.filter(Boolean);
    if (!pop.length) return envs;
    const gMinY = Math.min(...pop.map((e) => e.minY));
    const gMaxY = Math.max(...pop.map((e) => e.maxY));
    pop.forEach((e) => {
      e.x = e.minX - 10;
      e.y = gMinY - 12;
      e.width = Math.max(96, e.maxX - e.minX + 20);
      e.height = Math.max(100, gMaxY - gMinY + 24);
    });
    return envs;
  };
  const computeFitTransform = (envelopes, vw, vh, padding = {}) => {
    const padLeft = padding.left ?? 18;
    const padRight = padding.right ?? 18;
    const padTop = padding.top ?? 42;
    const padBottom = padding.bottom ?? 40;
    const pop = (envelopes || []).filter(Boolean);
    if (!pop.length) return {scale: 1, tx: 0, ty: 0};
    const minX = Math.min(...pop.map((e) => e.x));
    const maxX = Math.max(...pop.map((e) => e.x + e.width));
    const minY = Math.min(...pop.map((e) => e.y));
    const maxY = Math.max(...pop.map((e) => e.y + e.height));
    const cw = Math.max(100, maxX - minX);
    const ch = Math.max(100, maxY - minY);
    const availW = Math.max(120, vw - padLeft - padRight);
    const availH = Math.max(100, vh - padTop - padBottom);
    const scale = clamp(Math.min(availW / cw, availH / ch), 0.24, 1.14);
    return {
      scale,
      tx: padLeft + (availW - cw * scale) / 2 - minX * scale,
      ty: padTop + (availH - ch * scale) / 2 - minY * scale,
    };
  };
  const clampCamera = (cam, envelopes, vw, vh, padding = {}) => {
    const scale = Number(cam?.scale) || 1;
    const rawTx = Number(cam?.tx) || 0;
    const rawTy = Number(cam?.ty) || 0;
    const pop = (envelopes || []).filter(Boolean);
    if (!pop.length) return {scale, tx: rawTx, ty: rawTy};
    const padLeft = padding.left ?? 18;
    const padRight = padding.right ?? 18;
    const padTop = padding.top ?? 42;
    const padBottom = padding.bottom ?? 40;
    const w = Math.max(120, Number(vw) || 640);
    const h = Math.max(100, Number(vh) || 360);
    const minX = Math.min(...pop.map((e) => e.x));
    const maxX = Math.max(...pop.map((e) => e.x + e.width));
    const minY = Math.min(...pop.map((e) => e.y));
    const maxY = Math.max(...pop.map((e) => e.y + e.height));
    const txL = padLeft - minX * scale;
    const txR = w - padRight - maxX * scale;
    const tyT = padTop - minY * scale;
    const tyB = h - padBottom - maxY * scale;
    return {
      scale,
      tx: Number(clamp(rawTx, Math.min(txL, txR), Math.max(txL, txR)).toFixed(1)),
      ty: Number(clamp(rawTy, Math.min(tyT, tyB), Math.max(tyT, tyB)).toFixed(1)),
    };
  };
  const shouldHideLabels = (fontSize, scale, threshold = 6.8) =>
    (Number(fontSize) || 11) * (Number(scale) || 1) < threshold;
  const projectStageHeaders = (envelopes, cam, vw) => {
    const width = Math.max(120, Number(vw) || 640);
    const scale = Number(cam?.scale) || 1;
    const tx = Number(cam?.tx) || 0;
    const out = [];
    for (let lane = 0; lane < 3; lane++) {
      const env = envelopes?.[lane];
      if (!env) {
        out.push({lane, count: 0, left: 0, width: 0, visible: false, compact: false});
        continue;
      }
      const rawLeft = env.x * scale + tx;
      const visLeft = clamp(rawLeft, 0, width);
      const visRight = clamp((env.x + env.width) * scale + tx, 0, width);
      const visWidth = visRight - visLeft;
      if (visWidth < 20) out.push({lane, count: env.count, left: visLeft, width: 0, visible: false, compact: true, pinnedLeft: false});
      else out.push({lane, count: env.count, left: visLeft, width: visWidth, visible: true, compact: visWidth < 74, pinnedLeft: rawLeft < 10});
    }
    return out;
  };
  return {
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
    createLiveRelaxer: null,
  };
}

// Single concise word for hover tooltip header
const SINGLE_KIND_WORD = {
  axiom: '公理',
  fact: '事实',
  observation: '事实',
  derived: '约束',
  rule: '规则',
  method: '推理',
  anomaly: '异常',
  latent: '假说',
  hypothesis: '假说',
  explained: '结论',
  result: '结论',
  knowledge: '知识',
};

const ZONE_TITLES = ['已有知识', '假说推演', '目标现象'];
const ZONE_FALLBACK_WORD = ['知识', '假说', '目标'];

function cleanDescription(n) {
  const raw = String(n.source.description || n.source.detail || '').trim();
  if (!raw) return n.fullLabel;
  const firstLine =
    raw
      .split('\n')
      .map((s) => s.trim())
      .find(Boolean) || '';
  const stripped = firstLine.replace(/^[\u4e00-\u9fa5A-Za-z0-9/ ]{2,10}\s*[·：:]\s*/, '').trim();
  return stripped || firstLine || n.fullLabel;
}

export function mountGraph(host, graph, opts = {}) {
  ensureStyle();
  const engine = (typeof globalThis !== 'undefined' && globalThis.XiangliGraphEngine) || fallbackEngine();
  const uid = 'dag-' + crypto.randomUUID();
  const controller = new AbortController();
  const listen = (target, type, cb, options) =>
    target.addEventListener(type, cb, {...options, signal: controller.signal});

  const raw = Array.isArray(graph?.nodes) ? graph.nodes : [];
  const seen = new Set();
  const items = raw
    .filter((n) => {
      if (!n || n.id == null || seen.has(n.id)) return false;
      seen.add(n.id);
      return true;
    })
    .map((source, index) => ({
      source,
      index,
      id: source.id,
      label: String(source.label || source.id),
      fullLabel: String(source.fullLabel || source.label || source.id),
      lane: clamp(Math.trunc(Number(source.lane) || 0), 0, 2),
      col: clamp(Math.trunc(Number(source.col) || 0), 0, 2),
      order: Number.isFinite(source.order) ? source.order : index,
    }));
  const byId = new Map(items.map((n) => [n.id, n]));
  const edges = (Array.isArray(graph?.edges) ? graph.edges : []).filter(
    (e) => e && byId.has(e.from) && byId.has(e.to) && e.from !== e.to,
  );

  let width = 760;
  let height = 380;
  let selected = opts.selectedId ?? null;
  let hovered = null;
  let focusMode = false;
  let drag = null;
  let frame = 0;
  let suppressClick = false;
  let liveSim = null;
  let hasCustomPositions = false;
  let hasCustomCamera = false;

  const basePositions = new Map();
  const worldPositions = new Map();
  let priorities = new Map();
  let shortLabels = new Map();
  let density = engine.computeDensityProfile(items);
  let fitCamera = {scale: 1, tx: 0, ty: 0};
  let camera = {scale: 1, tx: 0, ty: 0};

  function computeBaseLayout() {
    const computed = engine.computeGraphLayout(items, edges);
    density = computed.density;
    priorities = computed.priorities;
    shortLabels = computed.shortLabels;
    basePositions.clear();
    for (const [id, p] of computed.positions) {
      basePositions.set(id, {x: p.x, y: p.y});
    }
  }

  function restoreDefaultPositions() {
    worldPositions.clear();
    for (const [id, p] of basePositions) worldPositions.set(id, {x: p.x, y: p.y});
    hasCustomPositions = false;
  }

  computeBaseLayout();
  restoreDefaultPositions();

  const initial = opts.layout || {};
  if (initial.version === 2) {
    if (Array.isArray(initial.positions) && initial.positions.length) {
      for (const p of initial.positions) {
        if (byId.has(p?.id) && Number.isFinite(p.x) && Number.isFinite(p.y)) {
          worldPositions.set(p.id, {x: p.x, y: p.y});
          hasCustomPositions = true;
        }
      }
    }
  }

  // Build seamless, expansive canvas shell (zero nested boxes)
  const shell = node('section', 'dag-view');
  shell.setAttribute('aria-label', '领域知识图谱');
  const top = node('div', 'dag-top');
  const title = node('span', 'dag-title', '知识网络');
  const selection = node('span', 'dag-selection');
  const resetButton =
    opts.resetButton ||
    tool('重置图谱布局', ['M3.5 3.5v4h4', 'M3.8 7.5a6.5 6.5 0 1 1-.1 5.1'], 'dag-reset');
  if (!opts.resetButton) top.append(title, selection, resetButton);

  const stageWrap = node('div', 'dag-stage-wrap');
  const stage = svg('svg', {
    class: 'dag-stage',
    tabindex: '0',
    role: 'group',
    'aria-label': '知识网络画布，拖拽平移、滚轮或加减键缩放',
  });

  const defs = svg('defs');
  const dotPattern = svg('pattern', {
    id: uid + '-dots',
    width: 24,
    height: 24,
    patternUnits: 'userSpaceOnUse',
  });
  dotPattern.append(svg('circle', {cx: 12, cy: 12, r: 0.75, fill: 'rgba(102, 120, 111, 0.22)'}));
  defs.append(dotPattern);

  // Sleek, crisp chevron arrowheads positioned cleanly at exact endpoint tip
  const arrowColors = [
    ['muted', '#8c9c95'],
    ['active', '#0e5244'],
    ['hyp', '#4f7fc4'],
    ['reject', '#cf6b6b'],
  ];
  for (const [key, color] of arrowColors) {
    const marker = svg('marker', {
      id: uid + '-' + key,
      markerWidth: 5,
      markerHeight: 4,
      refX: 4.6,
      refY: 2,
      orient: 'auto',
      markerUnits: 'strokeWidth',
    });
    marker.append(svg('path', {d: 'M0.4 0.4L4.7 2L0.4 3.6L1.45 2Z', fill: color}));
    defs.append(marker);
  }

  const gridBackdrop = svg('rect', {
    class: 'dag-grid-bg',
    width: '100%',
    height: '100%',
    fill: `url(#${uid}-dots)`,
  });

  // Unified world-space camera viewport (nodes & edges only; stage titles stay pinned at top)
  const viewport = svg('g', {class: 'dag-viewport'});
  const paths = svg('g', {class: 'dag-edges-layer'});
  const captions = svg('g', {class: 'dag-captions-layer'});
  const nodesLayer = svg('g', {class: 'dag-nodes-layer'});

  viewport.append(paths, captions, nodesLayer);
  stage.append(defs, gridBackdrop, viewport);

  // Fixed, crisp architectural top stage header rail (never scales down or scrolls off-screen)
  const stageRail = node('div', 'dag-stage-rail');
  stageRail.setAttribute('role', 'region');
  stageRail.setAttribute('aria-label', '知识网络阶段导航');
  let activeStageLane = null;
  const stageTabs = ZONE_TITLES.map((label, lane) => {
    const btn = node('button', `dag-stage-tab dag-stage-tab-${lane}`);
    btn.type = 'button';
    btn.title = `聚焦「${label}」阶段（再次点击恢复全景）`;
    const inner = node('span', 'dag-stage-tab-inner');
    const titleEl = node('span', 'dag-stage-tab-title', label);
    const countEl = node('span', 'dag-stage-tab-count', '0');
    inner.append(titleEl, countEl);
    btn.append(inner);
    stageRail.append(btn);
    return {btn, titleEl, countEl, lane};
  });

  // Floating executive HUD controls
  const hud = node('div', 'dag-hud');
  hud.setAttribute('role', 'toolbar');
  hud.setAttribute('aria-label', '画布视图控制');

  const focusBtn = hudBtn(
    '聚焦关键路径与假说',
    ['M10 3.5a6.5 6.5 0 1 0 6.5 6.5', 'M10 6.8a3.2 3.2 0 1 0 3.2 3.2', 'M10 10l5.5-5.5'],
    '聚焦',
  );
  focusBtn.setAttribute('aria-pressed', 'false');

  const zoomOutBtn = hudBtn('缩小图谱', ['M5 10h10']);
  const scaleReadout = node('span', 'dag-hud-scale', '100%');
  const zoomInBtn = hudBtn('放大图谱', ['M10 5v10', 'M5 10h10']);
  const fitBtn = hudBtn('适配视图', [
    'M3.5 7.5V4.5a1 1 0 0 1 1-1h3',
    'M12.5 3.5h3a1 1 0 0 1 1 1v3',
    'M16.5 12.5v3a1 1 0 0 1-1 1h-3',
    'M7.5 16.5h-3a1 1 0 0 1-1-1v-3',
  ]);

  const legendBtn = hudBtn('显示或隐藏节点图例', ['M4 6h9', 'M4 10h9', 'M4 14h9'], '图例');
  legendBtn.setAttribute('aria-pressed', 'false');

  const LEGEND_ITEMS = [
    ['is-knowledge', '已有知识'],
    ['is-method', '方法'],
    ['is-hypothesis', '假说'],
    ['is-rejected', '已证伪'],
    ['is-accent', '目标现象'],
  ];
  const legend = node('div', 'dag-legend');
  legend.setAttribute('hidden', '');
  for (const [cls, label] of LEGEND_ITEMS) {
    const item = node('span', 'dag-legend-item ' + cls);
    item.append(node('i', 'dag-legend-glyph'), node('em', 'dag-legend-text', label));
    legend.append(item);
  }
  listen(legendBtn, 'click', () => {
    const willOpen = legend.hasAttribute('hidden');
    legend.toggleAttribute('hidden', !willOpen);
    legendBtn.setAttribute('aria-pressed', String(willOpen));
  });

  hud.append(
    focusBtn,
    node('span', 'dag-hud-sep'),
    zoomOutBtn,
    scaleReadout,
    zoomInBtn,
    fitBtn,
    node('span', 'dag-hud-sep'),
    legendBtn,
  );

  const tooltip = node('div', 'dag-tooltip');
  tooltip.setAttribute('role', 'tooltip');
  tooltip.setAttribute('aria-hidden', 'true');

  stageWrap.append(stageRail, stage, hud, legend, tooltip);
  if (!opts.resetButton) shell.append(top);
  shell.append(stageWrap);
  host.replaceChildren(shell);

  function worldToScreen(wx, wy) {
    return {
      x: wx * camera.scale + camera.tx,
      y: wy * camera.scale + camera.ty,
    };
  }

  function isHypothesisNode(n) {
    return (
      n.lane === 1 ||
      n.source.kind === 'hypothesis' ||
      n.source.sourceKind === 'latent'
    );
  }

  function singleWordTag(n) {
    if (n.source.rejected) return '已证伪';
    return (
      SINGLE_KIND_WORD[n.source.sourceKind] ||
      SINGLE_KIND_WORD[n.source.kind] ||
      ZONE_FALLBACK_WORD[n.lane]
    );
  }

  // Ultra-clean hover tooltip: ONE single word on top + simple plain-language description
  function updateTooltip(n) {
    if (!n || drag?.moved) {
      tooltip.classList.remove('is-open');
      tooltip.setAttribute('aria-hidden', 'true');
      return;
    }
    const wp = worldPositions.get(n.id);
    if (!wp) return;
    const sp = worldToScreen(wp.x, wp.y);

    tooltip.replaceChildren();
    const tag = node('div', 'dag-tooltip-tag', singleWordTag(n));
    if (n.source.rejected) tag.classList.add('is-rejected');
    else if (isHypothesisNode(n)) tag.classList.add('is-hypothesis');
    else if (n.source.accent || n.lane === 2) tag.classList.add('is-accent');

    const desc = node('p', 'dag-tooltip-desc', cleanDescription(n));
    tooltip.append(tag, desc);

    const tipW = 212;
    const tipH = 78;
    let left = sp.x + 28;
    let topPos = sp.y - tipH - 26;
    if (left + tipW > width - 10) left = Math.max(10, sp.x - tipW - 28);
    if (topPos < 10) {
      topPos = sp.y + 30;
      if (topPos + tipH > height - 46) {
        topPos = Math.max(10, Math.min(height - tipH - 46, sp.y - tipH / 2));
      }
    }

    tooltip.style.left = Math.round(left) + 'px';
    tooltip.style.top = Math.round(topPos) + 'px';
    tooltip.classList.add('is-open');
    tooltip.setAttribute('aria-hidden', 'false');
  }

  // Create node SVG elements
  const visuals = new Map();
  for (const n of items) {
    const accent = !!n.source.accent;
    const method = n.source.kind === 'method';
    const hyp = isHypothesisNode(n);
    const rejected = !!n.source.rejected;
    const isNew = !!n.source.isNew || !!n.source.groundedNew;

    const mark = svg('g', {
      class:
        'dag-node' +
        (accent ? ' is-accent' : '') +
        (method ? ' is-method' : '') +
        (hyp ? ' is-hypothesis' : '') +
        (rejected ? ' is-rejected' : '') +
        (isNew ? ' is-new' : ''),
      tabindex: '0',
      role: 'button',
      'aria-label': n.label,
    });
    mark.dataset.index = n.index;
    mark.dataset.id = n.id;

    const hit = svg('circle', {class: 'hit', r: 16});
    const hoverRing = svg('circle', {class: 'hover-ring', r: 10});
    mark.append(hit, hoverRing);

    let pulseRing = null;
    let halo = null;
    if ((accent || (hyp && !rejected)) && !rejected) {
      pulseRing = svg('circle', {class: 'pulse-ring', r: 9.5});
      mark.append(pulseRing);
    }
    if (accent || hyp || rejected) {
      halo = svg('circle', {class: 'halo', r: 8});
      mark.append(halo);
    }

    let outer;
    if (method) {
      outer = svg('rect', {
        class: 'outer',
        x: -4,
        y: -4,
        width: 8,
        height: 8,
        rx: 1.5,
        transform: 'rotate(45)',
      });
    } else {
      outer = svg('circle', {class: 'outer', r: 4.2});
    }
    const core = svg('circle', {class: 'core', r: 1.7});
    const labelEl = svg('text', {class: 'label'});
    mark.append(outer, core, labelEl);
    nodesLayer.append(mark);

    visuals.set(n.id, {
      mark,
      outer,
      core,
      halo,
      pulseRing,
      hoverRing,
      labelEl,
      method,
      accent,
      hyp,
      rejected,
      shortKey: '',
    });

    listen(mark, 'pointerenter', () => {
      if (drag?.moved) return;
      hovered = n.id;
      draw();
      updateTooltip(n);
    });
    listen(mark, 'pointerleave', () => {
      if (hovered === n.id) {
        hovered = null;
        updateTooltip(null);
        draw();
      }
    });
    listen(mark, 'click', () => {
      if (!suppressClick) select(n);
    });
    listen(mark, 'keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        select(n);
        return;
      }
      const deltas = {ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1]};
      if (deltas[e.key]) {
        e.preventDefault();
        e.stopPropagation();
        const p = worldPositions.get(n.id);
        const [dx, dy] = deltas[e.key];
        const step = e.shiftKey ? 24 : 8;
        p.x += dx * step;
        p.y += dy * step;
        hasCustomPositions = true;
        draw();
        changed();
      }
    });
  }

  if (!items.length) {
    const empty = svg('text', {class: 'dag-empty', x: '50%', y: '50%'}, '尚无领域知识节点');
    stage.append(empty);
  }

  // Create edge SVG elements
  const connectors = edges.map((e, idx) => {
    const path = svg('path');
    paths.append(path);
    let group = null;
    let text = null;
    let rect = null;
    if (e.label) {
      group = svg('g', {class: 'dag-edge-label', 'pointer-events': 'none'});
      rect = svg('rect');
      text = svg('text', {y: 0.4}, String(e.label));
      group.append(rect, text);
      captions.append(group);
    }
    return {idx, e, path, group, text, rect};
  });

  function nodeRadius(v) {
    return v.accent ? density.accentRadius : density.nodeRadius;
  }

  let latestEnvelopes = [null, null, null];

  function recomputeFitCamera() {
    fitCamera = engine.computeFitTransform(latestEnvelopes, width, height);
    if (!hasCustomCamera) {
      camera = {...fitCamera};
    }
  }

  // At overview scale, reserve screen space for legible labels before placing lower-priority ones.
  const labelMeasure = document.createElement('canvas').getContext('2d');
  function overviewLabels(inputs, font) {
    labelMeasure.font = '500 ' + font + 'px system-ui, sans-serif';
    const positions = new Map();
    const occupied = inputs.map(({x, y}) => {
      const at = worldToScreen(x, y);
      return {x: at.x - 4, y: at.y - 4, w: 8, h: 8};
    });
    const score = (n) => n.priority + (n.id === (hovered || selected) ? 10000 : 0);
    for (const n of [...inputs].sort((a, b) => score(b) - score(a))) {
      const at = worldToScreen(n.x, n.y);
      const w = Math.ceil(labelMeasure.measureText(n.shortText).width) + 3;
      for (const dx of [0, -w / 3, w / 3]) {
        for (const dy of [9, -font - 9]) {
          const box = {x: at.x + dx - w / 2, y: at.y + dy, w, h: font + 2};
          if (box.x < 4 || box.y < 27 || box.x + w > width - 4 || box.y + box.h > height - 26) continue;
          if (occupied.some((other) => overlaps(box, other, 2))) continue;
          positions.set(n.id, {dx: dx / camera.scale, dy: (dy + font) / camera.scale, anchor: 'middle'});
          occupied.push(box);
          break;
        }
        if (positions.has(n.id)) break;
      }
    }
    return positions;
  }

  function draw() {
    width = stage.clientWidth || width;
    height = stage.clientHeight || height;
    stage.setAttribute('viewBox', '0 0 ' + width + ' ' + height);

    // Tight, exact visual radius so arrowheads sit right outside the outer node ring
    const radiusById = new Map();
    for (const n of items) {
      const v = visuals.get(n.id);
      const r = nodeRadius(v);
      radiusById.set(n.id, r + (v.halo ? 2.4 : 0.6));
    }

    // Unified-direction, obstacle-avoiding curved arrows
    const routed = engine.routeEdges(byId, edges, worldPositions, radiusById);

    // 100%-visible, edge-aware label placements in world space
    const labelFont = density.fontSize;
    const labelInputs = [];
    for (const n of items) {
      const p = worldPositions.get(n.id) || {x: 0, y: 0};
      const v = visuals.get(n.id);
      const r = nodeRadius(v);
      const shortText = shortLabels.get(n.id) || engine.compactLabel(n.label, density.maxChars);
      labelInputs.push({
        id: n.id,
        x: p.x,
        y: p.y,
        lane: n.lane,
        radius: r,
        fontSize: labelFont,
        shortText,
        priority: priorities.get(n.id) || 0,
      });
    }

    const placements = engine.resolveLabelPlacement(labelInputs, {
      routedEdges: routed,
    });

    // Compute stage envelopes and auto-fit camera (min-zoom floor = fitCamera.scale, strict pan bounds)
    latestEnvelopes = engine.computeZoneEnvelopes(items, worldPositions, placements);
    fitCamera = engine.computeFitTransform(latestEnvelopes, width, height);
    if (!hasCustomCamera || camera.scale < fitCamera.scale - 0.0005) {
      camera = {...fitCamera};
      hasCustomCamera = false;
      activeStageLane = null;
    } else if (engine.clampCamera) {
      camera = engine.clampCamera(camera, latestEnvelopes, width, height);
      if (
        Math.abs(camera.scale - fitCamera.scale) < 0.001 &&
        Math.abs(camera.tx - fitCamera.tx) < 0.5 &&
        Math.abs(camera.ty - fitCamera.ty) < 0.5
      ) {
        camera = {...fitCamera};
        hasCustomCamera = false;
        activeStageLane = null;
      }
    }

    viewport.setAttribute(
      'transform',
      `translate(${camera.tx.toFixed(1)} ${camera.ty.toFixed(1)}) scale(${camera.scale.toFixed(4)})`,
    );
    const patScale = clamp(camera.scale, 0.55, 1.6);
    dotPattern.setAttribute(
      'patternTransform',
      `translate(${(camera.tx % (24 * patScale)).toFixed(1)} ${(camera.ty % (24 * patScale)).toFixed(1)}) scale(${patScale.toFixed(3)})`,
    );

    const relPercent = Math.max(100, Math.round((camera.scale / Math.max(0.1, fitCamera.scale)) * 100));
    scaleReadout.textContent = relPercent + '%';
    zoomOutBtn.disabled = camera.scale <= fitCamera.scale + 0.002;
    stage.dataset.graphScales = [camera.scale, camera.scale, camera.scale]
      .map((z) => z.toFixed(2))
      .join(',');

    // Semantic zoom: hide non-focused node labels cleanly when rendered text gets too small
    const hideLabels = labelFont * camera.scale < 11.5;
    const overview = hideLabels ? overviewLabels(labelInputs, 11.5) : null;

    resetButton.disabled = !hasCustomPositions && !hasCustomCamera && !focusMode;

    // Project fixed architectural top stage headers aligned with live screen columns
    const projected = engine.projectStageHeaders(latestEnvelopes, camera, width);
    const anyStageVisible = projected.some((p) => p.visible);
    stageRail.hidden = !anyStageVisible;
    stageTabs.forEach((tab) => {
      const info = projected[tab.lane];
      if (!info || !info.visible) {
        tab.btn.classList.add('is-hidden');
        tab.btn.setAttribute('aria-hidden', 'true');
        tab.btn.tabIndex = -1;
        return;
      }
      tab.btn.classList.remove('is-hidden');
      tab.btn.classList.toggle('is-active', activeStageLane === tab.lane);
      tab.btn.setAttribute('aria-hidden', 'false');
      tab.btn.tabIndex = 0;
      tab.countEl.textContent = String(info.count);
    });

    // Spotlight lineage calculation
    const spotlightId = hovered || selected;
    const lineage = engine.computeLineage(spotlightId, edges);
    const hasSpotlight = Boolean(spotlightId);
    stage.classList.toggle('has-spotlight', hasSpotlight);
    stage.classList.toggle('is-focus-mode', focusMode);
    stageRail.classList.toggle('is-dimmed', hasSpotlight);

    const focusAnchors = new Set();
    for (const e of edges) {
      const target = byId.get(e.to);
      const source = byId.get(e.from);
      if (
        e.accent ||
        e.isNew ||
        e.rejected ||
        e.sourceKind === 'induced' ||
        e.sourceKind === 'falsified' ||
        target.lane > 0 ||
        target.source.accent
      ) {
        focusAnchors.add(source.id);
        focusAnchors.add(target.id);
      }
    }

    // Position nodes & 100%-visible labels in world space
    const obstacles = [];
    for (const item of labelInputs) {
      const n = byId.get(item.id);
      const v = visuals.get(item.id);
      const r = Math.max(item.radius, (v.hyp || v.accent ? 5 : 3.6) / camera.scale);
      const pl = (overview || placements).get(item.id);
      v.labelEl.style.visibility = pl ? 'visible' : 'hidden';
      const displayedFont = overview ? 11.5 / camera.scale : labelFont;

      if (v.method) {
        const s = r * 1.72;
        v.outer.setAttribute('x', (-s / 2).toFixed(2));
        v.outer.setAttribute('y', (-s / 2).toFixed(2));
        v.outer.setAttribute('width', s.toFixed(2));
        v.outer.setAttribute('height', s.toFixed(2));
      } else {
        v.outer.setAttribute('r', r.toFixed(2));
      }
      v.core.setAttribute('r', Math.max(1.3, r * 0.42).toFixed(2));
      v.hoverRing.setAttribute('r', (r + 5.2).toFixed(2));
      if (v.halo) v.halo.setAttribute('r', (r + 2.8).toFixed(2));
      if (v.pulseRing) v.pulseRing.setAttribute('r', (r + 4.8).toFixed(2));

      if (v.shortKey !== item.shortText + ':' + displayedFont) {
        v.shortKey = item.shortText + ':' + displayedFont;
        v.labelEl.textContent = item.shortText;
        v.labelEl.style.fontSize = displayedFont + 'px';
      }

      if (pl) {
        v.labelEl.setAttribute('x', (pl.dx || 0).toFixed(1));
        v.labelEl.setAttribute('y', (pl.dy ?? 14).toFixed(1));
        v.labelEl.setAttribute('text-anchor', pl.anchor || 'middle');
        if (pl.box) obstacles.push(pl.box);
      }

      obstacles.push({
        x: item.x - r - 6,
        y: item.y - r - 6,
        w: (r + 6) * 2,
        h: (r + 6) * 2,
      });

      const isFocusAnchor = focusAnchors.has(n.id);
      v.mark.setAttribute('transform', `translate(${item.x.toFixed(1)} ${item.y.toFixed(1)})`);
      v.mark.classList.toggle('is-selected', n.id === selected);
      v.mark.classList.toggle('is-hovered', n.id === hovered);
      v.mark.classList.toggle('is-focus-anchor', isFocusAnchor);
      v.mark.classList.toggle('is-spotlight', hasSpotlight && lineage.activeNodes.has(n.id));
      v.mark.setAttribute('aria-pressed', String(n.id === selected));
    }

    // Draw edges & clean non-overlapping edge captions
    const labelCandidates = [];
    for (const {idx, e, path, group, text, rect} of connectors) {
      const routeInfo = routed.get(idx);
      if (!routeInfo) {
        path.setAttribute('visibility', 'hidden');
        group?.setAttribute('visibility', 'hidden');
        continue;
      }
      path.setAttribute('visibility', 'visible');
      group?.setAttribute('visibility', 'hidden');

      const a = byId.get(e.from);
      const b = byId.get(e.to);
      const rejected = !!e.rejected || e.sourceKind === 'falsified';
      const isHypEdge =
        !rejected &&
        (e.sourceKind === 'induced' || isHypothesisNode(a) || isHypothesisNode(b));
      const active = !rejected && (e.accent === true || e.isNew === true);
      const isSpot = hasSpotlight && lineage.activeEdges.has(idx);

      path.setAttribute('d', routeInfo.d);
      path.setAttribute(
        'class',
        'dag-edge' +
          (active ? ' is-accent' : '') +
          (isHypEdge ? ' is-hypothesis' : '') +
          (rejected ? ' is-rejected' : '') +
          (e.type === 'evidence' ? ' is-evidence' : '') +
          (isSpot ? ' is-spotlight' : ''),
      );

      const markerKey = rejected
        ? 'reject'
        : isSpot || active
          ? isHypEdge && !active
            ? 'hyp'
            : 'active'
          : isHypEdge
            ? 'hyp'
            : 'muted';
      path.setAttribute('marker-end', 'url(#' + uid + '-' + markerKey + ')');

      if (group) {
        group.classList.toggle('is-rejected', rejected);
        group.classList.toggle('is-hypothesis', isHypEdge && !rejected);
        if (hideLabels && !isSpot) continue;
        const eligible = isSpot || active || (rejected && (a.lane !== b.lane || b.lane === 1));
        if (!eligible) continue;
        const crosses = a.lane !== b.lane;
        const priority =
          (isSpot ? 120 : 0) +
          (active ? 55 : 0) +
          (crosses ? 30 : 0) +
          Math.min(18, routeInfo.length / 24);
        labelCandidates.push({group, text, rect, routeInfo, priority, isSpot});
      }
    }

    labelCandidates.sort((a, b) => b.priority - a.priority);
    const placedCaptions = [];
    const capLimit = hasSpotlight ? 5 : 3;
    for (const {group, text, rect, routeInfo, isSpot} of labelCandidates) {
      if (placedCaptions.length >= capLimit) break;
      const measured =
        typeof text.getComputedTextLength === 'function' ? text.getComputedTextLength() : 32;
      const w = Math.max(24, measured + 10);
      const h = 16;
      let best = null;
      let bestScore = Infinity;

      const anchorPts = [routeInfo.midPt, ...routeInfo.samples.slice(1, -1)];
      for (let pi = 0; pi < anchorPts.length; pi++) {
        const xy = anchorPts[pi];
        for (const offset of [0, -12, 12, -22, 22]) {
          const box = {
            x: xy.x - w / 2,
            y: xy.y - h / 2 + offset,
            w,
            h,
          };
          if (obstacles.some((r) => overlaps(box, r, 2) > 0)) continue;
          if (placedCaptions.some((r) => overlaps(box, r, isSpot ? 4 : 12) > 0)) continue;
          const cost = Math.abs(offset) * 0.3 + pi * 4;
          if (cost < bestScore) {
            best = box;
            bestScore = cost;
          }
        }
      }
      if (!best) continue;
      group.setAttribute('visibility', 'visible');
      group.setAttribute(
        'transform',
        `translate(${(best.x + w / 2).toFixed(1)} ${(best.y + h / 2).toFixed(1)})`,
      );
      rect.setAttribute('x', (-w / 2).toFixed(1));
      rect.setAttribute('y', (-h / 2).toFixed(1));
      rect.setAttribute('width', w.toFixed(1));
      rect.setAttribute('height', h.toFixed(1));
      placedCaptions.push(best);
    }

    if (hovered) {
      updateTooltip(byId.get(hovered));
    }
  }

  // Gentle damped D3-force entrance settle
  function startEntranceMotion() {
    if (
      !engine.createLiveRelaxer ||
      hasCustomPositions ||
      items.length < 2 ||
      (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches)
    ) {
      return;
    }
    const simNodes = items.map((n, idx) => {
      const p = worldPositions.get(n.id);
      const jitterX = ((idx % 3) - 1) * 6;
      const jitterY = ((idx % 5) - 2) * 4;
      return {
        id: n.id,
        x: p.x + jitterX,
        y: p.y + jitterY,
        targetX: p.x,
        targetY: p.y,
        collideRadius: 24,
      };
    });
    const simLinks = edges.map((e) => ({source: e.from, target: e.to}));
    let ticks = 0;
    liveSim = engine.createLiveRelaxer(simNodes, simLinks, {
      onTick: () => {
        ticks++;
        if (ticks > 26) {
          liveSim?.stop();
          liveSim = null;
          restoreDefaultPositions();
          draw();
          return;
        }
        for (const d of simNodes) {
          worldPositions.set(d.id, {x: d.x, y: d.y});
        }
        draw();
      },
      onEnd: () => {
        liveSim = null;
      },
    });
  }

  function changed() {
    opts.onLayout?.({
      version: 2,
      positions: [...worldPositions].map(([id, p]) => ({
        id,
        x: Number(p.x.toFixed(1)),
        y: Number(p.y.toFixed(1)),
      })),
      relScale: Number((camera.scale / Math.max(0.1, fitCamera.scale)).toFixed(3)),
      dx: Number((camera.tx - fitCamera.tx).toFixed(1)),
      dy: Number((camera.ty - fitCamera.ty).toFixed(1)),
    });
  }

  function select(n, notify = true) {
    selected = n?.id ?? null;
    draw();
    selection.textContent = n?.label || '';
    opts.onSelection?.(n?.source ?? null);
    if (notify) opts.onSelect?.(n?.source ?? null);
  }

  function zoomBy(factor, pivotX = width / 2, pivotY = height / 2) {
    if (!Number.isFinite(factor) || factor <= 0) return;
    // Never shrink smaller than fit-all-nodes scale
    const minScale = fitCamera.scale;
    const maxScale = Math.max(2.6, fitCamera.scale * 3.4);
    const prevScale = camera.scale;
    const nextScale = clamp(prevScale * factor, minScale, maxScale);
    if (nextScale <= minScale + 0.0015 && factor < 1) {
      if (
        !hasCustomCamera &&
        Math.abs(camera.scale - fitCamera.scale) < 0.001 &&
        Math.abs(camera.tx - fitCamera.tx) < 0.5 &&
        Math.abs(camera.ty - fitCamera.ty) < 0.5
      ) {
        return;
      }
      camera = {...fitCamera};
      hasCustomCamera = false;
      activeStageLane = null;
      draw();
      changed();
      return;
    }
    if (Math.abs(nextScale - prevScale) < 0.0005) return;
    const ratio = nextScale / prevScale;
    const nextCam = {
      scale: nextScale,
      tx: pivotX - (pivotX - camera.tx) * ratio,
      ty: pivotY - (pivotY - camera.ty) * ratio,
    };
    camera = engine.clampCamera
      ? engine.clampCamera(nextCam, latestEnvelopes, width, height)
      : nextCam;
    hasCustomCamera = true;
    activeStageLane = null;
    draw();
    changed();
  }

  function focusStage(lane) {
    const env = latestEnvelopes[lane];
    if (!env) return;
    if (activeStageLane === lane) {
      camera = {...fitCamera};
      hasCustomCamera = false;
      activeStageLane = null;
      draw();
      changed();
      return;
    }
    const target = engine.computeFitTransform([env], width, height, {
      left: 26,
      right: 26,
      top: 46,
      bottom: 48,
    });
    const maxScale = Math.max(2.2, fitCamera.scale * 2.8);
    const clampedScale = clamp(target.scale, fitCamera.scale, maxScale);
    const cx = env.x + env.width / 2;
    const cy = env.y + env.height / 2;
    const nextCam = {
      scale: clampedScale,
      tx: width / 2 - cx * clampedScale,
      ty: (height + 16) / 2 - cy * clampedScale,
    };
    camera = engine.clampCamera
      ? engine.clampCamera(nextCam, latestEnvelopes, width, height)
      : nextCam;
    hasCustomCamera = true;
    activeStageLane = lane;
    draw();
    changed();
  }

  function reset() {
    liveSim?.stop();
    liveSim = null;
    focusMode = false;
    activeStageLane = null;
    focusBtn.setAttribute('aria-pressed', 'false');
    hasCustomCamera = false;
    computeBaseLayout();
    restoreDefaultPositions();
    draw();
    changed();
  }

  stageTabs.forEach((tab) => {
    listen(tab.btn, 'click', () => focusStage(tab.lane));
  });
  listen(resetButton, 'click', reset);
  listen(fitBtn, 'click', reset);
  listen(zoomInBtn, 'click', () => zoomBy(1.22));
  listen(zoomOutBtn, 'click', () => zoomBy(1 / 1.22));
  listen(focusBtn, 'click', () => {
    focusMode = !focusMode;
    focusBtn.setAttribute('aria-pressed', String(focusMode));
    draw();
  });

  listen(
    stage,
    'wheel',
    (e) => {
      if (!e.deltaY || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      e.preventDefault();
      const rect = stage.getBoundingClientRect();
      const pivotX = e.clientX - rect.left;
      const pivotY = e.clientY - rect.top;
      const pixels = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? height : 1);
      const factor = Math.exp(-pixels * 0.0018);
      if (!frame) {
        frame = requestAnimationFrame(() => {
          frame = 0;
          zoomBy(factor, pivotX, pivotY);
        });
      }
    },
    {passive: false},
  );

  listen(stage, 'dblclick', (e) => {
    if (!e.target.closest('.dag-node')) reset();
  });

  listen(stage, 'click', (e) => {
    if (!suppressClick && !e.target.closest('.dag-node') && selected !== null) select(null);
  });

  listen(stage, 'pointerdown', (e) => {
    if (e.button !== 0) return;
    liveSim?.stop();
    liveSim = null;
    const mark = e.target.closest?.('.dag-node');
    const n = mark ? items.find((i) => i.index === Number(mark.dataset.index)) : null;
    if (n) mark.focus({preventScroll: true});
    else stage.focus({preventScroll: true});
    const wp = n ? worldPositions.get(n.id) : null;
    drag = {
      type: n ? 'node' : 'pan',
      pointer: e.pointerId,
      node: n,
      x: e.clientX,
      y: e.clientY,
      startCam: {...camera},
      startWorld: wp ? {...wp} : null,
      moved: false,
    };
    suppressClick = false;
  });

  listen(stage, 'pointermove', (e) => {
    if (!drag || drag.pointer !== e.pointerId) return;
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 3.5) return;
    if (!drag.moved) {
      drag.moved = true;
      stage.setPointerCapture(e.pointerId);
      stage.classList.add('is-panning');
      suppressClick = true;
      updateTooltip(null);
    }
    if (drag.type === 'node') {
      worldPositions.set(drag.node.id, {
        x: drag.startWorld.x + dx / camera.scale,
        y: drag.startWorld.y + dy / camera.scale,
      });
      hasCustomPositions = true;
    } else {
      const rawTx = drag.startCam.tx + dx;
      const rawTy = drag.startCam.ty + dy;
      const clamped = engine.clampCamera
        ? engine.clampCamera({scale: camera.scale, tx: rawTx, ty: rawTy}, latestEnvelopes, width, height)
        : {scale: camera.scale, tx: rawTx, ty: rawTy};
      // Re-anchor drag origin if hitting a boundary so reversing direction responds immediately
      if (Math.abs(clamped.tx - rawTx) > 0.2) {
        drag.startCam.tx = clamped.tx;
        drag.x = e.clientX;
      }
      if (Math.abs(clamped.ty - rawTy) > 0.2) {
        drag.startCam.ty = clamped.ty;
        drag.y = e.clientY;
      }
      camera.tx = clamped.tx;
      camera.ty = clamped.ty;
      hasCustomCamera = true;
    }
    if (!frame) {
      frame = requestAnimationFrame(() => {
        frame = 0;
        draw();
      });
    }
  });

  function endDrag(e) {
    if (drag?.pointer !== e.pointerId) return;
    if (drag.moved) {
      draw();
      changed();
    }
    drag = null;
    stage.classList.remove('is-panning');
  }
  listen(stage, 'pointerup', endDrag);
  listen(stage, 'pointercancel', endDrag);

  listen(stage, 'keydown', (e) => {
    if (e.target !== stage) return;
    if (e.key === '+' || e.key === '=') zoomBy(1.2);
    else if (e.key === '-') zoomBy(1 / 1.2);
    else if (e.key === 'Home') reset();
    else if (e.key.startsWith('Arrow')) {
      if (e.key === 'ArrowLeft') camera.tx -= 28;
      if (e.key === 'ArrowRight') camera.tx += 28;
      if (e.key === 'ArrowUp') camera.ty -= 28;
      if (e.key === 'ArrowDown') camera.ty += 28;
      if (engine.clampCamera) {
        camera = engine.clampCamera(camera, latestEnvelopes, width, height);
      }
      hasCustomCamera = true;
      draw();
      changed();
    } else return;
    e.preventDefault();
  });

  const observer = new ResizeObserver(() => {
    draw();
  });
  observer.observe(stage);

  width = stage.clientWidth || width;
  height = stage.clientHeight || height;
  draw();
  if (initial.version === 2 && Number.isFinite(initial.relScale)) {
    recomputeFitCamera();
    camera.scale = clamp(fitCamera.scale * initial.relScale, fitCamera.scale, 3.4);
    camera.tx = fitCamera.tx + (Number.isFinite(initial.dx) ? initial.dx : 0);
    camera.ty = fitCamera.ty + (Number.isFinite(initial.dy) ? initial.dy : 0);
    if (camera.scale > fitCamera.scale + 0.002 || Math.abs(initial.dx || 0) > 1 || Math.abs(initial.dy || 0) > 1) {
      hasCustomCamera = true;
    }
    draw();
  }
  startEntranceMotion();

  return {
    reset,
    focusNode(id, notify) {
      const item = byId.get(id);
      if (!item) return;
      const wp = worldPositions.get(id);
      if (wp) {
        const sp = worldToScreen(wp.x, wp.y);
        const pad = 54;
        if (sp.x < pad || sp.x > width - pad || sp.y < pad || sp.y > height - pad) {
          const nextCam = {
            scale: camera.scale,
            tx: camera.tx + width / 2 - sp.x,
            ty: camera.ty + height / 2 - sp.y,
          };
          camera = engine.clampCamera
            ? engine.clampCamera(nextCam, latestEnvelopes, width, height)
            : nextCam;
          hasCustomCamera = true;
        }
      }
      select(item, notify);
      const {mark} = visuals.get(id);
      mark.focus({preventScroll: true});
    },
    zoomBy,
    destroy() {
      liveSim?.stop();
      liveSim = null;
      cancelAnimationFrame(frame);
      observer.disconnect();
      controller.abort();
      host.replaceChildren();
    },
  };
}
