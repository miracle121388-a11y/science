// Suggested routes belong to their original observation. Keep them out of the saved run history.
export function researchTree(states) {
  const nodes = states.map(state => {
    const build = state.build || {};
    const observation = state.title === '明确问题与已知条件';
    return {...state, treeLabel: state.treeLabel || (observation ? build.targetLabel : '') ||
      (state.compared?.length ? '比较两种解释' : undefined)};
  });
  const proposed = new Map();
  const explored = new Set();
  for (const state of states) {
    const b = state.build;
    if (!b?.routes?.length || state.parent !== b.knownState) continue;
    const root = nodes.find(n => n.id === b.knownState);
    if (!root) continue;
    root.treeLabel ||= b.targetLabel;
    for (const [index, route] of b.routes.entries()) {
      const key = JSON.stringify([root.id, route.hypothesis]);
      if (route.hypothesis === b.hypothesis || index === b.choice && !b.edited?.hypothesis) {
        explored.add(key);
      } else if (!proposed.has(key)) {
        proposed.set(key, {parent:root.id, title:route.label, hypothesis:route.hypothesis,
          criterion:route.criterion, routeIndex:index, routeBuild:b, suggested:true});
      }
    }
  }
  let serial = 0;
  const ids = new Set(nodes.map(n => n.id));
  for (const [key, node] of proposed) {
    if (explored.has(key)) continue;
    while (ids.has('S'+serial)) serial++;
    nodes.push({...node, id:'S'+serial++});
  }
  return nodes;
}

// Model descriptions stay available in the editor. The decision rule is the final paragraph.
export function decisionRule(value = '') {
  const lines = value.trim().split(/\n+/);
  return lines.length > 2 && lines[0].startsWith('基线：') && lines[1].startsWith('候选：')
    ? lines.slice(2).join('\n') : value;
}
