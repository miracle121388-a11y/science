import {el, button} from './ui.js';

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
  {pending, error, onChange, onNext, onBack, onSubmit, onSuggest, onCancel},
) {
  const focused = document.activeElement;
  const fieldName = host.contains(focused) ? focused.name : null;
  const position = fieldName ? [focused.selectionStart, focused.selectionEnd] : null;
  const step = draft.step,
    first = step === 'known',
    running = step === 'running',
    ordinal = first ? 0 : running ? 2 : 1;
  const steps = el('ol', null, 'build-stepper');
  steps.setAttribute('aria-label', '案例搭建进度');
  ['明确现象', '提出假说', '生成案例'].forEach((name, i) => {
    const li = el('li', name);
    if (i === ordinal) li.setAttribute('aria-current', 'step');
    steps.append(li);
  });
  const card = el('section', null, 'build-card'),
    actions = el('div', null, 'build-actions');
  if (running) {
    card.append(
      el('h2', '正在推演这个问题'),
      el('p', draft.question, 'build-note'),
      el(
        'p',
        '正在把已确认的条件、假说和检验方法整理成案例。计算完成后，这里会显示你的知识图和检验结果。',
        'build-note',
      ),
    );
  } else if (first) {
    card.append(
      el('h2', '先把现象说清楚'),
      field(
        'question',
        '你要解释或预测什么？',
        '例如：摆长变为四倍，周期会怎样变化？',
        draft.question,
        onChange,
      ),
      field(
        'known',
        '已经知道什么？（可选）',
        '写下已观察到的事实、已有数据或约束，每行一条。',
        draft.known,
        onChange,
      ),
    );
    if (pending) card.append(el('p', '象理正在根据问题和资料整理草案…', 'build-note'));
    actions.append(button('下一步：提出假说', onNext, 'build-primary'));
  } else {
    card.append(
      el('h2', '选一个可以检验的解释'),
      el('p', draft.question, 'build-note'),
      field('hypothesis', '你的假说', '这个现象可能由什么造成？', draft.hypothesis, onChange),
      field(
        'criterion',
        '怎样检验它？',
        '看到什么观测或计算结果，你会支持或修正这个解释？',
        draft.criterion,
        onChange,
      ),
    );
    if (pending) card.append(el('p', '象理正在整理可供修改的建议…', 'build-note'));
    actions.append(
      button('返回已知条件', onBack, 'build-back'),
      button('推演并生成案例', onSubmit, 'build-primary'),
    );
  }
  if (!running && !pending) actions.prepend(button('帮我整理', onSuggest, 'build-back'));
  if (error) {
    const msg = el('p', error, 'error');
    msg.setAttribute('role', 'alert');
    card.append(msg);
  }
  if (onCancel && !running) actions.append(button('回到原状态', onCancel, 'build-back'));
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
