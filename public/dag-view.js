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
function tool(label, paths, cls, text) {
  const b = node('button', 'dag-tool ' + (cls || ''));
  b.type = 'button';
  b.title = label;
  b.setAttribute('aria-label', label);
  const icon = svg('svg', {viewBox: '0 0 20 20', 'aria-hidden': 'true'});
  paths.forEach((d) => icon.append(svg('path', {d})));
  b.append(icon);
  if (text) b.append(node('span', '', text));
  return b;
}
function lines(label, width) {
  const out = [];
  let current = '',
    size = 0;
  for (const char of String(label)) {
    const add = char.codePointAt(0) > 255 ? 1 : 0.58;
    if (size + add > width && current) {
      out.push(current.trim());
      current = '';
      size = 0;
      if (out.length === 2) return [out[0], out[1].slice(0, -1) + '…'];
    }
    current += char;
    size += add;
  }
  if (current.trim()) out.push(current.trim());
  return out;
}
function cubic(p, t) {
  const s = 1 - t;
  return {
    x: p[0] * s ** 3 + 3 * p[2] * s * s * t + 3 * p[4] * s * t * t + p[6] * t ** 3,
    y: p[1] * s ** 3 + 3 * p[3] * s * s * t + 3 * p[5] * s * t * t + p[7] * t ** 3,
  };
}

export function mountGraph(host, graph, opts = {}) {
  ensureStyle();
  const uid = 'dag-' + crypto.randomUUID();
  const controller = new AbortController();
  const listen = (target, type, cb) =>
    target.addEventListener(type, cb, {signal: controller.signal});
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
      lane: clamp(Math.trunc(Number(source.lane) || 0), 0, 2),
      col: clamp(Math.trunc(Number(source.col) || 0), 0, 2),
      order: Number.isFinite(source.order) ? source.order : index,
    }));
  const byId = new Map(items.map((n) => [n.id, n]));
  const edges = (Array.isArray(graph?.edges) ? graph.edges : []).filter(
    (e) => e && byId.has(e.from) && byId.has(e.to) && e.from !== e.to,
  );
  const lanes = [new Map(), new Map(), new Map()];
  items.forEach((n) => {
    const group = lanes[n.lane];
    if (!group.has(n.col)) group.set(n.col, []);
    group.get(n.col).push(n);
  });
  const base = new Map();
  lanes.forEach((group) => {
    const columns = [...group.keys()].sort((a, b) => a - b);
    columns.forEach((col, j) => {
      const members = group.get(col).sort((a, b) => a.order - b.order || a.index - b.index);
      members.forEach((n, i) =>
        base.set(n.id, {
          x: (j + 0.5) / columns.length,
          y: members.length === 1 ? 0.48 : 0.11 + (0.76 * i) / (members.length - 1),
        }),
      );
    });
  });
  const initial = opts.layout || {};
  const coordinates = new Map();
  function restoreDefaults() {
    coordinates.clear();
    for (const [id, value] of base) coordinates.set(id, {...value});
  }
  restoreDefaults();
  if (Array.isArray(initial.positions))
    for (const p of initial.positions) {
      if (byId.has(p?.id) && Number.isFinite(p.x) && Number.isFinite(p.y))
        coordinates.set(p.id, {x: clamp(p.x, 0, 1), y: clamp(p.y, 0, 1)});
    }
  let cuts = [0.54, 0.78],
    pan = {x: 0, y: 0},
    zoom = 1;
  if (
    Array.isArray(initial.cuts) &&
    initial.cuts.length === 2 &&
    initial.cuts.every(Number.isFinite)
  ) {
    cuts = [clamp(initial.cuts[0], 0.32, 0.66), clamp(initial.cuts[1], 0.55, 0.88)];
    cuts[1] = Math.max(cuts[1], cuts[0] + 0.14);
  }
  if (Number.isFinite(initial.zoom)) zoom = clamp(initial.zoom, 0.55, 2);
  if (Number.isFinite(initial.pan?.x) && Number.isFinite(initial.pan?.y)) pan = {...initial.pan};
  let selected = opts.selectedId ?? null,
    drag = null,
    frame = 0,
    suppressClick = false;
  let width = 1000,
    height = 420;
  const shell = node('section', 'dag-view');
  shell.setAttribute('aria-label', '领域知识图谱');
  const top = node('div', 'dag-top');
  const heading = node('span', 'dag-title', '领域知识有向无环图 (DAG)');
  heading.title = heading.textContent;
  const stats = node('span', 'dag-count', items.length + ' 节点 · ' + edges.length + ' 边');
  top.append(heading, stats);
  if (graph?.status) top.append(node('span', 'dag-status', graph.status));
  const buttons = node('div', 'dag-tools'),
    group = node('div', 'dag-zoom-group');
  const minus = tool('缩小图谱', [
    'M13 13l4 4',
    'M15 8.7a6.3 6.3 0 1 1-12.6 0 6.3 6.3 0 0 1 12.6 0',
    'M6.5 8.7h4.4',
  ]);
  const plus = tool('放大图谱', [
    'M13 13l4 4',
    'M15 8.7a6.3 6.3 0 1 1-12.6 0 6.3 6.3 0 0 1 12.6 0',
    'M6.5 8.7h4.4m-2.2-2.2v4.4',
  ]);
  const indicator = node('output', 'dag-zoom', '100%');
  indicator.setAttribute('aria-label', '图谱缩放比例');
  const resetButton = tool(
    '重置图谱布局',
    ['M3.5 3.5v4h4', 'M3.8 7.5a6.5 6.5 0 1 1-.1 5.1'],
    'dag-reset',
    '重置布局',
  );
  group.append(minus, indicator, plus);
  buttons.append(group, resetButton);
  top.append(buttons);
  const scroller = node('div', 'dag-scroller'),
    work = node('div', 'dag-work'),
    headers = node('div', 'dag-lanes');
  ['已有知识', '假说 / 隐变量', '目标现象'].forEach((s, i) => {
    const lane = node('div', 'dag-lane');
    lane.append(node('span', 'dag-lane-index', '0' + (i + 1)), node('span', 'dag-lane-title', s));
    if (!i) lane.append(node('span', 'dag-lane-en', 'Prior Knowledge'));
    headers.append(lane);
  });
  const stage = svg('svg', {
    class: 'dag-stage',
    tabindex: '0',
    role: 'group',
    'aria-label': '可交互知识图，Tab 选择节点，方向键移动，回车查看详情',
  });
  const defs = svg('defs');
  for (const [key, color] of [
    ['muted', '#bfc1b5'],
    ['active', '#258177'],
  ]) {
    const marker = svg('marker', {
      id: uid + key,
      markerWidth: 6,
      markerHeight: 5,
      refX: 5.8,
      refY: 2.5,
      orient: 'auto',
      markerUnits: 'strokeWidth',
    });
    marker.append(svg('path', {d: 'M0 0L6 2.5L0 5L1.6 2.5Z', fill: color}));
    defs.append(marker);
  }
  const shading = svg('rect', {class: 'dag-grid-fill'}),
    paths = svg('g'),
    captions = svg('g'),
    nodes = svg('g');
  stage.append(defs, shading, paths, captions, nodes);
  const separators = [0, 1].map((i) => {
    const h = node('div', 'dag-divider');
    h.dataset.index = i;
    h.tabIndex = 0;
    h.setAttribute('role', 'separator');
    h.setAttribute('aria-orientation', 'vertical');
    h.setAttribute('aria-label', '调整第 ' + (i + 1) + ' 栏宽度');
    return h;
  });
  const foot = node('div', 'dag-footer');
  const hint = node(
    'span',
    'dag-hint-desktop',
    '点选节点查看依据 · 拖动画布平移 · 拖动分栏线调整宽度',
  );
  const swipe = node('span', 'dag-hint-touch', '左右滑动查看三栏 · 点选节点查看依据');
  const ratio = node('span', 'dag-ratio');
  foot.append(hint, swipe, ratio);
  work.append(headers, stage, ...separators);
  scroller.append(work);
  shell.append(top, scroller, foot);
  host.replaceChildren(shell);
  function bounds(lane) {
    return [(lane === 0 ? 0 : cuts[lane - 1]) * width, (lane === 2 ? 1 : cuts[lane]) * width];
  }
  function project(n) {
    const p = coordinates.get(n.id),
      [l, r] = bounds(n.lane);
    return {
      x: (l + r) / 2 + (p.x - 0.5) * (r - l) * zoom + pan.x,
      y: height / 2 + (p.y - 0.5) * height * zoom + pan.y,
    };
  }
  const visuals = new Map();
  for (const n of items) {
    const accent = !!n.source.accent,
      method = n.source.kind === 'method',
      radius = accent ? 12 : 8;
    const mark = svg('g', {
      class: 'dag-node' + (accent ? ' is-accent' : '') + (method ? ' is-method' : ''),
      tabindex: '0',
      role: 'button',
      'aria-label': n.label,
    });
    mark.dataset.index = n.index;
    mark.append(
      svg(
        'title',
        {},
        n.label + (typeof n.source.detail === 'string' ? ' · ' + n.source.detail : ''),
      ),
    );
    mark.append(svg('rect', {x: -32, y: -18, width: 64, height: 58, fill: 'transparent'}));
    if (accent) mark.append(svg('circle', {class: 'halo', r: radius + 4.5}));
    if (method)
      mark.append(
        svg('rect', {
          class: 'outer',
          x: -7,
          y: -7,
          width: 14,
          height: 14,
          rx: 1,
          transform: 'rotate(45)',
        }),
      );
    else mark.append(svg('circle', {class: 'outer', r: radius}));
    mark.append(svg('circle', {class: 'core', r: accent ? 5.1 : 3.7}));
    const label = svg('text', {class: 'label'});
    mark.append(label);
    nodes.append(mark);
    visuals.set(n.id, {mark, label, key: ''});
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
        const p = coordinates.get(n.id),
          [x, y] = deltas[e.key],
          step = e.shiftKey ? 0.05 : 0.0125;
        p.x = clamp(p.x + x * step, 0.035, 0.965);
        p.y = clamp(p.y + y * step, 0.04, 0.92);
        draw();
        changed();
      }
    });
  }
  if (!items.length) {
    const empty = svg('text', {class: 'dag-empty', x: '50%', y: '48%'}, '尚无领域知识节点');
    nodes.append(empty);
  }
  const connectors = edges.map((e) => {
    const path = svg('path');
    const desc = [byId.get(e.from).label, e.label, byId.get(e.to).label]
      .filter(Boolean)
      .join(' → ');
    path.append(svg('title', {}, desc));
    paths.append(path);
    let group = null,
      text = null,
      rect = null;
    if (e.label) {
      group = svg('g', {class: 'dag-edge-label', 'pointer-events': 'none'});
      rect = svg('rect');
      text = svg('text', {y: 0.3}, String(e.label));
      group.append(rect, text);
      captions.append(group);
    }
    return {e, path, group, text, rect};
  });
  function route(a, b, start, end) {
    const rr = (from) => (byId.get(from.id)?.source.accent ? 17 : 10);
    const dx = end.x - start.x,
      dy = end.y - start.y,
      dir = dx >= 0 ? 1 : -1;
    if (Math.abs(dx) < 38 && Math.abs(dy) > 30) {
      const sway = (byId.get(a.id).index % 2 ? 1 : -1) * Math.min(48, Math.abs(dy) * 0.35);
      const sy = start.y + Math.sign(dy) * (rr(a) + 3),
        ey = end.y - Math.sign(dy) * (rr(b) + 3);
      return [start.x, sy, start.x + sway, sy + dy * 0.25, end.x + sway, ey - dy * 0.22, end.x, ey];
    }
    const sx = start.x + dir * (rr(a) + 1),
      ex = end.x - dir * (rr(b) + 3),
      curve = (ex - sx) * 0.43;
    return [sx, start.y, sx + curve, start.y, ex - curve, end.y, ex, end.y];
  }
  function overlaps(a, b) {
    const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x),
      h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
    return w > 0 && h > 0 ? w * h : 0;
  }
  function draw() {
    width = stage.clientWidth || width;
    height = stage.clientHeight || height;
    stage.setAttribute('viewBox', '0 0 ' + width + ' ' + height);
    work.style.setProperty('--lane-one', cuts[0] * 100 + '%');
    work.style.setProperty('--lane-two', (cuts[1] - cuts[0]) * 100 + '%');
    separators.forEach((s, i) => {
      s.style.left = cuts[i] * 100 + '%';
      s.setAttribute('aria-valuenow', Math.round(cuts[i] * 100));
    });
    shading.setAttribute('x', cuts[0] * width);
    shading.setAttribute('width', (cuts[1] - cuts[0]) * width);
    shading.setAttribute('height', height);
    indicator.value = Math.round(zoom * 100) + '%';
    minus.disabled = zoom <= 0.55;
    plus.disabled = zoom >= 2;
    const widths = [Math.round(cuts[0] * 100), Math.round((cuts[1] - cuts[0]) * 100)];
    widths.push(100 - widths[0] - widths[1]);
    ratio.textContent = widths.map((w) => w + '%').join(' / ');
    const pos = new Map(),
      obstacles = [];
    const ink = clamp(Math.sqrt(zoom), 0.82, 1.2);
    for (const n of items) {
      const p = project(n);
      pos.set(n.id, p);
      const v = visuals.get(n.id),
        [l, r] = bounds(n.lane);
      const labelFont = width >= 1100 ? 15 : 13;
      const max = Math.max(
        5,
        Math.min(18, Math.floor(((r - l) / lanes[n.lane].size - 8) / (labelFont * ink))),
      );
      const parts = lines(n.label, max),
        k = parts.join('\n');
      if (k !== v.key) {
        v.key = k;
        v.label.replaceChildren(
          ...parts.map((s, i) => svg('tspan', {x: 0, y: (n.source.accent ? 32 : 27) + i * 17}, s)),
        );
      }
      v.mark.setAttribute('transform', 'translate(' + p.x + ' ' + p.y + ') scale(' + ink + ')');
      v.mark.classList.toggle('is-selected', n.id === selected);
      v.mark.setAttribute('aria-pressed', String(n.id === selected));
      const w =
        Math.max(
          26,
          ...parts.map((s) =>
            Array.from(s).reduce(
              (a, c) => a + (c.codePointAt(0) > 255 ? labelFont : labelFont * 0.58),
              0,
            ),
          ),
        ) * ink;
      obstacles.push({
        x: p.x - w / 2 - 2,
        y: p.y - 15 * ink,
        w: w + 4,
        h: (36 + parts.length * 17) * ink,
      });
    }
    const labelCandidates = [];
    for (const {e, path, group, text, rect} of connectors) {
      const a = byId.get(e.from),
        b = byId.get(e.to),
        c = route(a, b, pos.get(a.id), pos.get(b.id));
      const active = e.accent ?? e.type === 'inference',
        focused = e.from === selected || e.to === selected;
      path.setAttribute('d', 'M' + c[0] + ' ' + c[1] + ' C' + c.slice(2).join(' '));
      path.setAttribute(
        'class',
        'dag-edge' +
          (active ? ' is-accent' : '') +
          (e.type === 'evidence' ? ' is-evidence' : '') +
          (focused ? ' focused' : ''),
      );
      path.setAttribute(
        'marker-end',
        'url(#' + uid + (active || focused ? 'active' : 'muted') + ')',
      );
      if (group) {
        group.setAttribute('visibility', 'hidden');
        if (!active && !focused) continue;
        // Label the main evidence chain. Other relations retain the complete
        // description on their path and become eligible when a node is selected.
        const crosses = a.lane !== b.lane,
          length = Math.hypot(c[6] - c[0], c[7] - c[1]);
        const priority =
          (focused ? 100 : 0) +
          (crosses ? 36 : 0) +
          (e.type === 'evidence' ? 8 : 0) +
          (b.source.kind === 'result' ? 5 : 0) +
          Math.min(15, length / 28);
        labelCandidates.push({group, text, rect, c, priority, focused});
      }
    }
    labelCandidates.sort((a, b) => b.priority - a.priority);
    const labels = [],
      limit = selected ? 6 : Math.min(5, Math.max(3, Math.floor(width / 260)));
    for (const {group, text, rect, c, focused} of labelCandidates) {
      if (labels.length >= limit) break;
      const w = Math.min(width - 5, Math.max(24, text.getComputedTextLength() + 13)),
        h = 19;
      let best,
        score = Infinity;
      for (const t of [0.5, 0.39, 0.61, 0.29, 0.71, 0.22, 0.8]) {
        const xy = cubic(c, t);
        for (const offset of [0, -12, 12, -22, 22]) {
          const box = {
            x: clamp(xy.x - w / 2, 1, width - w - 1),
            y: clamp(xy.y - h / 2 + offset, 1, height - h - 1),
            w,
            h,
          };
          if (obstacles.some((r) => overlaps(box, r) > 0)) continue;
          if (
            labels.some(
              (r) =>
                overlaps(box, {
                  x: r.x - (focused ? 3 : 16),
                  y: r.y - 8,
                  w: r.w + (focused ? 6 : 32),
                  h: r.h + 16,
                }) > 0,
            )
          )
            continue;
          const cost = Math.abs(offset) * 0.25 + Math.abs(t - 0.5) * 12;
          if (cost < score) {
            best = box;
            score = cost;
          }
        }
      }
      if (!best) continue;
      group.setAttribute('visibility', 'visible');
      group.setAttribute(
        'transform',
        'translate(' + (best.x + w / 2) + ' ' + (best.y + h / 2) + ')',
      );
      for (const [k, v] of Object.entries({x: -w / 2, y: -h / 2, width: w, height: h}))
        rect.setAttribute(k, v);
      labels.push(best);
    }
  }
  function changed() {
    opts.onLayout?.({
      positions: [...coordinates].map(([id, p]) => ({id, ...p})),
      cuts: [...cuts],
      pan: {...pan},
      zoom,
    });
  }
  function select(n) {
    selected = n.id;
    draw();
    opts.onSelect?.(n.source);
  }
  function zoomBy(factor) {
    if (!Number.isFinite(factor) || factor <= 0) return;
    zoom = clamp(Math.round(zoom * factor * 100) / 100, 0.55, 2);
    draw();
    changed();
  }
  function reset() {
    restoreDefaults();
    cuts = [0.54, 0.78];
    pan = {x: 0, y: 0};
    zoom = 1;
    scroller.scrollLeft = 0;
    draw();
    changed();
  }
  listen(minus, 'click', () => zoomBy(1 / 1.2));
  listen(plus, 'click', () => zoomBy(1.2));
  listen(resetButton, 'click', reset);
  function setCut(index, value) {
    cuts[index] =
      index === 0
        ? clamp(value, 0.32, Math.min(0.66, cuts[1] - 0.14))
        : clamp(value, Math.max(0.55, cuts[0] + 0.14), 0.88);
  }
  separators.forEach((s, index) => {
    listen(s, 'pointerdown', (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      s.setPointerCapture(e.pointerId);
      drag = {type: 'divider', index, pointer: e.pointerId};
    });
    listen(s, 'pointermove', (e) => {
      if (drag?.type === 'divider' && drag.pointer === e.pointerId) {
        setCut(index, (e.clientX - work.getBoundingClientRect().left) / width);
        draw();
      }
    });
    listen(s, 'pointerup', (e) => {
      if (drag?.pointer === e.pointerId) {
        drag = null;
        changed();
      }
    });
    listen(s, 'pointercancel', () => {
      drag = null;
    });
    listen(s, 'keydown', (e) => {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        setCut(index, cuts[index] + (e.key === 'ArrowRight' ? 1 : -1) * 0.015);
        draw();
        changed();
      }
    });
  });
  listen(stage, 'pointerdown', (e) => {
    if (e.button !== 0) return;
    const mark = e.target.closest?.('.dag-node'),
      n = mark ? items.find((i) => i.index === Number(mark.dataset.index)) : null;
    if (n) mark.focus({preventScroll: true});
    else stage.focus({preventScroll: true});
    drag = {
      type: n ? 'node' : 'pan',
      pointer: e.pointerId,
      node: n,
      x: e.clientX,
      y: e.clientY,
      pan: {...pan},
      p: n ? {...coordinates.get(n.id)} : null,
      scroll: scroller.scrollLeft,
      moved: false,
    };
    suppressClick = false;
  });
  listen(stage, 'pointermove', (e) => {
    if (!drag || drag.pointer !== e.pointerId || drag.type === 'divider') return;
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 4) return;
    if (!drag.moved) {
      drag.moved = true;
      stage.setPointerCapture(e.pointerId);
      stage.style.cursor = 'grabbing';
      suppressClick = true;
    }
    if (drag.type === 'node') {
      const n = drag.node,
        [l, r] = bounds(n.lane);
      coordinates.set(n.id, {
        x: clamp(drag.p.x + dx / ((r - l) * zoom), 0.035, 0.965),
        y: clamp(drag.p.y + dy / (height * zoom), 0.04, 0.92),
      });
    } else if (scroller.scrollWidth > scroller.clientWidth + 1 && e.pointerType === 'touch') {
      scroller.scrollLeft = drag.scroll - dx;
      pan.y = clamp(drag.pan.y + dy, -height, height);
    } else {
      pan = {x: clamp(drag.pan.x + dx, -width, width), y: clamp(drag.pan.y + dy, -height, height)};
    }
    if (!frame)
      frame = requestAnimationFrame(() => {
        frame = 0;
        draw();
      });
  });
  function end(e) {
    if (drag?.pointer !== e.pointerId) return;
    if (drag.moved) {
      draw();
      changed();
    }
    drag = null;
    stage.style.cursor = '';
  }
  listen(stage, 'pointerup', end);
  listen(stage, 'pointercancel', end);
  listen(stage, 'keydown', (e) => {
    if (e.target !== stage) return;
    if (e.key === '+' || e.key === '=') zoomBy(1.2);
    else if (e.key === '-') zoomBy(1 / 1.2);
    else if (e.key === 'Home') reset();
    else if (e.key.startsWith('Arrow')) {
      if (e.key === 'ArrowLeft') pan.x -= 18;
      if (e.key === 'ArrowRight') pan.x += 18;
      if (e.key === 'ArrowUp') pan.y -= 18;
      if (e.key === 'ArrowDown') pan.y += 18;
      draw();
      changed();
    } else return;
    e.preventDefault();
  });
  const observer = new ResizeObserver(draw);
  observer.observe(stage);
  draw();
  return {
    reset,
    focusNode(id) {
      const item = items.find((n) => n.id === id);
      if (!item) return;
      const visual = visuals.get(item.id);
      const marker = visual?.mark || stage.querySelector('[data-index="' + item.index + '"]');
      marker?.scrollIntoView({block: 'nearest', inline: 'center'});
      marker?.focus({preventScroll: true});
      select(item);
    },
    zoomBy,
    destroy() {
      observer.disconnect();
      controller.abort();
      cancelAnimationFrame(frame);
      shell.remove();
    },
  };
}
