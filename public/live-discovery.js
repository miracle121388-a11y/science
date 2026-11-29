import {button, el, nf} from './ui.js';
import {neptuneTurnFinding, renderNeptuneBrief, renderNeptuneTrace} from './neptune-demo.js';
import {evaluate} from './engine.js';
import {hasVerifiedDiscovery, resolveResearchAction} from './research-actions.js';
import {appendState} from './discovery.js';
import {
  NEPTUNE_LAB_SEED,
  NEPTUNE_OBSERVATION_ARCHIVES,
  neptuneToolClauses,
  simulateTelescopeObservation,
} from './neptune-grounding.js';

export {NEPTUNE_OBSERVATION_ARCHIVES, simulateTelescopeObservation};
export const phenomenon = NEPTUNE_LAB_SEED.phenomenon;

const VERDICT_META = {
  proposed: {label: '待检验', cls: 'is-proposed'},
  supported: {label: '当前支持', cls: 'is-supported'},
  weakened: {label: '证据削弱', cls: 'is-weakened'},
  falsified: {label: '已证伪剪枝', cls: 'is-falsified'},
  verified: {label: '实证闭环', cls: 'is-verified'},
};

let prologModulePromise = null;

export function loadPrologEngine() {
  if (!prologModulePromise) {
    const spec = './prolog-engine.js';
    prologModulePromise = import(spec).catch(() => null);
  }
  return prologModulePromise;
}

function hashId(text) {
  let h = 2166136261;
  for (const ch of String(text || '')) {
    h ^= ch.codePointAt(0);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

function cleanId(raw, fallbackPrefix, label) {
  const cleaned = String(raw || '')
    .trim()
    .replace(/[^A-Za-z0-9_:-]+/g, '_')
    .replace(/^_+|_+$/g, '');
  if (cleaned) return cleaned.slice(0, 68);
  return `${fallbackPrefix}_${hashId(label)}`.slice(0, 68);
}

function prologAtom(value) {
  return (
    "'" +
    String(value ?? '')
      .replaceAll('\\', '\\\\')
      .replaceAll("'", "''")
      .replace(/[\r\n]+/g, ' ')
      .trim()
      .slice(0, 140) +
    "'"
  );
}

function sanitizeClauseCode(code, fallbackFunctor, fallbackLabel) {
  const raw = String(code || '').trim();
  if (raw && /^[a-z][A-Za-z0-9_]*\s*(\(|:-|.)/.test(raw)) {
    return raw.endsWith('.') ? raw : raw + '.';
  }
  return `${fallbackFunctor}(${prologAtom(fallbackLabel || raw || 'item')}).`;
}

function normalizeClauseKind(kind, code) {
  if (['fact', 'rule', 'observation', 'hypothesis'].includes(kind)) return kind;
  return String(code || '').includes(':-') ? 'rule' : 'fact';
}

function isReachable(edges, start, target) {
  if (start === target) return true;
  const queue = [start];
  const visited = new Set([start]);
  while (queue.length) {
    const cur = queue.shift();
    for (const edge of edges) {
      if (edge.from !== cur) continue;
      if (edge.to === target) return true;
      if (!visited.has(edge.to)) {
        visited.add(edge.to);
        queue.push(edge.to);
      }
    }
  }
  return false;
}

function addSafeEdge(edges, nodeIds, edge) {
  const from = edge?.from || edge?.source;
  const to = edge?.to || edge?.target;
  if (!from || !to || from === to || !nodeIds.has(from) || !nodeIds.has(to)) return false;
  if (edges.some((existing) => existing.from === from && existing.to === to)) return false;
  if (isReachable(edges, to, from)) return false;
  edges.push({
    ...(edge.id ? {id: String(edge.id)} : {}),
    from,
    to,
    type: ['inference', 'evidence', 'context'].includes(edge.type) ? edge.type : 'context',
    label: String(edge.label || '关联').slice(0, 40),
    accent: Boolean(edge.accent),
    ...(edge.rejected ? {rejected: true} : {}),
  });
  return true;
}

function fallbackSymbolicSummary(clauses) {
  const list = Array.isArray(clauses) ? clauses : [];
  const conflicts = [];
  const explanations = [];
  const predictions = [];
  const verified = [];
  for (const item of list) {
    const code = typeof item === 'string' ? item : String(item?.code || '');
    const head = code.split(':-')[0] || '';
    const mConflict = head.match(/integrity_conflict\(\s*([^,()]+)\s*,\s*(.+)\)\s*\.?$/);
    if (mConflict) conflicts.push({conflictType: mConflict[1].trim(), detail: mConflict[2].trim()});
    const mExplain = head.match(/explain(?:s_anomaly|ed_phenomenon)\(\s*([^,()]+)\s*,\s*(.+)\)\s*\.?$/);
    if (mExplain) explanations.push({target: mExplain[1].trim(), by: mExplain[2].trim()});
    const mPred = head.match(/testable_prediction\(\s*([^,()]+)\s*,\s*([^,]+),\s*([^,]+),\s*([^,]+),\s*(.+)\)\s*\.?$/);
    if (mPred) {
      predictions.push({
        body: mPred[1].trim(),
        lon: mPred[2].trim(),
        tol: mPred[3].trim(),
        mag: mPred[4].trim(),
        disk: mPred[5].trim(),
      });
    }
    const mVer = head.match(/empirically_verified\(\s*([^,()]+)\s*,\s*(.+)\)\s*\.?$/);
    if (mVer) verified.push({body: mVer[1].trim(), match: mVer[2].trim()});
  }
  return {
    ok: conflicts.length === 0,
    engine: 'Prolog 符号校验核',
    elapsedMs: 0,
    clauseCount: list.length,
    conflicts,
    explanations,
    predictions,
    verified,
  };
}

export async function verifyDiscoveryClauses(clauses, customVerify) {
  const list = Array.isArray(clauses) ? clauses : [];
  try {
    const run = customVerify ?? (await loadPrologEngine())?.verifySymbolicState;
    const result = await run?.(list);
    if (result && typeof result === 'object') return result;
    throw Error('未收到 Scryer 校验结果。');
  } catch (err) {
    return {
      ok: false,
      engine: 'Scryer Prolog (WASM)',
      clauseCount: list.length,
      conflicts: [],
      explanations: [],
      predictions: [],
      verified: [],
      error: err?.message || String(err),
    };
  }
}

function targetNodeOf(nodes) {
  return (
    nodes.find((n) => n.id === 'anomaly' || n.id === 'nep_anomaly') ||
    nodes.find((n) => n.lane === 2) ||
    null
  );
}

function normalizePredicates(rawClauses, nodes) {
  const nodeIds = new Set(nodes.map((n) => n.id));
  const target = targetNodeOf(nodes);
  const fallbackNodeId = target?.id || nodes[0]?.id || 'anomaly';
  const seenIds = new Set();
  const out = [];
  for (const [idx, c] of (rawClauses || []).entries()) {
    if (!c) continue;
    const rawObj = typeof c === 'string' ? {code: c} : c;
    const code = String(rawObj.code || '').trim();
    if (!code) continue;
    let id = cleanId(rawObj.id, 'nc_clause', `${idx}_${code}`);
    while (seenIds.has(id)) id = `${id}_${idx}`;
    seenIds.add(id);
    const candidates = [
      ...(Array.isArray(rawObj.nodeIds) ? rawObj.nodeIds : []),
      ...(Array.isArray(rawObj.linkedNodeIds) ? rawObj.linkedNodeIds : []),
      ...(rawObj.nodeId ? [rawObj.nodeId] : []),
    ].map((nid) => {
      if (nodeIds.has(nid)) return nid;
      if (nid === 'nep_anomaly' && nodeIds.has('anomaly')) return 'anomaly';
      if (nid === 'anomaly' && nodeIds.has('nep_anomaly')) return 'nep_anomaly';
      return null;
    }).filter(Boolean);
    const linked = [...new Set(candidates)];
    const primary = linked[0] || fallbackNodeId;
    const validIds = linked.length ? linked : [primary];
    out.push({
      id,
      nodeId: primary,
      nodeIds: validIds,
      linkedNodeIds: validIds,
      label: String(rawObj.label || rawObj.summaryZh || id),
      kind: normalizeClauseKind(rawObj.kind, code),
      ...(typeof rawObj.sourceEvidenceId === 'string' ? {sourceEvidenceId: rawObj.sourceEvidenceId} : {}),
      code: code.endsWith('.') ? code : code + '.',
      changed: Boolean(rawObj.changed || (rawObj.diff && rawObj.diff !== 'base')),
    });
  }
  return out;
}

export function seedDiscoveryState(customSeed = NEPTUNE_LAB_SEED) {
  const seed =
    customSeed === null
      ? {
          title: '初始观测',
          phenomenon,
          nodes: [
            {
              id: 'anomaly',
              label: '天王星 133″ 轨道偏差',
              detail: phenomenon,
              lane: 2,
              col: 0,
              order: 0,
              kind: 'observation',
              accent: true,
              formula:
                'observed_anomaly(uranus_longitude, deviation_arcsec(133.0), epoch(1845), unexplained_by(seven_planet_model)).',
            },
          ],
          edges: [],
          clauses: [
            {
              id: 'nc_anomaly_main',
              code: 'observed_anomaly(uranus_longitude, deviation_arcsec(133.0), epoch(1845), unexplained_by(seven_planet_model)).',
              kind: 'observation',
              label: '核心孤立现象 · 天王星 133″ 黄经偏差',
              linkedNodeIds: ['anomaly'],
            },
          ],
        }
      : customSeed || NEPTUNE_LAB_SEED;

  const rawNodes = seed.nodes || seed.graph?.nodes || NEPTUNE_LAB_SEED.nodes;
  const nodes = [];
  const nodeIds = new Set();
  for (const [idx, n] of rawNodes.entries()) {
    const id = cleanId(n.id, 'seed_node', n.label || idx);
    if (nodeIds.has(id)) continue;
    nodeIds.add(id);
    const inferredLane =
      Number.isInteger(n.lane) && n.lane >= 0 && n.lane <= 2
        ? n.lane
        : Number.isFinite(n.layer)
          ? n.layer <= 2
            ? 0
            : n.layer <= 4
              ? 1
              : 2
          : 0;
    const inferredCol =
      Number.isInteger(n.col) && n.col >= 0 && n.col <= 2
        ? n.col
        : inferredLane === 0 && Number.isFinite(n.layer)
          ? Math.min(2, Math.max(0, n.layer))
          : 0;
    nodes.push({
      id,
      label: String(n.label || n.shortLabel || id).slice(0, 48),
      ...(n.fullLabel ? {fullLabel: n.fullLabel} : {}),
      lane: inferredLane,
      col: inferredCol,
      order: Number.isFinite(n.order) ? n.order : idx,
      kind: n.kind || (inferredLane === 2 ? 'observation' : inferredLane === 1 ? 'hypothesis' : 'knowledge'),
      accent: inferredLane === 2 || Boolean(n.accent),
      detail: String(n.detail || n.descriptionZh || seed.phenomenon || phenomenon),
      ...(n.formula || n.predicate ? {formula: n.formula || n.predicate} : {}),
    });
  }
  if (!nodes.some((n) => n.lane === 2)) {
    nodes.push({
      id: 'anomaly',
      label: '天王星 133″ 轨道偏差',
      lane: 2,
      col: 0,
      order: 0,
      kind: 'observation',
      accent: true,
      detail: seed.phenomenon || phenomenon,
    });
    nodeIds.add('anomaly');
  }
  const edges = [];
  for (const e of seed.edges || seed.graph?.edges || []) {
    addSafeEdge(edges, nodeIds, e);
  }
  const predicates = normalizePredicates(seed.clauses || seed.predicates || [], nodes).map((p) => ({
    ...p,
    changed: false,
  }));
  const target = targetNodeOf(nodes);
  const title = seed.title || '经典力学基线与天王星 133″ 异常';
  const prolog = fallbackSymbolicSummary(predicates);

  return {
    parent: null,
    title,
    shortTitle: '经典力学基线',
    status: seed.status || '解释断层 · 待接地',
    sourceStatus: seed.sourceStatus || 'exploring',
    q: 0.35,
    assessment:
      seed.assessment ||
      '已装载经典天体力学公理与七大行星基线星历；右侧天王星 133″ 轨道偏差尚未闭合，请从下方接地实验观测或提出假说。',
    diagnosis: seed.phenomenon || phenomenon,
    delta: `初始符号知识库，共 ${predicates.length} 条 Prolog 子句、${nodes.length} 个知识节点。`,
    focusNodeIds: [target?.id || nodes[0].id],
    predicates,
    prolog,
    graph: {
      title,
      status: '公理基线 · 解释断层',
      nodes,
      edges,
    },
  };
}

export function appendDiscoveryState(session, referenceStates, snapshot, appendFn = appendState) {
  const state = appendFn(session, referenceStates, snapshot);
  if (Array.isArray(snapshot.predicates) && snapshot.predicates.length) {
    state.predicates = normalizePredicates(snapshot.predicates, state.graph.nodes);
  }
  for (const key of ['delta', 'changes', 'prolog', 'sourceStatus', 'q', 'shortTitle', 'status', 'clauseDiff']) {
    if (snapshot[key] !== undefined) state[key] = snapshot[key];
  }
  return state;
}

const hypothesisPrompt = {
  label: '提出竞争假说',
  prompt: '请根据当前资料提出能相互区分的假说，写出各自的检验条件。只用已有资料判断它们的状态。',
};

export function candidatePromptsForWorkbench({neptuneLab = true} = {}) {
  if (!neptuneLab) return [{label: '提出假说', prompts: [hypothesisPrompt]}];
  return [
    {label: '复核观测', prompts: [
      {
        label: '复核布瓦尔星历',
        prompt: '要判断早期星表误差能否解释天王星偏差，需要从布瓦尔星历及观测记录中对照哪些数据？只根据已提交的资料判断，并指出缺少的数据。',
      },
      {
        label: '比较三座天文台',
        prompt: '设计一个跨台站对照，区分单台仪器误差和共同的星历偏差。如果已有台站资料，请注明来源并比较同一历元的读数。缺少校准数据时不要估填误差上界。',
      },
    ]},
    {label: '检验假说', prompts: [
      hypothesisPrompt,
      {
        label: '检查木土与彗星约束',
        prompt: '木星和土星的轨道资料、哈雷彗星的回归记录，分别能怎样检验调整行星质量和修改远距引力的假说？列出实际需要的观测。',
      },
      {
        label: '检查残差随时间变化',
        prompt: '如果要用天王星的逐历元残差区分长期阻尼、短时扰动和外部引力，需要检查曲线的哪些特征？有序列就用序列检验，缺少时列出所需资料。',
      },
    ]},
    {label: '定量预言', prompts: [
      {
        label: '尝试轨道反演',
        prompt: '如果当前资料足够，请建立模型对比七行星基线与加入未知天体后的残差，并据此提出可供巡天检验的预言。资料不足时，说明还需哪些数据和误差范围。',
      },
    ]},
    {label: '实测检验', prompts: [
      {
        label: '检查巡天漏检',
        prompt: '如何用星图、重复测量和观测覆盖区分巡天漏检与预言落空？有巡天日志就按已有记录检查，缺少时列出要补的记录。',
      },
      {
        label: '用独立观测核对预言',
        prompt: '请用我提交的望远镜观测逐项核对当前已保存的预言。若预言、观测或误差范围还没给出，请明确指出缺项。',
      },
    ]},
  ];
}

function buildPromptGroups({neptuneLab, disabled, usePrompt}) {
  const groups = el('div', null, 'discovery-stage-groups');
  for (const {label, prompts} of candidatePromptsForWorkbench({neptuneLab})) {
    const group = el('div', null, 'discovery-stage-group');
    const choices = el('div', null, 'discovery-evidence-choices');
    for (const suggestion of prompts) {
      const capsule = el('div', null, 'discovery-capsule');
      const trigger = button('', () => usePrompt(suggestion), 'discovery-capsule-trigger');
      trigger.append(el('strong', suggestion.label));
      trigger.disabled = Boolean(disabled);
      trigger.title = suggestion.prompt;
      capsule.append(trigger);
      choices.append(capsule);
    }
    group.append(el('span', label, 'discovery-stage-label'), choices);
    groups.append(group);
  }
  return groups;
}

export function renderEvidenceChoices(
  host,
  {
    neptuneLab = true,
    disabled = false,
    usePrompt,
    onStageObservation = null,
    testedBodyFor,
    stagedIds = new Set(),
    groundedIds = new Set(),
    labState = null,
  },
) {
  const promptGroups = buildPromptGroups({neptuneLab, disabled, usePrompt});
  if (!neptuneLab || typeof onStageObservation !== 'function') {
    const heading = el('p', '候选提示 · 点选填入输入框', 'discovery-evidence-heading');
    host.replaceChildren(heading, promptGroups);
    return;
  }

  const state = labState || {
    tab: 'archives',
    selectedArchiveId: NEPTUNE_OBSERVATION_ARCHIVES[0].id,
    longitude: '326',
    tolerance: '1.0',
    useStarChart: true,
    lastResult: null,
  };
  if (!['archives', 'telescope', 'prompts'].includes(state.tab)) state.tab = 'archives';

  const wrap = el('div', null, 'lab-bar');
  const head = el('div', null, 'lab-bar-head');
  const tabs = el('div', null, 'lab-tabs');
  tabs.setAttribute('role', 'tablist');
  tabs.setAttribute('aria-label', '实验数据与推演工具');

  const panels = {};

  function activateTab(key) {
    state.tab = key;
    for (const btn of tabs.children) {
      const active = btn.dataset.labTab === key;
      btn.setAttribute('aria-selected', String(active));
    }
    for (const [panelKey, panelEl] of Object.entries(panels)) {
      panelEl.hidden = panelKey !== key;
    }
  }

  for (const [key, label] of [
    ['archives', '案例档案'],
    ['telescope', '模拟望远镜'],
    ['prompts', '推演提示'],
  ]) {
    const tabBtn = button(label, () => activateTab(key), 'lab-tab');
    tabBtn.dataset.labTab = key;
    tabBtn.setAttribute('role', 'tab');
    tabBtn.setAttribute('aria-selected', String(state.tab === key));
    tabs.append(tabBtn);
  }
  head.append(tabs);
  wrap.append(head);

  // Panel 1: Historical Observation Archives
  const archivesPanel = el('div', null, 'lab-panel');
  archivesPanel.setAttribute('role', 'tabpanel');
  const grid = el('div', null, 'lab-archive-grid');
  const previewHost = el('div', null, 'lab-preview-host');

  function renderArchivePreview() {
    previewHost.replaceChildren();
    const item =
      NEPTUNE_OBSERVATION_ARCHIVES.find((a) => a.id === state.selectedArchiveId) ||
      NEPTUNE_OBSERVATION_ARCHIVES[0];
    if (!item) return;
    const isStaged = stagedIds.has(item.id);
    const isGrounded = groundedIds.has(item.id);
    const box = el('div', null, 'lab-preview');
    const previewBody = el('div', null, 'lab-preview-body');
    previewBody.append(
      el('p', item.summary, 'lab-preview-summary'),
      el('span', item.source, 'lab-preview-source'),
    );
    const loadBtn = button(
      isStaged ? '已挂载 · 填入提示' : isGrounded ? '已接地 · 再次引用' : '载入观测并提问',
      () => onStageObservation(item, item.suggestedPrompt),
      'lab-action-btn',
    );
    loadBtn.disabled = Boolean(disabled);
    box.append(previewBody, loadBtn);
    previewHost.append(box);
  }

  for (const item of NEPTUNE_OBSERVATION_ARCHIVES) {
    const isStaged = stagedIds.has(item.id);
    const isGrounded = groundedIds.has(item.id);
    const cardBtn = button(
      '',
      () => {
        state.selectedArchiveId = item.id;
        for (const child of grid.children) {
          child.setAttribute('aria-pressed', String(child.dataset.archiveId === item.id));
        }
        renderArchivePreview();
      },
      'lab-archive-card' + (isStaged ? ' is-staged' : isGrounded ? ' is-grounded' : ''),
    );
    cardBtn.dataset.archiveId = item.id;
    cardBtn.setAttribute('aria-pressed', String(state.selectedArchiveId === item.id));
    const topRow = el('span', null, 'lab-archive-top');
    topRow.append(
      el('span', item.stage, 'lab-archive-stage'),
      el('span', isStaged ? '已挂载' : isGrounded ? '已接地' : item.span, 'lab-archive-span'),
    );
    cardBtn.append(topRow, el('strong', item.title, 'lab-archive-title'));
    grid.append(cardBtn);
  }
  renderArchivePreview();
  archivesPanel.append(grid, previewHost);
  panels.archives = archivesPanel;

  // Panel 2: Parameterized Virtual Telescope Simulator
  const scopePanel = el('div', null, 'lab-panel');
  scopePanel.setAttribute('role', 'tabpanel');
  const controls = el('div', null, 'lab-scope-controls');

  const lonField = el('label', null, 'lab-scope-field');
  lonField.append(el('span', '目标黄经 (°)'));
  const lonInput = el('input');
  lonInput.type = 'number';
  lonInput.step = '0.1';
  lonInput.min = '0';
  lonInput.max = '360';
  lonInput.placeholder = '如 326';
  lonInput.value = state.longitude ?? '';
  lonInput.disabled = Boolean(disabled);
  lonInput.oninput = () => {
    state.longitude = lonInput.value;
  };
  lonField.append(lonInput);

  const tolField = el('label', null, 'lab-scope-field is-narrow');
  tolField.append(el('span', '容差 (±°)'));
  const tolInput = el('input');
  tolInput.type = 'number';
  tolInput.step = '0.1';
  tolInput.min = '0.1';
  tolInput.max = '5';
  tolInput.value = state.tolerance ?? '1.0';
  tolInput.disabled = Boolean(disabled);
  tolInput.oninput = () => {
    state.tolerance = tolInput.value;
  };
  tolField.append(tolInput);

  const chartToggle = el('label', null, 'lab-scope-check');
  const chartBox = el('input');
  chartBox.type = 'checkbox';
  chartBox.checked = state.useStarChart !== false;
  chartBox.disabled = Boolean(disabled);
  chartBox.onchange = () => {
    state.useStarChart = chartBox.checked;
  };
  chartToggle.append(chartBox, el('span', '柏林 XXI 星图'));

  const readoutHost = el('div', null, 'lab-scope-readout-host');

  function renderScopeReadout() {
    readoutHost.replaceChildren();
    const res = state.lastResult;
    if (!res) {
      readoutHost.append(
        el(
          'p',
          '输入预测黄经与容差，按预测天区执行一次模拟巡天。',
          'lab-scope-hint',
        ),
      );
      return;
    }
    if (!res.ok) {
      readoutHost.append(el('p', res.error, 'lab-scope-error'));
      return;
    }
    const card = el('div', null, `lab-scope-readout is-${res.outcome}`);
    const body = el('div', null, 'lab-scope-readout-body');
    const titleRow = el('div', null, 'lab-scope-readout-head');
    titleRow.append(
      el('span', res.badge, 'lab-scope-badge'),
      el('strong', res.title),
    );
    body.append(titleRow, el('p', res.reportText));
    const attachBtn = button(
      stagedIds.has(res.observationItem.id) ? '已挂载报告' : '载入实测报告',
      () => onStageObservation(res.observationItem, res.suggestedPrompt),
      'lab-action-btn',
    );
    attachBtn.disabled = Boolean(disabled);
    card.append(body, attachBtn);
    readoutHost.append(card);
  }

  const runScopeBtn = button(
    '指向观测',
    () => {
      state.longitude = lonInput.value;
      state.tolerance = tolInput.value;
      state.useStarChart = chartBox.checked;
      state.lastResult = simulateTelescopeObservation({
        longitudeDeg: state.longitude,
        toleranceDeg: state.tolerance,
        useStarChart: state.useStarChart,
      });
      if (state.lastResult.ok && testedBodyFor) {
        state.lastResult.observationItem.testedBody = testedBodyFor(state.lastResult);
      }
      renderScopeReadout();
    },
    'lab-scope-run',
  );
  runScopeBtn.disabled = Boolean(disabled);
  controls.append(lonField, tolField, chartToggle, runScopeBtn);
  renderScopeReadout();
  scopePanel.append(controls, readoutHost);
  panels.telescope = scopePanel;

  // Panel 3: Staged Editable Prompts (preserves all 8 .discovery-capsule-trigger elements)
  const promptsPanel = el('div', null, 'lab-panel');
  promptsPanel.setAttribute('role', 'tabpanel');
  promptsPanel.append(promptGroups);
  panels.prompts = promptsPanel;

  wrap.append(archivesPanel, scopePanel, promptsPanel);
  activateTab(state.tab);
  host.replaceChildren(wrap);
}

function legacyDiscoverySnapshot(turn, evidence = [], prologVerification = null) {
  const target = {
    id: 'anomaly',
    label: '天王星黄经偏差',
    detail: phenomenon,
    lane: 2,
    col: 0,
    kind: 'observation',
    accent: true,
  };
  const nodes = [target];
  const edges = [];
  const rawClauses = [
    {
      id: 'nc_anomaly_main',
      code: 'observed_anomaly(uranus_longitude, deviation_arcsec(133.0), epoch(1845), unexplained_by(seven_planet_model)).',
      kind: 'observation',
      label: '天王星黄经偏差',
      linkedNodeIds: ['anomaly'],
    },
  ];
  for (const [index, item] of evidence.entries()) {
    nodes.push({
      id: item.id,
      label: item.title,
      detail: [item.text, item.source].filter(Boolean).join('\n'),
      lane: 0,
      col: 0,
      order: index,
      kind: item.kind === 'case-prediction' ? 'knowledge' : 'observation',
    });
    rawClauses.push({
      id: cleanId(`ev_${item.id}`, 'ev', item.title),
      code: `submitted_evidence(${prologAtom(item.id)}, ${prologAtom(item.title)}).`,
      kind: 'observation',
      label: item.title,
      linkedNodeIds: [item.id],
      changed: true,
    });
  }
  for (const [index, hypothesis] of (turn.hypotheses || []).entries()) {
    const id = `hypothesis-${index + 1}`;
    nodes.push({
      id,
      label: hypothesis.label,
      lane: 1,
      col: 0,
      order: index,
      kind: 'hypothesis',
      detail: [
        hypothesis.mechanism,
        `预言：${hypothesis.prediction}`,
        `检验：${hypothesis.test}`,
      ].join('\n'),
    });
    edges.push({from: id, to: target.id, type: 'context', label: '候选解释'});
    for (const from of hypothesis.evidence || []) {
      if (evidence.some((item) => item.id === from)) {
        edges.push({from, to: id, type: 'evidence', label: '相关资料'});
      }
    }
    rawClauses.push({
      id: `hyp_${index + 1}`,
      code: sanitizeClauseCode(hypothesis.prologRule, 'candidate_hypothesis', hypothesis.label),
      kind: 'hypothesis',
      label: hypothesis.label,
      linkedNodeIds: [id],
      changed: true,
    });
  }
  const predicates = normalizePredicates(rawClauses, nodes);
  return {
    title: turn.title,
    assessment: turn.summary,
    status: 'Agent 分析',
    predicates,
    prolog: prologVerification || fallbackSymbolicSummary(predicates),
    graph: {title: turn.title, status: '异常与候选假说', nodes, edges},
    focusNodeIds: [(turn.hypotheses || []).length ? 'hypothesis-1' : target.id],
  };
}

export function discoverySnapshot(turn, evidence = [], parentState = null, prologVerification = null, options = {}) {
  if (!parentState) {
    return legacyDiscoverySnapshot(turn, evidence, prologVerification);
  }

  const priorNodeIds = new Set((parentState.graph?.nodes || []).map((n) => n.id));
  const priorClauseMap = new Map((parentState.predicates || []).map((p) => [p.id, p]));

  const retired = new Set(options.retiredHypotheses || []);
  const nodes = (parentState.graph?.nodes || []).filter(n => !retired.has(n.id)).map((n) => ({
    ...structuredClone(n),
    isNew: false,
    groundedNew: false,
    accent: n.lane === 2,
  }));
  const nodeById = new Map(nodes.map((n) => [n.id, n]));
  const nodeIds = new Set(nodeById.keys());

  const edges = [];
  for (const e of parentState.graph?.edges || []) {
    addSafeEdge(edges, nodeIds, {...structuredClone(e), accent: false});
  }

  let target = targetNodeOf(nodes);
  if (!target) {
    target = {
      id: 'anomaly',
      label: '天王星 133″ 轨道偏差',
      detail: phenomenon,
      lane: 2,
      col: 0,
      order: 0,
      kind: 'observation',
      accent: true,
    };
    nodes.push(target);
    nodeById.set(target.id, target);
    nodeIds.add(target.id);
  }

  const clauseMap = new Map(
    (parentState.predicates || []).map((p) => [p.id, {...structuredClone(p), changed: false}]),
  );
  for (const id of retired) {
    clauseMap.delete('nc_' + id);
    clauseMap.delete('conflict_' + id);
  }
  const clauseDiff = {added: [], modified: []};
  const focusIds = [];

  function upsertNode(spec) {
    const id = cleanId(spec.id, 'node', spec.label);
    const existed = nodeById.has(id);
    if (existed) {
      const existing = nodeById.get(id);
      if (spec.label) existing.label = String(spec.label).slice(0, 48);
      if (spec.detail) existing.detail = String(spec.detail);
      if (spec.formula) existing.formula = String(spec.formula);
      if (spec.accent !== undefined) existing.accent = Boolean(spec.accent);
      if (spec.rejected !== undefined) existing.rejected = Boolean(spec.rejected);
      if (spec.badge) existing.badge = spec.badge;
      return existing;
    }
    const lane = [0, 1, 2].includes(spec.lane) ? spec.lane : 0;
    const created = {
      id,
      label: String(spec.label || id).slice(0, 48),
      lane,
      col: [0, 1, 2].includes(spec.col) ? spec.col : lane === 0 ? 1 : 0,
      order: Number.isFinite(spec.order)
        ? spec.order
        : nodes.filter((n) => n.lane === lane).length,
      kind: spec.kind || (lane === 1 ? 'hypothesis' : 'observation'),
      accent: Boolean(spec.accent),
      isNew: true,
      groundedNew: Boolean(spec.groundedNew),
      ...(spec.badge ? {badge: spec.badge} : {}),
      ...(spec.rejected ? {rejected: true} : {}),
      detail: String(spec.detail || spec.label || ''),
      ...(spec.formula ? {formula: String(spec.formula)} : {}),
    };
    nodes.push(created);
    nodeById.set(id, created);
    nodeIds.add(id);
    return created;
  }

  function upsertClause({id, code, kind, label, linkedNodeIds, sourceEvidenceId, isConflict = false}) {
    const cleanCode = sanitizeClauseCode(code, isConflict ? 'integrity_conflict' : 'grounded_fact', label);
    const cid = cleanId(id, 'nc', `${label}_${cleanCode}`);
    const prev = priorClauseMap.get(cid) || clauseMap.get(cid);
    const isModified = Boolean(prev && prev.code !== cleanCode);
    const isAdded = !priorClauseMap.has(cid);
    const entry = {
      id: cid,
      code: cleanCode,
      kind: normalizeClauseKind(kind, cleanCode),
      label: String(label || cid),
      linkedNodeIds: (linkedNodeIds || []).filter((nid) => nodeIds.has(nid)),
      ...(sourceEvidenceId ? {sourceEvidenceId} : {}),
      changed: isAdded || isModified,
    };
    clauseMap.set(cid, entry);
    if (isAdded && !clauseDiff.added.some((x) => x.id === cid)) {
      clauseDiff.added.push(entry);
    } else if (isModified && !clauseDiff.modified.some((x) => x.id === cid)) {
      clauseDiff.modified.push(entry);
    }
    return entry;
  }

  // 1. Ground evidence items & observations into Lane 0
  const evidenceNodeLookup = new Map();
  const allEvidence = [...evidence];
  for (const obs of turn.observations || []) {
    if (obs?.id && !allEvidence.some((x) => x.id === obs.id)) allEvidence.push(obs);
  }
  for (const item of allEvidence) {
    if (!item?.id || item.isActionOnly || item.category === 'action') continue;
    const evNodeId = cleanId(item.id, 'ev', item.title);
    const wasInParent = priorNodeIds.has(evNodeId);
    const evNode = upsertNode({
      id: evNodeId,
      label: item.title,
      lane: 0,
      col: 1,
      kind: item.kind === 'case-prediction' ? 'method' : 'observation',
      accent: !wasInParent,
      groundedNew: !wasInParent,
      detail: [item.text, item.source ? `来源：${item.source}` : ''].filter(Boolean).join('\n'),
    });
    evidenceNodeLookup.set(item.id, evNode.id);
    if (!wasInParent) focusIds.push(evNode.id);
    upsertClause({
      id: `ev_${evNode.id}`,
      code: `submitted_evidence(${prologAtom(item.id)}, ${prologAtom(item.title)}).`,
      kind: 'fact',
      label: `提交资料 · ${item.title}`,
      linkedNodeIds: [evNode.id],
    });
  }

  // 2. Ground LLM-extracted groundedFacts into Lane 0
  for (const [idx, gf] of (turn.groundedFacts || []).entries()) {
    if (!gf?.predicate && !gf?.label) continue;
    if (options.neptuneLab && String(gf.id).startsWith('tool_')) continue;
    const spec = gf.nodeSpec || {};
    const gfNodeId = cleanId(spec.id || gf.id, 'fact_ground', spec.label || gf.label || gf.predicate || idx);
    const wasInParent = priorNodeIds.has(gfNodeId);
    const gfNode = upsertNode({
      id: gfNodeId,
      label: spec.label || gf.label || `接地事实 ${idx + 1}`,
      lane: [0, 1, 2].includes(spec.lane) ? spec.lane : 0,
      col: [0, 1, 2].includes(spec.col) ? spec.col : 2,
      kind: spec.kind || 'observation',
      accent: !wasInParent,
      groundedNew: !wasInParent,
      badge: !wasInParent ? '新增接地' : undefined,
      detail: spec.detail || `【新增接地】${gf.label || ''}\nProlog: ${gf.predicate || ''}`.trim(),
      formula: spec.formula || gf.predicate,
    });
    if (gf.sourceEvidenceId && !evidenceNodeLookup.has(gf.sourceEvidenceId)) {
      evidenceNodeLookup.set(gf.sourceEvidenceId, gfNode.id);
    }
    upsertClause({
      id: gf.id || `gf_${gfNodeId}`,
      code: gf.predicate,
      kind: 'observation',
      label: gf.label || `数据接地 · ${gfNode.label}`,
      linkedNodeIds: [gfNode.id],
    });
  }

  // 3. Evolve hypotheses in Lane 1
  const kernelNode =
    nodes.find((n) => n.id === 'nep_perturbation_kernel') ||
    nodes.find((n) => n.lane === 0 && n.kind === 'method');

  const hypothesesToInclude = options.hypothesesOverride ?? (turn.hypotheses || []);
  for (const [idx, hyp] of hypothesesToInclude.entries()) {
    const isRejected = Boolean(options.prunedMode || hyp.status === 'falsified');
    const hypId = cleanId(hyp.id, 'hyp', hyp.label || idx);
    const hypNode = upsertNode({
      id: hypId,
      label: hyp.label,
      lane: 1,
      col: hyp.status === 'verified' ? 1 : 0,
      kind: hyp.status === 'verified' ? 'result' : 'hypothesis',
      accent: !isRejected,
      rejected: isRejected,
      badge: VERDICT_META[hyp.status]?.label,
      detail: [
        `状态：${VERDICT_META[hyp.status]?.label || '待检验'}`,
        hyp.mechanism,
        hyp.prediction ? `可区分预言：${hyp.prediction}` : '',
        hyp.test ? `检验判据：${hyp.test}` : '',
      ].filter(Boolean).join('\n'),
      formula: hyp.prologRule,
    });
    focusIds.unshift(hypNode.id);

    // Connect Lane 0 evidence / kernel -> Lane 1 hypothesis -> Lane 2 target
    for (const refId of hyp.evidence || []) {
      const fromId = evidenceNodeLookup.get(refId) || (nodeIds.has(refId) ? refId : null);
      if (fromId) {
        addSafeEdge(edges, nodeIds, {
          from: fromId,
          to: hypNode.id,
          type: 'evidence',
          label: isRejected ? '实测反驳' : '证据约束',
          accent: !isRejected,
          rejected: isRejected,
        });
      }
    }
    if (kernelNode && !edges.some((e) => e.to === hypNode.id)) {
      addSafeEdge(edges, nodeIds, {
        from: kernelNode.id,
        to: hypNode.id,
        type: 'inference',
        label: isRejected ? '一致性检验' : '动力学反演',
        accent: !isRejected,
      });
    }
    addSafeEdge(edges, nodeIds, {
      from: hypNode.id,
      to: target.id,
      type: isRejected ? 'context' : 'inference',
      label: isRejected
        ? '已证伪剪枝'
        : hyp.status === 'verified'
          ? '实证闭环解释'
          : hyp.status === 'supported'
            ? '主导解释路径'
            : '候选解释',
      accent: !isRejected,
      rejected: isRejected,
    });

    const ruleCode =
      hyp.prologRule ||
      `candidate_hypothesis(${prologAtom(hypId)}, ${prologAtom(hyp.label)}, status(${hyp.status || 'proposed'})).`;
    upsertClause({
      id: hyp.id ? `nc_${cleanId(hyp.id, 'hyp', hyp.label)}` : `nc_${hypId}`,
      code: ruleCode,
      kind: 'hypothesis',
      label: `${VERDICT_META[hyp.status]?.label || '候选假说'} · ${hyp.label}`,
      linkedNodeIds: [hypNode.id],
    });

    if ((isRejected || options.includeConflictCheck) && hyp.conflictRule) {
      upsertClause({
        id: `conflict_${hypId}`,
        code: hyp.conflictRule,
        kind: 'rule',
        label: `逻辑冲突检验 · ${hyp.label}`,
        linkedNodeIds: [hypNode.id],
        isConflict: true,
      });
    }
  }

  // 4. Apply symbolic rulePatches (only on non-pruned states unless explicitly requested)
  if (!options.prunedMode) {
    for (const [idx, patch] of (turn.rulePatches || []).entries()) {
      if (!patch?.prologRule) continue;
      if (options.neptuneLab && String(patch.id).startsWith('tool_')) continue;
      let anchorId = focusIds[0] || target.id;
      if (patch.nodeSpec?.id) {
        const specNode = upsertNode({
          ...patch.nodeSpec,
          lane: [0, 1, 2].includes(patch.nodeSpec.lane) ? patch.nodeSpec.lane : 0,
          accent: !priorNodeIds.has(patch.nodeSpec.id),
        });
        anchorId = specNode.id;
      }
      const replacement = patch.action === 'modify' ? priorClauseMap.get(patch.id) : null;
      const repairsRejected = parentState.prolog?.rejectedClauses?.some(item => item.id === patch.id);
      if (patch.action === 'modify' && !replacement && !repairsRejected) continue;
      upsertClause({
        id: patch.id || `patch_${idx + 1}_${hashId(patch.prologRule)}`,
        code: patch.prologRule,
        kind: replacement?.kind,
        label: `${replacement ? '规则修正' : '新增规则'} · ${patch.label || patch.id || '符号补丁'}`,
        linkedNodeIds: replacement?.linkedNodeIds || replacement?.nodeIds || [anchorId],
      });
    }
  }

  // Canonical archive and telescope records take precedence over model-written IDs.
  for (const clause of options.toolClauses || []) {
    const nodeId = evidenceNodeLookup.get(clause.sourceEvidenceId);
    upsertClause({...clause, linkedNodeIds: [nodeId || target.id]});
  }

  // 5. Add numerical perturbation node in Lane 1 when numericalModel is present
  if (!options.prunedMode && !options.numericalFailure && turn.numericalModel) {
    const simNode = upsertNode({
      id: 'numerical_model',
      label: turn.numericalModel.title || '数值模型',
      lane: 1,
      col: 1,
      kind: 'method',
      accent: true,
      detail: '用当前轮提出的数值模型执行检验。',
    });
    const leadHyp = nodes.findLast((n) => n.lane === 1 && n.id !== simNode.id && !n.rejected);
    if (leadHyp) {
      addSafeEdge(edges, nodeIds, {
        from: leadHyp.id,
        to: simNode.id,
        type: 'inference',
        label: '定量参数反演',
        accent: true,
      });
    } else if (kernelNode) {
      addSafeEdge(edges, nodeIds, {
        from: kernelNode.id,
        to: simNode.id,
        type: 'inference',
        label: '摄动数值积分',
        accent: true,
      });
    }
    addSafeEdge(edges, nodeIds, {
      from: simNode.id,
      to: target.id,
      type: 'inference',
      label: '检验目标现象',
      accent: true,
    });
    focusIds.unshift(simNode.id);
  }

  const predicates = normalizePredicates([...clauseMap.values()], nodes);
  const prolog = prologVerification || fallbackSymbolicSummary(predicates);

  // Determine sourceStatus, status label, and Q score
  const checked = prologVerification?.ok === true;
  const checkFailed = prologVerification?.ok === false;
  const verified = hasVerifiedDiscovery(prologVerification, {...options, evidence});
  const hasPrediction = (checked && prolog.predictions?.length > 0) ||
    (prolog.toolVerification?.ok && prolog.toolVerification.predictions?.length > 0);
  const hasSupport =
    prolog.explanations?.length > 0 ||
    hypothesesToInclude.some((h) => h.status === 'supported');

  let sourceStatus = 'exploring';
  let status = '约束接地 · 探索中';
  const parentQ = Number.isFinite(parentState.q) ? parentState.q : 0.35;
  let q = Math.min(0.66, Math.max(parentQ + 0.14, 0.5));

  if (options.prunedMode && checked && prolog.conflicts?.length > 0) {
    sourceStatus = 'pruned';
    status = '已证伪剪枝';
    q = options.prunedQ ?? 0.12;
  } else if (verified) {
    sourceStatus = 'discovered';
    status = options.neptuneLab ? '预测获模拟观测支持' : '实证闭环';
    q = 0.99;
    if (options.neptuneLab) target.label = '天王星 133″ 偏差 · 外行星预测获模拟支持';
    target.kind = 'result';
  } else if (hasPrediction) {
    sourceStatus = 'partial';
    status = '定量预言待测';
    q = Math.min(0.92, Math.max(parentQ + 0.14, 0.88));
  } else if (checkFailed) {
    status = '符号校验失败 · 待修复';
  } else if (checked && prolog.conflicts?.length > 0) {
    status = '主线规则有冲突 · 待修正';
  } else if (hasSupport) {
    sourceStatus = 'partial';
    status = '假说获支持';
    q = Math.min(0.84, Math.max(parentQ + 0.16, 0.7));
  }

  const changedCount = predicates.filter((p) => p.changed).length;
  const addedNodes = nodes.filter((n) => !priorNodeIds.has(n.id)).length;
  let title = turn.title;
  let assessment = turn.summary;
  if (options.neptuneLab && prologVerification && (checkFailed || options.numericalFailure)) {
    if (verified) {
      title = '模拟巡天命中预测天区';
      assessment = '模拟观测支持已记录的位置预报。';
    } else if (prolog.toolVerification?.ok && prolog.toolVerification.predictions?.length) {
      title = '巡天预报待模拟观测';
      assessment = '档案预报已通过符号校验，等待检验天区。';
    } else {
      title = checkFailed ? '符号规则待修复' : '数值模型待修复';
      assessment = checkFailed ? '本轮规则校验失败，已保留原有规则和观测记录。' : '本轮数值模型未通过校验。';
    }
  }

  return {
    title: options.titleOverride || title,
    shortTitle: options.shortTitleOverride || title,
    assessment: options.assessmentOverride || assessment,
    diagnosis: options.diagnosisOverride || assessment,
    status,
    sourceStatus,
    q: Number(q.toFixed(2)),
    delta: `新增 ${addedNodes} 个图谱节点，更新 ${changedCount} 条 Prolog 子句。`,
    predicates,
    prolog,
    clauseDiff,
    graph: {
      title: options.titleOverride || title,
      status,
      nodes,
      edges,
    },
    focusNodeIds: focusIds.length ? [focusIds[0]] : [target.id],
  };
}

export async function evolveDiscoveryTurn({
  session,
  referenceStates = [],
  turn,
  evidence = [],
  parentState,
  entryId,
  verifyFn,
}) {
  const baseParent = parentState || seedDiscoveryState();
  const run = turn.numericalModel ? evaluate(turn.numericalModel) : null;
  const verificationContext = {
    neptuneLab: session.reference === 'neptune-lab',
    numericalFailure: Boolean(turn.numericalError || (run && (!run.ok || run.checks.some(check => !check.passed)))),
  };
  const toolClauses = verificationContext.neptuneLab ? neptuneToolClauses(evidence) : [];
  const toolVerification = toolClauses.some(clause => clause.id === 'tool_forecast_window')
    ? await verifyDiscoveryClauses(toolClauses, verifyFn) : undefined;
  const options = {...verificationContext, toolClauses};
  const snapshot = (contents, proof = null, overrides = {}) =>
    discoverySnapshot(contents, evidence, baseParent, proof, {...options, ...overrides});
  const grounded = snapshot({...turn, hypotheses: [], rulePatches: [], numericalModel: null});
  const baseline = await verifyDiscoveryClauses(grounded.predicates, verifyFn);
  function addedConflicts(proof, before) {
    if (!proof.ok || !before.ok) return [];
    return (proof.conflicts || []).filter(conflict => !(before.conflicts || []).some(old =>
      old.conflictType === conflict.conflictType && old.detail === conflict.detail));
  }

  const allStates = [...referenceStates, ...(session.states || [])];
  const ancestorIds = new Set();
  for (let state = baseParent; state && !ancestorIds.has(state.id); state = allStates.find(s => s.id === state.parent)) {
    ancestorIds.add(state.id);
  }
  function archivedProof(title, codes, conflicts) {
    return allStates.some(state => ancestorIds.has(state.parent) && state.sourceStatus === 'pruned' &&
      state.shortTitle === title && codes.every(code => state.predicates?.some(p => p.code === code)) &&
      conflicts.every(c => state.prolog?.conflicts?.some(old => old.conflictType === c.conflictType && old.detail === c.detail)));
  }

  const falsified = [];
  const surviving = [];

  for (const hyp of turn.hypotheses || []) {
    const testSnap = snapshot(
      {...turn, hypotheses: [hyp], rulePatches: [], numericalModel: null},
      null,
      {prunedMode: hyp.status === 'falsified', includeConflictCheck: true},
    );
    const verif = await verifyDiscoveryClauses(testSnap.predicates, verifyFn);
    hyp._prologCheck = verif;
    const conflicts = addedConflicts(verif, baseline);
    if (conflicts.length) {
      hyp.status = 'falsified';
      falsified.push({hyp, verif: {...verif, conflicts}});
    } else {
      // Lab verification also depends on the final rule patch and the recorded telescope target.
      if (hyp.status === 'falsified' || (hyp.status === 'verified' &&
          (verificationContext.neptuneLab || !hasVerifiedDiscovery(verif, verificationContext)))) {
        hyp.status = 'proposed';
      }
      surviving.push(hyp);
    }
  }

  const prunedStates = [];
  for (const [idx, {hyp, verif}] of falsified.entries()) {
    const prunedQ = Number((0.09 + ((idx * 0.02) % 0.07)).toFixed(2));
    if (archivedProof(hyp.label, [hyp.prologRule, hyp.conflictRule].filter(Boolean), verif.conflicts)) continue;
    const prunedSnap = snapshot(
      {...turn, hypotheses: [hyp], rulePatches: [], numericalModel: null},
      verif,
      {
        prunedMode: true,
        prunedQ,
        titleOverride: `证伪剪枝 · ${hyp.label}`,
        shortTitleOverride: hyp.label,
        assessmentOverride: `${hyp.mechanism}\n剪枝依据：${hyp.test || '与实测观测约束冲突'}`,
        diagnosisOverride:
          verif.conflicts?.length
            ? `Scryer Prolog 冲突证明：${verif.conflicts.map((c) => `${c.conflictType}(${c.detail})`).join('；')}`
            : `已由实测约束证伪剪枝：${hyp.label}`,
      },
    );
    const prunedState = appendDiscoveryState(session, referenceStates, {
      ...prunedSnap,
      parent: baseParent.id || null,
    });
    prunedStates.push(prunedState);
  }

  options.retiredHypotheses = falsified.map(({hyp}) => cleanId(hyp.id, 'hyp', hyp.label));
  let accepted = {...turn, hypotheses: surviving};
  let draft = snapshot(accepted);
  let proof = await verifyDiscoveryClauses(draft.predicates, verifyFn);

  // Attribute a patch conflict only if the same trunk without that patch set passes
  // the corresponding query. Inherited conflicts are not new counterexamples.
  if (proof.ok && proof.conflicts?.length && turn.rulePatches?.length) {
    const withoutPatches = {...accepted, rulePatches: []};
    const cleanDraft = snapshot(withoutPatches);
    const clean = await verifyDiscoveryClauses(cleanDraft.predicates, verifyFn);
    const conflicts = addedConflicts(proof, clean);
    if (conflicts.length) {
      const previous = archivedProof('冲突规则补丁', turn.rulePatches.map(patch => patch.prologRule), conflicts);
      if (!previous) prunedStates.push(appendDiscoveryState(session, referenceStates, {
        ...draft,
        parent: baseParent.id || null,
        title: `规则冲突剪枝 · ${turn.title}`,
        shortTitle: '冲突规则补丁',
        status: '已证伪剪枝',
        sourceStatus: 'pruned',
        q: 0.11,
        prolog: {...proof, conflicts},
      }));
      accepted = withoutPatches;
      draft = cleanDraft;
      proof = clean;
    }
  }

  if (!proof.ok) {
    // Keep the failed attempt inspectable/reparable without making its new clauses
    // the starting program for every subsequent model call.
    const recorded = {...turn, groundedFacts: [], hypotheses: [], rulePatches: [], numericalModel: null};
    const retained = snapshot(recorded);
    const retainedById = new Map(retained.predicates.map(p => [p.id, p.code]));
    const rejectedClauses = draft.predicates.filter(p => retainedById.get(p.id) !== p.code)
      .map(({id, code}) => ({id, code}));
    proof = {...proof, rejectedClauses};
    accepted = recorded;
  }
  if (toolVerification) proof = {...proof, toolVerification};
  if (verificationContext.neptuneLab && hasVerifiedDiscovery(proof, {...options, evidence})) {
    const body = (toolVerification || proof).predictions?.[0]?.body;
    const candidate = accepted.hypotheses.find(hyp => hyp.id === body);
    if (candidate?.evidence?.some(id => evidence.some(item => item.id === id && item.testedBody === body && item.simulation?.outcome === 'hit')))
      candidate.status = 'verified';
  }
  const finalTrunk = snapshot(accepted, proof);
  const trunkState = appendDiscoveryState(session, referenceStates, {
    ...finalTrunk, parent: baseParent.id || null, entryId,
  });
  session.selectedState = trunkState.id;
  return {trunkState, prunedStates, prologVerification: proof, clauseDiff: finalTrunk.clauseDiff};
}

export function forkCaseToDiscovery(sourceCase, allSourceStates, targetStateId) {
  const list = Array.isArray(allSourceStates) && allSourceStates.length
    ? allSourceStates
    : sourceCase?.states || [];
  if (!list.length) {
    const seed = seedDiscoveryState();
    return {
      title: '海王星交互推演 · 分支',
      phenomenon,
      states: [{...seed, id: 'S0', created: Date.now()}],
      selectedState: 'S0',
      groundedEvidence: [],
    };
  }
  const idx = Math.max(
    0,
    list.findIndex((st) => st.id === targetStateId),
  );
  const clonedStates = structuredClone(list.slice(0, idx + 1));
  const selected = clonedStates.at(-1);

  const baseName = String(sourceCase?.title || '完整案例').replace(/（.*?）|\s*·.*$/, '');
  return {
    title: `${baseName} · 自 ${selected.id} 交互推演`,
    phenomenon: sourceCase?.question || phenomenon,
    states: clonedStates,
    selectedState: selected.id,
    groundedEvidence: [],
  };
}

export function renderDiscoveryBrief({
  neptuneLab = false,
  hasTurns,
  busy,
  configured,
  restart,
  forkedFrom,
  onStart,
}) {
  if (neptuneLab) return renderNeptuneBrief({hasTurns, busy, configured, restart});
  const card = el('section', null, 'case-exercise ns-brief-card');
  const head = el('div', null, 'ns-brief-top');
  const titleText = forkedFrom
    ? `${forkedFrom.sourceTitle || '案例'} · 源自 ${forkedFrom.stateId}`
    : '天王星 133″ 轨道异常';
  head.append(el('h2', titleText));
  if (hasTurns && restart) {
    const trigger = button('重置', restart, 'ns-brief-link');
    trigger.disabled = busy;
    head.append(trigger);
  }
  const desc = forkedFrom
    ? phenomenon
    : '1845 年前后，天王星实测位置较七大行星理论预测偏离约 133 角秒。让 Agent 提出解释、请求证据，并通过符号与数值检验逐步探索原因。';
  card.append(head, el('p', desc, 'ns-brief-desc'));
  if (!hasTurns && configured && onStart) {
    const start = button('开始研究', onStart, 'primary-btn');
    start.disabled = busy;
    card.append(start);
  }
  if (!configured) {
    card.append(el('p', '尚未连接推理服务，请先配置服务端密钥。', 'exercise-note'));
  }
  return card;
}

export function renderDiscoveryEvidence(item) {
  const details = el('details', null, 'discovery-source');
  details.append(el('summary', item.title), el('p', item.text));
  if (item.source) details.append(el('p', item.source, 'discovery-source-credit'));
  return details;
}

function renderMultiSeriesChart(run, activeIds) {
  const x = run.columns[0];
  const seriesCols = run.columns.slice(1).filter((c) => !activeIds || activeIds.includes(c.id));
  const wrap = el('figure', null, 'graph ns-sim-chart');
  if (!seriesCols.length || !run.rows.length) return wrap;

  const rows = run.rows;
  let ymin = Infinity;
  let ymax = -Infinity;
  for (const col of seriesCols) {
    for (const r of rows) {
      const v = r[col.id];
      if (Number.isFinite(v)) {
        if (v < ymin) ymin = v;
        if (v > ymax) ymax = v;
      }
    }
  }
  if (!Number.isFinite(ymin) || !Number.isFinite(ymax)) return wrap;
  if (ymin === ymax) {
    const pad = Math.abs(ymin) * 0.08 || 1;
    ymin -= pad;
    ymax += pad;
  } else {
    const pad = (ymax - ymin) * 0.06;
    ymin -= pad;
    ymax += pad;
  }

  const svgNS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('viewBox', '0 0 620 220');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', `${x.label} 数值摄动仿真对比曲线`);

  function draw(tag, attrs, txt) {
    const node = document.createElementNS(svgNS, tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
    if (txt !== undefined) node.textContent = txt;
    svg.append(node);
  }

  const x0 = rows[0][x.id];
  const xSpan = rows.at(-1)[x.id] - x0 || 1;
  const px = (v) => 72 + ((v - x0) / xSpan) * 524;
  const py = (v) => 176 - ((v - ymin) / (ymax - ymin)) * 144;

  for (let i = 0; i < 5; i++) {
    const yy = 32 + i * 36;
    draw('line', {x1: 72, x2: 596, y1: yy, y2: yy, stroke: '#e3e7df'});
    const val = ymax - ((ymax - ymin) * i) / 4;
    draw('text', {x: 66, y: yy + 4, 'text-anchor': 'end'}, Number(val.toPrecision(4)).toString());
  }
  if (ymin < 0 && ymax > 0) {
    draw('line', {
      x1: 72,
      x2: 596,
      y1: py(0).toFixed(1),
      y2: py(0).toFixed(1),
      stroke: '#b8c0b6',
      'stroke-dasharray': '3 3',
    });
  }
  for (let i = 0; i < 5; i++) {
    const xv = x0 + (xSpan * i) / 4;
    draw('text', {x: px(xv).toFixed(1), y: 198, 'text-anchor': 'middle'}, Number(xv.toPrecision(5)).toString());
  }

  const palette = [
    {stroke: '#b44437', dash: '5 4'},
    {stroke: '#235f59', dash: ''},
    {stroke: '#3c5fa8', dash: ''},
    {stroke: '#9b6b19', dash: '3 3'},
  ];

  const legend = el('div', null, 'ns-chart-legend');
  seriesCols.forEach((col, idx) => {
    const style =
      seriesCols.length === 1
        ? {stroke: '#235f59', dash: ''}
        : palette[idx % palette.length];
    const pts = rows
      .map((r) => `${px(r[x.id]).toFixed(2)},${py(r[col.id]).toFixed(2)}`)
      .join(' ');
    draw('polyline', {
      points: pts,
      fill: 'none',
      stroke: style.stroke,
      'stroke-width': idx === 1 || seriesCols.length === 1 ? '2.5' : '2',
      ...(style.dash ? {'stroke-dasharray': style.dash} : {}),
    });
    const item = el('span', null, 'ns-legend-item');
    const swatch = el('i', null, 'ns-legend-swatch');
    swatch.style.borderTopColor = style.stroke;
    if (style.dash) swatch.style.borderTopStyle = 'dashed';
    item.append(swatch, document.createTextNode(`${col.label || col.id}`));
    legend.append(item);
  });

  wrap.append(
    legend,
    svg,
    el('figcaption', `横轴：${x.label || x.id} [${x.unit}]  ·  采样点：${rows.length}`),
  );
  return wrap;
}

function renderNumericalKernel(entry, model, onParameterChange) {
  const host = el('div', null, 'ns-numerical-box');
  function draw() {
    host.replaceChildren();
    const overrides = entry.numericalOverrides || {};
    const run = evaluate(model, overrides);
    const head = el('div', null, 'ns-numerical-head');
    head.append(
      el('strong', `📐 ${model.title || '数值计算核'}`),
      el('span', run.ok ? `RK4 / 采样 ${run.rows.length} 步` : '数值求值异常', 'ns-engine-meta'),
    );
    host.append(head);

    if (!run.ok) {
      host.append(el('p', '数值模型求值未通过：' + run.errors.join('；'), 'error'));
      return;
    }

    if (Array.isArray(model.parameters) && model.parameters.length) {
      const form = el('div', null, 'ns-param-grid');
      for (const p of model.parameters) {
        const currentVal = overrides[p.id] ?? p.value;
        const card = el('label', null, 'ns-param-control');
        const top = el('div', null, 'ns-param-label');
        const valTag = el('code', `${nf(currentVal)}${p.unit && p.unit !== '1' ? ' ' + p.unit : ''}`);
        top.append(el('span', p.label || p.id), valTag);
        card.append(top);

        const hasRange = Number.isFinite(p.min) && Number.isFinite(p.max) && p.max > p.min;
        if (hasRange) {
          const slider = el('input');
          slider.type = 'range';
          slider.min = String(p.min);
          slider.max = String(p.max);
          slider.step = String(Number(((p.max - p.min) / 100).toPrecision(3)) || 'any');
          slider.value = String(currentVal);
          slider.setAttribute('aria-label', p.label || p.id);
          slider.oninput = () => {
            valTag.textContent = `${nf(slider.valueAsNumber)}${p.unit && p.unit !== '1' ? ' ' + p.unit : ''}`;
          };
          slider.onchange = () => {
            const nextOverrides = {...(entry.numericalOverrides || {}), [p.id]: slider.valueAsNumber};
            const check = evaluate(model, nextOverrides);
            if (check.ok) {
              entry.numericalOverrides = nextOverrides;
              onParameterChange?.(nextOverrides);
              draw();
            }
          };
          card.append(slider);
        } else {
          const num = el('input');
          num.type = 'number';
          num.step = 'any';
          num.value = String(currentVal);
          num.onchange = () => {
            if (!Number.isFinite(num.valueAsNumber)) return;
            const nextOverrides = {...(entry.numericalOverrides || {}), [p.id]: num.valueAsNumber};
            const check = evaluate(model, nextOverrides);
            if (check.ok) {
              entry.numericalOverrides = nextOverrides;
              onParameterChange?.(nextOverrides);
              draw();
            }
          };
          card.append(num);
        }
        form.append(card);
      }
      if (Object.keys(overrides).length > 0) {
        const resetBtn = button(
          '恢复模型初值',
          () => {
            entry.numericalOverrides = {};
            onParameterChange?.({});
            draw();
          },
          'mini',
        );
        form.append(resetBtn);
      }
      host.append(form);
    }

    const units = new Set(run.columns.slice(1).map((c) => c.unit));
    if (units.size <= 1) {
      host.append(renderMultiSeriesChart(run));
    } else {
      const sel = el('select', null, 'ns-series-select');
      for (const col of run.columns.slice(1)) {
        const opt = el('option', `${col.label || col.id} [${col.unit}]`);
        opt.value = col.id;
        sel.append(opt);
      }
      const chartHost = el('div');
      const redrawSeries = () => chartHost.replaceChildren(renderMultiSeriesChart(run, [sel.value]));
      sel.onchange = redrawSeries;
      redrawSeries();
      host.append(sel, chartHost);
    }

    if (run.checks?.length) {
      const checksWrap = el('div', null, 'ns-checks');
      for (const c of run.checks) {
        const row = el('div', null, 'ns-check-row ' + (c.passed ? 'is-pass' : 'is-fail'));
        row.append(
          el('span', c.passed ? '✓ 检验通过' : '✕ 检验未过', 'ns-check-pill'),
          el('strong', c.label),
          el('small', c.detail),
        );
        checksWrap.append(row);
      }
      host.append(checksWrap);
    }
  }
  draw();
  return host;
}

function populateDiscoveryAudit(audit, entry, {verdictFor, inspect, inspectLogic, inspectTree, onNumericalChange, unverifiedDraft}) {
  const turn = entry.discovery;
  if (unverifiedDraft) {
    const draft = el('section', null, 'ns-stage');
    draft.append(el('h3', '模型原始提议 · 未通过本轮检验'));
    if (turn.title) draft.append(el('strong', turn.title));
    if (turn.summary) draft.append(el('p', turn.summary));
    audit.append(draft);
  }
  // Stage 1: Data Grounding
  const stage1 = el('section', null, 'ns-stage');
  const s1Head = el('div', null, 'ns-stage-head');
  s1Head.append(el('span', '01', 'ns-step-num'), el('h3', '数据接地 · Data Grounding'));
  stage1.append(s1Head);

  const submitted = entry.submittedEvidence || [];
  const observations = turn.observations || [];
  const seenGroundedPreds = new Set();
  const groundedFacts = [];
  for (const gf of turn.groundedFacts || []) {
    const key = String(gf?.predicate || '').trim();
    if (!key || seenGroundedPreds.has(key)) continue;
    seenGroundedPreds.add(key);
    groundedFacts.push(gf);
  }

  if (!submitted.length && !observations.length && !groundedFacts.length) {
    stage1.append(el('p', '沿用已接地观测约束基线，本轮聚焦假说形式化与一致性推演。', 'ns-muted-note'));
  } else {
    for (const item of [...submitted, ...observations]) {
      if (item?.title && item?.text) stage1.append(renderDiscoveryEvidence(item));
    }
    if (groundedFacts.length) {
      const codeBox = el('div', null, 'ns-code-list');
      for (const gf of groundedFacts) {
        if (!gf?.predicate) continue;
        const row = el('div', null, 'ns-clause-row is-grounded');
        row.append(
          el('span', '+ 新增接地', 'ns-diff-tag is-add'),
          el('code', gf.predicate, 'ns-prolog-code'),
        );
        if (gf.label) row.append(el('small', gf.label, 'ns-clause-note'));
        codeBox.append(row);
      }
      stage1.append(codeBox);
    }
  }
  audit.append(stage1);

  // Stage 2: Abduction & Symbolic Patch
  const stage2 = el('section', null, 'ns-stage');
  const s2Head = el('div', null, 'ns-stage-head');
  s2Head.append(el('span', '02', 'ns-step-num'), el('h3', '假说与符号知识修改 · Abduction & Symbolic Patch'));
  stage2.append(s2Head);

  for (const hypothesis of turn.hypotheses || []) {
    const verdict = verdictFor(hypothesis.status);
    const card = el('article', null, `discovery-hypothesis ${verdict.cls}`);
    const heading = el('header');
    heading.append(
      el('h4', hypothesis.label),
      el('span', verdict.label, `discovery-verdict ${verdict.cls}`),
    );
    card.append(heading, el('p', hypothesis.mechanism));
    if (hypothesis._prologCheck?.ok === false && hypothesis._prologCheck.error)
      card.append(el('p', hypothesis._prologCheck.error, 'error'));
    const dl = el('dl');
    for (const [label, text] of [
      ['可区分预言', hypothesis.prediction],
      ['检验判据', hypothesis.test],
    ]) {
      if (text) dl.append(el('dt', label), el('dd', text));
    }
    card.append(dl);

    if (hypothesis.prologRule || hypothesis.conflictRule) {
      const diffWrap = el('div', null, 'ns-code-list');
      if (hypothesis.prologRule) {
        const rRow = el('div', null, 'ns-clause-row');
        rRow.append(
          el('span', hypothesis.status === 'falsified' ? '✂ Pruned' : '+ Added', 'ns-diff-tag ' + (hypothesis.status === 'falsified' ? 'is-prune' : 'is-add')),
          el('code', hypothesis.prologRule, 'ns-prolog-code'),
        );
        diffWrap.append(rRow);
      }
      if (hypothesis.conflictRule) {
        const cRow = el('div', null, 'ns-clause-row');
        cRow.append(
          el('span', '! Conflict', 'ns-diff-tag is-prune'),
          el('code', hypothesis.conflictRule, 'ns-prolog-code'),
        );
        diffWrap.append(cRow);
      }
      card.append(diffWrap);
    }
    stage2.append(card);
  }

  const patches = turn.rulePatches || [];
  const diffFallback = !patches.length && entry.clauseDiff
    ? [
        ...(entry.clauseDiff.added || []).slice(0, 4).map((c) => ({action: 'add', label: c.label, prologRule: c.code})),
        ...(entry.clauseDiff.modified || []).slice(0, 4).map((c) => ({action: 'modify', label: c.label, prologRule: c.code})),
      ]
    : patches;
  if (diffFallback.length) {
    const patchBox = el('div', null, 'ns-patch-box');
    patchBox.append(el('div', '符号知识库子句变更 (Prolog Diff)', 'ns-subhead'));
    for (const p of diffFallback) {
      const isMod = p.action === 'modify';
      const row = el('div', null, 'ns-clause-row');
      row.append(
        el('span', isMod ? '~ Modified' : '+ Added', 'ns-diff-tag ' + (isMod ? 'is-mod' : 'is-add')),
        el('code', p.prologRule, 'ns-prolog-code'),
      );
      if (p.label) row.append(el('small', p.label, 'ns-clause-note'));
      patchBox.append(row);
    }
    stage2.append(patchBox);
  }
  audit.append(stage2);
  // Stage 3: Dual-Engine Verification (Scryer Prolog WASM + Numerical Kernel)
  const stage3 = el('section', null, 'ns-stage');
  const s3Head = el('div', null, 'ns-stage-head');
  s3Head.append(el('span', '03', 'ns-step-num'), el('h3', '双引擎验证 · Scryer Prolog + 数值计算核'));
  stage3.append(s3Head);

  const verif = entry.prologVerification || {};
  const symBox = el('div', null, 'ns-symbolic-box');
  const symTop = el('div', null, 'ns-symbolic-top');

  let badgeText = verif.ok === true ? '未导出已定义的冲突' : '尚无执行结果';
  let badgeCls = verif.ok === true ? 'is-pass' : 'is-fail';
  if (verif.ok === false && verif.error) {
    badgeText = '✕ 符号校验失败 · ' + verif.error;
    badgeCls = 'is-fail';
  } else if (verif.conflicts?.length) {
    badgeText = `✕ 检测到 ${verif.conflicts.length} 项逻辑冲突 (integrity_conflict)`;
    badgeCls = 'is-fail';
  } else if (verif.verified?.length) {
    badgeText = '已导出实证验证谓词（依赖所提交证据与规则）';
    badgeCls = 'is-verified';
  } else if (verif.predictions?.length) {
    badgeText = '✓ 定量可检验预言已导出 (testable_prediction)';
    badgeCls = 'is-pass';
  } else if (verif.explanations?.length) {
    badgeText = '已导出候选解释 (explains_anomaly)';
    badgeCls = 'is-pass';
  }

  symTop.append(
    el('span', `${verif.engine || 'Scryer Prolog (WASM)'} · ${badgeText}`, `ns-prolog-badge ${badgeCls}`),
    el(
      'span',
      `${verif.clauseCount || 0} 子句${Number.isFinite(verif.elapsedMs) && verif.elapsedMs > 0 ? ` · ${verif.elapsedMs.toFixed ? verif.elapsedMs.toFixed(1) : verif.elapsedMs} ms` : ''}`,
      'ns-engine-meta',
    ),
  );
  symBox.append(symTop);

  const proofLines = [];
  for (const c of verif.conflicts || []) {
    proofLines.push(`integrity_conflict(${c.conflictType}, ${c.detail})`);
  }
  for (const ps of entry.prunedStates || []) {
    for (const c of ps.prolog?.conflicts || []) {
      proofLines.push(`[已剪枝 ${ps.id}] integrity_conflict(${c.conflictType}, ${c.detail})`);
    }
  }
  for (const ex of verif.explanations || []) {
    proofLines.push(`explains_anomaly(${ex.target}, ${ex.by})`);
  }
  for (const pr of verif.predictions || []) {
    proofLines.push(`testable_prediction(${pr.body}, ${pr.lon}, ±${pr.tol}, mag=${pr.mag}, disk=${pr.disk})`);
  }
  for (const vf of verif.verified || []) {
    proofLines.push(`empirically_verified(${vf.body}, ${vf.match})`);
  }
  for (const ep of verif.explainedPhenomena || []) {
    proofLines.push(`explained_phenomenon(${ep.phenomenon}, ${ep.by})`);
  }
  const toolProof = verif.toolVerification;
  const causes = {
    old_catalog_as_sole_cause: '仅用古星表误差解释残差',
    single_station_as_sole_cause: '仅用单台仪器偏差解释残差',
  };
  const archiveProof = toolProof?.ok ? toolProof : verif;
  if (archiveProof.ok) {
    for (const cause of archiveProof.ruledOut || []) {
      if (Object.hasOwn(causes, cause)) proofLines.unshift(`case_rules_out(${cause}) · 排除“${causes[cause]}”`);
    }
  }
  if (toolProof) {
    const independent = el('div', null, 'ns-proof-list');
    independent.append(el('strong', '档案与模拟报告的独立查询'));
    if (!toolProof.ok) independent.append(el('p', toolProof.error || '查询未完成', 'error'));
    for (const p of toolProof.predictions || [])
      independent.append(el('code', `testable_prediction(${p.body}, ${p.lon}, ${p.tol}, ${p.mag}, ${p.disk})`, 'ns-proof-line'));
    for (const v of toolProof.verified || [])
      independent.append(el('code', `empirically_verified(${v.body}, ${v.match})`, 'ns-proof-line'));
    symBox.append(independent);
  }
  if (proofLines.length) {
    const proofList = el('div', null, 'ns-proof-list');
    for (const line of proofLines.slice(0, 6)) {
      proofList.append(el('code', line, 'ns-proof-line'));
    }
    symBox.append(proofList);
  }

  const symActions = el('div', null, 'ns-sym-actions');
  if (inspectLogic) {
    symActions.append(button('在符号知识库中查验', inspectLogic, 'tool-btn'));
  }
  if (inspectTree) {
    symActions.append(button('查看状态搜索树', inspectTree, 'tool-btn'));
  }
  if (inspect) {
    symActions.append(button('定位本轮知识网络', inspect, 'tool-btn'));
  }
  symBox.append(symActions);
  stage3.append(symBox);

  if (turn.numericalError) {
    stage3.append(el('p', '数值模型无法执行：' + turn.numericalError, 'error'));
  } else if (turn.numericalModel) {
    stage3.append(renderNumericalKernel(entry, turn.numericalModel, onNumericalChange));
  }
  audit.append(stage3);
}

export function renderDiscoveryTurn(
  entry,
  {useSuggestion, submitSuggestion, inspect, inspectLogic, inspectTree, selectPrunedState, canContinue, onNumericalChange, neptuneLab = false, groundedIds = [], executeAction, action: selectedAction, previouslyPrunedLabels = []},
) {
  const turn = entry.discovery;
  const block = el('section', null, neptuneLab ? 'discovery-turn demo-reply' : 'discovery-turn ns-turn-card');
  const run = turn.numericalError
    ? {ok: false, errors: [turn.numericalError]}
    : turn.numericalModel ? evaluate(turn.numericalModel, entry.numericalOverrides || {}) : null;
  const numericalFailure = Boolean(run && (!run.ok || run.checks.some(c => !c.passed)));
  const action = selectedAction === undefined ? resolveResearchAction(turn, {
    archives: neptuneLab ? NEPTUNE_OBSERVATION_ARCHIVES : [],
    groundedIds,
    evidence: entry.context?.evidence || [],
    verification: entry.prologVerification, numericalRun: run,
    numericalFailure, followUpAfterTest: Boolean(entry.context?.followUpAfterTest),
  }) : selectedAction;

  const verified = !entry.context?.followUpAfterTest && hasVerifiedDiscovery(entry.prologVerification, {
    neptuneLab, numericalFailure, evidence: entry.context?.evidence || [],
  });
  const modelFailed = entry.prologVerification?.ok !== true || Boolean(entry.prologVerification?.conflicts?.length) ||
    numericalFailure || Boolean(turn.hypotheses?.some(h => h._prologCheck?.ok === false));
  function verdictFor(status) {
    if (neptuneLab && modelFailed) return VERDICT_META.proposed;
    if (neptuneLab && status === 'verified') {
      return verified ? {...VERDICT_META.verified, label: '模拟观测支持'} : VERDICT_META.proposed;
    }
    return VERDICT_META[status] || VERDICT_META.proposed;
  }

  // Turn Header
  const head = el('header', null, 'ns-turn-head');
  const titleRow = el('div', null, 'ns-turn-title-row');
  if (entry.stateId && !neptuneLab) titleRow.append(el('span', entry.stateId, 'ns-state-code'));
  const finding = neptuneLab ? neptuneTurnFinding(entry, {
    action, verified, failed: modelFailed, previouslyPrunedLabels,
  }) : turn;
  if (neptuneLab) head.append(renderNeptuneTrace(entry, run, verified, previouslyPrunedLabels));
  titleRow.append(el('h2', finding.title));
  head.append(titleRow);
  if (finding.summary) head.append(el('p', finding.summary, 'ns-turn-summary'));
  const ver = entry.prologVerification;
  const counts = [
    `${turn.groundedFacts?.length || 0} 条接地事实`,
    `${entry.prunedStates?.length || 0} 个冲突分支`,
    ver?.ok === true ? '符号查询已执行' : '符号校验待完成',
  ];
  if (!neptuneLab) head.append(el('p', counts.join(' · '), 'ns-muted-note'));

  if (!neptuneLab && Array.isArray(entry.prunedStates) && entry.prunedStates.length) {
    const prunedBar = el('div', null, 'ns-pruned-callout');
    prunedBar.append(
      el('span', `✂ 本轮证伪剪枝 ${entry.prunedStates.length} 条冲突分支：`, 'ns-pruned-label'),
    );
    for (const ps of entry.prunedStates) {
      const b = button(
        `${ps.id} · ${ps.shortTitle || ps.title}`,
        () => selectPrunedState?.(ps.id),
        'ns-pruned-pill',
      );
      b.title = ps.diagnosis || '点击在状态搜索树与符号库中查看冲突证明';
      prunedBar.append(b);
    }
    head.append(prunedBar);
  }
  block.append(head);

  // Full technical audit stays accessible without dominating the narrative.
  const audit = el('details', null, 'ns-audit-details');
  audit.append(el('summary', neptuneLab && modelFailed ? '查看执行错误与模型草稿' : '查看证据与规则'));
  if (!neptuneLab && turn.hypotheses?.length) {
    const overview = el('section', null, 'ns-hypothesis-overview');
    overview.append(el('h3', '本轮假说检验'));
    for (const hyp of turn.hypotheses) {
      const verdict = verdictFor(hyp.status);
      const item = el('article', null, `discovery-hypothesis ${verdict.cls}`);
      const header = el('header');
      header.append(el('h4', hyp.label), el('span', verdict.label, `discovery-verdict ${verdict.cls}`));
      item.append(header);
      item.append(el('p', hyp.test || hyp.mechanism));
      overview.append(item);
    }
    block.append(overview);
  }

  function populateAudit() {
    populateDiscoveryAudit(audit, entry, {verdictFor, inspect, inspectLogic, inspectTree, onNumericalChange, unverifiedDraft: neptuneLab && modelFailed});
  }
  if (neptuneLab) {
    audit.ontoggle = () => {
      if (audit.open && audit.childElementCount === 1) populateAudit();
    };
  } else populateAudit();
  block.append(audit);

  // Show only the selected research action; never a permanent tool menu.
  if (canContinue && action) {
    const next = el('section', null, 'ns-stage ns-agent-action');
    if (neptuneLab) {
      if (action.action === 'ask_user' && !modelFailed) {
        next.append(el('p', action.question || action.label || action.prompt));
        if (action.reason && action.reason !== next.textContent) next.append(el('small', action.reason));
      } else if (action.action !== 'conclude' && executeAction && submitSuggestion) {
        const labels = {
          request_experiment: '执行模拟观测',
          repair: '重新校验模型',
          continue: '继续自动推演',
          request_evidence: '继续调取档案',
        };
        if (labels[action.action]) next.append(button(labels[action.action], () => executeAction(action), 'primary-btn'));
      }
    } else if (action.action === 'conclude') {
      next.append(el('h3', '研究结论'), el('strong', action.label), el('p', action.reason));
    } else {
      next.append(el('h3', '下一步探索建议'), el('strong', action.label));
      if (action.reason) next.append(el('p', action.reason));
      if (action.action === 'ask_user' && submitSuggestion) {
        next.append(button('按此方向继续分析', () => submitSuggestion(action), 'tool-btn'));
      } else if (action.action === 'continue' && executeAction && submitSuggestion) {
        next.append(button('继续研究', () => executeAction(action), 'primary-btn'));
      }
    }
    if (next.childElementCount) block.append(next);
  }

  return block;
}
