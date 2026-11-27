import {graphFromResult} from './graphs.js';

// Historical source states remain immutable. A personal branch stores only new states.
export function statesOf(session, referenceStates = []) {
  if (!session) return [];
  return [...(session.reference === 'pluto' ? referenceStates : []), ...(session.states || [])];
}
export function currentState(session, referenceStates = []) {
  const states = statesOf(session, referenceStates);
  return states.find((state) => state.id === session?.selectedState) || states.at(-1);
}
export function newDraft(question, parent = null) {
  return {
    draftId: crypto.randomUUID(),
    question,
    known: '',
    hypothesis: '',
    criterion: '',
    step: 'known',
    parent,
    edited: {},
  };
}
export function applySuggestions(draft, proposal) {
  for (const key of ['known', 'hypothesis', 'criterion']) {
    if (!draft.edited[key] && !draft[key] && typeof proposal[key] === 'string')
      draft[key] = proposal[key].trim();
  }
}
const brief = (v, limit = 18) => {
  const s = String(v || '')
    .replace(/\s+/g, ' ')
    .trim();
  return s.length > limit ? s.slice(0, limit - 1) + '…' : s;
};
export function draftGraph(draft, hypothesis) {
  const nodes = [],
    edges = [];
  const add = (id, text, lane, kind, col = 1) => {
    nodes.push({
      id,
      label: brief(text),
      lane,
      col,
      order: nodes.length,
      kind,
      accent: lane > 0,
      detail: text,
    });
  };
  add('study:question', draft.question, 2, 'observation');
  const facts = draft.known
    .split('\n')
    .map((v) => v.trim())
    .filter(Boolean);
  for (const [i, fact] of facts.entries()) add('study:known:' + i, fact, 0, 'knowledge', i % 2);
  if (hypothesis) {
    add('study:hypothesis', draft.hypothesis, 1, 'hypothesis');
    add('study:criterion', draft.criterion, 2, 'method');
    for (const n of nodes.filter((n) => n.kind === 'knowledge'))
      edges.push({
        from: n.id,
        to: 'study:hypothesis',
        type: 'context',
        label: '提出假说时考虑的条件',
      });
    edges.push(
      {
        from: 'study:hypothesis',
        to: 'study:question',
        type: 'inference',
        label: '尝试解释',
        accent: true,
      },
      {
        from: 'study:hypothesis',
        to: 'study:criterion',
        type: 'context',
        label: '待检验',
        accent: true,
      },
    );
  }
  return {
    title: brief(draft.question, 50),
    status: hypothesis ? '已提出假说 · 等待检验' : '研究起点 · 待提出解释',
    nodes,
    edges,
  };
}
const atom = (value) =>
  "'" +
  String(value)
    .replaceAll('\\', '\\\\')
    .replaceAll("'", "''")
    .replace(/[\r\n]+/g, ' ') +
  "'";
function attachGraph(previous, addition, namespace, links = []) {
  const ids = new Map(addition.nodes.map((n) => [n.id, namespace + n.id]));
  return {
    ...addition,
    nodes: [
      ...(previous?.nodes || []),
      ...addition.nodes.map((n) => ({...n, id: ids.get(n.id), scientificId: n.id})),
    ],
    edges: [
      ...(previous?.edges || []),
      ...addition.edges.map((e) => ({...e, from: ids.get(e.from), to: ids.get(e.to)})),
      ...links,
    ],
  };
}
function prologTerm(expression) {
  const m = String(expression).match(/^([A-Za-z_][\w]*)\(([^()]*)\)$/);
  if (!m) return null;
  const args = m[2]
    .split(',')
    .map((a) => a.trim())
    .map((a) => (a.startsWith('?') ? 'V_' + a.slice(1) : atom(a)));
  return atom(m[1]) + '(' + args.join(', ') + ')';
}
export function predicatesFor(graph, parent, entry) {
  const previous = new Map((parent?.predicates || []).map((p) => [p.nodeId, p]));
  const oldNodes = new Map((parent?.graph.nodes || []).map((n) => [n.id, n]));
  const source = entry?.result,
    model = source?.model;
  return graph.nodes.map((node) => {
    const incoming = graph.edges.filter((e) => e.to === node.id);
    const inherited = previous.get(node.id);
    if (
      inherited &&
      JSON.stringify(oldNodes.get(node.id)) === JSON.stringify(node) &&
      JSON.stringify(incoming) ===
        JSON.stringify(parent.graph.edges.filter((e) => e.to === node.id))
    )
      return {...inherited, changed: false};
    const id = node.scientificId || node.id,
      ref = atom(node.id),
      label = atom(node.label);
    let code,
      kind = 'fact';
    if (id.startsWith('p:') && model) {
      const p = model.parameters.find((p) => p.id === id.slice(2));
      if (p)
        code =
          'parameter(' +
          atom(p.id) +
          ', ' +
          (entry.overrides?.[p.id] ?? p.value) +
          ', ' +
          atom(p.unit) +
          ').';
    } else if (id.startsWith('rule:') && source?.logic) {
      const r = source.logic.rules[Number(id.slice(5)) - 1];
      if (r) {
        code = prologTerm(r.then) + ' :- ' + r.if.map(prologTerm).join(', ') + '.';
        kind = 'rule';
      }
    } else if (id.startsWith('fact:') && source?.logic) {
      const fact = prologTerm(node.formula);
      if (fact) code = fact + '.';
    } else if (id.startsWith('out:') && model) {
      const o = model.outputs.find((o) => o.id === id.slice(4));
      if (o)
        code = 'equation(' + atom(o.id) + ', ' + atom(o.expression) + ', ' + atom(o.unit) + ').';
    }
    if (!code) {
      if (id === 'study:question') code = 'target(' + atom(node.detail) + ').';
      else if (id === 'study:hypothesis') code = 'hypothesis(' + atom(node.detail) + ').';
      else if (id === 'study:criterion') code = 'criterion(' + atom(node.detail) + ').';
      else if (id.startsWith('study:known:')) code = 'given(' + atom(node.detail) + ').';
      else if (id.startsWith('check:'))
        code =
          'sampled_check(' + label + ', ' + atom(node.formula) + ', ' + atom(node.detail) + ').';
      else
        code =
          'research_node(' +
          ref +
          ', ' +
          atom(node.kind) +
          ', ' +
          atom(node.formula || node.detail || node.label) +
          ').';
    }
    return {
      id: inherited?.id || node.id,
      nodeId: node.id,
      label: node.label,
      kind,
      code,
      changed: inherited?.code !== code,
    };
  });
}
export function appendState(session, referenceStates, info, entry) {
  const all = statesOf(session, referenceStates),
    parent = all.find((s) => s.id === info.parent);
  let num = all.length;
  while (all.some((s) => s.id === 'S' + num)) num++;
  const state = {
    ...info,
    id: 'S' + num,
    predicates: predicatesFor(info.graph, parent, entry),
    created: Date.now(),
  };
  const oldIds = new Set((parent?.graph.nodes || []).map((n) => n.id)),
    newIds = new Set(state.graph.nodes.map((n) => n.id));
  const added = state.graph.nodes.filter((n) => !oldIds.has(n.id)).length,
    removed = [...oldIds].filter((id) => !newIds.has(id)).length;
  state.delta =
    info.delta || '新增 ' + added + ' 个节点' + (removed ? '，移除 ' + removed + ' 个节点' : '');
  (session.states ||= []).push(state);
  session.selectedState = state.id;
  return state;
}
export function confirmKnown(session, referenceStates) {
  const d = session.build,
    key = JSON.stringify([d.parent, d.question, d.known]);
  if (d.knownKey === key && d.knownState) return d.knownState;
  const base = statesOf(session, referenceStates).find((st) => st.id === d.parent);
  d.draftId ||= crypto.randomUUID();
  const graph = attachGraph(base?.graph, draftGraph(d, false), d.draftId + ':');
  const state = appendState(session, referenceStates, {
    parent: d.parent,
    title: '明确问题与已知条件',
    graph,
    assessment: d.known || '尚未提供独立观测资料。',
    build: {question: d.question, known: d.known, hypothesis: '', criterion: ''},
  });
  d.knownKey = key;
  d.knownState = state.id;
  d.hypothesisState = null;
  return state.id;
}
export function startVersions(session, referenceStates) {
  const d = session.build;
  const root = confirmKnown(session, referenceStates);
  const build = {
    question: d.question,
    known: d.known,
    hypothesis: d.hypothesis,
    criterion: d.criterion,
  };
  const key = JSON.stringify([root, build]);
  if (d.fingerprint === key && d.hypothesisState) return;
  const base = statesOf(session, referenceStates).find((s) => s.id === d.parent);
  const namespace = d.draftId + ':';
  const graph = attachGraph(base?.graph, draftGraph(d, true), namespace);
  const next = appendState(session, referenceStates, {
    parent: root,
    title: '提出可检验的解释',
    graph,
    assessment: d.hypothesis + '\n\n检验方式：' + d.criterion,
    build,
    focusNodeIds: [namespace + 'study:hypothesis'],
  });
  d.hypothesisState = next.id;
  d.fingerprint = key;
}
export function resultState(session, referenceStates, entry, parentId, replaceComputation = false) {
  const g = graphFromResult(entry),
    approved = entry.approvedPlan;
  const parent = statesOf(session, referenceStates).find((v) => v.id === parentId);
  const namespace =
    (replaceComputation && parent?.evaluationNamespace) || 'result:' + entry.entryId + ':';
  let previousGraph = parent?.graph;
  if (replaceComputation && previousGraph) {
    previousGraph = {
      ...previousGraph,
      nodes: previousGraph.nodes.filter((n) => !n.id.startsWith(namespace)),
      edges: previousGraph.edges.filter(
        (e) => !e.from.startsWith(namespace) && !e.to.startsWith(namespace),
      ),
    };
  }
  const links = [];
  const hypothesis = parent?.graph.nodes.findLast((n) => n.scientificId === 'study:hypothesis');
  const criterion = parent?.graph.nodes.findLast((n) => n.scientificId === 'study:criterion');
  const method =
    g.nodes.find((n) => n.id === 'model:assumptions' || n.id === 'logic:scope') ||
    g.nodes.find((n) => n.lane === 1);
  if (hypothesis && method)
    links.push({
      from: hypothesis.id,
      to: namespace + method.id,
      type: 'context',
      label: '本轮建模对象',
    });
  if (criterion)
    for (const n of g.nodes
      .filter(
        (n) =>
          n.id.startsWith('check:') || n.id.startsWith('query:') || n.id.startsWith('algebra:'),
      )
      .slice(0, 8))
      links.push({
        from: namespace + n.id,
        to: criterion.id,
        type: 'context',
        label: '与验收条件对照',
      });
  const graph = attachGraph(previousGraph, g, namespace, links);
  return appendState(
    session,
    referenceStates,
    {
      parent: parentId || null,
      title: entry.result.title || '研究结果',
      graph,
      assessment: [entry.result.summary || entry.result.answer, g.status]
        .filter(Boolean)
        .join('\n\n'),
      diagnosis: g.status,
      build: parent?.build || {
        question: entry.prompt || session.title,
        known: '',
        hypothesis: '',
        criterion: approved?.criteria?.join('\n') || '',
      },
      entryId: entry.entryId,
      evaluationNamespace: namespace,
      overrides: {...entry.overrides},
    },
    entry,
  );
}

export function readArchive(data, validateGraph) {
  if (
    data?.format !== 'xiangli-casebook/1' ||
    !Array.isArray(data.states) ||
    !data.states.length ||
    data.states.length > 250
  )
    throw Error('案例需包含 1–250 个推演状态。');
  const ids = new Set();
  for (const s of data.states) {
    if (
      !s ||
      typeof s.id !== 'string' ||
      ids.has(s.id) ||
      !s.id ||
      (s.parent != null && !ids.has(s.parent))
    )
      throw Error('状态编号必须唯一，父状态须在子状态前。');
    ids.add(s.id);
    validateGraph(s.graph);
    const nodes = new Set(s.graph.nodes.map((n) => n.id));
    if (
      !Array.isArray(s.predicates) ||
      s.predicates.some((p) => !p || !nodes.has(p.nodeId) || typeof p.code !== 'string')
    )
      throw Error('逻辑谓词与图节点的关联无效。');
  }
  const index =
    Number.isInteger(data.index) && data.index >= 0 && data.index < data.states.length
      ? data.index
      : 0;
  return {
    title: String(data.title || '导入案例'),
    caseSource: Object.fromEntries(
      [
        'sourceTitle',
        'sourceUrl',
        'scienceNote',
        'scienceSourceUrl',
        'provenance',
        'dataNote',
        'isReference',
      ]
        .filter((k) => typeof data[k] === 'string' || (k === 'isReference' && data[k] === true))
        .map((k) => [k, data[k]]),
    ),
    states: data.states,
    selectedState: data.states[index].id,
  };
}
