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
