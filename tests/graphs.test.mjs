import assert from 'node:assert/strict';
import test from 'node:test';
import {neptuneGraph, graphFromResult} from '../public/graphs.js';
import {examples} from '../public/examples.js';

function validate(graph) {
  const ids = new Set(graph.nodes.map((n) => n.id));
  assert.equal(ids.size, graph.nodes.length);
  const deps = new Map([...ids].map((k) => [k, []]));
  for (const edge of graph.edges) {
    assert.ok(ids.has(edge.from) && ids.has(edge.to));
    assert.notEqual(edge.from, edge.to);
    deps.get(edge.to).push(edge.from);
  }
  const complete = new Set();
  function check(id, path) {
    if (complete.has(id)) return;
    assert.ok(!path.has(id), 'cycle at ' + id);
    path.add(id);
    for (const from of deps.get(id)) check(from, path);
    path.delete(id);
    complete.add(id);
  }
  for (const n of graph.nodes) {
    check(n.id, new Set());
    assert.ok(n.lane >= 0 && n.lane <= 2 && n.col >= 0 && n.col <= 2);
  }
  return graph;
}
test('NASA discovery case is a sourced DAG with independent observational tests', () => {
  const g = validate(neptuneGraph);
  assert.ok(g.nodes.length >= 15 && g.nodes.length <= 19);
  assert.ok(g.edges.some((e) => e.from === 'forecast' && e.to === 'offset'));
  assert.ok(g.edges.some((e) => e.from === 'detection' && e.to === 'offset'));
  assert.ok(g.edges.some((e) => e.from === 'followup' && e.to === 'discovery'));
  assert.match(g.nodes.find((n) => n.id === 'offset').sourceUrl, /science.nasa.gov/);
  assert.match(g.nodes.find((n) => n.id === 'inverse').detail, /未在本案例中重新计算/);
});
test('simulation dependency graph uses actual operands and unfolds the RK4 update', () => {
  const m = examples[0].model;
  const g = validate(graphFromResult({result: {model: m}, overrides: {L: 2}}));
  assert.match(g.nodes.find((n) => n.id === 'p:L').formula, /2 m/);
  for (const [from, to] of [
    ['p:g', 'rhs:omega'],
    ['p:L', 'rhs:omega'],
    ['model:current', 'rhs:omega'],
    ['rhs:omega', 'model:step'],
    ['model:step', 'series:omega'],
    ['series:omega', 'out:energy'],
    ['out:energy', 'check:1'],
  ])
    assert.ok(
      g.edges.some((e) => e.from === from && e.to === to),
      from + ' -> ' + to,
    );
  assert.ok(!g.edges.some((e) => e.from === 'series:omega' && e.to === 'rhs:omega'));
  assert.match(g.status, /检验通过 3/);
});
test('a numerical counterexample and invalid units remain distinct', () => {
  const m = structuredClone(examples[2].model);
  m.checks = [{left: 'P', right: 'P0', label: '压强恒定'}];
  let g = validate(graphFromResult({model: m}));
  assert.match(g.status, /未通过 1/);
  assert.match(g.nodes.find((n) => n.id === 'check:0').detail, /反例/);
  m.outputs[0].unit = 's';
  g = validate(graphFromResult({model: m}));
  assert.match(g.status, /执行失败 1/);
  assert.ok(!g.nodes.some((n) => n.id === 'check:0'));
});
test('logic uses the first grounded witness, preserves unknown queries, and tolerates recursive rules', () => {
  const logic = {
    facts: ['edge(a,b)', 'edge(b,c)'],
    rules: [
      {if: ['edge(?x,?y)'], then: 'reachable(?x,?y)'},
      {if: ['reachable(?x,?y)', 'edge(?y,?z)'], then: 'reachable(?x,?z)'},
    ],
    queries: ['reachable(a,c)', 'reachable(c,a)'],
  };
  const g = validate(graphFromResult({logic}));
  assert.match(g.status, /检验通过 1 · 未通过 0 · 未知 1/);
  const target = g.nodes.find((n) => n.label === 'reachable(a,c)');
  const parents = g.edges
    .filter((e) => e.to === target.id)
    .map((e) => g.nodes.find((n) => n.id === e.from).label);
  assert.deepEqual(parents.sort(), ['edge(b,c)', 'reachable(a,b)', '规则 2'].sort());
});
test('polynomial outcomes are independently checked and evidence is not an automatic proof', () => {
  const g = validate(
    graphFromResult({
      algebra: [
        {left: '(x+y)^2', right: 'x^2+2*x*y+y^2'},
        {left: 'x', right: '2*x'},
        {left: 'sin(x)', right: 'x'},
      ],
      evidence: [{file: '资料.txt', quote: '观察到铜片导电。', note: '说明样品可导电。'}],
    }),
  );
  assert.match(g.status, /检验通过 1 · 未通过 1 · 未知 1/);
  assert.ok(g.edges.some((e) => e.from === 'source:0' && e.to === 'source-note:0'));
  assert.ok(!g.edges.some((e) => e.from.startsWith('source') && e.to.startsWith('identity')));
});
test('AI relations must form a closed DAG, with unverified provenance', () => {
  const graph = {
    nodes: [
      {id: 'a', label: '假设'},
      {id: 'b', label: '结论', sourceUrl: 'javascript:alert(1)'},
    ],
    edges: [{from: 'a', to: 'b'}],
  };
  const g = validate(graphFromResult({graph}));
  assert.ok(g.nodes.every((n) => n.detail.includes('模型提出') && !n.sourceUrl));
  assert.match(g.status, /待核实/);
  for (const bad of [
    {from: 'b', to: 'a'},
    {from: 'a', to: 'a'},
    {from: 'missing', to: 'b'},
  ]) {
    const out = validate(
      graphFromResult({graph: {...graph, edges: [...graph.edges, bad]}, model: examples[2].model}),
    );
    assert.ok(!out.nodes.some((n) => n.id.startsWith('proposed:')));
    assert.match(out.status, /无效/);
    assert.ok(out.nodes.some((n) => n.id === 'check:0'));
  }
});
