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
  if (/^s\d+(?:[-.][a-z\d]+)*$/i.test(id)) return id.toUpperCase();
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

export function mountCasebook(host, options) {
  const {
    states = [],
    onSelectState,
    onBranch,
    onFocusNode,
    sourceUrl,
    sourceTitle,
    isReference,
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
  const memory = last?.key === key ? last.memory : {panel: null, filter: 'all', changes: false};
  const wrapper = el('section', 'casebook'),
    bar = el('div', 'cb-bar'),
    detail = el('div', 'cb-detail');
  wrapper.setAttribute('aria-label', '研究推演历程');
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
        memory.panel = memory.panel === type ? null : type;
        render();
      },
      cls,
    );
    b.setAttribute('aria-controls', panelId);
    modes.set(type, b);
    return b;
  }
  const timeline = modeButton('history', '推演历程', 'cb-tree-toggle');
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
  anchor.append(timeline, nav);
  const assessment = modeButton('assessment', '推演评估', 'cb-fold'),
    logic = modeButton('logic', '逻辑知识库', 'cb-fold');
  if (current.predicates?.length) logic.append(el('span', 'cb-counter', current.predicates.length));
  tools.append(assessment, logic);
  if (onBranch) tools.append(action('新建分支', () => onBranch(index), 'cb-branch'));
  bar.append(anchor, tools);
  wrapper.append(bar, detail);
  host.replaceChildren(wrapper);

  function historyPanel() {
    const treeList = el('ol', 'cb-history');
    treeList.setAttribute('aria-label', '推演状态和分支');
    for (const {i, depth} of tree.order) {
      const s = states[i],
        item = el('li', 'cb-row'),
        row = action('', () => onSelectState?.(i), 'cb-version-item');
      row.disabled = !onSelectState;
      row.style.setProperty('--cb-depth', Math.min(depth, 6));
      if (i === index) row.setAttribute('aria-current', 'step');
      if (tree.parents[i] === index) row.dataset.child = 'true';
      row.append(
        el('span', 'cb-rail-dot'),
        el('span', 'cb-code', stateCode(s, i)),
        el('span', 'cb-row-title', s.title || '未命名状态'),
      );
      if (tree.parents[i] >= 0)
        row.append(
          el('span', 'cb-parent', '源于 ' + stateCode(states[tree.parents[i]], tree.parents[i])),
        );
      if (walk.includes(String(s.id))) row.append(el('span', 'cb-path', '导览路径'));
      if (tree.children[i].length > 1)
        row.append(el('span', 'cb-branch-count', tree.children[i].length + ' 个子分支'));
      item.append(row);
      treeList.append(item);
    }
    detail.append(treeList);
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
    detail.append(columns);
  }
  function logicPanel() {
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
    for (const [id, title] of [
      ['all', '全部'],
      ['fact', '事实'],
      ['rule', '规则'],
    ]) {
      const b = action(
        title,
        () => {
          memory.filter = id;
          render();
          detail.querySelector('[aria-pressed="true"]')?.focus();
        },
        'cb-filter',
      );
      b.setAttribute('aria-pressed', String(id === memory.filter));
      filters.append(b);
    }
    const toggle = el('label', 'cb-check'),
      check = el('input');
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
    const rows = el('ul', 'cb-predicates'),
      validNodes = new Set(list(current.graph?.nodes).map((n) => n.id));
    for (const p of all) {
      if ((memory.filter !== 'all' && p.kind !== memory.filter) || (memory.changes && !changed(p)))
        continue;
      const row = el('li', 'cb-predicate'),
        meta = el('div', 'cb-pred-meta');
      meta.append(
        el('span', 'cb-kind', p.kind === 'rule' ? '规则' : '事实'),
        el('span', 'cb-pred-title', p.label || p.id),
      );
      if (changed(p)) meta.append(el('span', 'cb-changed', '本次变更'));
      row.append(meta, el('code', 'cb-pred-code', p.code || ''));
      if (onFocusNode && validNodes.has(p.nodeId))
        row.append(action('定位节点', () => onFocusNode(p.nodeId), 'cb-locate'));
      rows.append(row);
    }
    if (!rows.childElementCount)
      rows.append(
        el('li', 'cb-empty', all.length ? '当前筛选没有匹配谓词。' : '此状态尚未录入逻辑谓词。'),
      );
    detail.append(rows);
  }
  function render() {
    for (const [type, b] of modes) b.setAttribute('aria-expanded', String(type === memory.panel));
    detail.replaceChildren();
    detail.hidden = !memory.panel;
    if (memory.panel === 'history') historyPanel();
    if (memory.panel === 'assessment') assessmentPanel();
    if (memory.panel === 'logic') logicPanel();
  }
  render();
  const teardown = () => wrapper.remove();
  const state = {teardown, memory, key};
  views.set(host, state);
  return {
    destroy() {
      if (views.get(host) === state) views.delete(host);
      teardown();
    },
  };
}
