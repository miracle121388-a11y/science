import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applySuggestions,
  confirmKnown,
  startVersions,
  resultState,
  newDraft,
  readArchive,
} from '../public/discovery.js';
import {validateDiagram} from '../public/graph-edit.js';
import {plutoCase} from '../public/pluto-case.js';
import {examples} from '../public/examples.js';

test('original historical branches, facts and mapped nodes survive import', () => {
  const p = plutoCase.states;
  assert.equal(p.length, 14);
  assert.equal(
    p.reduce((n, s) => n + s.predicates.length, 0),
    359,
  );
  assert.equal(
    p.reduce((n, s) => n + s.graph.edges.length, 0),
    423,
  );
  for (const [i, n, e] of [
    [0, 24, 27],
    [13, 27, 33],
  ])
    assert.deepEqual([p[i].graph.nodes.length, p[i].graph.edges.length], [n, e]);
  assert.deepEqual(
    [6, 10, 12, 13].map((i) => p[i].parent),
    ['S0', 'S6', 'S10', 'S12'],
  );
  assert.equal(p[13].predicates.filter((p) => p.changed).length, 4);
  assert.equal(
    readArchive({...plutoCase, format: 'xiangli-casebook/1', index: 8}, validateDiagram)
      .selectedState,
    'S8',
  );
});
test('guided research records each confirmed step, leaves unedited suggestions optional and supports branching', () => {
  const session = {build: newDraft('摆长影响周期吗？')};
  const d = session.build;
  d.known = '摆长一米';
  d.edited.known = true;
  applySuggestions(d, {
    known: '被修改的草案',
    hypothesis: '小角周期与摆长平方根成比例',
    criterion: '数值轨迹与解析解一致',
  });
  assert.equal(d.known, '摆长一米');
  const root = confirmKnown(session, []);
  assert.equal(root, 'S0');
  assert.equal(session.states.length, 1);
  startVersions(session, []);
  startVersions(session, []);
  assert.equal(session.states.length, 2);
  const entry = {
    entryId: 'a1',
    result: {title: '单摆', model: examples[0].model, answer: '推演完成'},
  };
  const final = resultState(session, [], entry, d.hypothesisState);
  assert.deepEqual(
    session.states.map((s) => s.parent),
    [null, 'S0', 'S1'],
  );
  assert.ok(final.graph.nodes.some((n) => n.scientificId === 'study:hypothesis'));
  assert.ok(final.predicates.some((p) => p.code.startsWith('parameter(')));
  for (const st of session.states) validateDiagram(st.graph);
  const prev = JSON.stringify(final.graph);
  const update = resultState(session, [], {...entry, overrides: {L: 2}}, final.id, true);
  assert.equal(update.graph.nodes.length, final.graph.nodes.length);
  assert.equal(JSON.stringify(final.graph), prev);
  assert.ok(update.predicates.some((p) => p.changed && p.code.includes("parameter('L', 2,")));
});
test('branch inherits reference facts and original graph without altering the fourteen source states', () => {
  const original = plutoCase.states,
    before = JSON.stringify(original[6]),
    session = {reference: 'pluto', build: newDraft('怎样区分光学识别与动力学解释？', 'S6')};
  session.build.known = '有候选天体的观测位置。';
  session.build.hypothesis = '质量可以独立测量。';
  session.build.criterion = '比较质量与摄动所需的质量。';
  startVersions(session, original);
  assert.equal(session.states[0].parent, 'S6');
  assert.equal(session.states[0].id, 'S14');
  assert.equal(session.states[0].predicates[0].code, original[6].predicates[0].code);
  assert.equal(JSON.stringify(original[6]), before);
  validateDiagram(session.states[1].graph);
});

test('early next freezes known conditions and comparing two routes preserves the common root', async () => {
  const {chooseRoute, comparisonDraft, compareInvestigations} = await import(
    '../public/discovery.js'
  );
  const routes = ['仪器偏置', '轨道模型'].map((label) => ({
    label,
    hypothesis: label + '可能造成残差',
    criterion: '独立观测应能区分' + label,
    need: '同历元测量',
  }));
  const s = {build: newDraft('位置有周期残差')},
    d = s.build;
  confirmKnown(s, []);
  d.step = 'hypothesis';
  applySuggestions(d, {
    known: '迟到的整理',
    routes,
    hypothesis: routes[0].hypothesis,
    criterion: routes[0].criterion,
  });
  assert.equal(d.known, '');
  const studyMap = {
    nodes: [{id: 'baseline', label: '基线星历', lane: 0, kind: 'method', detail: '基线计算'}],
    edges: [{from: 'baseline', to: 'criterion', label: '供比较'}],
    nextAction: '取得带历元的观测序列',
  };
  const result = {title: '对照', summary: '尚待观测', studyMap};
  startVersions(s, []);
  const first = resultState(s, [], {entryId: 'r1', result}, d.hypothesisState);
  assert.equal(first.diagnosis, '待观测检验');
  assert.equal(first.nextAction, studyMap.nextAction);
  assert.equal(compareInvestigations(s, [], first), undefined);
  s.build = comparisonDraft(first.build, first.id);
  assert.equal(s.build.choice, 1);
  chooseRoute(s.build, 1);
  startVersions(s, []);
  const second = resultState(s, [], {entryId: 'r2', result}, s.build.hypothesisState);
  const merged = compareInvestigations(s, [], second);
  assert.deepEqual(
    s.states.map((st) => st.parent),
    [null, 'S0', 'S1', 'S0', 'S3', 'S4'],
  );
  assert.deepEqual(merged.compared, ['S2', 'S4']);
  assert.equal(merged.graph.nodes.filter((n) => n.scientificId === 'study:question').length, 1);
  assert.equal(merged.graph.nodes.filter((n) => n.scientificId === 'study:hypothesis').length, 2);
  assert.equal(compareInvestigations(s, [], second), merged);
  s.states.forEach((st) => validateDiagram(st.graph));
});
test('model-generated study maps reject disconnected evidence and cycles through the starting hypothesis', async () => {
  const {readStudyMap} = await import('../public/study-map.js');
  const nodes = [{id: 'e', label: '证据缺口', lane: 2}];
  assert.equal(readStudyMap({nodes, edges: [{from: 'criterion', to: 'hypothesis'}]}), null);
  assert.equal(readStudyMap({nodes, edges: [{from: 'hypothesis', to: 'criterion'}]}), null);
  assert.equal(readStudyMap({nodes, edges: [{from: 'x', to: 'question'}]}), null);
  assert.ok(readStudyMap({nodes, edges: [{from: 'e', to: 'criterion'}]}));
});
test('a qualitative experiment with no model-supplied edges builds a connected verifiable plan', async () => {
  const {mapFromExperiment} = await import('../public/study-map.js');
  const term = (label) => ({label, detail: '该步骤的具体内容'});
  const input = {
    principles: [term('引力律')],
    baseline: term('基准星历'),
    prediction: term('相位预言'),
    measurement: term('待测位置'),
    nextAction: '取得同历元独立观测',
  };
  const map = mapFromExperiment(input);
  assert.equal(map.nodes.length, 4);
  assert.equal(map.nextAction, input.nextAction);
  assert.ok(map.edges.some((e) => e.from === 'prediction' && e.to === 'criterion'));
  assert.equal(mapFromExperiment({...input, measurement: null}), null);
});
