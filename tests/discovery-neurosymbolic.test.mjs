import test from 'node:test';
import assert from 'node:assert/strict';
import {evaluate} from '../public/engine.js';
import {validateDiagram} from '../public/graph-edit.js';
import {NEPTUNE_LAB_SEED, NEPTUNE_OBSERVATION_ARCHIVES} from '../public/neptune-grounding.js';
import {verifySymbolicState} from '../public/prolog-engine.js';
import {
  sanitizePrologClause,
  normalizeDiscovery,
  discoveryEvidence,
} from '../discovery-agent.mjs';
import {mime, contentTypeFor} from '../server.mjs';

test('server.mjs serves .wasm with clean application/wasm MIME without charset suffix', () => {
  assert.equal(mime['.wasm'], 'application/wasm');
  assert.equal(contentTypeFor('/scryer_prolog_bg.wasm'), 'application/wasm');
  assert.equal(contentTypeFor('/app.js'), 'text/javascript; charset=utf-8');
});

test('NEPTUNE_LAB_SEED contains the baseline DAG and leaves the anomaly open', async () => {
  validateDiagram(NEPTUNE_LAB_SEED.graph);
  assert.equal(NEPTUNE_LAB_SEED.nodes.length, 12);
  assert.equal(NEPTUNE_LAB_SEED.clauses.length, 12);
  const nodeIds = new Set(NEPTUNE_LAB_SEED.nodes.map((node) => node.id));
  assert.ok(nodeIds.has('anomaly'));
  assert.equal(NEPTUNE_LAB_SEED.nodes.filter((node) => node.lane === 1).length, 0);

  assert.deepEqual(new Set(NEPTUNE_LAB_SEED.clauses.map(({id}) => id)), new Set([
    'nc_newton_grav',
    'nc_kepler_third',
    'nc_lagrange_pert',
    'nc_angular_mom',
    'nc_albedo_flux',
    'nc_astrometry',
    'nc_giant_ephem',
    'nc_bode_scale',
    'nc_herschel_1781',
    'nc_pre1781_records',
    'nc_perturbation_kernel',
    'nc_anomaly_main',
  ]));
  for (const clause of NEPTUNE_LAB_SEED.clauses) {
    assert.ok(clause.linkedNodeIds.every((id) => nodeIds.has(id)));
  }
  const proof = await verifySymbolicState(NEPTUNE_LAB_SEED.clauses);
  assert.equal(proof.ok, true, proof.error);
  assert.equal(proof.anomalies.length, 1);
  assert.deepEqual(proof.explanations, []);
  assert.deepEqual(proof.predictions, []);
  assert.deepEqual(proof.verified, []);
});

test('discovery evidence preserves supplied text and does not resolve archived IDs', () => {
  const evidence = discoveryEvidence([
    {id: 'case-modern-tables', text: '用户提供的复测记录', kind: 'observation',
      groundClauses: [{id: 'untrusted', code: 'invented_fact(test).'}]},
    {id: 'case-forecast', text: '', kind: 'case-prediction'},
    {id: 'reading-2', text: '只有用户原文', kind: 'invented-kind'},
  ]);
  assert.deepEqual(evidence.map(({id, text}) => [id, text]), [
    ['case-modern-tables', '用户提供的复测记录'],
    ['case-forecast', ''],
    ['reading-2', '只有用户原文'],
  ]);
  assert.equal(evidence[1].kind, 'case-prediction');
  assert.notEqual(evidence[2].kind, 'invented-kind');
  assert.ok(evidence.every((item) => !Object.hasOwn(item, 'groundClauses')));
  const archive = NEPTUNE_OBSERVATION_ARCHIVES.find(item => item.kind === 'case-prediction');
  const [forecast, altered] = discoveryEvidence([archive, {...archive, text: '自填预报'}], NEPTUNE_OBSERVATION_ARCHIVES);
  assert.equal(forecast.source, archive.source);
  assert.notEqual(altered.source, archive.source);
});

test('sanitizePrologClause repairs provider formatting and handles malformed or absent clauses', () => {
  assert.equal(sanitizePrologClause('Hypothesis(仪器偏差, 12℃)'), "hypothesis('仪器偏差', '12℃').");
  assert.equal(sanitizePrologClause('Sample(20℃, sensor-a)'), "sample('20℃', 'sensor-a').");
  assert.equal(sanitizePrologClause('broken((unclosed paren and prose'),
    "grounded_note('broken((unclosed paren and prose').");
  assert.equal(sanitizePrologClause('无', 'integrity_conflict', {allowEmpty: true}), '');
});

const providerTurn = {
  title: '比较重复读数',
  summary: '根据已提交的读数检查候选解释。',
  groundedFacts: [{id: 'sample-a', predicate: 'Sample(sensor_a, 12)', label: 'A 读数'}],
  hypotheses: [
    {
      label: '仪器偏差', mechanism: '偏差只出现在单台仪器', prediction: '独立仪器读数不同',
      test: '同一条件下独立复测', status: 'falsified', evidence: ['reading-a'],
      prologRule: 'Hypothesis(sensor_bias)',
      conflictRule: 'Integrity_Conflict(sensor_bias, matching_readings) :- sample(sensor_a, V), sample(sensor_b, V)',
    },
    {
      label: '外侧未知行星', mechanism: '待检验的外部扰动', prediction: '新观测序列重复出现相同趋势',
      test: '使用独立观测序列比较', status: 'falsified', evidence: ['reading-a'],
    },
  ],
  rulePatches: [{id: 'sample_limit', action: 'add', label: '大读数',
    prologRule: 'Large_Sample(S) :- sample(S, V), V > 10'}],
  next: [{kind: 'observation', label: '比较另一组读数', reason: '检验重现性', prompt: '提交独立复测的结果。'}],
};

const readings = discoveryEvidence([{id: 'reading-a', text: 'A 表读数为 12。', kind: 'observation'}]);

test('normalization repairs only supplied rules and keeps the next suggestion usable', () => {
  const result = normalizeDiscovery(providerTurn, readings, '分析已提交读数');
  assert.deepEqual(result.groundedFacts.map(({id, predicate}) => [id, predicate]), [
    ['sample_a', 'sample(sensor_a, 12).'],
  ]);
  assert.deepEqual(result.rulePatches.map(({id, prologRule}) => [id, prologRule]), [
    ['sample_limit', 'large_sample(S) :- sample(S, V), V > 10.'],
  ]);
  assert.equal(result.hypotheses[0].prologRule, 'hypothesis(sensor_bias).');
  assert.equal(result.hypotheses[0].conflictRule,
    'integrity_conflict(sensor_bias, matching_readings) :- sample(sensor_a, V), sample(sensor_b, V).');
  assert.equal(result.hypotheses[1].prologRule, "hypothesis('外侧未知行星').");
  assert.equal(result.hypotheses[1].conflictRule, '');
  assert.equal(result.hypotheses[1].prediction, providerTurn.hypotheses[1].prediction);
  assert.equal(result.hypotheses[1].test, providerTurn.hypotheses[1].test);
  assert.deepEqual(result.next, providerTurn.next);
  assert.equal(result.numericalModel, undefined);
});

test('normalization requires provider hypotheses with tests and a usable next suggestion', () => {
  const incomplete = {...providerTurn.hypotheses[1], prediction: '', test: ''};
  assert.throws(() => normalizeDiscovery({...providerTurn, hypotheses: [incomplete]}, readings, ''), /完整的假说/);
  assert.throws(() => normalizeDiscovery({...providerTurn, next: [{}]}, readings, ''), /下一步/);
});

test('normalization keeps an executable provider model and does not construct one from inversion flags', () => {
  const numericalModel = {
    title: '线性读数模型',
    axis: {id: 't', label: '时间', unit: '1', start: 0, end: 2, steps: 2},
    parameters: [{id: 'rate', label: '速率', unit: '1', value: 2, min: 1, max: 3}],
    outputs: [{id: 'reading', label: '读数', unit: '1', expression: 'rate * t'}],
    checks: [{label: '读数非负', left: 'reading', right: '0', op: '>='}],
  };
  const legacy = {...providerTurn, runNumericalInversion: true, inversionParams: {a_nep: 33}};
  const prompt = '执行数值反演';
  assert.equal(normalizeDiscovery(legacy, readings, prompt).numericalModel, undefined);

  const normalized = normalizeDiscovery({...providerTurn, numericalModel}, readings, prompt);
  assert.deepEqual(normalized.numericalModel, numericalModel);
  const run = evaluate(normalized.numericalModel);
  assert.equal(run.ok, true, run.errors.join('; '));
  assert.equal(run.rows.at(-1).reading, 4);

  const badModel = {...numericalModel, outputs: [{...numericalModel.outputs[0], expression: 'unknown_symbol'}]};
  assert.equal(evaluate(badModel).ok, false);
  const rejected = normalizeDiscovery({...providerTurn, numericalModel: badModel}, readings, prompt);
  assert.equal(rejected.numericalModel, undefined);
  assert.ok(rejected.numericalError);
});

test('only human input can introduce a quoted user observation', () => {
  const prompt = '独立仪器也测得相同偏差。';
  const turn = {...providerTurn, observations: [prompt]};
  assert.equal(normalizeDiscovery(turn, readings, prompt).observations.length, 1);
  assert.deepEqual(normalizeDiscovery(turn, readings, prompt, {agentInitiated: true}).observations, []);
});
