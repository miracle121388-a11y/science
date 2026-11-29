import {editGraph} from './graph-edit.js';
import {mountGraph} from './dag-view.js';
import {graphFromResult} from './graph-core.js';
import {prologChips} from './rich.js';
import {el, button, dialog} from './ui.js';
let view,
  activeGraph,
  key,
  entryContext;
const $ = (s) => document.querySelector(s);
export function fresh() {
  key = null;
  entryContext = null;
}
export function takeContext() {
  const c = entryContext;
  entryContext = null;
  return c;
}
export function focusGraphNode(id, notify = true) {
  $('#graphSpace').scrollIntoView({block: 'nearest'});
  view?.focusNode(id, notify);
}
const WIDTH_STORAGE_KEY = 'xiangli.knowledgeWidth';
const COLLAPSED_STORAGE_KEY = 'xiangli.knowledgeCollapsed';
const DEFAULT_KNOWLEDGE_WIDTH = 55;
const MIN_KNOWLEDGE_WIDTH = 28;
const MAX_KNOWLEDGE_WIDTH = 68;

let syncKnowledgeCollapsed = null;

export function ensureKnowledgeOpen() {
  if (document.body.classList.contains('knowledge-collapsed')) {
    syncKnowledgeCollapsed?.(false);
  }
}

function scheduleResize() {
  requestAnimationFrame(() => window.dispatchEvent(new Event('resize')));
}

export function graphEditor(apply) {
  $('#graphTools').onclick = () => editGraph(activeGraph, apply);

  // Horizontal splitter inside the right knowledge pane (Symbolic KB / Knowledge Network)
  const split = $('#knowledgeSplit');
  const pane = split.parentElement;
  function resizeTop(value) {
    const ratio = Math.round(Math.min(65, Math.max(25, value)));
    pane.style.setProperty('--knowledge-top', ratio + '%');
    split.setAttribute('aria-valuenow', ratio);
  }
  split.onpointerdown = (event) => {
    if (event.button === 0) split.setPointerCapture(event.pointerId);
  };
  split.onpointermove = (event) => {
    if (!split.hasPointerCapture(event.pointerId)) return;
    const rect = pane.getBoundingClientRect();
    resizeTop(((event.clientY - rect.top) / rect.height) * 100);
  };
  split.ondblclick = () => resizeTop(52);
  split.onkeydown = (event) => {
    const current = Number(split.getAttribute('aria-valuenow'));
    const sizes = {ArrowUp: current - 3, ArrowDown: current + 3, Home: 52};
    if (!(event.key in sizes)) return;
    event.preventDefault();
    resizeTop(sizes[event.key]);
  };

  // Vertical splitter + collapse toggle for the right knowledge sidebar (Codex / Antigravity style)
  const studio = document.querySelector('.studio');
  const studioSplit = $('#studioSplit');
  const toggleBtn = $('#toggleKnowledge');
  let rafPending = false;

  function applyKnowledgeWidth(value, save = true) {
    if (!studio || !studioSplit) return;
    const rect = studio.getBoundingClientRect();
    let maxPct = MAX_KNOWLEDGE_WIDTH;
    let minPct = MIN_KNOWLEDGE_WIDTH;
    if (rect.width > 700) {
      minPct = Math.max(MIN_KNOWLEDGE_WIDTH, (300 / rect.width) * 100);
      maxPct = Math.min(MAX_KNOWLEDGE_WIDTH, ((rect.width - 340) / rect.width) * 100);
      if (maxPct < minPct) maxPct = minPct;
    }
    const pct = Math.round(Math.min(maxPct, Math.max(minPct, value)) * 10) / 10;
    studio.style.setProperty('--knowledge-width', pct + '%');
    studioSplit.setAttribute('aria-valuenow', String(Math.round(pct)));
    if (save) {
      try {
        localStorage.setItem(WIDTH_STORAGE_KEY, String(pct));
      } catch {}
    }
    if (!rafPending) {
      rafPending = true;
      requestAnimationFrame(() => {
        rafPending = false;
        window.dispatchEvent(new Event('resize'));
      });
    }
  }

  function setCollapsed(collapsed, save = true) {
    document.body.classList.toggle('knowledge-collapsed', collapsed);
    if (toggleBtn) {
      toggleBtn.setAttribute('aria-expanded', String(!collapsed));
      toggleBtn.setAttribute('aria-pressed', String(!collapsed));
      toggleBtn.setAttribute('aria-label', collapsed ? '展开右侧知识栏' : '隐藏右侧知识栏');
      toggleBtn.title = collapsed ? '展开右侧知识栏' : '隐藏右侧知识栏';
    }
    if (save) {
      try {
        localStorage.setItem(COLLAPSED_STORAGE_KEY, collapsed ? '1' : '0');
      } catch {}
    }
    if (!collapsed) scheduleResize();
  }
  syncKnowledgeCollapsed = setCollapsed;

  try {
    const savedWidth = Number(localStorage.getItem(WIDTH_STORAGE_KEY));
    if (Number.isFinite(savedWidth) && savedWidth >= MIN_KNOWLEDGE_WIDTH && savedWidth <= MAX_KNOWLEDGE_WIDTH) {
      applyKnowledgeWidth(savedWidth, false);
    }
    setCollapsed(localStorage.getItem(COLLAPSED_STORAGE_KEY) === '1', false);
  } catch {
    setCollapsed(false, false);
  }

  if (toggleBtn) {
    toggleBtn.onclick = () => {
      setCollapsed(!document.body.classList.contains('knowledge-collapsed'));
    };
  }

  if (studioSplit && studio) {
    studioSplit.onpointerdown = (event) => {
      if (event.button !== 0) return;
      studioSplit.setPointerCapture(event.pointerId);
      document.body.classList.add('is-resizing-studio');
    };
    studioSplit.onpointermove = (event) => {
      if (!studioSplit.hasPointerCapture(event.pointerId)) return;
      const rect = studio.getBoundingClientRect();
      if (!rect.width) return;
      applyKnowledgeWidth(((rect.right - event.clientX) / rect.width) * 100);
    };
    const endResize = (event) => {
      if (studioSplit.hasPointerCapture(event.pointerId)) {
        studioSplit.releasePointerCapture(event.pointerId);
      }
      document.body.classList.remove('is-resizing-studio');
    };
    studioSplit.onpointerup = endResize;
    studioSplit.onpointercancel = endResize;
    studioSplit.ondblclick = () => applyKnowledgeWidth(DEFAULT_KNOWLEDGE_WIDTH);
    studioSplit.onkeydown = (event) => {
      const current = Number(studioSplit.getAttribute('aria-valuenow')) || DEFAULT_KNOWLEDGE_WIDTH;
      const next = {
        ArrowLeft: current + 3,
        ArrowRight: current - 3,
        Home: DEFAULT_KNOWLEDGE_WIDTH,
      };
      if (!(event.key in next)) return;
      event.preventDefault();
      applyKnowledgeWidth(next[event.key]);
    };
  }
}
function inspect(node, showBasis) {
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
  if (showBasis) d.append(button('查看符号依据', () => { d.close(); showBasis(); }, 'tool-btn'));
  const edges = activeGraph.edges.filter((e) => e.to === node.id || e.from === node.id);
  if (edges.length) {
    d.append(el('h4', '相邻关系'));
    const names = new Map(activeGraph.nodes.map((n) => [n.id, n.label]));
    const list = el('ul');
    for (const e of edges) {
      const li = el('li');
      li.append(prologChips(names.get(e.from) + ' → ' + names.get(e.to) + (e.label ? ' · ' + e.label : '')));
      list.append(li);
    }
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
export function atlas(s, persist, state, onSymbolNode) {
  const entry = s?.messages?.findLast((m) => m.result);
  const override = state?.graph || s?.savedGraph;
  const title =
    s?.build?.question ||
    (state ? s.title : override?.title || entry?.result?.title || s?.title) ||
    '新建研究';
  $('#projectTitle').textContent = title;
  $('#sessionTitle').textContent = state?.id || (s?.build ? '搭建研究' : '本机工作区');
  $('#fileCount').textContent = s?.files?.length || 0;
  let data = null;
  try {
    data = override || (entry ? graphFromResult(entry) : null);
  } catch {}
  const identityKey = JSON.stringify([s?.id, state?.id, data]);
  if (identityKey === key) return;
  key = identityKey;
  view?.destroy();
  view = null;
  const host = $('#graphHost');
  host.replaceChildren();
  activeGraph = data;
  $('#graphSelection').textContent = '';
  $('#graphReset').disabled = true;
  $('#graphEmpty').hidden = !!data?.nodes?.length;
  if (!data?.nodes?.length) return;
  const summary = [state?.id, data.nodes.length + ' 个节点', data.edges.length + ' 条关系'].filter(Boolean).join(' · ');
  $('#graphSelection').textContent = summary;
  const layoutKey = state?.id || title;
  const previous = s?.graphLayouts?.[layoutKey];
  view = mountGraph(host, data, {
    layout: previous,
    resetButton: $('#graphReset'),
    onSelection: (node) => {
      $('#graphSelection').textContent = node?.shortLabel || node?.label || summary;
    },
    onSelect: (node) => {
      if (node) inspect(node, state ? () => onSymbolNode(node, inspect) : undefined);
    },
    onLayout: (layout) => {
      if (s) {
        s.graphLayouts = {...s.graphLayouts, [layoutKey]: layout};
        persist(s);
      }
    },
  });
}
