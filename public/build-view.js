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
  {pending, error, onChange, onNext, onBack, onSubmit, onSuggest, onChoose, onCancel},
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
      el('h2', '确认要解释的现象'),
      field(
        'question',
        '你要解释或预测什么？',
        '例如：摆长变为四倍，周期会怎样变化？',
        draft.question,
        onChange,
      ),
      field(
        'known',
        '还有哪些已知条件？（可选）',
        '如果手头只有上面的现象，可以留空，直接点下一步。',
        draft.known,
        onChange,
      ),
    );
    if (pending) card.append(el('p', '象理正在根据问题和资料整理草案…', 'build-note'));
    actions.append(button('下一步：提出假说', onNext, 'build-primary'));
  } else {
    card.append(el('h2', '先检验哪一种解释？'), el('p', draft.question, 'build-note'));
    const routes = draft.routes || [];
    if (routes.length > 1) {
      const options = el('div', null, 'build-routes');
      options.setAttribute('role', 'group');
      options.setAttribute('aria-label', '候选解释');
      routes.forEach((route, i) => {
        const b = button(route.label, () => onChoose(i), 'route-choice');
        b.setAttribute('aria-pressed', String(i === draft.choice));
        options.append(b);
      });
      card.append(options);
    }
    card.append(
      field('hypothesis', '可能的解释', '这个现象可能由什么造成？', draft.hypothesis, onChange),
      field(
        'criterion',
        '怎样区分或检验？',
        '看到什么观测或计算结果，你会支持或修正这个解释？',
        draft.criterion,
        onChange,
      ),
    );
    if (pending)
      card.append(el('p', '正在根据现象拟定解释和检验方法，可等待建议或自己填写。', 'build-note'));
    const need = routes[draft.choice]?.need;
    if (need && !draft.edited.hypothesis && !draft.edited.criterion)
      card.append(el('p', '检验需要：' + need, 'build-note'));
    const submit = button('生成推理图', onSubmit, 'build-primary');
    submit.disabled = pending && (!draft.hypothesis.trim() || !draft.criterion.trim());
    actions.append(button('返回已知条件', onBack, 'build-back'), submit);
  }
  if (!running && !pending)
    actions.prepend(button(first ? '整理已知条件' : '重新建议', onSuggest, 'build-back'));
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
