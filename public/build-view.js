import {el, button} from './ui.js';

import {decisionRule} from './research-tree.js';

function field(key, label, hint, value, onInput, multiline = true) {
  const wrapper = el('label', null, 'build-field');
  wrapper.append(el('span', label));
  const input = el(multiline ? 'textarea' : 'input');
  input.value = value || '';
  input.placeholder = hint;
  input.name = key;
  if (multiline) input.rows = key === 'known' ? 3 : 2;
  input.maxLength = key === 'known' ? 10000 : 2200;
  input.addEventListener('input', () => onInput(key, input.value));
  wrapper.append(input);
  return wrapper;
}
export function renderBuild(
  host,
  draft,
  {pending, hasSources, error, loadSources, onChange, onNext, onBack, onSubmit, onSuggest, onChoose, onCancel},
) {
  const focused = document.activeElement;
  const fieldName = host.contains(focused) ? focused.name : null;
  const position = fieldName ? [focused.selectionStart, focused.selectionEnd] : null;
  const step = draft.step,
    first = step === 'known',
    running = step === 'running',
    ordinal = first ? 0 : running ? 2 : 1;
  const steps = el('ol', null, 'build-stepper');
  steps.setAttribute('aria-label', '研究进度');
  ['问题', '方案', '结果'].forEach((name, i) => {
    const li = el('li', name);
    if (i === ordinal) li.setAttribute('aria-current', 'step');
    steps.append(li);
  });
  const card = el('section', null, 'build-card'), actions = el('div', null, 'build-actions');
  const editorWasOpen = host.querySelector('.plan-editor')?.open;
  if (running) {
    card.append(el('h2','正在检验'),el('p',draft.hypothesis || draft.question,'build-note'));
  } else if (first) {
    card.append(el('h2','问题与条件'),
      field('question','研究问题','写下一句话',draft.question,onChange),
      field('known','已知条件（选填）','数据、单位或观察记录',draft.known,onChange));
    if(loadSources) actions.append(button('选择资料',loadSources,'step-link'));
    const next=button('查看方案',onNext,'build-primary');next.disabled=hasSources && pending;actions.append(next);
  } else {
    const routes=draft.routes || [];
    card.append(el('h2', pending && !draft.hypothesis ? '正在整理研究方案' : routes.length>1?'先检验哪个解释？':'检验方案'));
    if(draft.known)card.append(el('p',draft.known,'plan-facts'));
    if(routes.length>1) {
      const options=el('div',null,'build-routes');options.setAttribute('role','group');options.setAttribute('aria-label','候选解释');
      routes.forEach((r,i)=>{
        const b=button(r.label,()=>onChoose(i),'route-choice');b.setAttribute('aria-pressed',String(i===draft.choice));options.append(b);
      });
      card.append(options);
    }
    if (!pending || draft.hypothesis) {
      if(draft.hypothesis)card.append(el('p',draft.hypothesis,'step-summary'));
      if(draft.criterion)card.append(el('h3','怎么检验'),el('p',decisionRule(draft.criterion),'plan-criterion'));
      const editor=el('details',null,'plan-editor');
      editor.open=Boolean(editorWasOpen || !draft.hypothesis || !draft.criterion);
      editor.append(el('summary','编辑方案'),
        field('hypothesis','解释','写下可能原因',draft.hypothesis,onChange),
        field('criterion','判据','哪些结果可以区分解释？',draft.criterion,onChange),
        button('重新拟定',onSuggest,'step-link'));
      card.append(editor);
      const submit=button('开始检验',onSubmit,'build-primary');actions.append(submit);
    }
    actions.append(button('修改问题与条件',onBack,'build-back'));
  }
  if (error) {
    const msg = el('p', error, 'error');
    msg.setAttribute('role', 'alert');
    card.append(msg);
  }
  if (onCancel && !running) actions.append(button('回到原状态', onCancel, 'build-back'));
  if(draft.sourceNames?.length)card.append(el('p','来源 · '+draft.sourceNames.join('、'),'step-source'));
  card.append(actions);
  host.replaceChildren(steps, card);
  if (fieldName) {
    const input = host.querySelector('[name="' + CSS.escape(fieldName) + '"]');
    if (input) {
      input.focus({preventScroll: true});
      input.setSelectionRange(...position);
    }
  }
}
