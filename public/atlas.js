import {editGraph} from './graph-edit.js';
import {mountGraph} from './dag-view.js';
import {neptuneGraph, graphFromResult} from './graphs.js';
import {el, button, dialog} from './ui.js';
let view,
  activeGraph,
  key,
  tab = 'graph',
  empty = false,
  entryContext;
const $ = (s) => document.querySelector(s);
export function switchTab(next) {
  tab = next;
  $('#graphSpace').hidden = next !== 'graph';
  $('#recordSpace').hidden = next !== 'chat';
  $('#graphTab').setAttribute('aria-selected', String(next === 'graph'));
  $('#chatTab').setAttribute('aria-selected', String(next === 'chat'));
  if (next === 'graph') window.dispatchEvent(new Event('resize'));
}
$('#graphTab').onclick = () => switchTab('graph');
$('#chatTab').onclick = () => switchTab('chat');
export function fresh(on = true) {
  empty = on;
  key = null;
  entryContext = null;
  switchTab(on ? 'chat' : 'graph');
}
export function takeContext() {
  const c = entryContext;
  entryContext = null;
  return c;
}
export function graphEditor(apply) {
  $('#graphTools').onclick = () => editGraph(activeGraph, apply);
}
function inspect(node) {
  const d = dialog(node.label);
  d.classList.add('node-detail');
  d.append(el('p', node.detail || '该节点由当前研究的符号规格生成。', 'graph-node-note'));
  if (node.formula) d.append(el('code', node.formula));
  if (node.sourceUrl && /^https?:\/\//.test(node.sourceUrl)) {
    const a = el('a', '查看节点依据 ↗');
    a.href = node.sourceUrl;
    a.rel = 'noopener noreferrer';
    a.target = '_blank';
    d.append(a);
  }
  const edges = activeGraph.edges.filter((e) => e.to === node.id || e.from === node.id);
  if (edges.length) {
    d.append(el('h4', '相邻关系'));
    const names = new Map(activeGraph.nodes.map((n) => [n.id, n.label]));
    const list = el('ul');
    for (const e of edges)
      list.append(
        el('li', names.get(e.from) + ' → ' + names.get(e.to) + (e.label ? ' · ' + e.label : '')),
      );
    d.append(list);
  }
  d.append(
    button(
      '围绕此节点提问',
      () => {
        entryContext = {
          graph: activeGraph.title,
          relations: edges.map((e) => ({
            from: activeGraph.nodes.find((n) => n.id === e.from)?.label,
            to: activeGraph.nodes.find((n) => n.id === e.to)?.label,
            relation: e.label,
          })),
          node: node.label,
          detail: node.detail,
          formula: node.formula,
          source: node.sourceUrl,
        };
        $('#prompt').value = '请解释「' + node.label + '」与相关节点之间的推理关系。';
        d.close();
        $('#prompt').focus();
        $('#prompt').scrollIntoView({block: 'nearest'});
      },
      'primary-btn',
    ),
  );
}
export function atlas(s, persist) {
  const entry = s?.messages?.findLast((m) => m.result);
  const override = s?.savedGraph;
  const title =
    override?.title ||
    entry?.result?.title ||
    s?.title ||
    (empty ? '新建研究' : '从轨道残差到海王星的发现');
  $('#projectTitle').textContent = title;
  $('#domain').textContent = s ? '当前研究' : empty ? '新课题' : '天体力学 · 历史案例';
  $('#sessionTitle').textContent = s ? '本机工作区' : empty ? '等待研究问题' : '案例工作区';
  $('#fileCount').textContent = s?.files?.length || 0;
  let data;
  try {
    data = override || (entry ? graphFromResult(entry) : s || empty ? null : neptuneGraph);
  } catch {
    data = null;
  }
  const identityKey = JSON.stringify([s?.id, data]);
  if (identityKey === key) return;
  key = identityKey;
  view?.destroy();
  view = null;
  const host = $('#graphHost');
  host.replaceChildren();
  activeGraph = data;
  if (!data?.nodes?.length) {
    const c = el('div', null, 'graph-placeholder');
    c.append(
      el('h3', '等待研究关系'),
      el('p', '提交一个问题，或载入可计算示例来建立知识图。'),
      button('打开科学示例', () => $('#examples').click()),
    );
    host.append(c);
    return;
  }
  let previous;
  try {
    previous =
      s?.graphLayouts?.[title] ||
      (!s && JSON.parse(localStorage.getItem('xiangli-neptune-layout') || 'null'));
  } catch {}
  view = mountGraph(host, data, {
    layout: previous,
    onSelect: inspect,
    onLayout: (layout) => {
      if (s) {
        s.graphLayouts = {...s.graphLayouts, [title]: layout};
        persist(s);
      } else
        try {
          localStorage.setItem('xiangli-neptune-layout', JSON.stringify(layout));
        } catch {}
    },
  });
}
