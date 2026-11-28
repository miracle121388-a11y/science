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
  const defaultCuts = [0.54, 0.78];
  let cuts = [...defaultCuts];
  const zooms = [0, 1, 2].map((i) => clamp(initial.zooms?.[i] ?? initial.zoom ?? 1, 0.55, 2));
  const pans = [0, 1, 2].map((i) => ({x: 0, y: 0, ...(initial.pans?.[i] || initial.pan)}));
  if (
    Array.isArray(initial.cuts) &&
    initial.cuts.length === 2 &&
    initial.cuts.every(Number.isFinite)
  ) {
    cuts = [clamp(initial.cuts[0], 0.32, 0.66), clamp(initial.cuts[1], 0.55, 0.88)];
    cuts[1] = Math.max(cuts[1], cuts[0] + 0.14);
  }
  let selected = opts.selectedId ?? null,
    drag = null,
    frame = 0,
    suppressClick = false;
  const labelGutter = 24;
  let width = 1000,
    height = 420;
  const shell = node('section', 'dag-view');
  shell.setAttribute('aria-label', '领域知识图谱');
  const top = node('div', 'dag-top');
  const title = node('span', 'dag-title', '知识网络');
  const selection = node('span', 'dag-selection');
  const resetButton = opts.resetButton || tool('重置图谱布局', [
    'M3.5 3.5v4h4', 'M3.8 7.5a6.5 6.5 0 1 1-.1 5.1',
  ], 'dag-reset');
  if (!opts.resetButton) top.append(title, selection, resetButton);
  const scroller = node('div', 'dag-scroller'),
    work = node('div', 'dag-work'),
    headers = node('div', 'dag-lanes');
  const zoneTitles = ['已有知识', '假说 / 隐变量', '目标现象'];
  zoneTitles.forEach((label, i) => {
    const lane = node('div', 'dag-lane');
    lane.append(node('span', 'dag-lane-index', `0${i + 1}`), node('span', 'dag-lane-title', label));
    headers.append(lane);
  });
  const stage = svg('svg', {
    class: 'dag-stage',
    tabindex: '0',
    role: 'group',
    'aria-label': '知识网络画布，使用滚轮或加减键缩放',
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
  const paths = svg('g');
  const captions = svg('g');
  const nodes = svg('g');
  const zones = zoneTitles.map((_, i) => {
    const id = uid + '-zone-' + i;
    const clip = svg('clipPath', {id});
    const rect = svg('rect');
    const group = svg('g', {'clip-path': 'url(#' + id + ')', 'data-zone': i});
    clip.append(rect);
    defs.append(clip);
    nodes.append(group);
    return {group, rect};
  });
  stage.append(defs, paths, captions, nodes);
  const separators = [0, 1].map((i) => {
    const h = node('div', 'dag-divider');
    h.dataset.index = i;
    h.tabIndex = 0;
    h.setAttribute('role', 'separator');
    h.setAttribute('aria-orientation', 'vertical');
    h.setAttribute('aria-label', '调整第 ' + (i + 1) + ' 栏宽度');
    return h;
  });
  work.append(headers, stage, ...separators);
  scroller.append(work);
  if (!opts.resetButton) shell.append(top);
  shell.append(scroller);
  host.replaceChildren(shell);
  function bounds(lane) {
    return [(lane === 0 ? 0 : cuts[lane - 1]) * width, (lane === 2 ? 1 : cuts[lane]) * width];
  }
  function laneAt(x) {
    return x < cuts[0] * width ? 0 : x < cuts[1] * width ? 1 : 2;
  }
  function project(n) {
    const p = coordinates.get(n.id),
      [l, r] = bounds(n.lane),
      zoom = zooms[n.lane],
      pan = pans[n.lane];
    return {
      x: (l + r) / 2 + (p.x - 0.5) * (r - l) * zoom + pan.x,
      y: (height - labelGutter) * (0.5 + (p.y - 0.5) * zoom) + pan.y,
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
    zones[n.lane].group.append(mark);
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
    zones.forEach(({rect}, lane) => {
      const [left, right] = bounds(lane);
      rect.setAttribute('x', left);
      rect.setAttribute('width', right - left);
      rect.setAttribute('height', height);
    });
    stage.dataset.graphScales = zooms.map((zoom) => zoom.toFixed(2)).join(',');
    resetButton.disabled = cuts.every((cut, i) => cut === defaultCuts[i]) &&
      zooms.every((zoom) => zoom === 1) && pans.every(({x, y}) => x === 0 && y === 0) &&
      [...coordinates].every(([id, p]) => p.x === base.get(id).x && p.y === base.get(id).y);
    const pos = new Map(),
      visible = new Set(),
      obstacles = [];
    for (const n of items) {
      const p = project(n);
      pos.set(n.id, p);
      const v = visuals.get(n.id),
        [l, r] = bounds(n.lane);
      const ink = clamp(Math.sqrt(zooms[n.lane]), 0.75, 1.5);
      if (p.x >= l && p.x <= r && p.y >= 0 && p.y <= height) visible.add(n.id);
      v.mark.setAttribute('tabindex', visible.has(n.id) ? '0' : '-1');
      const labelFont = width < 720 ? 11 : width >= 1100 ? 15 : 13;
      const labelTop = (n.source.accent ? 13 : 9) + labelFont;
      const lineHeight = labelFont + 3;
      const max = clamp(Math.floor(((r - l) / lanes[n.lane].size - 8) / (labelFont * ink)), 2, 18);
      const parts = lines(n.label, max);
      const key = [labelFont, ...parts].join('\n');
      if (key !== v.key) {
        v.key = key;
        v.label.style.fontSize = labelFont + 'px';
        v.label.replaceChildren(
          ...parts.map((s, i) => svg('tspan', {x: 0, y: labelTop + i * lineHeight}, s)),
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
        h: (19 + labelTop + (parts.length - 1) * lineHeight) * ink,
      });
    }
    const labelCandidates = [];
    for (const {e, path, group, text, rect} of connectors) {
      const a = byId.get(e.from);
      const b = byId.get(e.to);
      const shown = visible.has(a.id) && visible.has(b.id);
      path.setAttribute('visibility', shown ? 'visible' : 'hidden');
      group?.setAttribute('visibility', 'hidden');
      if (!shown) continue;
      const c = route(a, b, pos.get(a.id), pos.get(b.id));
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
      pans: pans.map((p) => ({...p})),
      zooms: [...zooms],
    });
  }
  function select(n, notify = true) {
    selected = n?.id ?? null;
    draw();
    selection.textContent = n?.label || '';
    opts.onSelection?.(n?.source ?? null);
    if (notify) opts.onSelect?.(n?.source ?? null);
  }
  function zoomBy(factor) {
    if (!Number.isFinite(factor) || factor <= 0) return;
    zooms.forEach((z, i) => { zooms[i] = clamp(Math.round(z * factor * 100) / 100, 0.55, 2); });
    draw();
    changed();
  }
  function reset() {
    restoreDefaults();
    cuts = [...defaultCuts];
    zooms.fill(1);
    pans.forEach((_, lane) => { pans[lane] = {x: 0, y: 0}; });
    scroller.scrollLeft = 0;
    draw();
    changed();
  }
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
    listen(s, 'dblclick', () => {
      cuts = [...defaultCuts];
      draw();
      changed();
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
  listen(stage, 'wheel', (e) => {
    if (!e.deltaY || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    e.preventDefault();
    const lane = laneAt(e.clientX - stage.getBoundingClientRect().left);
    const pixels = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? height : 1);
    zooms[lane] = clamp(zooms[lane] * Math.exp(-pixels * 0.002), 0.55, 2);
    if (!frame) frame = requestAnimationFrame(() => {
      frame = 0;
      draw();
      changed();
    });
  }, {passive: false});
  listen(stage, 'click', (e) => {
    if (!suppressClick && !e.target.closest('.dag-node') && selected !== null) select(null);
  });
  listen(stage, 'pointerdown', (e) => {
    if (e.button !== 0) return;
    const mark = e.target.closest?.('.dag-node'),
      n = mark ? items.find((i) => i.index === Number(mark.dataset.index)) : null;
    if (n) mark.focus({preventScroll: true});
    else stage.focus({preventScroll: true});
    const lane = n?.lane ?? laneAt(e.clientX - stage.getBoundingClientRect().left);
    drag = {
      type: n ? 'node' : 'pan',
      lane,
      pointer: e.pointerId,
      node: n,
      x: e.clientX,
      y: e.clientY,
      pan: {...pans[lane]},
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
        [l, r] = bounds(n.lane),
        zoom = zooms[n.lane];
      coordinates.set(n.id, {
        x: clamp(drag.p.x + dx / ((r - l) * zoom), 0.035, 0.965),
        y: clamp(drag.p.y + dy / ((height - labelGutter) * zoom), 0.04, 0.92),
      });
    } else if (scroller.scrollWidth > scroller.clientWidth + 1 && e.pointerType === 'touch') {
      scroller.scrollLeft = drag.scroll - dx;
      pans[drag.lane].y = clamp(drag.pan.y + dy, -height, height);
    } else {
      pans[drag.lane] = {
        x: clamp(drag.pan.x + dx, -width, width),
        y: clamp(drag.pan.y + dy, -height, height),
      };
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
      for (const pan of pans) {
        if (e.key === 'ArrowLeft') pan.x -= 18;
        if (e.key === 'ArrowRight') pan.x += 18;
        if (e.key === 'ArrowUp') pan.y -= 18;
        if (e.key === 'ArrowDown') pan.y += 18;
      }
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
    focusNode(id, notify) {
      const item = byId.get(id);
      if (!item) return;
      const {lane} = item;
      const [left, right] = bounds(lane);
      const {x, y} = project(item);
      pans[lane].x += clamp(x, left + 28, right - 28) - x;
      pans[lane].y += clamp(y, 22, height - 45) - y;
      select(item, notify);
      const {mark} = visuals.get(id);
      mark.scrollIntoView({block: 'nearest', inline: 'nearest'});
      mark.focus({preventScroll: true});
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
