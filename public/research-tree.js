// Suggested routes belong to their original observation. Keep them out of the saved run history.
export function researchTree(states) {
  const nodes = states.map(state => {
    const build = state.build || {};
    const observation = state.title === '明确问题与已知条件';
    const finding = state.entryId && build.sourceNames?.length ? measuredDifference(state.assessment) : '';
    return {...state, treeLabel: finding || state.treeLabel || (observation ? build.targetLabel : '') ||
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

// Quote a compact measured difference as written. Keep qualifiers and units together.
export function measuredDifference(text = '') {
  const sentence = String(text).split(/[。！？\n]/,1)[0];
  if (!/模拟|观测|实测|记录|测得/.test(sentence) || /假设|假如|预计|预测|若|如果/.test(sentence)) return '';
  const parts = sentence.split(/[，；;]/).map(s => s.trim());
  for (const part of parts.reverse()) {
    const match = part.match(/^((?:(?:温差|差值|差额|差距)(?:为)?|相差|差)(?:约为|约|至少|至多)?\s*[+−-]?\d+(?:\.\d+)?\s*(?:摄氏度|毫升|毫米|小时|分钟|℃|°C|K|mL|mm|kg|s|%|秒|米|克))(?:[（(](?:模拟|观测)[）)])?$/);
    if (match) return match[1];
  }
  return '';
}
