import {el, button} from './ui.js';

export function renderCaseReplay(host, {states, selected, notes, onSelect}) {
  const stream = el('div', null, 'case-replay');
  const header = el('header', null, 'replay-header');
  header.append(el('h2', '科学发现过程'), el('span', `${states.length} 个状态`));
  stream.append(header);
  host.append(stream);
  let currentDetails;
  for (const state of states) {
    const active = state === selected;
    const step = el('article', null, 'replay-step');
    step.dataset.replayState = state.id;
    if (active) step.setAttribute('aria-current', 'step');
    const meta = el('div', null, 'replay-meta');
    const badge = [state.id, state.year, state.status].filter(Boolean).join(' · ');
    meta.append(el('span', badge), el('span', state.author));
    const heading = el('h3');
    heading.append(onSelect ? button(state.title, () => onSelect(state), 'replay-title') : state.title);
    step.append(meta, heading);
    if (state.compared?.length)
      step.append(el('p', '对照状态 ' + state.compared.join('、'), 'replay-parent'));
    else if (state.parent) step.append(el('p', '沿用状态 ' + state.parent, 'replay-parent'));
    if (!state.parent && state.build?.question) step.append(el('p', state.build.question));
    if (notes[state.id]) step.append(el('p', notes[state.id]));
    const explanation = state.status ? state.diagnosis : state.assessment;
    const verdict = state.status ? state.assessment : state.diagnosis;
    if (explanation) step.append(el('p', explanation));
    if (verdict && verdict !== explanation) step.append(el('p', verdict, 'replay-verdict'));
    const tools = el('div', null, 'replay-tools');
    const focusId = state.focusNodeIds?.[0];
    if (onSelect && state.predicates?.length)
      tools.append(
        button(`符号知识 · ${state.predicates.length} 条`, () => onSelect(state, 'logic', focusId)),
      );
    if (onSelect)
      tools.append(button(`知识网络 · ${state.graph.nodes.length} 节点`, () => onSelect(state, 'graph', focusId)));
    if (tools.childElementCount) step.append(tools);
    if (active) {
      currentDetails = el('details', null, 'replay-details');
      currentDetails.append(el('summary', '评估依据与状态变化'));
      step.append(currentDetails);
    }
    stream.append(step);
  }
  return currentDetails;
}
