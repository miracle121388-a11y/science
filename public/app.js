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
let plutoCase = {states: []};
async function loadReference() {
  if (!plutoCase.states.length) plutoCase = (await import('./pluto-case.js')).plutoCase;
}
import {
  atlas,
  switchTab,
  fresh,
  takeContext,
  graphEditor,
  activeTab,
  focusGraphNode,
} from './atlas.js';
import {job, library, cloudUI} from './workspace.js';
import {loadSessions, saveSession} from './db.js';
import {el, button, dialog, notify, download} from './ui.js';
import {material} from './materials.js';
import {resultView, exportEntry} from './results.js';
import {examples} from './examples.js';
import {evaluate} from './engine.js';
const $ = (s) => document.querySelector(s),
  byId = new Map(),
  busy = new Set();
let active = null;
let capabilities = {};
const outlines = new Map();
let bookView, bookKey, bookSession, bookMemory;
const allStates = (s) => statesOf(s, plutoCase.states);
const stateOf = (s) => currentState(s, plutoCase.states);
function page(s) {
  if (s?.build) return 'build';
  if (!s || (!s.savedGraph && !allStates(s).length && !s.messages.length)) return 'start';
  return activeTab() === 'chat' ||
    (!s.savedGraph && !allStates(s).length && !s.messages.some((m) => m.result))
    ? 'chat'
    : 'case';
}
const here = () => byId.get(active);
function create() {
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
  s.updated = Date.now();
  return saveSession(s).catch((e) => notify('本机保存失败：' + e.message));
}
function promptSignIn(s) {
  const d = dialog('登录后使用模型推演');
  const link = el('a', '登录并返回这份研究', 'primary-btn');
  link.href = '/signin-with-chatgpt?return_to=' + encodeURIComponent('/#' + s.id);
  link.target = '_top';
  d.append(el('p', '公开成果可直接浏览。登录后可以继续推演你自己的问题。'), link);
}
let selectionRevision = 0;
async function select(s) {
  const revision = ++selectionRevision;
  if (s?.reference === 'pluto' || s?.caseSource?.isReference) {
    try {
      await loadReference();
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
      parent = resultState(s, plutoCase.states, m, parent).id;
    }
    if (s.savedGraph)
      appendState(s, plutoCase.states, {
        parent,
        title: s.title,
        graph: s.savedGraph,
        assessment: '已保存的研究图谱。',
      });
    persist(s);
  }
  active = s?.id || null;
  fresh(!(s?.savedGraph || allStates(s).length || s?.messages?.some((m) => m.result)));
  history.replaceState(null, '', s ? '#' + s.id : location.pathname);
  $('#prompt').value = s?.draft || '';
  document.body.classList.remove('rail-open', 'files-open');
  document.querySelector('.scrim').hidden = true;
  render();
  $('#messages').scrollTop = $('#messages').scrollHeight;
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
              fresh(false);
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
function render() {
  const s = here();
  const messages = s?.messages || [];
  const screen = page(s);
  document.body.dataset.screen = screen;
  document.body.classList.toggle('in-session', !!messages.length || busy.has(active));
  $('#sessionTitle').textContent = s?.title || '对话';
  $('#status').textContent = busy.has(active)
    ? '研究中'
    : messages.some((m) => m.result)
      ? '就绪'
      : '待运行';
  $('#send').disabled = busy.has(active);
  $('#sessions').replaceChildren();
  const sessions = [...byId.values()].sort((a, b) => b.updated - a.updated);
  if (!sessions.length) $('#sessions').append(el('p', '暂无会话', 'muted'));
  for (const item of sessions) {
    const b = button(
      item.title,
      () => select(item),
      'session-item' + (item === s ? ' current' : ''),
    );
    b.title = item.title;
    $('#sessions').append(b);
  }
  const root = $('#messages');
  root.replaceChildren();
  for (const m of messages) {
    const group = el('div', null, 'turn ' + m.role);
    if (m.role === 'user') group.append(el('p', m.content, 'question'));
    else {
      group.append(
        el(
          'div',
          (m.provider === '本地计算' ? '计算内核' : '象理') + '  ·  ' + (m.provider || 'DeepSeek'),
          'byline',
        ),
      );
      if (m.error) {
        group.append(el('p', m.error, 'error'));
        if (m.retry && !busy.has(s.id)) group.append(button('重试', () => run(s, m.retry, m)));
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
                    plutoCase.states,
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
              atlas(s, persist, stateOf(s));
              drawCasebook(s);
            }),
          );
        } catch (e) {
          group.append(el('p', '此结果格式无法展示：' + e.message, 'error'));
        }
        group.append(
          button(
            '查看知识图',
            () => {
              switchTab('graph');
              $('#graphSpace').scrollIntoView({block: 'start'});
            },
            'primary-btn',
          ),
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
    root.append(group);
  }
  if (busy.has(active)) {
    const task = el('p', '正在等待 DeepSeek…', 'pending');
    task.setAttribute('role', 'status');
    root.append(task);
  }
  filePanel(s);
  $('#startFiles').replaceChildren(
    ...(s?.files || []).map((f) => button(f.name, () => preview(s, f), 'mini')),
  );
  atlas(s, persist, stateOf(s));
  if (screen === 'build') drawDraft(s);
  if (screen === 'start') $('#prompt').placeholder = '例如：摆长变化时，单摆的周期如何改变？';
  else $('#prompt').placeholder = '继续提问、补充证据，或尝试另一个解释…';
  drawCasebook(s);
  if (!messages.length && screen === 'chat')
    root.append(
      el(
        'p',
        s?.reference === 'pluto'
          ? '这个案例的每轮判词和逻辑知识库都在知识图的推演历程中。'
          : '在下方输入要研究的问题。',
        'record-empty',
      ),
    );
}
function drawCasebook(s) {
  const states = allStates(s),
    selected = stateOf(s),
    host = $('#caseSummary');
  if (bookSession !== s?.id) {
    bookSession = s?.id;
    bookMemory = {};
  }
  const newKey = s?.id + ':' + selected?.id + ':' + states.length;
  if (bookKey === newKey) return;
  bookKey = newKey;
  bookView?.destroy();
  bookView = null;
  host.replaceChildren();
  if (!selected) {
    for (const b of document.querySelectorAll('[data-case-export]')) b.remove();
    return;
  }
  const ref =
    s.reference === 'pluto' ||
    (s.caseSource?.isReference && s.caseSource.sourceUrl === plutoCase.sourceUrl);
  const isExample = ref && plutoCase.states.some((st) => st.id === selected.id);
  const archiveOpts = {
    ...s.caseSource,
    title: s.title,
    states,
    index: states.indexOf(selected),
    ...(ref
      ? {
          sourceTitle: plutoCase.sourceTitle,
          sourceUrl: plutoCase.sourceUrl,
          scienceNote: plutoCase.scienceNote,
          scienceSourceUrl: plutoCase.scienceSourceUrl,
          isReference: true,
          referenceStateIds: plutoCase.states.map((st) => st.id),
        }
      : {}),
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
  const line = (isExample ? notes[selected.id] : null) || selected.assessment || selected.diagnosis;
  const overview = el('div');
  if (line) overview.append(el('p', String(line).split('\n')[0].slice(0, 230)));
  if (!ref && selected.nextAction)
    overview.append(el('p', '下一步可做：' + selected.nextAction, 'next-observation'));
  section.append(overview);
  if (
    !ref &&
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
          window.scrollTo(0, 0);
        },
        'build-back',
      ),
    );
  }
  if (isExample && selected.id === 'S13')
    section.append(button('开始我的研究', () => $('#newSession').click(), 'build-back'));
  const book = el('div');
  host.append(section, book);
  bookView = mountCasebook(book, {
    memory: bookMemory,
    onShowGraph: () => $('#graphSpace').scrollIntoView({block: 'start'}),
    states,
    index: states.indexOf(selected),
    isReference: ref && plutoCase.states.some((st) => st.id === selected.id),
    sourceUrl: ref ? plutoCase.sourceUrl : s.caseSource?.sourceUrl,
    sourceTitle: ref ? '打开原始案例' : s.caseSource?.sourceTitle,
    sourceNote: ref ? plutoCase.scienceNote : s.caseSource?.scienceNote,
    scienceSourceUrl: ref ? plutoCase.scienceSourceUrl : s.caseSource?.scienceSourceUrl,
    walkthroughPath: ref ? ['S0', 'S6', 'S10', 'S12', 'S13'] : undefined,
    onSelectState: async (i) => {
      s.selectedState = states[i].id;
      await persist(s);
      switchTab('graph');
      render();
    },
    onFocusNode: focusGraphNode,
    onBranch: (i) => branchFrom(s, states[i]),
  });
}
async function branchFrom(s, base) {
  if (busy.has(s.id)) return notify('请等待当前推演完成。');
  const old = base.build || {};
  s.build = {
    ...newDraft(old.question || (s.reference === 'pluto' ? plutoCase.question : s.title), base.id),
    known: old.known ?? (s.reference === 'pluto' ? base.assessment : ''),
    criterion: old.criterion || '',
    step: 'known',
  };
  s.selectedState = base.id;
  await persist(s);
  render();
  window.scrollTo(0, 0);
}
async function suggest(s, force = false) {
  const d = s.build;
  if (!d || outlines.has(s.id) || !d.question.trim()) return;
  if (capabilities.requiresSignIn) {
    if (force) promptSignIn(s);
    return;
  }
  const serial = crypto.randomUUID();
  outlines.set(s.id, serial);
  const snapshot = {
    question: d.question,
    known: d.known,
    hypothesis: d.hypothesis,
    criterion: d.criterion,
  };
  const revision = {...d.edited};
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
      files: s.files.map((f) => ({name: f.name, text: f.text})),
      images: s.files
        .filter((f) => f.data)
        .slice(0, 2)
        .map((f) => f.data),
    });
    if (s.build !== d || d.step === 'running' || snapshot.question !== d.question) return;
    const proposal = resp.outline;
    if (force) {
      for (const field of ['known', 'hypothesis', 'criterion'])
        if (d[field] === snapshot[field] && !revision[field]) d[field] = '';
    }
    applySuggestions(d, proposal);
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
    pending: outlines.has(s.id),
    error: d.error,
    onChange: (k, v) => {
      if (k === 'question' && d.question !== v) {
        delete d.targetLabel;
        delete d.routes;
        for (const field of ['known', 'hypothesis', 'criterion'])
          if (!d.edited[field]) d[field] = '';
      }
      d[k] = v;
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
      confirmKnown(s, plutoCase.states);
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
  $('#prompt').value = '';
  persist(s);
  render();
  window.scrollTo(0, 0);
  suggest(s);
}
function completeDraft(s) {
  if (capabilities.requiresSignIn) return promptSignIn(s);
  const d = s.build;
  if (!d || busy.has(s.id)) return;
  if (!d.hypothesis.trim() || !d.criterion.trim()) {
    d.error = '请填写一个待检验的解释和检验方法，或点击「重新建议」。';
    render();
    return;
  }
  startVersions(s, plutoCase.states);
  const parent = d.hypothesisState;
  const plan = {
    title: d.question,
    steps: [
      '根据已知条件建立可复核的模型或逻辑关系',
      '对照指定方法检验假说，给出依据或指出缺失的信息',
    ],
    assumptions: [d.hypothesis],
    criteria: [d.criterion],
  };
  const prompt = [
    '研究问题：' + d.question,
    '用户给定的条件：' + (d.known || '暂无'),
    '待检验假说：' + d.hypothesis,
    '用户指定的检验方法：' + d.criterion,
  ].join('\n');
  if (!s.messages.some((m) => m.buildState === parent && m.role === 'user'))
    s.messages.push({role: 'user', content: prompt, buildState: parent});
  const context = {
    branchFrom: d.parent,
    evidenceNeed:
      !d.edited.hypothesis && !d.edited.criterion ? d.routes?.[d.choice]?.need : undefined,
    alternativeExplanations: d.routes?.filter((_, i) => i !== d.choice).map((r) => r.hypothesis),
    priorAssessment: allStates(s).find((st) => st.id === d.parent)?.assessment,
    source: s.reference === 'pluto' ? plutoCase.sourceUrl : undefined,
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
  $('#messages').scrollTop = $('#messages').scrollHeight;
  try {
    const files = s.files.slice(-12),
      pics = files.filter((f) => f.data);
    if (pics.length > 2) throw Error('每次模型请求最多分析两张图像，请移除其余图像后重试。');
    const history = s.messages.map((m) => ({
      role: m.role,
      content: m.content || JSON.stringify(m.result || m.plan || ''),
    }));
    if (history.at(-1)?.role === 'user') history.pop();
    const body = {
      ...opts,
      history,
      files: files.map((f) => ({name: f.name, text: f.text})),
      images: pics.map((f) => f.data),
    };
    const response = opts.jobId
      ? await job(opts.jobId, body)
      : await request('/api/research', body);
    const entry = {
      entryId: crypto.randomUUID(),
      role: 'assistant',
      ...response,
      approvedPlan: opts.approvedPlan,
      parentId: opts.parentId,
      context: opts.context,
      prompt: opts.prompt,
      depth: opts.depth,
    };
    s.messages.push(entry);
    if (response.result) {
      if (opts.guided || opts.parentId) {
        const completed = resultState(s, plutoCase.states, entry, opts.parentId);
        if (opts.guided) compareInvestigations(s, plutoCase.states, completed);
        if (opts.guided) delete s.build;
      }
      if (active === s.id) switchTab('graph');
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
      if (page(s) === 'chat') last?.scrollIntoView({block: 'start'});
      else window.scrollTo(0, 0);
    } else render();
  }
}
function submit(text, phase) {
  text = text.trim();
  if (!text) {
    $('#prompt').focus();
    return;
  }
  const s = here() || create();
  if (busy.has(s.id)) return;
  switchTab('chat');
  s.draft = '';
  $('#prompt').value = '';
  if (!s.messages.length) s.title = text.slice(0, 28);
  for (const m of s.messages) if (m.plan && !m.approved) m.superseded = true;
  s.messages.push({role: 'user', content: text});
  const parent = stateOf(s);
  run(s, {
    prompt: text,
    context:
      takeContext() ||
      (parent
        ? {
            state: parent.id,
            assessment: parent.assessment,
            subject: s.title,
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
  if (capabilities.requiresSignIn) {
    const s = here() || create();
    s.draft = text;
    persist(s).then(() => promptSignIn(s));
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
  if (here()) here().draft = $('#prompt').value;
};
$('#newSession').onclick = () => {
  fresh(true);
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
  fresh(false);
  select(s);
}
async function openWalkthrough(initialState) {
  const revision = ++selectionRevision;
  try {
    await loadReference();
  } catch {
    notify('案例载入失败，请重试。');
    return;
  }
  if (revision !== selectionRevision) return;
  const existing = [...byId.values()].find(
    (s) => s.reference === 'pluto' && s.walkthrough && !s.build,
  );
  const s = existing || create();
  s.reference = 'pluto';
  s.walkthrough = true;
  s.title = plutoCase.title;
  s.selectedState = plutoCase.states.find((st) => st.id === initialState)?.id || 'S0';
  await persist(s);
  select(s);
  window.scrollTo(0, 0);
}
$('#walkthrough').onclick = (event) => {
  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  openWalkthrough();
};
$('#attachStart').onclick = () => $('#fileInput').click();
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
    if (s.files.length >= 12) {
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
    addFiles([...e.dataTransfer.files]);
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
            if (s.files.length >= 12) return notify('会话资料已满');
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
                if (!r.ok) throw Error((await r.json()).error);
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
  .querySelector('[data-icon="library"]')
  .closest('button')
  .addEventListener('click', searchDialog);
const toolLink = button('检索文献', searchDialog, 'literature-link');
document.querySelector('.upload-row').append(toolLink);
graphEditor(async (g) => {
  const s = here() || create();
  const prev = stateOf(s);
  if (prev)
    appendState(s, plutoCase.states, {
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
  fresh(false);
  select(s);
});
$('#workHome').onclick = $('#homeBrand').onclick = () => {
  fresh(false);
  select(null);
};
$('#modelLibrary').onclick = () =>
  library(byId, here, create, persist, (s) => {
    fresh(false);
    select(s);
  });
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
if (capabilities.requiresSignIn) $('.start-send-label').textContent = '登录后开始研究';
if (capabilities.cloud)
  document.querySelector('.drawer-actions').prepend(cloudUI(here, persist, select, byId));
try {
  const resumed = [];
  for (const s of await loadSessions()) {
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
    byId.set(s.id, s);
  }
  const requested = location.hash.slice(1);
  if (requested === '3ab9dfa9-f356-4a7d-bf14-1118ff4a79ff' && !byId.has(requested))
    location.replace('/uranus.html');
  else if (!selectionRevision && !here()) {
    const params = new URLSearchParams(location.search);
    if (!byId.has(requested) && params.get('case') === 'pluto')
      await openWalkthrough(params.get('state'));
    else select(byId.get(requested) || null);
  }
  for (const s of resumed) run(s, s.pending);
} catch (e) {
  notify('本地数据库暂不可用：' + e.message);
  render();
}
