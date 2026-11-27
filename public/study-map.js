// The guided editor already owns these three nodes and two outgoing edges.
const anchors = ['hypothesis', 'criterion', 'question'];
const kinds = new Set(['knowledge', 'hypothesis', 'method', 'observation', 'result']);
export function readStudyMap(input) {
  if (
    !Array.isArray(input?.nodes) ||
    !input.nodes.length ||
    input.nodes.length > 24 ||
    !Array.isArray(input.edges) ||
    !input.edges.length ||
    input.edges.length > 90
  )
    return null;
  const keys = new Set(anchors),
    nodes = [],
    edges = [];
  for (const n of input.nodes) {
    if (
      !n ||
      typeof n.id !== 'string' ||
      !/^[a-zA-Z][\w-]{0,60}$/.test(n.id) ||
      keys.has(n.id) ||
      typeof n.label !== 'string' ||
      !n.label.trim() ||
      ![0, 1, 2].includes(n.lane)
    )
      return null;
    keys.add(n.id);
    nodes.push({
      id: n.id,
      label: n.label.trim().slice(0, 40),
      kind: kinds.has(n.kind) ? n.kind : 'method',
      lane: n.lane,
      detail: String(n.detail || n.label).slice(0, 1600),
      formula: String(n.formula || '').slice(0, 350),
    });
  }
  const outgoing = new Map([...keys].map((k) => [k, new Set()]));
  const neighbors = new Map([...keys].map((k) => [k, new Set()]));
  const degree = new Map([...keys].map((k) => [k, 0]));
  function connect(from, to) {
    outgoing.get(from).add(to);
    neighbors.get(from).add(to);
    neighbors.get(to).add(from);
    degree.set(to, degree.get(to) + 1);
  }
  connect('hypothesis', 'criterion');
  connect('hypothesis', 'question');
  for (const e of input.edges) {
    if (!e || !keys.has(e.from) || !keys.has(e.to) || e.from === e.to) return null;
    if (outgoing.get(e.from).has(e.to)) continue;
    connect(e.from, e.to);
    edges.push({from: e.from, to: e.to, label: String(e.label || '依赖').slice(0, 45)});
  }
  const reached = new Set(['hypothesis']);
  for (const id of reached) for (const next of neighbors.get(id)) reached.add(next);
  if (reached.size !== keys.size) return null;
  const ready = [...keys].filter((id) => !degree.get(id));
  for (const id of ready)
    for (const next of outgoing.get(id)) {
      degree.set(next, degree.get(next) - 1);
      if (!degree.get(next)) ready.push(next);
    }
  if (ready.length !== keys.size) return null;
  return {
    nodes,
    edges,
    nextAction: typeof input.nextAction === 'string' ? input.nextAction.trim().slice(0, 500) : '',
  };
}

// Each field describes its role in the proposed experiment. Links describe the plan, not a measured result.
export function mapFromExperiment(plan) {
  if (!plan || typeof plan !== 'object') return null;
  const nodes = [],
    edges = [];
  const add = (id, item, lane, kind) => {
    if (
      !item ||
      typeof item.label !== 'string' ||
      !item.label.trim() ||
      typeof item.detail !== 'string' ||
      !item.detail.trim()
    )
      return false;
    nodes.push({
      id,
      label: item.label,
      detail: item.detail,
      formula: item.formula || '',
      lane,
      kind,
    });
    return true;
  };
  if (
    !add('baseline', plan.baseline, 0, 'method') ||
    !add('prediction', plan.prediction, 1, 'hypothesis') ||
    !add('measurement', plan.measurement, 2, 'observation')
  )
    return null;
  edges.push(
    {from: 'baseline', to: 'prediction', label: '给出对照'},
    {from: 'hypothesis', to: 'prediction', label: '预言'},
    {from: 'prediction', to: 'criterion', label: '待比对'},
    {from: 'measurement', to: 'criterion', label: '需取得'},
  );
  for (const [i, item] of (Array.isArray(plan.principles) ? plan.principles : [])
    .slice(0, 5)
    .entries()) {
    if (add('law' + i, item, 0, 'knowledge'))
      edges.push({from: 'law' + i, to: 'baseline', label: '建模依据'});
  }
  return readStudyMap({nodes, edges, nextAction: plan.nextAction || plan.measurement.detail});
}
