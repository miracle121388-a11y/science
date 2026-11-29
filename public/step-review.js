import {el, button, dialog} from './ui.js';
import {decisionRule,measuredDifference} from './research-tree.js';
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
  const observed = Boolean(hasNewEvidence || entry?.sourceNames?.length);
  const status = failures.length ? '检验有偏差' : run?.ok ? '模型计算'
    : state.compared?.length ? '解释对照' : result && observed ? '资料分析'
    : result ? '检验思路' : build.hypothesis ? '假说' : '观察';
  const parameter = result?.model?.parameters?.find(p => p.min !== p.max || p.min === undefined);
  let action;
  if (failures.length) action = {kind: 'repair', label: '修正计算', why: failures[0]};
  else if (run?.ok && parameter) action = {kind:'parameter', label:'重新计算', why:parameter.label || parameter.id};
  else if (children.length) action = {kind:'child', label:'查看 '+children[0].id, why:children[0].title};
  else if (state.compared?.length) action = {kind:'evidence', label:'对照观测', why:''};
  else if (result?.evidence?.some(e=>e.quote && e.file)) action = {kind:'source',label:'查看引用原文',why:''};
  else if (result && observed && !specific && !need) action = {kind:'report',label:'查看分析',why:''};
  else if (need) action = {kind:'evidence', label:'对照观测', why:need};
  else if (result) action = {kind:'report',label:'查看分析',why:specific || ''};
  else action = {kind:'branch',label:'提出解释',why:''};
  let summary = result?.summary || state.assessment || state.title;
  let metrics = [];
  if (run?.ok) {
    const last = run.rows.at(-1);
    const outputs = result.model.outputs || [];
    const period = outputs.find(o => o.id === 'period' && o.unit === 's');
    const energy = outputs.find(o => o.id === 'energy' && o.unit === 'J');
    const chosen = period && energy ? [period,energy] : outputs.slice(0,2);
    metrics = chosen.filter(o => Number.isFinite(last[o.id])).map(o => ({
      label:o.label || o.id, value:Number(last[o.id].toPrecision(4))+' '+o.unit,
    }));
    if (period && energy) {
      const check = run.checks.find(c=>c.label.includes('机械能'));
      const duration = last[result.model.axis.id] - run.rows[0][result.model.axis.id];
      summary = check?.passed ? duration+' '+result.model.axis.unit+' 内，每个采样点的机械能都与初始值吻合（最大偏差 '+check.maxAbsError.toExponential(1)+' J）。'
        : failures[0] || '末次采样的计算结果';
    } else if (metrics.length && !result.summary) summary = '末次采样 · '+last[result.model.axis.id]+' '+result.model.axis.unit;
  } else if (state.compared?.length) {
    summary = '';
  } else if (result?.experiment && !observed && (!result.summary || entry.provider === '研究方案')) {
    summary = decisionRule(build.criterion || result.experiment.prediction?.detail || summary);
  } else if (!parent && !result && !build.known) {
    summary = build.question || summary;
  }
  return {status,action,parent,children,criterion:build.criterion,summary,metrics,parameter};
}

export function renderStepReview(state, entry, states, actions) {
  const v = reviewStep(state,entry,states);
  const card = el('article',null,'step-review');
  card.append(el('small',state.id+' / '+v.status,'step-source'));
  const route = state.build?.routes?.[state.build.choice];
  const finding = entry?.sourceNames?.length && measuredDifference(entry.result?.summary);
  const title = finding || (entry?.provider === '研究方案' && route
    ? '检验'+route.label : state.title);
  card.append(el('h2', title || v.status));
  if(v.metrics.length) {
    const grid=el('dl',null,'result-metrics');
    for(const item of v.metrics) {
      const cell=el('div');
      cell.append(el('dt',item.label),el('dd',item.value));grid.append(cell);
    }
    card.append(grid);
  }
  if(v.summary && v.summary!==title)card.append(el('p',String(v.summary).split(/\n\s*\n/)[0],'step-summary'));
  if (state.compared?.length) {
    const list=el('div',null,'step-comparisons');
    for(const id of state.compared) {
      const source=states.find(s=>s.id===id);
      if(!source)continue;
      const branch=source.build?.routes?.[source.build.choice];
      const row=el('section');
      row.append(button(branch?.label||source.title,()=>actions.select(source),'step-link'),el('p',decisionRule(source.build?.criterion||source.assessment||'')));
      list.append(row);
    }
    card.append(list);
  }
  const next=el('section',null,'step-next');
  const note=()=>evidenceDialog(state,v.action.why || v.criterion || '',actions);
  const compareFirst=actions.compare && !state.compared?.length && v.action.kind==='evidence';
  if(actions.busy) {
    const status=el('p','正在分析…');status.setAttribute('role','status');next.append(status);
  } else if(v.action.kind==='parameter') {
    const p=v.parameter, field=el('input'), form=el('form',null,'step-parameter'), label=el('label',(p.label||p.id)+'（'+p.unit+'）');
    field.type='number';field.step='any';field.required=true;
    field.value=state.overrides?.[p.id] ?? entry.overrides?.[p.id] ?? p.value;
    if(Number.isFinite(p.min))field.min=p.min;
    if(Number.isFinite(p.max))field.max=p.max;
    label.append(field);
    const go=el('button','重新计算','primary-btn');go.type='submit';
    form.append(label,go);
    form.onsubmit=e=>{e.preventDefault();actions.recalculate(p,field.valueAsNumber);};
    next.append(form);
  } else {
    const handlers={source:()=>{
      const d=dialog('引用原文');
      for(const e of entry.result.evidence) d.append(el('h4',e.file),el('blockquote',e.quote));
    },child:()=>actions.select(v.children[0]),report:actions.report,branch:actions.branch,
      repair:()=>actions.repair(v.action.why),evidence:note};
    const why=v.action.why;
    if(!compareFirst && why && why!==v.summary && why!==title)next.append(el('p',why));
    next.append(button(compareFirst?'比较两种解释':v.action.label,compareFirst?actions.compare:handlers[v.action.kind],'primary-btn'));
    if(compareFirst)next.append(button('加入观测',note,'step-link'));
  }
  card.append(next);
  const tools=el('footer',null,'step-tools');
  const hasBasis=v.criterion || entry?.result || state.build?.known;
  if(hasBasis)tools.append(button('依据',()=>{
    const d=dialog('本步依据');
    for(const [label,value] of [['已知条件',state.build?.known],['判据',v.criterion],['来源',(entry?.sourceNames||state.build?.sourceNames||[]).join('、')],['适用条件',entry?.result?.limits?.join('；')]]) {
      if(value)d.append(el('h4',label),el('p',value));
    }
    for(const e of entry?.result?.evidence||[])d.append(el('blockquote',e.quote),el('small',e.file));
    if(entry)d.append(button('查看原记录',()=>{d.close();actions.report();}));
  },'step-link'));
  if(!actions.busy && v.action.kind!=='branch')tools.append(button('另开分支',actions.branch,'step-link'));
  if(!actions.busy && v.action.kind!=='evidence')tools.append(button('加入观测',note,'step-link'));
  if(!actions.busy && actions.compare && !compareFirst && !state.compared?.length)tools.append(button('比较解释',actions.compare,'step-link'));
  if(tools.childNodes.length)card.append(tools);
  return card;
}

function evidenceDialog(state, need, actions) {
  const d = dialog('加入观测');
  if(need)d.append(el('p',need));
  if(actions.library)d.append(button('从资料库选择',()=>{d.close();actions.library();}));
  const form = el('form', null, 'step-evidence');
  const source = el('input'),
    note = el('textarea');
  for (const [field, title, hint] of [
    [source, '资料来源', '例如：课堂模拟记录、公开研究或自己的观测'],
    [note, '观测记录', '粘贴数据或原文'],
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
  const send = el('button', '分析这条记录', 'primary-btn');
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
