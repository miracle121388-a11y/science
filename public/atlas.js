import {editGraph} from './graph-edit.js';
import {mountGraph} from './dag-view.js';
import {graphFromResult} from './graph-core.js';
import {el, button, dialog} from './ui.js';
let view,
  activeGraph,
  key,
  tab = 'graph',
  entryContext;
const $ = (s) => document.querySelector(s);
export function switchTab(next) {
  tab = next;
  if (['case', 'chat'].includes(document.body.dataset.screen))
    document.body.dataset.screen = next === 'graph' ? 'case' : 'chat';
  $('#graphSpace').hidden = next !== 'graph';
  $('#recordSpace').hidden = next !== 'chat';
  $('#graphTab').setAttribute('aria-selected', String(next === 'graph'));
  $('#chatTab').setAttribute('aria-selected', String(next === 'chat'));
  if (next === 'graph') window.dispatchEvent(new Event('resize'));
}
$('#graphTab').onclick = () => switchTab('graph');
$('#chatTab').onclick = () => switchTab('chat');
export function fresh(on = true) {
  key = null;
  entryContext = null;
  switchTab(on ? 'chat' : 'graph');
}
export function takeContext() {
  const c = entryContext;
  entryContext = null;
  return c;
}
export function activeTab() {
  return tab;
}
export function focusGraphNode(id) {
  switchTab('graph');
  view?.focusNode(id);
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
export function atlas(s, persist, state = null) {
  const entry = s?.messages?.findLast((m) => m.result);
  const override = state?.graph || s?.savedGraph;
  const title =
    s?.build?.question ||
    (state ? s.title : override?.title || entry?.result?.title || s?.title) ||
    '新建研究';
  $('#projectTitle').textContent = title;
  $('#domain').textContent =
    s?.reference === 'pluto' ? '冥王星推演案例' : s?.build ? '搭建案例' : '我的研究';
  $('#sessionTitle').textContent = state ? state.id : '本机工作区';
  $('#fileCount').textContent = s?.files?.length || 0;
  let data = null;
  if (document.body.dataset.screen === 'case' || document.body.dataset.screen === 'chat') {
    try {
      data = override || (entry ? graphFromResult(entry) : null);
    } catch {}
  }
  const identityKey = JSON.stringify([s?.id, data]);
  if (identityKey === key) return;
  key = identityKey;
  view?.destroy();
  view = null;
  const host = $('#graphHost');
  host.replaceChildren();
  activeGraph = data;
  if (!data?.nodes?.length) return;
  const layoutKey = state?.id || title;
  const previous = s?.graphLayouts?.[layoutKey];
  view = mountGraph(host, data, {
    layout: previous,
    onSelect: inspect,
    onLayout: (layout) => {
      if (s) {
        s.graphLayouts = {...s.graphLayouts, [layoutKey]: layout};
        persist(s);
      }
    },
  });
}
