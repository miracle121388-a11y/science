import {renderStepReview} from './step-review.js';
import {renderBuild} from './build-view.js';
import {
  newDraft,
  applySuggestions,
  chooseRoute,
  comparisonDraft,
  compareInvestigations,
  appendState,
  confirmKnown,
  startVersions,
  resultState,
  statesOf,
  currentState,
  readArchive,
} from './discovery.js';
import {mountCasebook} from './casebook.js';
import {renderCaseReplay} from './case-replay.js';
import {
  appendDiscoveryState,
  discoverySnapshot,
  evolveDiscoveryTurn,
  forkCaseToDiscovery,
  phenomenon,
  renderDiscoveryBrief,
  renderDiscoveryEvidence,
  renderDiscoveryTurn,
  renderEvidenceChoices,
  NEPTUNE_OBSERVATION_ARCHIVES,
  simulateTelescopeObservation,
  seedDiscoveryState,
  verifyDiscoveryClauses,
} from './live-discovery.js';
import {atlas, fresh, takeContext, graphEditor, focusGraphNode, ensureKnowledgeOpen} from './atlas.js';
import {job, library, cloudUI} from './workspace.js';
import {loadSessions, saveSession} from './db.js';
import {el, button, dialog, notify, download} from './ui.js';
import {researchContext} from './library-context.js';
import {openSourceLibrary} from './source-library.js';
import {researchTree} from './research-tree.js';
import {renderSharedTree} from './casebook.js';
import {shareResearch} from './share.js';
import {material} from './materials.js';
import {resultView, exportEntry} from './results.js';
import {examples} from './examples.js';
import {evaluate} from './engine.js';
import {guideResearch, researchFingerprint, recoverArchiveVerification} from './guided-research.js';
import {confirmsExperiment, resolveResearchAction} from './research-actions.js';
const $ = (s) => document.querySelector(s),
  byId = new Map(),
  busy = new Set();
let active = null;
let capabilities = {};
const outlines = new Map();
const manualToolsOpen = new WeakMap();
const guidedRuns = new WeakMap();
const recoveringProofs = new WeakMap();
const draftSaves = new Map();
let threadSession, threadGroups = new WeakMap();
const neptuneQuestion = '天王星的实际位置为什么偏离预测约 133 角秒？请比较可能的解释，并用观测资料检验。';
let bookView, bookKey, bookSession, bookMemory = {};
const referenceLoaders = new Map([
  ['pluto', async () => (await import('./pluto-case.js')).plutoCase],
  ['uranus', async () => (await import('./uranus-case.js')).uranusCase],
  ['neptune', async () => (await import('./neptune-case.js')).neptuneCase],
  ['neptune-lab', async () => ({title: '海王星发现 · 交互式工作台'})],
]);
const referenceCases = new Map();
async function loadReference(id) {
  if (!referenceCases.has(id)) referenceCases.set(id, await referenceLoaders.get(id)());
  return referenceCases.get(id);
}
const referenceOf = (session) => referenceCases.get(session?.reference);
const referenceStates = (session) => referenceOf(session)?.states || [];
const isDiscovery = (s) => Boolean(s && (s.reference === 'neptune-lab' || s.mode === 'discovery'));
const allStates = (s) => statesOf(s, referenceStates(s));
const stateOf = (s) => currentState(s, referenceStates(s));
function page(s) {
  if (s?.build) return 'build';
  if (!s || (!s.savedGraph && !allStates(s).length && !s.messages.length)) return 'start';
  return 'active';
}
const here = () => byId.get(active);
const walkthroughSession = (id) =>
  [...byId.values()]
    .filter((s) => s.reference === id && s.walkthrough)
    .sort((a, b) => b.updated - a.updated)[0];
function create() {
  if (here()) pauseGuidedRun(here());
  const s = {
    id: crypto.randomUUID(),
    title: '新研究',
    files: [],
    messages: [],
    updated: Date.now(),
  };
  byId.set(s.id, s);
  active = s.id;
  location.hash = s.id;
  return s;
}
function persist(s) {
  clearTimeout(draftSaves.get(s));
  draftSaves.delete(s);
  s.updated = Date.now();
  return saveSession(s).catch((e) => notify('本机保存失败：' + e.message));
}
let selectionRevision = 0;
async function select(s) {
  if (here() && here() !== s) {
    pauseGuidedRun(here());
    if (draftSaves.has(here())) persist(here());
  }
  const revision = ++selectionRevision;
  const referenceId = s?.reference || (s?.caseSource?.isReference ? 'pluto' : null);
  if (referenceId) {
    try {
      await loadReference(referenceId);
    } catch {
      notify('案例载入失败，请重试。');
      return;
    }
    if (revision !== selectionRevision) return;
  }
  if (s && !s.build && !allStates(s).length && (s.savedGraph || s.messages.some((m) => m.result))) {
    let parent = null;
    for (const m of s.messages.filter((m) => m.result)) {
      m.entryId ||= crypto.randomUUID();
      parent = resultState(s, referenceStates(s), m, parent).id;
    }
    if (s.savedGraph)
      appendState(s, referenceStates(s), {
        parent,
        title: s.title,
        graph: s.savedGraph,
        assessment: '已保存的研究图谱。',
      });
    persist(s);
  }
  if (s?.reference === 'neptune-lab') {
    await reconcileArchiveProof(s);
    if (revision !== selectionRevision) return;
  }
  active = s?.id || null;
  fresh();
  const caseQuery = s?.reference ? '?case=' + s.reference : '';
  history.replaceState(null, '', location.pathname + caseQuery + (s ? '#' + s.id : ''));
  if (s?.reference === 'neptune-lab' && !s.messages.length && !s.neptunePromptOffered) {
    if (!s.draft) s.draft = neptuneQuestion;
    s.neptunePromptOffered = true;
    persist(s);
  }
  $('#prompt').value = s?.draft || '';
  document.body.classList.remove('rail-open', 'files-open');
  document.querySelector('.scrim').hidden = true;
  render();
  syncPromptHeight();
  const stream = $('.agent-stream');
  stream.scrollTop = !personalReview(s) && s?.messages.length ? stream.scrollHeight : 0;
  if (
    s?.build &&
    ['known', 'hypothesis'].includes(s.build.step) &&
    !s.build.hypothesis &&
    !s.build.edited?.hypothesis
  )
    suggest(s);
}
function exportFile(entry, fmt) {
  exportEntry(entry, fmt).catch((e) => notify('导出失败：' + e.message));
}
function filePanel(s) {
  const dest = $('#fileList');
  dest.replaceChildren();
  const files = s?.files || [];
  const results = (s?.messages || []).filter((m) => m.result);
  if (!files.length && !results.length) {
    dest.append(el('p', '你添加的资料和象理生成的文件会显示在这里。', 'file-hint'));
    return;
  }
  for (const f of files) {
    const row = el('div', null, 'file-row');
    row.append(button(f.name, () => preview(s, f), 'file-link'));
    if (f.data) row.append(button('取点', () => extract(s, f), 'mini'));
    row.append(
      button(
        '移除',
        () => {
          s.files = s.files.filter((x) => x.id !== f.id);
          persist(s);
          render();
        },
        'mini',
      ),
    );
    dest.append(row);
  }
  for (const entry of results) {
    const name = entry.result.title || '研究结果';
    dest.append(el('h4', name, 'file-subtitle'));
    const group = el('div', null, 'export-files');
    for (const [key, label] of [
      ['html', '交互报告 · HTML'],
      ['ipynb', '计算笔记本 · IPYNB'],
      ['json', '符号规格 · JSON'],
      ['tex', '论文源码 · LaTeX'],
      ['pptx', '研究简报 · PPTX'],
      ['print', '打印报告 · PDF'],
      ...(entry.result.model && evaluate(entry.result.model, entry.overrides || {}).ok
        ? [['csv', '采样数据 · CSV']]
        : []),
    ])
      group.append(button(label, () => exportFile(entry, key), 'file-link'));
    dest.append(group);
  }
}
async function extract(s, f) {
  try {
    const {digitize} = await import('./digitizer.js');
    const res = await digitize(f);
    if (res) {
      s.files.push({...res, id: crypto.randomUUID()});
      await persist(s);
      render();
      notify('标定结果已加入会话文件');
    }
  } catch (e) {
    notify(e.message);
  }
}
async function preview(s, f) {
  const d = dialog(f.name);
  if (f.data) {
    const img = el('img');
    img.src = f.data;
    img.alt = f.name;
    img.className = 'preview-image';
    d.append(
      img,
      button('标定并提取数据', () => {
        d.close();
        extract(s, f);
      }),
    );
  } else d.append(el('pre', f.text || '暂无文本预览', 'preview-text'));
  d.append(button('下载文件', () => download(f.name, f.blob || f.text)));
  if (f.name.endsWith('.json')) {
    try {
      const obj = JSON.parse(f.blob ? await f.blob.text() : f.text);
      if (obj?.format === 'xiangli-casebook/1') {
        d.append(
          button(
            '载入完整推演案例',
            async () => {
              try {
                const {validateDiagram} = await import('./graph-edit.js');
                const data = readArchive(obj, validateDiagram);
                const copy = create();
                Object.assign(copy, data);
                await persist(copy);
                d.close();
                select(copy);
              } catch (e) {
                notify(e.message);
              }
            },
            'primary-btn',
          ),
        );
      }
      let r =
        obj.format === 'xiangli-research/1'
          ? obj.result
          : obj.axis
            ? {title: obj.title, answer: '已导入模型规格。', model: obj}
            : obj.facts
              ? {title: '逻辑规则', answer: '已导入规则与事实。', logic: obj}
              : null;
      if (obj.format === 'xiangli-dag/1' && obj.graph)
        d.append(
          button('载入知识图谱', async () => {
            try {
              const {validateDiagram} = await import('./graph-edit.js');
              s.savedGraph = validateDiagram(obj.graph);
              s.title = s.savedGraph.title;
              await persist(s);
              d.close();
              select(s);
            } catch (e) {
              notify(e.message);
            }
          }),
        );
      if (r && (r.model || r.logic || r.algebra)) {
        d.append(
          button('载入并运行规格', () => {
            s.messages.push({
              role: 'assistant',
              provider: '本地计算',
              result: r,
              overrides: obj.overrides || {},
            });
            s.title = r.title || s.title;
            persist(s);
            d.close();
            render();
          }),
        );
      }
    } catch {}
  }
}
// Keep navigation local to the open workspace, including projects created by older releases.
const reviewViews = new WeakMap();
function reviewView(session) {
  if (!reviewViews.has(session)) reviewViews.set(session, {record: false, graph: false});
  return reviewViews.get(session);
}
function personalReview(s) {
  return s && !s.build && !isDiscovery(s) && !s.reference && !s.caseSource && stateOf(s);
}
function renderReview(s) {
  const state = personalReview(s);
  const card = $('#stepReview'),
    toggle = $('#toggleRecord'),
    map = $('#toggleStepGraph');
  document.body.classList.toggle('personal-review', !!state);
  card.hidden = toggle.hidden = map.hidden = !state;
  $('#messages').hidden = false;
  if (!state) return;
  const view = reviewView(s),
    states = allStates(s);
  const entry = s.messages.find((m) => m.entryId && m.entryId === state.entryId);
  if (view.stateId !== state.id) { view.record=false; view.stateId=state.id; }
  const latest = s.messages.at(-1);
  const needsAttention = latest?.error || (latest?.plan && !latest.approved && !latest.superseded);
  function displayRecord(open) {
    $('#messages').hidden = !open;
    card.hidden = open;
    toggle.textContent = open ? '返回当前步骤' : '研究记录';
    toggle.setAttribute('aria-expanded', String(open));
  }
  displayRecord(view.record || !!needsAttention);
  toggle.onclick = () => {
    view.record = $('#messages').hidden;
    displayRecord(view.record);
  };
  function displayGraph(open) {
    view.graph = open;
    document.body.classList.toggle('step-graph-open', open);
    map.textContent = open ? '收起网络' : '展开网络';
    map.setAttribute('aria-expanded', String(open));
    if (open) requestAnimationFrame(() => window.dispatchEvent(new Event('resize')));
  }
  displayGraph(view.graph);
  map.onclick = () => displayGraph(!view.graph);
  const b = state.build;
  const compare =
    state.entryId && b?.routes?.length > 1 && states.some((x) => x.id === b.knownState);
  const choose = (item) => {
    view.record = false;
    s.selectedState = item.id;
    render();
    persist(s);
    scrollToAgentStart();
  };
  card.replaceChildren(
    renderStepReview(state, entry, states, {
      busy: busy.has(s.id),
      recalculate: (parameter, value) => {
        const overrides = {...(state.overrides || entry.overrides), [parameter.id]:value};
        const run = evaluate(entry.result.model, overrides);
        if (!run.ok) return notify(run.errors[0]);
        const updated = {...entry, entryId:crypto.randomUUID(), overrides, parentId:state.id,
          result:{...entry.result, title:(parameter.label || parameter.id)+' '+value+' '+parameter.unit,
            summary:''}};
        s.messages.push(updated);
        resultState(s, referenceStates(s), updated, state.id, true);
        persist(s);
        render();
        scrollToAgentStart();
      },
      library: () => libraryForStudy(s,state),
      select: choose,
      graph: showGraph,
      branch: () => branchFrom(s, state),
      compare: compare
        ? async () => {
            const combined = states.findLast((x) => x.compared?.includes(state.id));
            if (combined) return choose(combined);
            s.build = comparisonDraft(b, state.id);
            await persist(s);
            render();
            scrollToAgentStart();
          }
        : null,
      report: () => {
        view.record = true;
        displayRecord(true);
        document.getElementById('turn-' + entry?.entryId)?.scrollIntoView({block: 'start'});
      },
      repair: (why) => submit('请针对这项计算错误制定修正计划，保留原验收条件。' + why, 'plan'),
      addEvidence: (source, note) => {
        if (here() !== s || stateOf(s)?.id !== state.id || busy.has(s.id)) return false;
        if (s.files.filter(f=>!f.library).length >= 12) {
          notify('研究资料已满，请先在资料栏移除一份。');
          return false;
        }
        const name = state.id + '-' + source + '.txt';
        const evidenceId = crypto.randomUUID();
        s.files.push({
          id: evidenceId,
          name,
          text: note,
          reviewState: state.id,
          size: new Blob([note]).size,
        });
        submit(
          '复核 ' +
            state.id +
            '「' +
            state.title +
            '」。新资料《' +
            name +
            '》：' +
            note +
            '\n使用原定判据核对，先用一句话回答这份记录说明什么，再引用原文。保留资料中对模拟或实测的标注。',
          'run',
          {evidenceSource: source, evidenceId},
        );
        return true;
      },
    }),
  );
}
function render() {
  const s = here();
  const messages = s?.messages || [];
  const screen = page(s);
  document.body.dataset.screen = screen;
  document.body.classList.toggle('in-session', !!messages.length || busy.has(active));
  $('#shareTree').hidden = !s || !!s.reference || !allStates(s).length || busy.has(s.id) || !!s.build;
  $('#status').textContent = busy.has(active)
    ? '研究中'
    : messages.some((m) => m.result)
      ? '就绪'
      : '待运行';
  const live = isDiscovery(s);
  const neptuneDemo = s?.reference === 'neptune-lab';
  const guiding = guidedRuns.get(s);
  document.body.classList.toggle('neptune-demo', neptuneDemo);
  const stream = $('.agent-stream');
  const followConversation = neptuneDemo && stream.scrollHeight - stream.scrollTop - stream.clientHeight < 80;
  $('#send .workspace-send-label').textContent = neptuneDemo ? (messages.length ? '发送' : '开始研究') : '提交问题';
  const currentSt = stateOf(s);
  const canForkCase = Boolean(
    s &&
      !live &&
      !s.build &&
      currentSt &&
      (s.reference === 'neptune' || s.reference === 'pluto' || s.reference === 'uranus'),
  );
  const forkBtn = $('#forkStateBtn');
  if (forkBtn) {
    forkBtn.hidden = !canForkCase;
    if (canForkCase) {
      forkBtn.textContent = `从 ${currentSt.id} 进入交互推演`;
      forkBtn.onclick = () => forkStateToWorkbench(s, currentSt);
    }
  }
  $('#composer').classList.toggle('live-discovery', live);
  $('#send').disabled = busy.has(active) || Boolean(guiding) || (live && !capabilities.configured);
  drawDiscoveryRequest(s);
  $('#taskMenu').hidden = live;
  $('#composer .composer-options').hidden = live;
  const evidenceChoices = $('#discoveryEvidence');
  evidenceChoices.hidden = true;
  if (live && !neptuneDemo) {
    const toolHost = el('div');
    const drawer = el('details', null, 'ns-manual-tools');
    drawer.open = Boolean(manualToolsOpen.get(s));
    drawer.ontoggle = () => manualToolsOpen.set(s, drawer.open);
    drawer.append(el('summary', '手动研究工具'), toolHost);
    evidenceChoices.replaceChildren(drawer);
    evidenceChoices.hidden = false;
    renderEvidenceChoices(toolHost, {
      neptuneLab: false,
      disabled: busy.has(active),
      usePrompt: suggestion => fillDiscoveryPrompt(s, suggestion),
    });
  } else evidenceChoices.replaceChildren();
  $('#sessions').replaceChildren();
  const publicProjects = new Set();
  for (const link of document.querySelectorAll('[data-reference]')) {
    const project = walkthroughSession(link.dataset.reference);
    if (project) publicProjects.add(project);
    if (s && s === project) link.setAttribute('aria-current', 'true');
    else link.removeAttribute('aria-current');
  }
  const sessions = [...byId.values()]
    .filter((item) => !publicProjects.has(item))
    .sort((a, b) => b.updated - a.updated);
  if (!sessions.length) $('#sessions').append(el('p', '还没有个人或分支研究项目', 'muted'));
  for (const item of sessions) {
    const b = button(
      item.title,
      () => select(item),
      'session-item' + (item === s ? ' current' : ''),
    );
    b.title = item.title;
    if (item === s) b.setAttribute('aria-current', 'true');
    $('#sessions').append(b);
  }
  const brief = $('#discoveryBrief');
  brief.replaceChildren();
  if (live)
    brief.append(
      renderDiscoveryBrief({
        hasTurns: neptuneDemo ? messages.length > 0 : messages.some((message) => message.discovery),
        neptuneLab: neptuneDemo,
        onStart: neptuneDemo ? undefined : () => conductResearch(s, () => submitDiscovery(s,
          '请分析当前异常与已有知识，提出竞争假说，选择最能区分它们的下一步。', '提出竞争假说', [])),
        busy: busy.has(active) || Boolean(guiding),
        configured: capabilities.configured,
        forkedFrom: s.forkedFrom,
        currentState: currentSt,
        openLogic: () => openCasebookTab('logic'),
        openTree: () => openCasebookTab('history'),
        restart: s.reference === 'neptune-lab' ? () => openWalkthrough('neptune-lab', null, true) : null,
      }),
    );
  const root = $('#messages');
  if (threadSession !== s) {
    threadSession = s;
    threadGroups = new WeakMap();
  }
  const focusInThread = root.contains(document.activeElement) ? document.activeElement : null;
  root.replaceChildren();
  for (const [index, m] of messages.entries()) {
    const previous = neptuneDemo && threadGroups.get(m);
    const selected = Boolean(m.discovery && s.selectedState === m.stateId);
    if (previous && (m.agentStep || m.role === 'user' || (m.discovery && !selected && !previous.selected))) {
      root.append(previous.group);
      continue;
    }
    const group = el('div', null, 'turn ' + m.role);
    if (m.entryId) group.id = 'turn-' + m.entryId;
    if (neptuneDemo && m.agentStep) {
      const evidence = m.discoveryEvidences || [];
      const tool = evidence.some(item => item.simulation) ? '模拟望远镜' : evidence.length ? '档案检索' : '推演';
      group.className = 'turn agent-step';
      const byline = el('div', null, 'byline');
      byline.append(el('span', '象理', 'byline-name'), el('span', tool, 'byline-tool'));
      group.append(byline);
      if (!evidence.length) group.append(el('p', m.agentStep, 'thread-action'));
      for (const item of evidence) group.append(renderDiscoveryEvidence(item));
    } else if (m.role === 'user') {
      if (neptuneDemo) group.append(el('div', '你', 'byline'));
      group.append(el('p', m.content, 'question'));
      if (m.discoveryEvidence) group.append(renderDiscoveryEvidence(m.discoveryEvidence));
      for (const ev of m.discoveryEvidences || []) group.append(renderDiscoveryEvidence(ev));
    } else {
      group.append(el('div', m.provider === '本地计算' ? '象理 · 本地计算' : '象理', 'byline'));
      if (m.error) {
        group.append(el('p', m.error, 'error'));
        if (m.retry && !busy.has(s.id) && !guiding &&
            (!neptuneDemo || (index === messages.length - 1 && m.retry.parentId === currentSt?.id)))
          group.append(button('重试', () => conductResearch(s, () => run(s, m.retry, m))));
      }
      if (m.discovery) {
        const blockedByError = neptuneDemo && messages.at(-1)?.retry?.parentId === m.stateId;
        const turn = renderDiscoveryTurn(m, {
          canContinue: !busy.has(active) && !guiding && selected && !blockedByError,
          neptuneLab: neptuneDemo,
          action: inspectAction(s, m).action,
          previouslyPrunedLabels: discoveryLineage(s, m.parentId).flatMap(entry =>
            (entry.prunedStates || []).filter(branch => branch.prolog?.ok && branch.prolog.conflicts?.length &&
              branch.title?.startsWith('证伪剪枝')).map(branch => branch.shortTitle)),
          executeAction: (action) => conductResearch(s, () => executeResearchAction(s, m, action,
            action.action === 'request_experiment' ? '确认按这个预测执行模拟观测。' : null)),
          inspect: () => {
            selectDiscoveryState(s, m.stateId);
            showGraph();
          },
          inspectLogic: () => {
            selectDiscoveryState(s, m.stateId);
            openCasebookTab('logic');
          },
          inspectTree: () => {
            selectDiscoveryState(s, m.stateId);
            openCasebookTab('history');
          },
          selectPrunedState: (prunedId) => {
            selectDiscoveryState(s, prunedId);
            openCasebookTab('history');
          },
          onNumericalChange: () => {
            persist(s);
            if (neptuneDemo && s.selectedState === m.stateId) render();
          },
          useSuggestion: (suggestion) => fillDiscoveryPrompt(s, suggestion),
          submitSuggestion:
            !busy.has(active) && capabilities.configured
              ? (suggestion) => {
                  s.discoverySuggestion = suggestion;
                  conductResearch(s, () => submitDiscovery(s, suggestion.prompt || suggestion.label, suggestion.label));
                }
              : null,
        });
        // Keep nested evidence, numerical controls and focus intact while another turn runs.
        const openAudit = previous && previous.group.querySelector('.ns-audit-details[open]');
        if (openAudit) turn.querySelector('.ns-audit-details')?.replaceWith(openAudit);
        group.append(turn);
        if (selected && m.pauseNote && !guiding && !busy.has(active))
          group.append(el('p', m.pauseNote, 'ns-guided-status'));
      }
      if (m.plan) {
        const p = m.plan;
        group.append(el('h2', p.title || '研究计划'));
        for (const [label, rows] of [
          ['执行步骤', p.steps],
          ['验收条件', p.criteria],
          ['前提假设', p.assumptions],
        ]) {
          if (!Array.isArray(rows) || !rows.length) continue;
          const ol = el('ol');
          for (const x of rows) ol.append(el('li', x));
          group.append(el('h4', label), ol);
        }
        if (m.approved) group.append(el('p', '已批准计划', 'passed'));
        else if (!busy.has(s.id) && !m.superseded) {
          group.append(
            button('批准并执行', () => approve(s, m), 'primary-btn'),
            button('修改计划', () => editPlan(s, m)),
          );
        }
      }
      if (m.result) {
        try {
          group.append(
            resultView(m, () => {
              if (m.entryId && m.result?.model) {
                const origin = allStates(s).findLast((st) => st.entryId === m.entryId);
                if (origin)
                  resultState(
                    s,
                    referenceStates(s),
                    {
                      ...m,
                      result: {
                        ...m.result,
                        title: '重新计算 · ' + m.result.title,
                        summary: '按修改后的规格或参数重新计算，参见本状态的检验记录。',
                      },
                    },
                    origin.id,
                    true,
                  );
              }
              persist(s);
              filePanel(s);
              atlas(s, persist, stateOf(s), showSymbolNode);
              drawCasebook(s);
            }),
          );
        } catch (e) {
          group.append(el('p', '此结果格式无法展示：' + e.message, 'error'));
        }
        group.append(
          button('查看知识图', showGraph, 'primary-btn'),
          button('下载交互报告', () => exportFile(m, 'html')),
          button('导出笔记本', () => exportFile(m, 'ipynb')),
        );
        if (m.result.python) {
          group.append(
            button('打开 Python 计算', async () => {
              const {openPythonLab} = await import('./python-lab.js');
              await openPythonLab({title: m.result.title, code: m.result.python});
            }),
          );
        }
        if (m.result.model) {
          const runResult = evaluate(m.result.model, m.overrides || {});
          if (!runResult.ok || runResult.checks.some((c) => !c.passed)) {
            group.append(
              button(
                '为未通过项重新规划',
                () => {
                  const why = [
                    ...runResult.errors,
                    ...runResult.checks.filter((c) => !c.passed).map((c) => c.detail),
                  ].join('\n');
                  submit('请为以下失败项提出修正方案，保留原验收标准。\n' + why, 'plan');
                },
                'primary-btn',
              ),
            );
          }
        }
      }
    }
    if (neptuneDemo) threadGroups.set(m, {group, selected});
    root.append(group);
  }
  if (focusInThread?.isConnected) focusInThread.focus({preventScroll: true});
  if (busy.has(active)) {
    const task = el('div', null, guiding ? 'ns-guided-status' : 'pending');
    const status = el('span', guiding
      ? `象理 · ${guiding.paused ? '本轮完成后暂停' : guiding.activity}`
      : live ? '正在分析本轮输入…' : '正在等待 DeepSeek…');
    status.setAttribute('role', 'status');
    task.append(status);
    if (guiding && !guiding.paused) {
      task.append(button('暂停', () => { pauseGuidedRun(s); render(); }, 'ns-brief-link'));
    }
    root.append(task);
  }
  renderReview(s);
  filePanel(s);
  const stagedChips = live
    ? (s?.stagedEvidence || []).map((ev) => {
        const chip = el('span', null, 'staged-evidence-chip');
        chip.append(
          el('span', `观测 · ${ev.title}`),
          button(
            '×',
            () => {
              s.stagedEvidence = (s.stagedEvidence || []).filter((x) => x.id !== ev.id);
              persist(s);
              render();
            },
            'staged-chip-remove',
            `移除 ${ev.title}`,
          ),
        );
        return chip;
      })
    : [];
  $('#startFiles').replaceChildren(
    ...stagedChips,
    ...(s?.files || []).slice(0,3).map((f) => button(f.name, () => preview(s, f), 'mini')),
    ...(s?.files?.length > 3 ? [button('查看全部 '+s.files.length+' 份资料',()=>libraryForStudy(s),'mini')] : []),
  );
  if(screen === 'start' && s?.files.length) {
    const starter=button('根据资料拟题',async event=>{
      const control=event.currentTarget;
      control.disabled=true;control.textContent='正在阅读资料…';
      const before=$('#prompt').value;
      const sources=researchContext(s.files,before);
      try {
        const {question}=await request('/api/research',{phase:'starter',prompt:before||'请从资料中拟一个可检验的问题',
          files:sources.map(({name,text})=>({name,text})),images:sources.filter(f=>f.data).map(f=>f.data)});
        if(here()!==s || page(s)!=='start' || !control.isConnected)return;
        if($('#prompt').value!==before)return notify('输入已更新，保留你的问题。');
        $('#prompt').value=question;s.draft=question;await persist(s);syncPromptHeight();$('#prompt').focus();
      }catch(e){notify(e.message);}finally{control.disabled=false;control.textContent='根据资料拟题';}
    },'step-link');
    starter.id='sourceStarter';$('#startFiles').append(starter);
  }
  atlas(s, persist, stateOf(s), showSymbolNode);
  if (screen === 'build') drawDraft(s);
  if (screen === 'start') $('#prompt').placeholder = s?.files.length ? '你希望用这些资料解释什么现象？也可以点击下方按钮拟一个问题。' : '例如：摆长变化时，单摆的周期如何改变？';
  else if (live) $('#prompt').placeholder = '描述你的观测、提出假说，或就已有资料提问。';
  else $('#prompt').placeholder = '继续提问、补充证据，或尝试另一个解释…';
  drawCasebook(s);
  if (!messages.length && !stateOf(s) && screen === 'active')
    root.append(el('p', '在下方输入要研究的问题。', 'record-empty'));
  if (followConversation && (guiding || busy.has(active))) stream.scrollTop = stream.scrollHeight;
}
function showSymbolNode(node, inspect) {
  bookView?.revealNode(node, inspect);
  if (node) $('#caseSummary').scrollIntoView({block: 'nearest'});
}
function openCasebookTab(panel) {
  ensureKnowledgeOpen();
  bookMemory ||= {};
  bookMemory.panel = panel;
  bookKey = null;
  drawCasebook(here());
  $('#caseSummary')?.scrollIntoView({block: 'nearest'});
}
async function forkStateToWorkbench(sourceSession, targetState) {
  if (!sourceSession || !targetState) return;
  const refCase = referenceOf(sourceSession);
  const forked = forkCaseToDiscovery(refCase, allStates(sourceSession), targetState.id);
  const copy = create();
  copy.mode = 'discovery';
  copy.title = forked.title;
  copy.phenomenon = forked.phenomenon;
  copy.states = forked.states;
  copy.selectedState = forked.selectedState;
  copy.seedEvidence = forked.groundedEvidence;
  copy.forkedFrom = {
    reference: sourceSession.reference,
    stateId: targetState.id,
    stateTitle: targetState.title,
    sourceTitle: refCase?.title || sourceSession.title,
  };
  await persist(copy);
  await select(copy);
  scrollToAgentStart();
  notify(`已从状态 ${targetState.id} 创建交互式推演项目`);
}
function showGraph() {
  if (personalReview(here()) && !reviewView(here()).graph) $('#toggleStepGraph').click();
  ensureKnowledgeOpen();
  $('#graphSpace').scrollIntoView({block: 'nearest'});
}
function scrollToAgentStart() {
  $('.agent-stream').scrollTop = 0;
  window.scrollTo(0, 0);
}
function drawCasebook(s) {
  const states = allStates(s),
    selected = stateOf(s),
    host = $('#caseSummary'),
    replayHost = $('#caseAssessment');
  if (bookSession !== s?.id) {
    bookSession = s?.id;
    bookMemory = {};
  }
  const newKey = JSON.stringify([s?.id, selected?.id, states.length, s?.build?.step, s?.build?.targetLabel, s?.build?.question, s?.build?.routes, s?.build?.choice, selected?.predicates?.length]);
  const origin = $('#draftOrigin');
  origin.hidden = !!selected || !s?.build?.question;
  origin.textContent = origin.hidden ? '' : s.build.question;
  if (bookKey === newKey) return;
  bookKey = newKey;
  bookView?.destroy();
  bookView = null;
  bookMemory.activeNode = null;
  host.replaceChildren();
  replayHost.replaceChildren();
  replayHost.hidden = false;
  $('#caseEmpty').hidden = !!selected;
  if (!selected) {
    const draft = s?.build;
    if (draft?.question) {
      $('#caseEmpty').hidden = true;
      const chart = el('div', null, 'draft-tree');
      host.append(el('h2','推演树','pane-heading'), chart);
      const routes = draft.step === 'hypothesis' ? draft.routes || [] : [];
      const previews = [{id:'S0', title:draft.targetLabel || draft.question},
        ...routes.map((r,i)=>({id:'S'+(i+1),parent:'S0',title:r.label,suggested:true}))];
      function pick(i) {
        if (i > 0 && draft.choice !== i-1) {
          chooseRoute(draft,i-1); persist(s); render(); return;
        }
        renderSharedTree(chart, previews, i, pick, bookMemory);
      }
      pick(routes.length ? (draft.choice || 0)+1 : 0);
    }
    for (const b of document.querySelectorAll('[data-case-export]')) b.remove();
    return;
  }
  const plutoCase = referenceCases.get('pluto');
  const isPluto = s.reference === 'pluto' ||
    (s.caseSource?.isReference && plutoCase?.sourceUrl && s.caseSource.sourceUrl === plutoCase.sourceUrl);
  const reference = isDiscovery(s) ? null : referenceOf(s);
  const curated = isPluto ? plutoCase : reference?.isReference ? reference : null;
  const isExample = curated?.states.some((st) => st.id === selected.id);
  const source = curated || s.caseSource || {};
  const archiveOpts = {
    ...source,
    title: s.title,
    states,
    index: states.indexOf(selected),
    ...(curated && {
      isReference: true,
      referenceStateIds: curated.states.map((st) => st.id),
    }),
  };
  const actions = document.querySelector('.graph-options div');
  for (const b of actions.querySelectorAll('[data-case-export]')) b.remove();
  for (const [format, label] of [
    ['html', '下载离线案例'],
    ['json', '导出完整推演数据'],
  ]) {
    const b = button(label, async () => {
      try {
        const lib = await import('./case-archive.js');
        await (format === 'html'
          ? lib.downloadCaseArchive(archiveOpts)
          : lib.downloadCaseData(archiveOpts));
        b.closest('details').open = false;
      } catch (e) {
        notify(e.message);
      }
    });
    b.dataset.caseExport = format;
    actions.append(b);
  }
  const section = el('div', null, 'case-orientation');
  const notes = {
    S0: '从一个解释不了的现象开始：已有轨道模型留下了残差。接下来可以修改旧模型，也可以提出新的天体假说。',
    S6: '引入未知天体只是一个解释。下一步需要把它变成观测者能检验的预言。',
    S10: '假说已有可检查的预测：去哪片天区搜寻，以及目标可能有多暗。',
    S12: '巡天方案把预测变成了观测任务：比较不同日期的底片，寻找移动天体。',
    S13: '观测确认了冥王星的存在。后来的质量测量表明，它的引力不足以解释这组轨道残差。',
  };
  const selectStep = s.build ? undefined : async (state, panel, focusId) => {
    if (s.selectedState !== state.id) {
      s.selectedState = state.id;
      render();
      persist(s);
    }
    if (panel === 'logic') {
      if (focusId) {
        focusGraphNode(focusId, false);
        const node = state.graph?.nodes.find((n) => n.id === focusId);
        if (node) bookView.revealNode(node);
        else bookView.showLogic();
      } else bookView.showLogic();
    } else if (panel === 'graph') {
      if (focusId) focusGraphNode(focusId, false);
      else showGraph();
    } else if (personalReview(s)) {
      scrollToAgentStart();
    } else if (matchMedia('(min-width: 1024px)').matches) {
      replayHost.querySelector('[aria-current="step"]').scrollIntoView({block: 'nearest'});
    }
  };
  const live = isDiscovery(s);
  replayHost.hidden = live || !!personalReview(s);
  const assessmentHost = replayHost.hidden ? replayHost : renderCaseReplay(replayHost, {
    states,
    selected,
    notes: isPluto ? notes : {},
    onSelect: selectStep,
  });
  if (
    !isExample &&
    selected.entryId &&
    selected.build?.routes?.length > 1 &&
    states.some((st) => st.id === selected.build.knownState)
  ) {
    const compared = states.findLast((st) => st.compared?.includes(selected.id));
    section.append(
      button(
        compared ? '查看两种解释的对照图' : '比较另一种解释',
        async () => {
          if (busy.has(s.id)) return;
          if (compared) {
            s.selectedState = compared.id;
            await persist(s);
            render();
            return;
          }
          s.build = comparisonDraft(selected.build, selected.id);
          await persist(s);
          render();
          scrollToAgentStart();
        },
        'build-back',
      ),
    );
  }
  if (isPluto && selected.id === 'S13')
    section.append(button('开始我的研究', () => $('#newSession').click(), 'build-back'));
  if (section.childElementCount) assessmentHost.append(section);
  bookView = mountCasebook(host, {
    assessmentHost,
    memory: bookMemory,
    states,
    index: states.indexOf(selected),
    isReference: curated ? isExample : source.isReference === true,
    sourceUrl: source.sourceUrl,
    sourceTitle: isPluto ? '打开原始案例' : source.sourceTitle,
    sourceNote: source.scienceNote,
    scienceSourceUrl: source.scienceSourceUrl,
    walkthroughPath: isPluto ? ['S0', 'S6', 'S10', 'S12', 'S13'] : curated?.walkthroughPath,
    treeStates: !curated && !live ? researchTree(states) : undefined,
    onProposed: node => {
      if (s.build || busy.has(s.id)) return;
      const draft = comparisonDraft(node.routeBuild, selected.id);
      chooseRoute(draft, node.routeIndex);
      s.build = draft;
      persist(s); render(); scrollToAgentStart();
    },
    onSelectState: live ? (i) => selectDiscoveryState(s, states[i].id) : selectStep && ((i) => selectStep(states[i])),
    onFocusNode: (id) => focusGraphNode(id, false),
    onBranch: s.build || live ? undefined : (i) => branchFrom(s, states[i]),
  });
}
async function branchFrom(s, base) {
  if (busy.has(s.id)) return notify('请等待当前推演完成。');
  const old = base.build || {};
  s.build = {
    ...newDraft(old.question || referenceOf(s)?.question || s.title, base.id),
    known: old.known ?? (s.reference ? base.assessment : ''),
    criterion: old.criterion || '',
    step: 'known',
  };
  s.selectedState = base.id;
  await persist(s);
  render();
  scrollToAgentStart();
}
async function suggest(s, force = false) {
  const d = s.build;
  if (!d || outlines.has(s.id) || !d.question.trim()) return;
  const serial = crypto.randomUUID();
  outlines.set(s.id, serial);
  const snapshot = {
    question: d.question,
    known: d.known,
    hypothesis: d.hypothesis,
    criterion: d.criterion,
  };
  const revision = {...d.edited};
  const sources = researchContext(s.files.filter(f=>!f.reviewState),d.question+' '+d.known);
  d.error = '';
  if (here() === s) render();
  try {
    const resp = await request('/api/research', {
      phase: 'outline',
      prompt: d.question,
      context: {
        known: d.known,
        hypothesis: d.hypothesis,
        criterion: d.criterion,
        parent: stateOf(s)?.assessment,
      },
      files: sources.map((f) => ({name: f.name, text: f.text})),
      images: sources
        .filter((f) => f.data)
        .slice(0, 2)
        .map((f) => f.data),
    });
    if (outlines.get(s.id) !== serial || s.build !== d || d.step === 'running' || snapshot.question !== d.question) return;
    const proposal = resp.outline;
    if (force) {
      for (const field of ['known', 'hypothesis', 'criterion'])
        if (d[field] === snapshot[field] && !revision[field]) d[field] = '';
    }
    applySuggestions(d, proposal);
    d.sourceNames = sources.map(f=>f.name);
    if (force && Object.keys(revision).length > 0)
      d.suggestion = Object.fromEntries(
        ['known', 'hypothesis', 'criterion'].map((k) => [k, proposal[k]]),
      );
    await persist(s);
  } catch (e) {
    if (s.build === d && d.step !== 'running') d.error = e.message + ' 你也可以自己填写后继续。';
  } finally {
    if (outlines.get(s.id) === serial) outlines.delete(s.id);
    if (here() === s) render();
    if (
      s.build === d &&
      d.step === 'hypothesis' &&
      snapshot.question !== d.question &&
      !d.hypothesis
    )
      suggest(s);
  }
}
function drawDraft(s) {
  const d = s.build;
  renderBuild($('#buildHost'), d, {
    hasSources:!!s.files.length,
    pending: outlines.has(s.id),
    loadSources: () => libraryForStudy(s),
    error: d.error,
    onChange: (k, v) => {
      if (k === 'question' && d.question !== v) {
        delete d.targetLabel;
        delete d.routes;
        for (const field of ['known', 'hypothesis', 'criterion'])
          if (!d.edited[field]) d[field] = '';
      }
      d[k] = v;
      if (k === 'question' && !stateOf(s)) $('#draftOrigin').textContent = v;
      d.edited[k] = true;
      d.error = '';
      persist(s);
    },
    onChoose: (i) => {
      chooseRoute(d, i);
      persist(s);
      render();
    },
    onSuggest: () => suggest(s, true),
    onNext: async () => {
      if (!d.question.trim()) return notify('先写下要研究的问题。');
      confirmKnown(s, referenceStates(s));
      d.step = 'hypothesis';
      d.error = '';
      await persist(s);
      render();
      if (!d.hypothesis && !outlines.has(s.id)) suggest(s);
    },
    onBack: async () => {
      d.step = 'known';
      d.error = '';
      await persist(s);
      render();
    },
    onSubmit: () => completeDraft(s),
    onCancel:
      d.returnState || d.parent
        ? async () => {
            s.selectedState = d.returnState || d.parent;
            delete s.build;
            await persist(s);
            select(s);
          }
        : null,
  });
  if (d.suggestion && d.step !== 'running') {
    const box = el('details', null, 'details');
    box.append(el('summary', '查看新的整理建议'));
    for (const [k, v] of Object.entries(d.suggestion)) {
      if (!v) continue;
      box.append(
        el('p', v),
        button('采用这条' + {known: '条件', hypothesis: '假说', criterion: '检验方法'}[k], () => {
          d[k] = v;
          delete d.suggestion[k];
          delete d.edited[k];
          persist(s);
          render();
        }),
      );
    }
    $('#buildHost .build-card').append(box);
  }
}
function beginDraft(text) {
  const s = here() || create();
  s.draft = '';
  s.title = text.slice(0, 60);
  s.build = newDraft(text);
  s.build.step = 'hypothesis';
  $('#prompt').value = '';
  persist(s);
  render();
  scrollToAgentStart();
  suggest(s);
}
function completeDraft(s) {
  const d = s.build;
  if (!d || busy.has(s.id)) return;
  if (!d.hypothesis.trim() || !d.criterion.trim()) {
    d.error = '请填写解释和判据。';
    render();
    return;
  }
  startVersions(s, referenceStates(s));
  const parent = d.hypothesisState;
  const plan = {
    title: d.question,
    steps: [
      d.hypothesis,
      d.criterion,
    ],
    assumptions: [d.hypothesis],
    criteria: [d.criterion],
  };
  const prompt = [
    '研究问题：' + d.question,
    d.known && '已知条件：' + d.known,
    '待检验假说：' + d.hypothesis,
    '用户指定的检验方法：' + d.criterion,
  ].filter(Boolean).join('\n');
  if (!s.messages.some((m) => m.buildState === parent && m.role === 'user'))
    s.messages.push({role: 'user', content: prompt, buildState: parent});
  const context = {
    branchFrom: d.parent,
    evidenceNeed:
      !d.edited.hypothesis && !d.edited.criterion ? d.routes?.[d.choice]?.need : undefined,
    alternativeExplanations: d.routes?.filter((_, i) => i !== d.choice).map((r) => r.hypothesis),
    priorAssessment: allStates(s).find((st) => st.id === d.parent)?.assessment,
    source: referenceOf(s)?.sourceUrl,
  };
  d.step = 'running';
  d.error = '';
  outlines.delete(s.id);
  run(s, {prompt, phase: 'run', approvedPlan: plan, context, guided: true, parentId: parent});
}

function editPlan(s, m) {
  const d = dialog('修改研究计划');
  const fields = {};
  for (const [k, label] of [
    ['steps', '执行步骤，每行一项'],
    ['criteria', '验收条件，每行一项'],
    ['assumptions', '前提假设，每行一项'],
  ]) {
    const l = el('label', label),
      t = el('textarea');
    t.value = (m.plan[k] || []).join('\n');
    l.append(t);
    d.append(l);
    fields[k] = t;
  }
  d.append(
    button(
      '保存修改',
      () => {
        const v = Object.fromEntries(
          Object.entries(fields).map(([k, t]) => [
            k,
            t.value
              .split('\n')
              .map((x) => x.trim())
              .filter(Boolean),
          ]),
        );
        if (!v.steps.length || !v.criteria.length)
          return notify('请至少设置一项步骤和一项验收条件');
        Object.assign(m.plan, v);
        persist(s);
        d.close();
        render();
      },
      'primary-btn',
    ),
  );
}
function approve(s, m) {
  if (busy.has(s.id) || m.approved) return;
  m.approved = true;
  run(s, {
    prompt: m.prompt,
    phase: 'run',
    approvedPlan: m.plan,
    parentId: m.parentId,
    context: m.context,
    depth: m.depth,
  });
}
async function request(path, body) {
  const response = await fetch(path, {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify(body),
  });
  let data;
  try {
    data = await response.json();
  } catch {
    throw Error('服务端响应中断，请重试。');
  }
  if (!response.ok || data.error) throw Error(data.error || '请求失败');
  return data;
}
async function run(s, opts, retry) {
  if (busy.has(s.id)) return;
  if (retry) s.messages = s.messages.filter((m) => m !== retry);
  busy.add(s.id);
  if (capabilities.jobs && !opts.jobId) opts = {...opts, jobId: crypto.randomUUID()};
  s.pending = opts;
  await persist(s);
  render();
  if (active === s.id && !guidedRuns.has(s) && !personalReview(s)) $('.agent-stream').scrollTop = $('.agent-stream').scrollHeight;
  let completed;
  try {

    const pathIds = new Set();
    if (!isDiscovery(s) && !s.reference && opts.parentId) {
      const byState = new Map(allStates(s).map(st => [st.id, st]));
      const pending = [opts.parentId];
      while (pending.length) {
        const st = byState.get(pending.pop());
        if (!st || pathIds.has(st.id)) continue;
        pathIds.add(st.id);
        pending.push(st.parent, ...(st.compared || []));
      }
    }
    const files = researchContext(s.files.filter(f =>
      !f.reviewState || f.id === opts.context?.evidenceId || pathIds.has(f.reviewState)
    ), (opts.context?.summary?.question || s.title) + ' ' + opts.prompt, opts.context?.evidenceId);
    const pics = files.filter(f => f.data);
    if (pics.length > 2) throw Error('每次模型请求最多分析两张图像，请移除其余图像后重试。');
    const scopedMessages = pathIds.size ? allStates(s).filter(st => pathIds.has(st.id) && st.entryId)
      .flatMap(st => {
        const message = s.messages.find(m => m.entryId === st.entryId);
        return message ? [{role:'user', content:message.prompt}, message] : [];
      }) : s.messages;
    const history = opts.phase === 'discovery'
      ? discoveryHistory(s, opts.parentId)
      : scopedMessages.map((m) => ({
          role: m.role,
          content: m.content || JSON.stringify(m.result || m.plan || ''),
        }));
    if (opts.phase !== 'discovery' && history.at(-1)?.role === 'user') history.pop();
    const body = {
      ...opts,
      history,
      files: opts.phase === 'discovery' ? [] : files.map((f) => ({name: f.name, text: f.text})),
      images: pics.map((f) => f.data),
    };
    const response = opts.jobId
      ? await job(opts.jobId, body)
      : await request('/api/research', body);
    const entry = {
      entryId: crypto.randomUUID(),
      role: 'assistant',
      ...response,
      sourceNames: opts.phase === 'discovery' ? [] : files.map(f=>f.name),
      approvedPlan: opts.approvedPlan,
      parentId: opts.parentId,
      context: opts.context,
      prompt: opts.prompt,
      depth: opts.depth,
    };
    if (response.discovery) {
      const guide = guidedRuns.get(s);
      if (guide) {
        guide.activity = '正在用 Scryer Prolog 校验假说…';
        if (here() === s) render();
      }
      const mergedEvidence = [...(opts.context?.evidence || [])];
      for (const obs of response.discovery.observations || []) {
        if (obs?.id && !mergedEvidence.some((x) => x.id === obs.id)) mergedEvidence.push(obs);
      }
      entry.context = {...opts.context, evidence: mergedEvidence};
      entry.submittedEvidence = opts.submittedItems?.length
        ? opts.submittedItems
        : opts.submittedItem
          ? [opts.submittedItem]
          : [];
      const parentState = allStates(s).find((st) => st.id === opts.parentId) || stateOf(s);
      // Commit the complete turn together, without moving a user's historical selection.
      const evolving = {...s, states: [...(s.states || [])]};
      const originalCount = evolving.states.length;
      const evolved = await evolveDiscoveryTurn({
        session: evolving,
        referenceStates: referenceStates(s),
        turn: response.discovery,
        evidence: mergedEvidence,
        parentState,
        entryId: entry.entryId,
      });
      (s.states ||= []).push(...evolving.states.slice(originalCount));
      if (s.selectedState === opts.parentId || !s.selectedState) s.selectedState = evolved.trunkState.id;
      entry.stateId = evolved.trunkState.id;
      entry.prunedStates = evolved.prunedStates.map((ps) => ({
        id: ps.id,
        title: ps.title,
        shortTitle: ps.shortTitle,
        q: ps.q,
        diagnosis: ps.diagnosis,
        prolog: ps.prolog,
      }));
      entry.prologVerification = evolved.prologVerification;
      entry.clauseDiff = evolved.clauseDiff;
    }
    s.messages.push(entry);
    completed = entry;
    if (response.discovery && s.reference === 'neptune-lab') {
      const checked = inspectAction(s, entry);
      if (checked.errorDetail) entry.checkError = checked.errorDetail;
      if (checked.action?.action === 'conclude') entry.scopedConclusion = checked.action.reason;
    }
    if (response.result) {
      if (opts.guided || opts.parentId) {
        const completed = resultState(s, referenceStates(s), entry, opts.parentId);
        const evidenceFile = s.files.find(f => f.id === opts.context?.evidenceId);
        if (evidenceFile) evidenceFile.reviewState = completed.id;
        if (opts.guided) compareInvestigations(s, referenceStates(s), completed);
        if (opts.guided) delete s.build;
      }
    }
    if (response.result && s.savedGraph) {
      s.priorDiagrams = [...(s.priorDiagrams || []), s.savedGraph];
      delete s.savedGraph;
    }
    if (!s.reference && (response.plan || s.messages.filter((x) => x.result).length === 1))
      s.title = String(
        (opts.guided && stateOf(s)?.build?.targetLabel) ||
          response.plan?.title ||
          response.result?.title ||
          s.title,
      ).slice(0, 100);
  } catch (e) {
    if (opts.guided && s.build) {
      s.build.step = 'hypothesis';
      s.build.error = e.message + ' 草稿已保存，可再次生成。';
    } else s.messages.push({role: 'assistant', error: e.message, retry: {...opts, jobId: null}});
  } finally {
    delete s.pending;
    busy.delete(s.id);
    await persist(s);
    if (active === s.id) {
      render();
      const last = $('#messages').lastElementChild;
      if (personalReview(s) && completed?.result) scrollToAgentStart();
      else if (page(s) === 'active') {
        if (!guidedRuns.has(s) && (opts.phase !== 'discovery' || !completed || completed.stateId === s.selectedState))
          last?.scrollIntoView({block: 'start'});
      } else scrollToAgentStart();
    } else render();
  }
  return completed;
}
function syncPromptHeight() {
  const elPrompt = $('#prompt');
  if (!elPrompt || document.body.dataset.screen === 'start') return;
  elPrompt.style.height = 'auto';
  elPrompt.style.height = `${Math.min(108, Math.max(46, elPrompt.scrollHeight))}px`;
}
function fillDiscoveryPrompt(session, suggestion) {
  session.discoverySuggestion = suggestion;
  session.draft = suggestion.prompt || '';
  $('#prompt').value = session.draft;
  syncPromptHeight();
  drawDiscoveryRequest(session);
  persist(session);
  $('#prompt').focus();
}
function drawDiscoveryRequest() {
  const hint = $('#discoveryRequest');
  if (hint) hint.textContent = '';
}
function selectDiscoveryState(session, id) {
  if (session.selectedState !== id) pauseGuidedRun(session);
  session.selectedState = id;
  delete session.discoverySuggestion;
  render();
  persist(session);
  const entry = session.messages.find((message) => message.stateId === id);
  if (entry) document.getElementById('turn-' + entry.entryId)?.scrollIntoView({block: 'nearest'});
  if (session.reference === 'neptune-lab') reconcileArchiveProof(session).then(updated => {
    if (updated && here() === session && session.selectedState === id) render();
  });
}
function discoveryEntry(session) {
  return session?.messages?.find((message) => message.stateId === session.selectedState);
}
function discoveryLineage(session, stateId) {
  const states = new Map(allStates(session).map(state => [state.id, state]));
  const entries = new Map(session.messages.filter(message => message.stateId).map(message => [message.stateId, message]));
  const lineage = [];
  const seen = new Set();
  let state = states.get(stateId);
  while (state && !seen.has(state.id)) {
    seen.add(state.id);
    if (entries.has(state.id)) lineage.push(entries.get(state.id));
    state = states.get(state.parent);
  }
  return lineage.reverse();
}

function discoveryHistory(session, parentId) {
  const history = [];
  for (const entry of discoveryLineage(session, parentId)) {
    if (!entry.discovery) continue;
    const fromUser = entry.context?.userRequested ?? !entry.context?.agentInitiated;
    if (entry.prompt && fromUser) history.push({role: 'user', content: entry.prompt});
    const problem = entry.prologVerification?.error || entry.discovery.numericalError || entry.checkError;
    const answer = entry.scopedConclusion || (!problem && entry.discovery.title + '\n' + entry.discovery.summary);
    history.push({role: 'assistant', content: [answer, problem && '提案校验未通过：' + problem].filter(Boolean).join('\n')});
  }
  return history.slice(-10);
}

function activeDiscoveryEvidence(session, stateId = session?.selectedState) {
  if (!session) return [];
  const out = new Map();
  for (const ev of session.seedEvidence || []) {
    if (ev?.id) out.set(ev.id, ev);
  }
  for (const entry of discoveryLineage(session, stateId || stateOf(session)?.id)) {
    for (const ev of entry.context?.evidence || []) {
      if (ev?.id) out.set(ev.id, ev);
    }
  }
  return [...out.values()];
}
async function reconcileArchiveProof(session) {
  const entry = discoveryEntry(session);
  if (!entry?.discovery || entry.prologVerification?.toolVerification) return false;
  if (recoveringProofs.has(entry)) return recoveringProofs.get(entry);
  const evidence = activeDiscoveryEvidence(session, entry.stateId);
  const check = recoverArchiveVerification(entry, evidence, verifyDiscoveryClauses).then(async proof => {
    if (!proof || !session.messages.includes(entry)) return false;
    entry.prologVerification = proof;
    const state = allStates(session).find(st => st.id === entry.stateId);
    if (state) state.prolog = {...state.prolog, toolVerification: proof.toolVerification};
    const action = inspectAction(session, entry).action;
    if (action?.action === 'conclude') entry.scopedConclusion = action.reason;
    await persist(session);
    return true;
  });
  recoveringProofs.set(entry, check);
  try { return await check; } finally { recoveringProofs.delete(entry); }
}

function inspectAction(session, entry) {
  const evidence = activeDiscoveryEvidence(session, entry.stateId);
  const model = entry.discovery.numericalModel;
  const numerical = model && evaluate(model, entry.numericalOverrides || {});
  const numericalFailure = Boolean(entry.discovery.numericalError ||
    (numerical && (!numerical.ok || numerical.checks.some(c => !c.passed))));
  const verification = entry.prologVerification;
  const failedHypothesis = entry.discovery.hypotheses?.find(hyp => hyp._prologCheck?.ok === false);
  const errorDetail = [
    verification?.error, verification?.toolVerification?.error, failedHypothesis?._prologCheck.error,
    turnConflict(verification), entry.discovery.numericalError,
    ...(numerical?.errors || []), ...(numerical?.checks || []).filter(check => !check.passed).map(check => check.detail),
  ].filter(Boolean).join(' · ');
  const action = resolveResearchAction(entry.discovery, {
    verification, numericalFailure, numericalRun: numerical, errorDetail, evidence,
    followUpAfterTest: entry.context?.followUpAfterTest,
    groundedIds: evidence.map(item => item.id),
    archives: session.reference === 'neptune-lab' ? NEPTUNE_OBSERVATION_ARCHIVES : [],
  });
  return {
    action, errorDetail,
    fingerprint: researchFingerprint(allStates(session).find(state => state.id === entry.stateId), entry, evidence),
    checkFailed: verification?.ok !== true || verification.toolVerification?.ok === false ||
      Boolean(verification.conflicts?.length) || Boolean(failedHypothesis) || numericalFailure,
  };
}

function turnConflict(verification) {
  const conflict = verification?.conflicts?.[0];
  return conflict ? `规则冲突：${conflict.conflictType}（${conflict.detail}）` : '';
}

function pauseGuidedRun(session) {
  const control = guidedRuns.get(session);
  if (control) control.paused = true;
}

async function conductResearch(session, first) {
  if (busy.has(session.id) || guidedRuns.has(session) || here() !== session) return;
  if (session.reference !== 'neptune-lab') return first();
  const control = {activity: '', paused: false};
  guidedRuns.set(session, control);
  const prior = discoveryEntry(session);
  try {
    const stop = await guideResearch({
      first,
      initialFingerprint: researchFingerprint(stateOf(session), prior, activeDiscoveryEvidence(session)),
      isCurrent: entry => !control.paused && here() === session && session.selectedState === entry.stateId,
      onRound: () => { control.activity = '正在分析研究问题…'; },
      inspect: entry => inspectAction(session, entry),
      execute: (entry, action) => executeResearchAction(session, entry, action),
    });
    if (stop) stop.entry.pauseNote = stop.note;
    else if (control.paused && here() === session && session.messages.at(-1)?.stateId === session.selectedState)
      session.messages.at(-1).pauseNote = '自动推演已暂停。';
    await persist(session);
  } finally {
    guidedRuns.delete(session);
    if (here() === session) render();
  }
}

function executeResearchAction(session, entry, requested, consent = null) {
  if (busy.has(session.id) || here() !== session || session.selectedState !== entry.stateId || !capabilities.configured) return;
  const {action} = inspectAction(session, entry);
  if (!action || JSON.stringify(action) !== JSON.stringify(requested)) return;
  let evidence;
  let label = action.label;
  if (action.action === 'request_evidence') {
    evidence = NEPTUNE_OBSERVATION_ARCHIVES.find(item => item.id === action.evidenceId);
    if (!evidence) return;
    label = '调取档案 · ' + evidence.title;
  } else if (action.action === 'request_experiment') {
    if (!consent) return;
    const report = simulateTelescopeObservation(action.parameters);
    if (!report.ok) return notify(report.error);
    evidence = {...report.observationItem, testedBody: action.body};
    session.messages.push({role: 'user', content: consent});
    label = '提交模拟望远镜报告';
  } else if (!['continue', 'repair'].includes(action.action)) return;
  return submitDiscovery(session, action.action === 'request_experiment'
    ? '请根据刚刚提交的虚拟望远镜模拟报告，核对先前保存的定量预言和容差。'
    : action.prompt || action.label, label, evidence ? [evidence] : []);
}

function submitDiscovery(session, text, agentStep = null, actionEvidence) {
  if (busy.has(session.id)) return;
  if (!capabilities.configured) return notify('模型服务尚未配置。');
  const parent = stateOf(session);
  const previous = discoveryEntry(session);
  const diagnosis = previous && inspectAction(session, previous);
  const followUpAfterTest = Boolean(previous?.context?.followUpAfterTest ||
    (!agentStep && diagnosis?.action?.action === 'conclude'));
  const rejected = (previous?.prologVerification?.rejectedClauses || []).slice(0, 8)
    .map(({id, code}) => ({id, code, rejected: true}));
  const priorEvidence = activeDiscoveryEvidence(session).filter((ev) => ev.kind !== 'attachment');
  const staged = actionEvidence ?? [...(session.stagedEvidence || [])];
  const mergedPrior = new Map(priorEvidence.map((ev) => [ev.id, ev]));
  for (const item of staged) mergedPrior.set(item.id, item);
  const evidence = [
    ...mergedPrior.values(),
    ...session.files
      .filter((file) => file.text)
      .map((file) => ({
        id: file.id,
        title: file.name,
        text: file.text.slice(0, 4000),
        kind: 'attachment',
      })),
  ];
  const preset = session.discoverySuggestion;
  const request = agentStep || preset?.label;
  const agentInitiated = Boolean(agentStep || preset?.prompt === text);
  if (!actionEvidence) {
    delete session.discoverySuggestion;
    session.stagedEvidence = [];
    session.draft = '';
    $('#prompt').value = '';
  }
  session.messages.push({
    role: session.reference === 'neptune-lab' && agentStep ? 'assistant' : 'user',
    ...(agentStep ? {agentStep} : {}),
    content: text,
    discoveryKind: staged.length ? 'evidence' : 'input',
    ...(staged.length ? {discoveryEvidences: staged} : {}),
  });
  return run(session, {
    phase: 'discovery',
    prompt: text,
    parentId: parent?.id || null,
    submittedItems: staged,
    context: {
      agentInitiated,
      followUpAfterTest,
      userRequested: !agentStep,
      phenomenon: session.phenomenon || phenomenon,
      neptuneLab: session.reference === 'neptune-lab',
      priorVerification: previous?.prologVerification || parent?.prolog,
      numericalFeedback: previous?.discovery?.numericalError ? {ok: false, errors: [previous.discovery.numericalError]} :
        previous?.discovery?.numericalModel ? (() => {
        const result = evaluate(previous.discovery.numericalModel, previous.numericalOverrides || {});
        return {ok: result.ok, errors: result.errors, checks: result.checks};
      })() : undefined,
      request,
      previous: diagnosis?.checkFailed ? undefined : previous?.discovery,
      stateId: parent?.id,
      priorPredicates: [
        ...rejected,
        ...(parent?.predicates || []).slice(-(50 - rejected.length)).reverse().map(({id, code}) => ({id, code})),
      ],
      verificationError: diagnosis?.errorDetail || (parent?.prolog?.ok === false ? parent.prolog.error : undefined),
      evidence: evidence.slice(-30),
    },
  });
}
function submit(text, phase, extraContext) {
  text = text.trim();
  if (!text) {
    $('#prompt').focus();
    return;
  }
  const s = here() || create();
  if (busy.has(s.id)) return;
  s.draft = '';
  $('#prompt').value = '';
  if (!s.messages.length && !s.reference) s.title = text.slice(0, 28);
  for (const m of s.messages) if (m.plan && !m.approved) m.superseded = true;
  s.messages.push({role: 'user', content: text});
  const parent = stateOf(s);
  run(s, {
    prompt: text,
    context:
      (!extraContext && takeContext()) ||
      (parent
        ? {
            state: parent.id,
            assessment: parent.assessment,
            subject: s.title,
            ...extraContext,
            summary: parent.build,
            knowledge: parent.predicates.slice(0, 35).map((p) => p.code),
          }
        : undefined),
    phase,
    parentId: parent?.id,
    depth: $('#composer').dataset.depth,
  });
}
$('#composer').onsubmit = (e) => {
  e.preventDefault();
  const text = $('#prompt').value.trim();
  if (!text) {
    $('#prompt').focus();
    return;
  }
  if (isDiscovery(here())) {
    const session = here();
    const entry = discoveryEntry(session);
    const action = session.reference === 'neptune-lab' && entry ? inspectAction(session, entry).action : null;
    if (confirmsExperiment(text, action) && !busy.has(session.id) && !guidedRuns.has(session)) {
      session.draft = '';
      $('#prompt').value = '';
      conductResearch(session, () => executeResearchAction(session, entry, action, text));
    } else conductResearch(session, () => submitDiscovery(session, text));
    return;
  }
  if (document.body.dataset.screen === 'start') {
    beginDraft(text);
    return;
  }
  submit(text, $('#composer').dataset.mode === 'plan' ? 'plan' : 'run');
};
$('#prompt').onkeydown = (e) => {
  if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && e.keyCode !== 229) {
    e.preventDefault();
    $('#composer').requestSubmit();
  }
};
$('#prompt').oninput = () => {
  const session = here();
  if (session) {
    session.draft = $('#prompt').value;
    if (session.reference === 'neptune-lab') {
      clearTimeout(draftSaves.get(session));
      draftSaves.set(session, setTimeout(() => persist(session), 500));
    }
  }
  syncPromptHeight();
};
window.addEventListener('pagehide', () => {
  const session = here();
  if (session?.reference === 'neptune-lab') {
    try { sessionStorage.setItem('xiangli-draft:' + session.id, session.draft || ''); } catch {}
  }
  for (const pending of draftSaves.keys()) persist(pending);
});
$('#newSession').onclick = () => {
  select(null);
  $('#prompt').focus();
};
async function localExample(ex) {
  const s = create();
  s.title = ex.title;
  s.messages.push(
    {role: 'user', content: ex.prompt},
    {
      role: 'assistant',
      provider: '本地计算',
      result: ex.result || {
        title: ex.title,
        answer: ex.description,
        model: structuredClone(ex.model),
        limits: ex.model.assumptions,
      },
    },
  );
  await persist(s);
  select(s);
}
async function openWalkthrough(id, initialState, restart = false) {
  if (here() && here().reference !== id) pauseGuidedRun(here());
  const revision = ++selectionRevision;
  let archive;
  try {
    archive = await loadReference(id);
  } catch {
    notify('案例载入失败，请重试。');
    return;
  }
  if (revision !== selectionRevision) return;
  const s = walkthroughSession(id) || create();
  s.reference = id;
  s.walkthrough = true;
  if (id === 'neptune-lab') {
    if (restart && (busy.has(s.id) || guidedRuns.has(s))) return;
    s.title = archive.title;
    if (restart) {
      s.states = [];
      s.messages = [];
      s.stagedEvidence = [];
      s.draft = '';
      delete s.neptunePromptOffered;
      delete s.selectedState;
      delete s.discoverySuggestion;
      manualToolsOpen.delete(s);
    }
    const needsSeed =
      !s.states?.length ||
      (!s.messages?.length && s.states.length === 1 && (s.states[0].predicates?.length || 0) <= 1);
    if (needsSeed) {
      s.states = [];
      const s0 = appendDiscoveryState(s, [], seedDiscoveryState());
      verifyDiscoveryClauses(s0.predicates).then((verif) => {
        s0.prolog = verif;
        persist(s);
      });
    }
  } else {
    const defaultState = archive.states[archive.index ?? 0].id;
    s.title = archive.title;
    s.selectedState = initialState
      ? archive.states.find((state) => state.id === initialState)?.id || defaultState
      : s.selectedState || defaultState;
  }
  persist(s);
  await select(s);
  scrollToAgentStart();
}
for (const link of document.querySelectorAll('[data-reference]')) {
  link.addEventListener('click', (event) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    openWalkthrough(link.dataset.reference);
  });
}
for (const card of document.querySelectorAll('[data-showcase]')) {
  card.addEventListener('click', () => {
    const kind = card.dataset.showcase;
    if (kind === 'neptune-lab') {
      openWalkthrough('neptune-lab');
    } else if (kind === 'pendulum') {
      localExample(examples[0]);
    } else if (kind === 'rc') {
      localExample(examples[1]);
    } else if (kind === 'paper-check') {
      const promptText =
        '请核验我上传的论文或公式中的核心推导：列出关键变量、物理量纲与隐含假设，构建可运行的数值复核模型并定位可能偏差。';
      $('#prompt').value = promptText;
      if (here()) here().draft = promptText;
      $('#prompt').focus();
    }
  });
}
function libraryForStudy(session, reviewState, initial = []) {
  const target = session || here() || create();
  const suggestQuestion = page(target)==='start' && !$('#prompt').value.trim();
  return openSourceLibrary({attached:target.files, review:!!reviewState, suggestQuestion, initial, onApply:async selected=>{
    if (here() !== target || busy.has(target.id)) throw Error('请回到原研究，等待本次运行结束后再载入。');
    target.files=[...target.files.filter(f=>!f.library),...selected];
    target.draft=$('#prompt').value;
    if (!target.build && page(target)==='start' && selected.length) target.title=target.draft.trim().slice(0,40)||selected[0].name;
    await persist(target);
    if (reviewState) {
      submit('根据本次载入的资料，按原定判据复核「'+reviewState.title+'」。写出从资料可得的判断，引用来源。','run',{evidenceSource:'已选研究资料'});
    } else if(target.build){
      const draft=target.build;
      outlines.delete(target.id);
      for(const k of ['known','hypothesis','criterion']) if(!draft.edited[k])draft[k]='';
      delete draft.routes; delete draft.sourceNames;
      render(); suggest(target,true);
    } else {
      render();
      if(page(target)==='start') {
        $('#prompt').placeholder='已载入资料。你希望用这些资料解释什么现象，或核对哪项结论？';
        $('#prompt').focus();
        if(selected.length && suggestQuestion && !$('#prompt').value.trim()) $('#sourceStarter')?.click();
      }
      if(!suggestQuestion) notify('已载入 '+selected.length+' 份资料');
    }
  }});
}
$('#shareTree').onclick = () => { const s=here(); if(s)shareResearch(s,allStates(s)); };
$('#attachStart').onclick = () => isDiscovery(here()) ? $('#fileInput').click() : libraryForStudy(here());
$('#openLibrary').onclick = () => libraryForStudy(here());
$('#examples').onclick = () => {
  const d = dialog('科学示例库');
  const logic = {
    title: '材料分类的逻辑推理',
    description: '从实例、分类和蕴含规则推导材料属性，追溯每一步的前提。',
    category: '逻辑',
    prompt: '给定铜样品属于金属，且金属导电，可以推出哪些样品导电？',
    result: {
      title: '材料分类的逻辑推理',
      answer:
        '在给定实验条件下，将材料分类与导电性表述为事实和规则。第二个查询展示了资料不足时的结果。',
      logic: {
        facts: ['copper(sample_a)', 'glass(sample_b)'],
        rules: [
          {if: ['copper(?x)'], then: 'metal(?x)'},
          {if: ['metal(?x)'], then: 'conductive(?x)'},
        ],
        queries: ['conductive(sample_a)', 'conductive(sample_b)'],
      },
      limits: ['所有推导均依赖已声明的前提。'],
    },
  };
  for (const ex of [...examples, logic]) {
    const b = button(
      '',
      () => {
        d.close();
        localExample(ex);
      },
      'example-card',
    );
    b.append(el('small', ex.category), el('strong', ex.title), el('span', ex.description));
    d.append(b);
  }
};
const picker = $('#fileInput');
picker.accept = '.pdf,.docx,.tex,.txt,.csv,.tsv,.md,.json,.png,.jpg,.jpeg,.webp,.bib,.py,.ipynb';
async function addFiles(list) {
  if (!list.length) return;
  const s = here() || create();
  for (const file of list) {
    if (s.files.filter(f=>!f.library).length >= 12) {
      notify('每个会话最多添加 12 份资料');
      break;
    }
    try {
      const f = await material(file);
      s.files.push(f);
      if (!s.build && !allStates(s).length && !s.messages.length) {
        s.title = f.name.slice(0, 42);
        s.draft = $('#prompt').value;
      }
      await persist(s);
    } catch (e) {
      notify(file.name + ' · ' + e.message);
    }
  }
  render();
}
picker.onchange = () => {
  addFiles([...picker.files]);
  picker.value = '';
};
document.addEventListener('dragover', (e) => {
  if (e.dataTransfer?.types.includes('Files')) e.preventDefault();
});
document.addEventListener('drop', (e) => {
  if (e.dataTransfer?.files.length) {
    e.preventDefault();
    if (page(here()) === 'start') libraryForStudy(here(),null,[...e.dataTransfer.files]);
    else addFiles([...e.dataTransfer.files]);
  }
});
async function searchDialog() {
  const d = dialog('检索研究文献');
  const label = el('label', '主题、论文题名或 DOI'),
    input = el('input');
  input.placeholder = '例如 optical resonator thermal noise';
  label.append(input);
  const form = el('form');
  const source = el('select');
  source.setAttribute('aria-label', '文献索引');
  for (const [v, t] of [
    ['crossref', 'Crossref 题录'],
    ['arxiv', 'arXiv 摘要与全文'],
  ]) {
    const o = el('option', t);
    o.value = v;
    source.append(o);
  }
  const go = el('button', '检索', 'primary-btn');
  form.append(label, source, go);
  const output = el('div');
  d.append(form, output);
  form.onsubmit = async (e) => {
    e.preventDefault();
    const query = input.value.trim();
    if (!query) return;
    go.disabled = true;
    output.textContent = '检索中…';
    try {
      const {papers} = await request('/api/search', {query, source: source.value});
      output.replaceChildren();
      if (!papers.length) output.textContent = '未找到匹配文献。';
      for (const p of papers) {
        const row = el('article', null, 'paper');
        const a = el('a', p.title);
        a.href = p.url;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        row.append(a, el('p', [p.authors, p.year, p.journal].filter(Boolean).join(' · ')));
        row.append(
          button('加入资料', () => {
            const s = here() || create();
            if (s.files.filter(f=>!f.library).length >= 12) return notify('会话资料已满');
            const name = p.doi.replaceAll('/', '_') + '.txt';
            if (!s.files.some((f) => f.name === name))
              s.files.push({
                id: crypto.randomUUID(),
                name,
                text: [
                  p.title,
                  p.authors,
                  p.year,
                  p.journal,
                  p.url,
                  p.abstract || '来源：Crossref 文献元数据，仅含题录。',
                ].join('\n'),
              });
            persist(s);
            render();
            notify('已加入会话资料');
          }),
        );
        if (p.id)
          row.append(
            button('导入论文全文', async () => {
              try {
                const r = await fetch('/api/paper?id=' + encodeURIComponent(p.id));
                if (!r.ok) {
                  let errMsg = `论文下载失败（HTTP ${r.status}）`;
                  try {
                    const body = await r.json();
                    if (body?.error) errMsg = body.error;
                  } catch {}
                  throw Error(errMsg);
                }
                await addFiles([
                  new File([await r.blob()], p.id.replace('/', '_') + '.pdf', {
                    type: 'application/pdf',
                  }),
                ]);
                notify('下载已完成，请在研究资料中查看导入结果。');
              } catch (e) {
                notify(e.message);
              }
            }),
          );
        output.append(row);
      }
    } catch (err) {
      output.textContent = err.message;
    } finally {
      go.disabled = false;
    }
  };
  input.focus();
}
document
  .querySelector('#tasksDialog [data-icon="library"]')
  .closest('button')
  .addEventListener('click', searchDialog);
const toolLink = button('检索文献', searchDialog, 'literature-link');
document.querySelector('.upload-row').append(toolLink);
graphEditor(async (g) => {
  const s = here() || create();
  const prev = stateOf(s);
  if (prev)
    appendState(s, referenceStates(s), {
      parent: prev.id,
      title: '手动修改知识图',
      assessment: '研究者修改了节点或关系，新增关系待复核。',
      graph: g,
      build: prev.build,
    });
  else {
    s.savedGraph = g;
    s.title = g.title;
  }
  await persist(s);
  select(s);
});
$('#homeBrand').onclick = () => select(null);
$('#modelLibrary').onclick = () => library(byId, here, create, persist, select);
$('#pythonTool').append(
  button('打开科学 Python 笔记本', async () => {
    $('#tasksDialog').close();
    const {openPythonLab} = await import('./python-lab.js');
    openPythonLab({
      title: '符号微分',
      code: 'import sympy as sp\nx = sp.symbols("x")\nf = sp.exp(-x) * sp.sin(x)\nprint(sp.diff(f, x).simplify())',
    });
  }),
);
try {
  capabilities = await (await fetch('/api/health')).json();
} catch {}
if (capabilities.cloud)
  document.querySelector('.drawer-actions').prepend(cloudUI(here, persist, select, byId));
try {
  const resumed = [];
  for (const s of await loadSessions()) {
    // Starting from the visible form can race the initial read of saved projects.
    // Keep the live object so an in-flight outline updates the displayed draft.
    if (byId.has(s.id)) continue;
    // A reload can interrupt IndexedDB before a debounced draft write completes.
    if (s?.reference === 'neptune-lab') {
      try {
        const key = 'xiangli-draft:' + s.id;
        const recovered = sessionStorage.getItem(key);
        if (recovered !== null) {
          s.draft = recovered;
          sessionStorage.removeItem(key);
          persist(s);
        }
      } catch {}
    }
    if (isDiscovery(s) && s.exerciseStates) {
      const archive = await loadReference('neptune');
      s.states = [...s.exerciseStates.map((id) => archive.states.find((state) => state.id === id)), ...(s.states || [])];
      s.title += '（旧推演归档）';
      delete s.reference;
      delete s.walkthrough;
      delete s.exerciseStates;
      await persist(s);
    }
    if (s.pending) {
      if (s.pending.jobId && capabilities.jobs) resumed.push(s);
      else {
        if (s.build && s.pending?.guided) {
          s.build.step = 'hypothesis';
          s.build.error = '上次请求中断，已恢复草稿。';
        } else
          s.messages.push({
            role: 'assistant',
            error: '上次研究请求中断，可按原问题重试。',
            retry: {...s.pending, jobId: null},
          });
        delete s.pending;
        await persist(s);
      }
    }
    if (!byId.has(s.id)) byId.set(s.id, s);
  }
  if (!selectionRevision && !here()) {
    const requested = location.hash.slice(1);
    const params = new URLSearchParams(location.search);
    const legacyUranus = requested === '3ab9dfa9-f356-4a7d-bf14-1118ff4a79ff';
    const caseId = params.get('case') || (legacyUranus ? 'uranus' : null);
    if (byId.has(requested)) await select(byId.get(requested));
    else if (referenceLoaders.has(caseId)) await openWalkthrough(caseId, params.get('state'));
    else {
      await select(null);
      const question = params.get('question')?.trim().slice(0, 2000);
      if (question) {
        $('#prompt').value = question;
        syncPromptHeight();
        $('#prompt').focus();
      }
    }
  }
  for (const s of resumed) {
    if (s.reference) await loadReference(s.reference);
    run(s, s.pending);
  }
} catch (e) {
  notify('本地数据库暂不可用：' + e.message);
  render();
}
