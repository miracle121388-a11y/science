import {el, button, dialog} from './ui.js';
import {evaluate} from './engine.js';

export function reviewStep(state, entry, states) {
  const build = state.build || {};
  const result = entry?.result;
  const children = states.filter((s) => s.parent === state.id);
  const parent = states.find((s) => s.id === state.parent);
  const run = result?.model
    ? evaluate(result.model, state.overrides || entry.overrides || {})
    : null;
  const failures = run
    ? [
        ...(run.errors || []),
        ...(run.checks || []).filter((c) => !c.passed).map((c) => c.detail || c.label),
      ]
    : [];
  const measured = result?.experiment?.measurement?.detail;
  const route = build.routes?.[build.choice];
  const proposed = result?.nextStep;
  const specific = typeof proposed?.detail === 'string' && proposed.detail.trim();
  const hasNewEvidence = Boolean(result?.evidence?.length || entry?.context?.evidenceSource);
  const need =
    state.nextAction ||
    measured ||
    (specific && proposed.kind === 'evidence' && specific) ||
    (!hasNewEvidence &&
      !specific &&
      !build.edited?.hypothesis &&
      !build.edited?.criterion &&
      route?.need);
  const status = failures.length
    ? '计算需要修正'
    : state.compared?.length
      ? '已对照两种解释'
      : result?.studyMap && !run
        ? '等待观测对照'
        : run?.ok
          ? '已完成模型计算'
          : result
            ? '已形成阶段判断'
            : build.hypothesis
              ? '已提出假说'
              : '已记录问题';
  let action;
  if (failures.length) action = {kind: 'repair', label: '制定修正计划', why: failures[0]};
  else if (children.length)
    action = {kind: 'child', label: '查看下一步 · ' + children[0].id, why: children[0].title};
  else if (state.compared?.length) {
    const pending = state.compared.map(id=>states.find(st=>st.id===id)).find(st=>st?.nextAction || st?.build?.routes?.[st.build.choice]?.need);
    action={kind:'evidence',label:'补充能区分两种解释的资料',why:pending?.nextAction || pending?.build?.routes?.[pending.build.choice]?.need || '选一份能同时核对两条路线预测的独立记录，按各自的判据比较。'};
  }
  else if (need || (result && !specific && !run && !result.algebra?.length && !result.logic))
    action = {
      kind: 'evidence',
      label: '补充资料并复核',
      why:
        need ||
        result?.limits?.[0] ||
        build.criterion ||
        '补充能直接检验当前解释的观测记录或资料原文。',
    };
  else if (run || result?.logic || result?.algebra?.length || (result && specific))
    action = {
      kind: 'report',
      label: '查看本步检验记录',
      why: specific || '核对模型假设和计算结果，再决定结论能用在哪些条件下。',
    };
  else
    action = {
      kind: 'branch',
      label: '提出待检验的解释',
      why: '写下一个可能原因，并说明什么结果会让你改变判断。',
    };
  return {
    status,
    action,
    parent,
    children,
    criterion: build.criterion,
    summary: result?.summary || state.assessment || state.title,
  };
}

export function renderStepReview(state, entry, states, actions) {
  const v = reviewStep(state, entry, states);
  const card = el('article', null, 'step-review');
  const meta = el('header', null, 'step-meta');
  meta.append(el('span', state.id + ' · ' + v.status));
  if (v.parent)
    meta.append(button('回看上一步 ' + v.parent.id, () => actions.select(v.parent), 'step-link'));
  const text = String(v.summary)
    .trim()
    .split(/\n\s*\n/)[0];
  const heading = state.title || '当前研究';
  card.append(meta, el('h2', heading));
  if (text && text !== heading)
    card.append(el('p', text.length > 220 ? text.slice(0, 217) + '…' : text, 'step-summary'));
  if (entry?.context?.evidenceSource)
    card.append(el('p', '本步补充资料 · ' + entry.context.evidenceSource, 'step-source'));
  if (state.compared?.length) {
    const comparisons = el('div', null, 'step-comparisons');
    for (const id of state.compared) {
      const source = states.find(st => st.id === id);
      if (!source) continue;
      const route = source.build?.routes?.[source.build.choice];
      const row = el('section');
      row.append(button(id + ' · ' + (route?.label || source.title), () => actions.select(source), 'step-link'));
      row.append(el('p', source.build?.criterion || source.assessment));
      comparisons.append(row);
    }
    card.append(comparisons);
  }
  const next = el('section', null, 'step-next');
  next.append(el('h3', '下一步'), el('p', v.action.why));
  const execute = () => {
    if (v.action.kind === 'child') actions.select(v.children[0]);
    else if (v.action.kind === 'report') actions.report();
    else if (v.action.kind === 'branch') actions.branch();
    else if (v.action.kind === 'repair') actions.repair(v.action.why);
    else evidenceDialog(state, v.action.why, actions);
  };
  const primary = button(v.action.label, execute, 'primary-btn');
  primary.disabled = actions.busy;
  next.append(primary);
  if(v.action.kind==='evidence' && actions.library && !actions.busy)next.append(button('用已有资料复核',actions.library,'step-link'));
  if (actions.compare && v.action.kind === 'evidence' && !actions.busy)
    next.append(button('暂无资料，先对照另一种解释', actions.compare, 'step-link'));
  if (v.children.length > 1)
    for (const child of v.children.slice(1))
      next.append(button(child.id + ' · ' + child.title, () => actions.select(child), 'step-link'));
  if (actions.busy) {
    const status = el('p', '正在复核本次输入，完成后会在树上生成新节点。');
    status.setAttribute('role', 'status');
    next.replaceChildren(status);
  }
  card.append(next);
  const more = el('details', null, 'step-basis');
  more.append(el('summary', '研究依据与其他操作'));
  if (state.build?.question) more.append(el('h4', '研究问题'), el('p', state.build.question));
  if (state.build?.hypothesis) more.append(el('h4', '待检验解释'), el('p', state.build.hypothesis));
  const names=entry?.sourceNames || state.build?.sourceNames;
  if(names?.length)more.append(el('h4','本步分析来源'),el('p',names.join('、')));
  if (v.criterion) more.append(el('h4', '原定判据'), el('p', v.criterion));
  if (entry?.result?.limits?.[0])
    more.append(el('h4', '结论边界'), el('p', entry.result.limits[0]));
  if (entry) more.append(button('打开本步完整报告', actions.report));
  more.append(button('查看知识网络', actions.graph));
  if (!actions.busy) {
    if (actions.compare) more.append(button('对照另一种解释', actions.compare));
    if (v.action.kind !== 'branch') more.append(button('从此步另开分支', actions.branch));
    if (v.action.kind !== 'evidence')
      more.append(
        button('补充资料并复核', () =>
          evidenceDialog(state, v.criterion || '填写用于对照的资料。', actions),
        ),
      );
  }
  card.append(more);
  return card;
}

function evidenceDialog(state, need, actions) {
  const d = dialog('补充资料并复核');
  d.append(el('p', need));
  const form = el('form', null, 'step-evidence');
  const source = el('input'),
    note = el('textarea');
  for (const [field, title, hint] of [
    [source, '资料来源', '例如：课堂模拟记录、公开研究或自己的观测'],
    [note, '数据或原文', '粘贴与本步有关的记录，注明单位、分组及是否为模拟数据。'],
  ]) {
    const l = el('label', title);
    field.required = true;
    field.placeholder = hint;
    l.append(field);
    form.append(l);
  }
  source.maxLength = 100;
  note.maxLength = 8000;
  note.rows = 5;
  const send = el('button', '用这份资料复核 ' + state.id, 'primary-btn');
  send.type = 'submit';
  form.append(send);
  form.onsubmit = (e) => {
    e.preventDefault();
    if (!source.value.trim() || !note.value.trim()) return;
    if (actions.addEvidence(source.value.trim(), note.value.trim())) d.close();
  };
  d.append(form);
  source.focus();
}
