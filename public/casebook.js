import {verifySymbolicState, runPrologQuery} from './prolog-engine.js';

const views = new WeakMap();
const list = (value) => (Array.isArray(value) ? value : value ? [value] : []);
function el(tag, cls, text) {
  const element = document.createElement(tag);
  if (cls) element.className = cls;
  if (text !== undefined) element.textContent = String(text);
  return element;
}
function action(text, handler, cls = '') {
  const b = el('button', 'cb-button ' + cls, text);
  b.type = 'button';
  b.onclick = handler;
  return b;
}
function loadStyle() {
  const url = new URL('./casebook.css', import.meta.url).href;
  if ([...document.querySelectorAll('link[rel="stylesheet"]')].some((link) => link.href === url))
    return;
  const link = el('link');
  link.rel = 'stylesheet';
  link.href = url;
  document.head.append(link);
}
function stateCode(s, index) {
  const id = String(s.id ?? '');
  if (/^[sn]\d+(?:[-.][a-z\d]+)*$/i.test(id)) return id.toUpperCase();
  return 'S' + index;
}
function hierarchy(states) {
  const lookup = new Map(states.map((s, i) => [String(s.id), i]));
  function parentIndex(s, i) {
    if (s.parent == null || s.parent === '') return -1;
    const p = lookup.get(String(s.parent)) ?? (Number.isInteger(s.parent) ? s.parent : -1);
    return p >= 0 && p < states.length && p !== i ? p : -1;
  }
  const parents = states.map(parentIndex),
    children = states.map(() => []);
  parents.forEach((p, i) => {
    if (p >= 0) children[p].push(i);
  });
  const order = [],
    seen = new Set();
  function visit(i, depth) {
    if (seen.has(i)) return;
    seen.add(i);
    order.push({i, depth});
    children[i].forEach((child) => visit(child, depth + 1));
  }
  parents.forEach((p, i) => {
    if (p < 0) visit(i, 0);
  });
  states.forEach((_, i) => visit(i, 0));
  return {parents, children, order};
}
// Position parents over their descendants. Keep a wide branching subtree near the middle of its siblings.
function treePositions(tree, states) {
  const weights = states.map(() => 1);
  for (const {i} of [...tree.order].reverse()) {
    const sum = tree.children[i].reduce((n, child) => n + weights[child], 0);
    weights[i] = Math.max(1, sum);
  }
  const positions = new Map();
  function pack(row) {
    const right = [],
      packed = [];
    for (const child of row) {
      const branch = subtree(child);
      let shift = 0;
      for (let d = 0; d < branch.left.length && d < right.length; d++)
        shift = Math.max(shift, right[d] + 1 - branch.left[d]);
      branch.points.forEach((p) => packed.push({...p, x: p.x + shift}));
      branch.right.forEach((x, d) => {
        right[d] = Math.max(right[d] ?? -Infinity, x + shift);
      });
    }
    return packed;
  }
  function subtree(i) {
    const children = [...tree.children[i]];
    if (children.length > 2) {
      const widest = children.reduce((a, b) => (weights[a] >= weights[b] ? a : b));
      if (weights[widest] > 1) {
        children.splice(children.indexOf(widest), 1);
        children.splice(Math.ceil(children.length / 2), 0, widest);
      }
    }
    const points = pack(children);
    const row = points.filter((p) => p.depth === 0);
    const center = row.length ? (row[0].x + row.at(-1).x) / 2 : 0;
    points.forEach((p) => {
      p.x -= center;
      p.depth++;
    });
    points.push({i, x: 0, depth: 0});
    const left = [],
      right = [];
    for (const p of points) {
      left[p.depth] = Math.min(left[p.depth] ?? Infinity, p.x);
      right[p.depth] = Math.max(right[p.depth] ?? -Infinity, p.x);
    }
    return {points, left, right};
  }
  const forest = pack(tree.order.filter(({i}) => tree.parents[i] < 0).map(({i}) => i));
  const min = Math.min(...forest.map((p) => p.x)),
    max = Math.max(...forest.map((p) => p.x));
  for (const p of forest) positions.set(p.i, {x: p.x - min + 0.5, depth: p.depth});
  let slots = max - min + 1;
  // A comparison can have a second input in addition to its stored parent.
  const lookup = new Map(states.map((s, i) => [s.id, i]));
  const comparisons = states.map((s, i) =>
    [...new Set(list(s.compared).map((id) => lookup.get(id)))].filter(
      (p) => p != null && p < i && positions.has(p) && p !== tree.parents[i],
    ),
  );
  // A comparison follows both inputs. Move its descendants down with it.
  for (const [i, other] of comparisons.entries()) {
    const point = positions.get(i), parent = positions.get(tree.parents[i]);
    if (!point || !parent) continue;
    const inputs = [parent, ...other.map(j => positions.get(j))];
    const depth = Math.max(point.depth, ...inputs.map(p => p.depth + 1));
    if (!other.length && depth === point.depth) continue;
    let x = other.length ? inputs.reduce((sum,p) => sum+p.x,0) / inputs.length : point.x;
    const occupied = [...positions].filter(([j,p]) => j !== i && p.depth === depth);
    if (occupied.some(([,p]) => Math.abs(p.x-x) < 0.95)) x = point.x;
    while (occupied.some(([,p]) => Math.abs(p.x-x) < 0.95)) x++;
    Object.assign(point,{x,depth});
    slots = Math.max(slots,x+0.5);
  }
  return {positions, slots: Math.max(1, slots), comparisons};
}

function renderBranchTree(panel, states, tree, selected, choose, memory, showGraph, walk, compact) {
  const {positions, slots, comparisons} = treePositions(tree, states);
  const current = states[selected];
  const active = new Set([selected]);
  for (const i of active) {
    if (tree.parents[i] >= 0) active.add(tree.parents[i]);
    comparisons[i].forEach((j) => active.add(j));
  }
  const layout = el('div', compact ? 'cb-tree-layout cb-tree-compact' : 'cb-tree-layout'),
    chart = el('div', 'cb-tree-chart'),
    frame = el('div', 'cb-tree-frame'),
    canvas = el('div', 'cb-tree-canvas');
  const hasScores = states.some((s) => Number.isFinite(s.q));
  const rowHeight = compact ? 85 : hasScores ? 94 : 84;
  const levels = Math.max(...[...positions.values()].map((p) => p.depth)) + 1;
  const height = levels * rowHeight + 20;
  const y = (i) => 30 + positions.get(i).depth * rowHeight;
  const x = (i) => (1000 * (0.2 + positions.get(i).x)) / (slots + 0.35);
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 1000 ' + height);
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.setAttribute('aria-hidden', 'true');
  canvas.style.height = height + 'px';
  canvas.style.minWidth = Math.max(250, (slots + 0.35) * (compact ? 59 : 118)) + 'px';
  const vertical = (v) => compact ? (100 * v / height) + '%' : v + 'px';
  if (compact) {
    canvas.style.setProperty('--tree-slots', slots + 0.35);
    canvas.style.setProperty('--tree-levels', levels);
    canvas.style.minWidth = '';
    canvas.style.height = '';
    canvas.dataset.reading = String(Boolean(memory.reading));
  }
  for (let d = 0; d < levels; d++) {
    const guide = el('div', 'cb-depth', 'D' + d);
    guide.style.top = vertical(30 + d * rowHeight);
    canvas.append(guide);
  }
  canvas.append(svg);
  function edge(from, to, compare = false) {
    const path = document.createElementNS(svg.namespaceURI, 'path');
    const ax = x(from),
      ay = y(from),
      bx = x(to),
      by = y(to),
      mid = (ay + by) / 2;
    path.setAttribute(
      'd',
      'M ' + ax + ' ' + ay + ' C ' + ax + ' ' + mid + ' ' + bx + ' ' + mid + ' ' + bx + ' ' + by,
    );
    path.setAttribute(
      'class',
      compare
        ? 'cb-comparison-edge'
        : active.has(to) && active.has(from)
          ? 'cb-active-edge'
          : 'cb-other-edge',
    );
    if (states[to].suggested) path.dataset.proposed = 'true';
    if (states[to].sourceStatus === 'pruned') path.dataset.pruned = 'true';
    path.setAttribute('vector-effect', 'non-scaling-stroke');
    path.dataset.from = states[from].id;
    path.dataset.to = states[to].id;
    svg.append(path);
  }
  for (const {i} of tree.order) {
    if (tree.parents[i] >= 0) edge(tree.parents[i], i, list(states[i].compared).includes(states[tree.parents[i]].id));
    for (const from of comparisons[i]) edge(from, i, true);
  }
  const buttons = new Map();
  for (const {i} of tree.order) {
    const s = states[i],
      code = stateCode(s, i),
      title = s.title || code;
    const b = action(
      '',
      () => {
        if (i === selected) return;
        memory.focusTree = true;
        choose?.(i);
      },
      'cb-tree-node',
    );
    b.dataset.state = s.id;
    if (tree.parents[i] === selected) b.dataset.child = 'true';
    if (walk.includes(String(s.id))) b.dataset.guide = 'true';
    if (tree.parents[i] < 0) b.dataset.root = 'true';
    if (s.suggested) b.dataset.proposed = 'true';
    if (s.sourceStatus === 'discovered') b.dataset.discovery = 'true';
    if (s.sourceStatus === 'pruned') b.dataset.pruned = 'true';
    if (active.has(i)) b.dataset.path = 'true';
    if (i === selected) b.setAttribute('aria-current', 'step');
    b.disabled = !choose;
    const caption =
      title === '明确问题与已知条件'
        ? '初始观测'
        : s.compared?.length
          ? '两种解释对照'
          : title.replace(/^检验「(.*)」$/, '$1').replace(/^子假说[：:]\s*/, '');
    b.title = code + ' · ' + (panel.classList.contains('reader-tree') ? s.treeLabel || title : title) + (Number.isFinite(s.q) ? ' · Q ' + s.q.toFixed(2) : '');
    b.setAttribute('aria-label', b.title);
    b.style.left = x(i) / 10 + '%';
    b.style.top = vertical(y(i));
    b.append(el('span', 'cb-state-dot', s.suggested ? '◇' : code));
    b.append(el('span', 'cb-state-caption', s.treeLabel || caption));
    if (s.suggested) b.append(el('span', 'cb-state-q', '待检验'));
    if (!compact && Number.isFinite(s.q)) b.append(el('span', 'cb-state-q', (compact ? '' : 'Q ') + s.q.toFixed(2)));
    canvas.append(b);
    buttons.set(i, b);
  }
  const legend = el('div', 'cb-tree-legend');
  legend.append(el('span', 'cb-key-active', '选中路径'));
  if (states.some((_, i) => !active.has(i))) legend.append(el('span', 'cb-key-other', '其他分支'));
  if (walk.length) legend.append(el('span', 'cb-key-guide', '导览主线'));
  if (comparisons.some((c) => c.length)) legend.append(el('span', 'cb-key-merge', '对照来源'));
  frame.setAttribute('aria-label', '推演状态和分支');
  frame.append(canvas);
  chart.append(frame);
  if (!compact) chart.append(legend);
  else {
    const strip = el('div', 'cb-tree-inspection');
    const state = el('div', 'cb-tree-identity');
    const headline = current.title || current.shortTitle;
    state.append(
      el('div', 'cb-tree-meta', [stateCode(current, selected), current.year, current.status].filter(Boolean).join(' · ')),
      el('div', 'cb-tree-headline', headline),
    );
    state.title = current.title || '';
    strip.append(state);
    if (Number.isFinite(current.q)) strip.append(el('span', 'cb-state-q', 'Q ' + current.q.toFixed(2)));
    const reading = action('', () => {
      memory.reading = !memory.reading;
      canvas.dataset.reading = String(memory.reading);
      setReadingLabel();
      buttons.get(selected).scrollIntoView({block: 'nearest', inline: 'center'});
    }, 'cb-reading');
    function setReadingLabel() {
      reading.textContent = memory.reading ? '还原总览' : '放大细读';
      reading.setAttribute('aria-pressed', String(Boolean(memory.reading)));
    }
    setReadingLabel();
    strip.prepend(el('span', 'cb-current-marker'));
    strip.append(reading);
    chart.append(strip);
  }
  canvas.onkeydown = (event) => {
      const entry = [...buttons].find(([, button]) => button === event.target);
      if (!entry) return;
      const i = entry[0];
      const siblings = tree.order.filter((item) => tree.parents[item.i] === tree.parents[i]);
      const at = siblings.findIndex((item) => item.i === i);
      const target = {ArrowUp: tree.parents[i], ArrowDown: tree.children[i][0],
        ArrowLeft: siblings[at - 1]?.i, ArrowRight: siblings[at + 1]?.i}[event.key];
      if (target == null || target < 0) return;
      event.preventDefault();
      buttons.get(target)?.focus();
  };
  layout.append(chart);
  panel.append(layout);
  if (!compact && !panel.classList.contains('reader-tree') && !panel.classList.contains('draft-tree')) {
    const side = el('aside', 'cb-tree-insight');
    layout.append(side);
    const code = stateCode(current, selected);
    side.append(
      el('div', 'cb-tree-kicker', '当前状态 · ' + code),
      el('h3', 'cb-tree-title', current.title || code),
    );
    if (current.compared?.length)
      side.append(el('p', 'cb-tree-origin', '对照来源：' + current.compared.join('、')));
    else if (tree.parents[selected] >= 0)
      side.append(
        el(
          'p',
          'cb-tree-origin',
          '来自上一步：' + stateCode(states[tree.parents[selected]], tree.parents[selected]),
        ),
      );
    const desc = (current.assessment || current.diagnosis || '').split('\n')[0];
    if (desc) side.append(el('p', 'cb-tree-summary', desc));
    if (Number.isFinite(current.q))
      side.append(el('p', 'cb-tree-origin', '原案例搜索评分 Q = ' + current.q.toFixed(2)));
    if (showGraph) side.append(action('查看这一步的知识图', showGraph, 'cb-inspect-state'));
  }
  frame.scrollLeft = memory.treeLeft || 0;
  frame.scrollTop = memory.treeTop || 0;
  const selectedButton = buttons.get(selected);
  if (memory.treeSelection !== selected || memory.focusTree) {
    const left = selectedButton.offsetLeft,
      top = selectedButton.offsetTop;
    if (left < frame.scrollLeft + 48 || left > frame.scrollLeft + frame.clientWidth - 48)
      frame.scrollLeft = left - frame.clientWidth / 2;
    if (top < frame.scrollTop + 18 || top > frame.scrollTop + frame.clientHeight - 48)
      frame.scrollTop = top - frame.clientHeight / 2;
    if (memory.focusTree) selectedButton.focus({preventScroll: true});
    memory.focusTree = false;
    memory.treeSelection = selected;
  }
  frame.onscroll = () => {
    memory.treeLeft = frame.scrollLeft;
    memory.treeTop = frame.scrollTop;
  };
}

const signature = (values) => JSON.stringify(values.map((v) => v ?? null));
function groupDiff(current, prior, key, content, name) {
  const before = new Map(prior.map((n) => [key(n), n])),
    after = new Map(current.map((n) => [key(n), n]));
  const added = [],
    removed = [],
    updated = [];
  for (const [id, n] of after) {
    if (!before.has(id)) added.push(name(n));
    else if (content(before.get(id)) !== content(n)) updated.push(name(n));
  }
  for (const [id, n] of before) if (!after.has(id)) removed.push(name(n));
  return {added, removed, updated};
}
function diffs(s, p) {
  const graph = s.graph || {},
    before = p?.graph || {};
  const names = new Map([...list(before.nodes), ...list(graph.nodes)].map((n) => [n.id, n.label]));
  if (
    p &&
    s.changes &&
    ['predicates', 'nodes', 'edges'].every((type) => Array.isArray(s.changes[type]?.added))
  ) {
    const edgeNames = new Map(
      [...list(before.edges), ...list(graph.edges)].map((e) => [
        e.id,
        (names.get(e.from) || e.from) + ' → ' + (names.get(e.to) || e.to),
      ]),
    );
    const predicates = new Map(
      [...list(p.predicates), ...list(s.predicates)].map((t) => [t.id, t.label || t.id]),
    );
    return [
      ['节点', 'nodes', names],
      ['关系', 'edges', edgeNames],
      ['谓词', 'predicates', predicates],
    ].map(([title, key, labels]) => {
      const change = s.changes[key],
        lookup = (ids) => list(ids).map((id) => labels.get(id) || id);
      return [
        title,
        {
          added: lookup(change.added),
          removed: lookup(change.removed),
          updated: lookup(change.modified),
        },
      ];
    });
  }
  return [
    [
      '节点',
      groupDiff(
        list(graph.nodes),
        list(before.nodes),
        (n) => n.id,
        (n) => signature([n.label, n.lane, n.kind, n.detail, n.formula, n.sourceUrl]),
        (n) => n.label || n.id,
      ),
    ],
    [
      '关系',
      groupDiff(
        list(graph.edges),
        list(before.edges),
        (e) => signature([e.from, e.to]),
        (e) => signature([e.type, e.label]),
        (e) => (names.get(e.from) || e.from) + ' → ' + (names.get(e.to) || e.to),
      ),
    ],
    [
      '谓词',
      groupDiff(
        list(s.predicates),
        list(p?.predicates),
        (t) => t.id,
        (t) => signature([t.kind, t.code, t.label, t.nodeId]),
        (t) => t.label || t.id,
      ),
    ],
  ];
}
function statement(parent, title, text) {
  if (!text) return;
  parent.append(el('h4', 'cb-label', title));
  for (const item of list(text)) if (item) parent.append(el('p', 'cb-copy', item));
}
function sourceLink(url, title) {
  try {
    const u = new URL(url);
    if (!['https:', 'http:'].includes(u.protocol) || u.username || u.password) return null;
    const a = el('a', 'cb-source', title || '查看原案例');
    a.href = u.href;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    return a;
  } catch {
    return null;
  }
}

const PROLOG_QUERY_PRESETS = [
  {
    label: '冲突检测',
    query: 'integrity_conflict(ConflictType, Detail).',
  },
  {
    label: '解释路径',
    query: '(explains_anomaly(Target, By) ; explained_phenomenon(Target, By)).',
  },
  {
    label: '可观测预言',
    query: 'testable_prediction(Body, Lon, Tol, Mag, Disk).',
  },
  {
    label: '异常观测',
    query: 'observed_anomaly(Target, Dev, Epoch, Why).',
  },
  {
    label: '实证闭环',
    query: 'empirically_verified(Body, Match).',
  },
];

function summarizeVerification(res) {
  if (!res) {
    return {
      tone: 'loading',
      text: 'Prolog 加载中',
      detail: 'Scryer Prolog WASM · 正在加载推理核…',
      proof: '',
    };
  }
  if (!res.ok) {
    return {
      tone: 'error',
      text: '! 语法异常',
      detail: 'Scryer Prolog WASM · 语法或求值异常',
      proof: res.error ? 'Error: ' + res.error : '',
    };
  }
  if (res.conflicts.length > 0) {
    const c = res.conflicts[0];
    return {
      tone: 'conflict',
      text: `✕ 冲突 (${res.conflicts.length})`,
      detail: `Scryer Prolog WASM · 检测到 ${res.conflicts.length} 处逻辑冲突 (${res.clauseCount} 子句)`,
      proof: `⊢ integrity_conflict(${c.conflictType}, ${c.detail})`,
    };
  }
  if (res.verified.length > 0) {
    const v = res.verified[0];
    return {
      tone: 'verified',
      text: '✓ 实证闭环',
      detail: `Scryer Prolog WASM · 实证闭环已证 (${res.clauseCount} 子句)`,
      proof: `⊢ empirically_verified(${v.body}, ${v.match})`,
    };
  }
  if (res.predictions.length > 0) {
    const p = res.predictions[0];
    return {
      tone: 'prediction',
      text: '✓ 预言已证',
      detail: `Scryer Prolog WASM · 可证伪预言已证 (${res.clauseCount} 子句)`,
      proof: `⊢ testable_prediction(${p.body}, ${p.lon}, ${p.tol}, ${p.mag}, ${p.disk})`,
    };
  }
  if (res.explanations.length > 0) {
    const e = res.explanations[0];
    return {
      tone: 'explained',
      text: '✓ 路径已证',
      detail: `Scryer Prolog WASM · 解释路径已证 (${res.clauseCount} 子句)`,
      proof: `⊢ explains_anomaly(${e.target}, ${e.by})`,
    };
  }
  return {
    tone: 'ok',
    text: '✓ 已校验',
    detail: `Scryer Prolog WASM · 校验通过 (${res.clauseCount} 子句)`,
    proof: '',
  };
}

function renderPrologQueryOutput(host, result) {
  host.replaceChildren();
  if (!result) {
    host.append(
      el(
        'div',
        'cb-prolog-hint',
        '选择上方快捷预设或输入任意 ISO Prolog 查询目标，由浏览器内 Scryer Prolog WASM 实时求值。',
      ),
    );
    return;
  }
  if (result.loading) {
    host.append(el('div', 'cb-prolog-res-status', '正在执行 Scryer Prolog WASM 推理…'));
    return;
  }
  if (!result.ok) {
    const errEl = el('div', 'cb-prolog-res-status', '查询异常：' + (result.error || '未知错误'));
    errEl.dataset.status = 'error';
    host.append(errEl);
    return;
  }
  const timeText = Number.isFinite(result.elapsedMs) ? `${result.elapsedMs.toFixed(1)} ms` : '';
  if (!result.solutions.length) {
    const emptyEl = el(
      'div',
      'cb-prolog-res-status',
      `false. · 当前符号库无匹配解${timeText ? ' (' + timeText + ')' : ''}`,
    );
    emptyEl.dataset.status = 'false';
    host.append(emptyEl);
    return;
  }
  const hasVars = result.solutions.some((sol) => Object.keys(sol).length > 0);
  if (!hasVars) {
    const trueEl = el(
      'div',
      'cb-prolog-res-status',
      `true. · 命题已证${timeText ? ' (' + timeText + ')' : ''}`,
    );
    trueEl.dataset.status = 'true';
    host.append(trueEl);
    return;
  }
  const headerEl = el(
    'div',
    'cb-prolog-res-status',
    `true · 求得 ${result.solutions.length} 组变量绑定${result.deterministic ? ' (确定性解)' : ''}${
      timeText ? ' · ' + timeText : ''
    }`,
  );
  headerEl.dataset.status = 'true';
  const listEl = el('ol', 'cb-prolog-bindings');
  for (const sol of result.solutions) {
    const item = el('li', 'cb-prolog-binding-row');
    for (const [varName, val] of Object.entries(sol)) {
      const pair = el('span', 'cb-prolog-kv');
      pair.append(
        el('span', 'cb-prolog-var', varName),
        el('span', 'cb-prolog-eq', '='),
        el('code', 'cb-prolog-val', val),
      );
      item.append(pair);
    }
    listEl.append(item);
  }
  host.append(headerEl, listEl);
}

function mountPrologVerifier(container, all, stateLabel, memory, leadingSlot = null) {
  if (!all.length) return;
  if (!memory.prologVerifyCache) memory.prologVerifyCache = new Map();
  const stateSig = signature(all.map((p) => p.code));
  const stateChanged = memory.prologStateSig !== stateSig;
  if (stateChanged) {
    memory.prologStateSig = stateSig;
    if (!memory.prologDrawerOpen) memory.prologQueryResult = null;
  }

  const shell = el('div', leadingSlot ? 'cb-prolog-shell cb-prolog-unified' : 'cb-prolog-shell');
  const bar = el('div', 'cb-prolog-bar');
  const statusGroup = el('div', 'cb-prolog-status');
  const badge = el('span', 'cb-prolog-badge');
  const timing = el('span', 'cb-prolog-ms');
  statusGroup.append(badge, timing);

  const actions = el('div', 'cb-prolog-actions');
  const drawer = el('div', 'cb-prolog-drawer');
  drawer.hidden = !memory.prologDrawerOpen;

  const toggleBtn = action(
    '?- 查询',
    () => {
      memory.prologDrawerOpen = !memory.prologDrawerOpen;
      drawer.hidden = !memory.prologDrawerOpen;
      toggleBtn.setAttribute('aria-expanded', String(memory.prologDrawerOpen));
      if (memory.prologDrawerOpen) {
        queryInput.focus();
      }
    },
    'cb-prolog-toggle',
  );
  toggleBtn.setAttribute('aria-expanded', String(!!memory.prologDrawerOpen));
  toggleBtn.setAttribute('aria-label', `对状态 ${stateLabel} 执行 Prolog 交互查询`);
  toggleBtn.title = `对状态 ${stateLabel} 执行实时 ISO Prolog 查询`;
  actions.append(statusGroup, toggleBtn);
  if (leadingSlot) bar.append(leadingSlot, actions);
  else bar.append(statusGroup, toggleBtn);

  const proofLine = el('div', 'cb-prolog-proof');
  proofLine.hidden = true;

  const presetsRow = el('div', 'cb-prolog-presets');
  const outputHost = el('div', 'cb-prolog-results');

  const form = el('form', 'cb-prolog-form');
  const promptMark = el('span', 'cb-prolog-prompt', '?-');
  promptMark.setAttribute('aria-hidden', 'true');
  const queryInput = el('input', 'cb-prolog-input');
  queryInput.type = 'text';
  queryInput.spellcheck = false;
  queryInput.autocomplete = 'off';
  queryInput.placeholder = 'observed_anomaly(Target, Dev, Epoch, Why).';
  queryInput.setAttribute('aria-label', 'ISO Prolog 查询语句');
  queryInput.value = memory.prologQueryText || 'observed_anomaly(Target, Dev, Epoch, Why).';
  const runBtn = el('button', 'cb-button cb-prolog-submit', '执行');
  runBtn.type = 'submit';
  form.append(promptMark, queryInput, runBtn);

  let queryToken = 0;
  async function executeInteractiveQuery(qText) {
    const clean = String(qText || '').trim();
    if (!clean) return;
    memory.prologQueryText = clean;
    queryInput.value = clean;
    const token = ++queryToken;
    runBtn.disabled = true;
    renderPrologQueryOutput(outputHost, {loading: true});
    const res = await runPrologQuery(all, clean);
    if (token !== queryToken || !shell.isConnected) return;
    runBtn.disabled = false;
    memory.prologQueryResult = res;
    renderPrologQueryOutput(outputHost, res);
  }

  for (const preset of PROLOG_QUERY_PRESETS) {
    const pill = action(
      preset.label,
      () => {
        executeInteractiveQuery(preset.query);
      },
      'cb-prolog-pill',
    );
    pill.title = '?- ' + preset.query;
    presetsRow.append(pill);
  }

  form.onsubmit = (e) => {
    e.preventDefault();
    executeInteractiveQuery(queryInput.value);
  };

  drawer.append(presetsRow, form, outputHost);
  shell.append(bar, proofLine, drawer);
  container.append(shell);

  function applyVerificationUI(res) {
    const info = summarizeVerification(res);
    shell.dataset.tone = info.tone;
    badge.textContent = info.text;
    const msStr = res && Number.isFinite(res.elapsedMs) ? `${Math.round(res.elapsedMs)}ms` : '';
    timing.textContent = msStr;
    statusGroup.title = info.detail + (msStr ? ` · ${msStr}` : '');
    if (info.proof) {
      proofLine.textContent = info.proof;
      proofLine.title = info.proof;
      proofLine.hidden = false;
    } else {
      proofLine.textContent = '';
      proofLine.title = '';
      proofLine.hidden = true;
    }
  }

  const cached = memory.prologVerifyCache.get(stateSig);
  if (cached) {
    applyVerificationUI(cached);
  } else {
    applyVerificationUI(null);
    verifySymbolicState(all).then((res) => {
      memory.prologVerifyCache.set(stateSig, res);
      if (!shell.isConnected || memory.prologStateSig !== stateSig) return;
      applyVerificationUI(res);
    });
  }

  if (stateChanged && memory.prologDrawerOpen && memory.prologQueryText) {
    executeInteractiveQuery(memory.prologQueryText);
  } else {
    renderPrologQueryOutput(outputHost, memory.prologQueryResult || null);
  }
}

export function mountCasebook(host, options) {
  const {
    states = [],
    onSelectState,
    onBranch,
    onFocusNode,
    sourceUrl,
    sourceTitle,
    isReference,
    assessmentHost,
  } = options || {};
  const last = views.get(host);
  last?.teardown();
  if (!states.length) {
    host.replaceChildren();
    return {destroy() {}};
  }
  loadStyle();
  const index = Math.max(
    0,
    Math.min(states.length - 1, Number.isInteger(options.index) ? options.index : 0),
  );
  const current = states[index],
    code = stateCode(current, index),
    tree = hierarchy(states);
  const parent = tree.parents[index] >= 0 ? states[tree.parents[index]] : null;
  const key = String(states[0].id) + '|' + (sourceUrl || '') + '|' + String(states[0].title || '');
  const memory = options.memory || (last?.key === key ? last.memory : {});
  if (!('panel' in memory))
    Object.assign(memory, {panel: 'history', filter: 'all', changes: false});
  const wrapper = el('section', 'casebook'),
    bar = el('div', 'cb-bar'),
    detail = el('div', 'cb-detail');
  wrapper.setAttribute('aria-label', '研究推演历程');
  wrapper.classList.toggle('cb-embedded', !!assessmentHost);
  const panelId = 'cb-' + crypto.randomUUID();
  detail.id = panelId;
  detail.hidden = true;
  const modes = new Map(),
    anchor = el('div', 'cb-left'),
    tools = el('div', 'cb-tools');
  function modeButton(type, label, cls) {
    const b = action(
      label,
      () => {
        if (assessmentHost && memory.panel === type) return;
        memory.panel = memory.panel === type ? null : type;
        render();
      },
      cls,
    );
    b.setAttribute('aria-controls', panelId);
    if (assessmentHost) {
      b.setAttribute('role', 'tab');
      b.id = panelId + '-' + type;
    }
    modes.set(type, b);
    return b;
  }
  const timeline = modeButton('history', '推演树', 'cb-tree-toggle');
  const nav = el('div', 'cb-version-nav');
  const prev = action(
    '‹',
    () => {
      if (tree.parents[index] >= 0) onSelectState?.(tree.parents[index]);
    },
    'cb-step',
  );
  prev.title = prev.ariaLabel = '上一步 · 父状态';
  prev.disabled = tree.parents[index] < 0 || !onSelectState;
  const walk = list(options.walkthroughPath).map(String);
  const pathIndex = walk.indexOf(String(current.id));
  const plannedChild =
    pathIndex >= 0 && pathIndex + 1 < walk.length
      ? tree.children[index].find((i) => String(states[i].id) === walk[pathIndex + 1])
      : undefined;
  const next = action(
    '›',
    () => {
      const branch = tree.children[index];
      if (plannedChild !== undefined) onSelectState?.(plannedChild);
      else if (branch.length === 1) onSelectState?.(branch[0]);
      else {
        memory.panel = 'history';
        render();
        detail.querySelector('[data-child="true"]')?.focus();
      }
    },
    'cb-step',
  );
  next.title = next.ariaLabel =
    plannedChild !== undefined
      ? '下一步 · ' +
        stateCode(states[plannedChild], plannedChild) +
        ' ' +
        states[plannedChild].title
      : tree.children[index].length > 1
        ? '下一步 · 选择子分支'
        : '下一步 · 子状态';
  next.disabled = !tree.children[index].length || !onSelectState;
  const select = el('select', 'cb-version');
  select.setAttribute('aria-label', '选择推演状态');
  for (const {i} of tree.order) {
    const s = states[i],
      o = el('option', '', stateCode(s, i) + ' · ' + (s.title || '未命名状态'));
    o.value = String(i);
    select.append(o);
  }
  select.value = String(index);
  select.disabled = !onSelectState;
  select.onchange = () => onSelectState?.(Number(select.value));
  select.title = code + ' · ' + current.title;
  nav.append(prev, select, next);
  const logic = modeButton('logic', assessmentHost ? '符号知识库' : '逻辑知识库', 'cb-fold');
  if (!assessmentHost && current.predicates?.length) logic.append(el('span', 'cb-counter', current.predicates.length));
  let barMeta = null;
  if (assessmentHost) {
    anchor.setAttribute('role', 'tablist');
    anchor.setAttribute('aria-label', '研究推演视图');
    anchor.append(timeline, logic);
    anchor.onkeydown = (e) => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
      e.preventDefault();
      const nextTab = e.key === 'Home' ? timeline : e.key === 'End' ? logic :
        e.target === logic ? timeline : logic;
      nextTab.click();
      nextTab.focus();
    };
    detail.setAttribute('role', 'tabpanel');
    const predCount = list(current.predicates).length;
    barMeta = el('span', 'cb-bar-meta', `${code} · ${predCount}`);
    barMeta.title = `状态 ${code} · 共 ${predCount} 条符号谓词`;
    tools.append(barMeta);
  } else {
    anchor.append(timeline, nav);
    tools.append(modeButton('assessment', '推演评估', 'cb-fold'), logic);
  }
  if (onBranch) {
    const branch = action(assessmentHost ? '' : '新建分支', () => onBranch(index), 'cb-branch');
    branch.title = branch.ariaLabel = '新建分支';
    tools.append(branch);
  }
  bar.append(anchor, tools);
  wrapper.append(bar, detail);
  host.replaceChildren(wrapper);

  function historyPanel() {
    const visible = options.treeStates || states;
    const choose = onSelectState && (i => i < states.length ? onSelectState(i) : options.onProposed?.(visible[i]));
    renderBranchTree(
      detail,
      visible,
      visible === states ? tree : hierarchy(visible),
      index,
      choose,
      memory,
      options.onShowGraph,
      walk,
      !!assessmentHost,
    );
  }
  function assessmentPanel() {
    const columns = el('div', 'cb-columns'),
      main = el('div', 'cb-main'),
      side = el('div', 'cb-side');
    if (isReference)
      main.append(
        el(
          'p',
          'cb-reference',
          options.sourceNote ||
            '原案例中的闭环表示该组前提已形成解释路径。科学发现的历史记录与因果机制的独立验证需分别查证。',
        ),
      );
    statement(
      main,
      isReference ? '原案例评估' : '当前评估',
      current.assessment || '此状态尚未填写评估。',
    );
    statement(main, isReference ? '原案例诊断' : '诊断', current.diagnosis);
    if (
      current.rationale ||
      current.nextAction ||
      Number.isFinite(current.q) ||
      Number.isFinite(current.visits)
    ) {
      const d = el('details', 'cb-native-details');
      d.append(el('summary', '', '查看评估依据与下一步'));
      statement(d, '推演依据', current.rationale);
      statement(d, isReference ? '原案例的后续动作' : '后续动作', current.nextAction);
      if (Number.isFinite(current.q) || Number.isFinite(current.visits))
        statement(
          d,
          isReference ? '原案例搜索记录' : '搜索记录',
          [
            Number.isFinite(current.q) ? 'Q = ' + current.q : '',
            Number.isFinite(current.visits) ? 'N = ' + current.visits : '',
          ]
            .filter(Boolean)
            .join('，'),
        );
      main.append(d);
    }
    statement(
      side,
      parent ? '相对 ' + stateCode(parent, tree.parents[index]) + ' 的变化' : '初始状态',
      current.delta,
    );
    const build = current.build;
    if (build && Object.values(build).some(Boolean)) {
      const d = el('details', 'cb-native-details');
      d.append(el('summary', '', '建模条件'));
      for (const [key, title] of Object.entries({
        question: '研究问题',
        known: '已有知识',
        hypothesis: '候选假说',
        criterion: '验收条件',
      }))
        statement(d, title, build[key]);
      main.append(d);
    }
    const changes = diffs(current, parent);
    if (parent) {
      const d = el('details', 'cb-native-details');
      const total = changes.reduce(
        (n, [, part]) => n + part.added.length + part.removed.length + part.updated.length,
        0,
      );
      d.append(el('summary', '', '版本差异 · ' + total + ' 处'));
      for (const [category, group] of changes)
        for (const [type, label] of [
          ['added', '新增'],
          ['updated', '修改'],
          ['removed', '移除'],
        ]) {
          if (group[type].length)
            statement(d, label + category + ' · ' + group[type].length, group[type].join('、'));
        }
      if (!total) d.append(el('p', 'cb-copy', '图谱与谓词内容一致。'));
      side.append(d);
    }
    const link = sourceLink(sourceUrl, sourceTitle);
    if (link) main.append(link);
    const science = sourceLink(options.scienceSourceUrl, '查看科学依据');
    if (science) main.append(science);
    columns.append(main);
    if (side.childElementCount) columns.append(side);
    (assessmentHost || detail).append(columns);
  }
  function logicPanel() {
    const activeNode = memory.activeNode;
    const all = list(current.predicates),
      prior = new Map(list(parent?.predicates).map((p) => [p.id, p]));
    const sourceChanges = current.changes?.predicates;
    const marked = sourceChanges
      ? new Set([...list(sourceChanges.added), ...list(sourceChanges.modified)])
      : null;
    const changed = (p) =>
      marked
        ? marked.has(p.id)
        : p.changed === true ||
          (parent &&
            (!prior.has(p.id) ||
              signature([p.code, p.kind, p.nodeId]) !==
                signature([prior.get(p.id).code, prior.get(p.id).kind, prior.get(p.id).nodeId])));
    const top = el('div', 'cb-pred-tools'),
      filters = el('div', 'cb-filters');
    filters.setAttribute('role', 'group');
    filters.setAttribute('aria-label', '谓词类型');
    const types = new Map([
      ['all', '全部'], ['fact', '事实'], ['rule', '规则'],
      ['observation', '观测'], ['hypothesis', '假说'],
    ]);
    const available = new Set(all.map((p) => p.kind));
    available.add('all');
    if (!assessmentHost) for (const id of ['fact', 'rule']) available.add(id);
    if (!available.has(memory.filter)) memory.filter = 'all';
    for (const [id, title] of types) {
      if (!available.has(id)) continue;
      const b = action(title, () => {
        memory.filter = id;
        render();
        detail.querySelector('.cb-filter[aria-pressed="true"]')?.focus();
      }, 'cb-filter');
      b.setAttribute('aria-pressed', String(id === memory.filter));
      filters.append(b);
    }
    if (assessmentHost) {
      const count = all.filter(changed).length;
      if (count || memory.changes) {
        const changes = action('变更', () => {
          memory.changes = !memory.changes;
          render();
          detail.querySelector('.cb-filter-changes')?.focus();
        }, 'cb-filter cb-filter-changes');
        changes.setAttribute('aria-pressed', String(memory.changes));
        changes.title = `${count} 条变更`;
        filters.append(changes);
      }
      if (all.length) {
        mountPrologVerifier(detail, all, code, memory, filters);
      } else {
        top.append(filters);
        detail.append(top);
      }
    } else {
      const toggle = el('label', 'cb-check'), check = el('input');
      check.type = 'checkbox';
      check.checked = memory.changes;
      check.onchange = () => {
        memory.changes = check.checked;
        render();
        detail.querySelector('input')?.focus();
      };
      toggle.append(check, document.createTextNode('仅看本次变更'));
      top.append(filters, toggle);
      detail.append(top);
      mountPrologVerifier(detail, all, code, memory);
    }
    const relates = (p) => (p.nodeIds || [p.nodeId]).includes(activeNode?.id);
    if (activeNode && (!assessmentHost || !all.some(relates))) {
      const selected = el('div', 'cb-symbol-selection');
      selected.append(
        el('strong', '', activeNode.label),
        action('查看节点详情', () => memory.inspectNode(activeNode)),
      );
      if (!all.some(relates))
        selected.append(el('p', '', '当前状态没有与此节点关联的符号条目。'));
      detail.append(selected);
    }
    const rows = el('ul', 'cb-predicates'),
      validNodes = new Set(list(current.graph?.nodes).map((n) => n.id));
    for (const p of all) {
      if ((memory.filter !== 'all' && p.kind !== memory.filter) || (memory.changes && !changed(p)))
        continue;
      const row = el('li', 'cb-predicate');
      const meta = el('div', 'cb-pred-meta');
      meta.append(
        el('span', 'cb-pred-title', p.label || p.id),
        el('span', 'cb-kind', types.get(p.kind) || '事实'),
      );
      if (changed(p)) meta.append(el('span', 'cb-changed', assessmentHost ? '变更' : '本次变更'));
      if (relates(p)) row.classList.add('cb-associated');
      const value = el('code', 'cb-pred-code', p.code || '');
      const linked = onFocusNode && validNodes.has(p.nodeId);
      if (assessmentHost) {
        const line = linked
          ? action('', () => onFocusNode(relates(p) ? activeNode.id : p.nodeId), 'cb-pred-line')
          : el('div', 'cb-pred-line');
        if (linked) line.title = '定位图谱节点';
        const serial = el('span', 'cb-pred-number', String(rows.childElementCount + 1).padStart(2, '0'));
        serial.setAttribute('aria-hidden', 'true');
        const body = el('div', 'cb-pred-body');
        body.append(value, meta);
        line.append(serial, body);
        row.append(line);
        if (relates(p) && !rows.querySelector('.cb-associated') && memory.inspectNode)
          row.append(action('节点详情', () => memory.inspectNode(activeNode), 'cb-locate'));
      } else {
        row.append(meta, value);
        if (linked) row.append(action('定位节点', () => onFocusNode(p.nodeId), 'cb-locate'));
      }
      rows.append(row);
    }
    if (!rows.childElementCount)
      rows.append(
        el('li', 'cb-empty', all.length ? '当前筛选没有匹配谓词。' : '此状态尚未录入逻辑谓词。'),
      );
    detail.append(rows);
    const match = rows.querySelector('.cb-associated');
    if (match) rows.scrollTop = match.offsetTop - rows.offsetTop;
  }
  function render() {
    for (const [type, b] of modes) {
      const selected = type === memory.panel;
      b.setAttribute(assessmentHost ? 'aria-selected' : 'aria-expanded', String(selected));
      if (assessmentHost) {
        b.tabIndex = selected ? 0 : -1;
        if (selected) detail.setAttribute('aria-labelledby', b.id);
      }
    }
    nav.hidden = !!assessmentHost && memory.panel !== 'history';
    if (barMeta) barMeta.hidden = memory.panel !== 'logic';
    detail.replaceChildren();
    detail.hidden = !memory.panel;
    if (memory.panel === 'history') historyPanel();
    if (memory.panel === 'assessment') assessmentPanel();
    if (memory.panel === 'logic') logicPanel();
  }
  if (assessmentHost) assessmentPanel();
  render();
  const teardown = () => wrapper.remove();
  const state = {teardown, memory, key};
  views.set(host, state);
  return {
    showLogic() {
      memory.panel = 'logic';
      render();
    },
    revealNode(node, inspect) {
      memory.activeNode = node;
      memory.inspectNode = inspect;
      if (node) Object.assign(memory, {panel: 'logic', filter: 'all', changes: false});
      render();
    },
    destroy() {
      if (views.get(host) === state) views.delete(host);
      teardown();
    },
  };
}

export function renderSharedTree(panel, states, selected, choose, memory) {
  panel.replaceChildren();
  panel.classList.add('casebook');
  loadStyle();
  renderBranchTree(panel, states, hierarchy(states), selected, choose, memory, null, [], false);
}
