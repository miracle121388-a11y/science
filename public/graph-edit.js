import {el, button, dialog, download, notify} from './ui.js';
export function validateDiagram(g) {
  if (
    !g ||
    !Array.isArray(g.nodes) ||
    !g.nodes.length ||
    g.nodes.length > 100 ||
    !Array.isArray(g.edges) ||
    g.edges.length > 350
  )
    throw Error('一张图应含 1–100 个节点和至多 350 条边。');
  const ids = new Set(),
    arcs = new Map(),
    degrees = new Map();
  for (const n of g.nodes) {
    if (
      !n ||
      typeof n.id !== 'string' ||
      !n.id ||
      n.id.length > 80 ||
      ids.has(n.id) ||
      !String(n.label || '').trim() ||
      ![0, 1, 2].includes(n.lane)
    )
      throw Error('节点编号须唯一，且须提供名称和所属栏。');
    ids.add(n.id);
    arcs.set(n.id, new Set());
    degrees.set(n.id, 0);
  }
  for (const e of g.edges) {
    if (!ids.has(e.from) || !ids.has(e.to)) throw Error('关系引用了不存在的节点。');
    if (arcs.get(e.from).has(e.to)) throw Error('这条关系已存在。');
    arcs.get(e.from).add(e.to);
    degrees.set(e.to, degrees.get(e.to) + 1);
  }
  const ready = [...ids].filter((id) => degrees.get(id) === 0);
  let count = 0;
  while (ready.length) {
    const v = ready.pop();
    count++;
    for (const to of arcs.get(v)) {
      const n = degrees.get(to) - 1;
      degrees.set(to, n);
      if (!n) ready.push(to);
    }
  }
  if (count !== ids.size) throw Error('这条关系会形成环，请检查推导方向。');
  return g;
}
function labeled(form, label, control) {
  const l = el('label', label);
  l.append(control);
  form.append(l);
  return control;
}
function select(values) {
  const s = el('select');
  for (const [id, label] of values) {
    const o = el('option', label);
    o.value = id;
    s.append(o);
  }
  return s;
}
export function editGraph(graph, apply) {
  const d = dialog('编辑知识图谱'),
    g = structuredClone(graph || {title: '我的知识图', nodes: [], edges: [], status: '研究草稿'}),
    form = el('div');
  d.append(form);
  const title = labeled(form, '图谱名称', el('input'));
  title.value = g.title || '我的知识图';
  const action = labeled(
    form,
    '操作',
    select([
      ['node', '新增节点'],
      ['edge', '新增有向关系'],
      ['modify', '修改已有节点'],
      ['import', '导入图谱 JSON'],
    ]),
  );
  const pane = el('div'),
    error = el('p', null, 'error'),
    save = button('保存到研究会话', () => {}, 'primary-btn');
  form.append(pane, error, save);
  function render() {
    pane.replaceChildren();
    error.textContent = '';
    const nodes = g.nodes.map((n) => [n.id, n.label]);
    let change;
    if (action.value === 'node' || action.value === 'modify') {
      const edit = action.value === 'modify',
        pick = edit ? labeled(pane, '选择节点', select(nodes)) : null;
      const label = labeled(pane, '节点名称', el('input')),
        lane = labeled(
          pane,
          '分栏',
          select([
            [0, '已有知识'],
            [1, '假说 / 隐变量'],
            [2, '目标现象'],
          ]),
        ),
        description = labeled(pane, '依据与说明', el('textarea')),
        formula = labeled(pane, '方程或逻辑表达式（可选）', el('input'));
      if (edit) {
        const fill = () => {
          const n = g.nodes.find((n) => n.id === pick.value);
          if (n) {
            label.value = n.label;
            lane.value = n.lane;
            description.value = n.detail || '';
            formula.value = n.formula || '';
          }
        };
        pick.onchange = fill;
        fill();
      }
      change = (data) => {
        if (!label.value.trim()) throw Error('请填写节点名称。');
        const n = edit
          ? data.nodes.find((n) => n.id === pick.value)
          : {
              id: crypto.randomUUID(),
              col: 1,
              order: data.nodes.filter((n) => n.lane === +lane.value).length,
            };
        if (!n) throw Error('请先添加节点。');
        Object.assign(n, {
          label: label.value.trim(),
          lane: +lane.value,
          detail: description.value.trim(),
          formula: formula.value.trim(),
          kind: ['knowledge', 'hypothesis', 'result'][+lane.value],
          accent: +lane.value > 0,
        });
        if (!edit) data.nodes.push(n);
      };
    } else if (action.value === 'edge') {
      const from = labeled(pane, '前提节点', select(nodes)),
        to = labeled(pane, '结论节点', select(nodes)),
        label = labeled(pane, '关系说明', el('input')),
        type = labeled(
          pane,
          '关系类型',
          select([
            ['inference', '推导'],
            ['evidence', '观测证据'],
            ['context', '依赖'],
          ]),
        );
      if (to.options.length > 1) to.selectedIndex = 1;
      change = (data) => {
        data.edges.push({
          from: from.value,
          to: to.value,
          label: label.value.trim(),
          type: type.value,
          accent: type.value !== 'context',
        });
      };
    } else {
      const input = labeled(pane, '粘贴图谱 JSON', el('textarea'));
      input.className = 'source-editor';
      change = (data) => {
        const json = JSON.parse(input.value);
        Object.assign(data, validateDiagram(json.graph || json));
        title.value = data.title || title.value;
      };
    }
    save.onclick = async () => {
      save.disabled = true;
      try {
        const next = structuredClone(g);
        change(next);
        next.title = title.value.trim() || '我的知识图';
        next.status = '研究者编辑 · 待核验';
        validateDiagram(next);
        await apply(next);
        d.close();
      } catch (e) {
        error.textContent = e.message;
      } finally {
        save.disabled = false;
      }
    };
  }
  action.onchange = render;
  render();
  if (g.nodes.length)
    form.append(
      button('导出当前图谱 JSON', () =>
        download(
          '知识图谱.json',
          JSON.stringify({format: 'xiangli-dag/1', graph: g}, null, 2),
          'application/json',
        ),
      ),
    );
}
