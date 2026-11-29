import test from 'node:test';
import assert from 'node:assert/strict';
import {NEPTUNE_OBSERVATION_ARCHIVES as catalog, neptuneToolClauses, simulateTelescopeObservation} from '../public/neptune-grounding.js';
import {verifySymbolicState} from '../public/prolog-engine.js';
import {confirmsExperiment, normalizeResearchAction, predictionParameters, resolveResearchAction} from '../public/research-actions.js';

const archives = [{id: 'a', title: 'Archive'}];
const verification = {ok: true, conflicts: [], predictions: [{body: 'outer_planet', lon: '326', tol: '1.0'}], verified: []};
const turn = (action, extra = {}) => ({next: [{action, label: 'test', reason: 'reason', prompt: 'test', ...extra}]});

test('evidence action accepts only known, unsubmitted archives', () => {
  assert.equal(resolveResearchAction(turn('request_evidence', {evidenceId:'a'}), {archives}).action, 'request_evidence');
  assert.equal(resolveResearchAction(turn('request_evidence', {evidenceId:'a'}), {archives, groundedIds:['a']}).action, 'ask_user');
  assert.deepEqual(normalizeResearchAction({action:'request_evidence', evidenceId:'unknown'}, ['a']), {action:'ask_user'});
});

test('simulation requires one concrete bounded symbolic prediction', () => {
  assert.deepEqual(predictionParameters(verification), {longitudeDeg:326, toleranceDeg:1, useStarChart:true});
  for (const predictions of [[], [{lon:'X',tol:1}], [{lon:361,tol:1}], [{lon:326,tol:6}], [{lon:326,tol:1},{lon:327,tol:1}]])
    assert.equal(predictionParameters({...verification,predictions}), null);
  assert.deepEqual(predictionParameters({...verification, predictions: [{lon: 'aquarius_lon_deg(326.0)', tol: 'tol_deg(1.0)'}]}),
    predictionParameters(verification));
  assert.equal(predictionParameters({...verification, predictions: [{lon: 'tolerance_deg(10)', tol: 1}]}), null);
  assert.equal(predictionParameters({...verification, conflicts:[{}]}), null);
  assert.equal(resolveResearchAction(turn('request_experiment'), {archives, verification, numericalFailure:true}).action, 'repair');
  assert.equal(resolveResearchAction(turn('request_experiment'), {archives, verification}).action, 'ask_user');
  assert.equal(resolveResearchAction(turn('request_experiment'), {verification}).action, 'ask_user');
  const unbound = {...verification, predictions: [{body: '_A', lon: 326, tol: 1}]};
  assert.equal(resolveResearchAction(turn('request_experiment'), {archives, verification: unbound}).action, 'ask_user');
});

test('conclusion requires successful symbolic verification and no failed numerical checks', () => {
  assert.equal(resolveResearchAction(turn('conclude'), {verification}).action, 'ask_user');
  assert.equal(resolveResearchAction(turn('conclude'), {verification:{...verification,verified:[{}]}}).action, 'conclude');
  assert.equal(resolveResearchAction(turn('conclude'), {verification:{...verification,verified:[{}]},numericalFailure:true}).action, 'ask_user');
});

test('a lab conclusion requires a telescope hit on the same previously selected forecast', () => {
  const proof = {...verification, predictions: [{body: 'outer_planet', lon: 326, tol: 1}], verified: [{body: 'outer_planet'}]};
  const params = predictionParameters(proof);
  const hit = {...simulateTelescopeObservation(params).observationItem, testedBody: 'outer_planet'};
  const miss = {...simulateTelescopeObservation({...params, longitudeDeg: 315}).observationItem, testedBody: 'outer_planet'};
  const action = (evidence, verification = proof) =>
    resolveResearchAction(turn('conclude'), {archives, verification, evidence}).action;
  for (const evidence of [[], [miss], [{...hit, testedBody: 'another_body'}]])
    assert.notEqual(action(evidence), 'conclude');
  assert.notEqual(action([hit], {...proof, predictions: [{body: 'outer_planet', lon: 327, tol: 1}]}), 'conclude');
  assert.equal(action([hit], {...proof, verified: [{body: 'another_body'}]}), 'repair');
  assert.equal(action([hit]), 'conclude');
});

test('asks the catalog for relevant evidence and only asks people for genuinely external input', () => {
  const request = turn('ask_user', {label: '请提供三座天文台的独立记录'});
  const g = (result, evidence = []) => resolveResearchAction(result, {archives: catalog, evidence});
  assert.equal(g(request).evidenceId, 'obs_three_observatories');
  const generic = {next: [{action: 'continue', label: '选择下一步检验'}],
    hypotheses: [{label: '长期阻尼', test: '检查残差曲线的形状'}]};
  assert.equal(g(generic).evidenceId, 'obs_uranus_residuals');
  assert.equal(g(turn('ask_user', {label: '请提供你的新底片及拍摄时间'})).action, 'ask_user');
  const done = catalog.find(a => a.id === 'obs_three_observatories');
  assert.notEqual(g(request, [done]).action, 'request_evidence');
  assert.equal(g(request, [{...done, text: '自填资料，不是该档案'}]).evidenceId, done.id);
});

test('registered archive prediction becomes a real confirmation and its matched hit stops even a failed unrelated fit', async () => {
  const source = catalog.find(a => a.kind === 'case-prediction');
  const proof = evidence => verifySymbolicState(neptuneToolClauses(evidence));
  const request = (entry, evidence, verification, extra = {}) =>
    resolveResearchAction(entry, {archives: catalog, evidence, verification, ...extra});
  const guessed = request(turn('request_experiment'), [], verification);
  assert.equal(guessed.evidenceId, source.id, 'an ungrounded provider guess cannot run the telescope');

  const before = await proof([source]);
  assert.equal(before.ok, true, before.error);
  const failed = {ok: false, error: 'comparison failed', toolVerification: before};
  const proposal = request(turn('continue'), [source], failed, {numericalFailure: true});
  assert.equal(proposal.action, 'request_experiment');
  const receipt = {...simulateTelescopeObservation(proposal.parameters).observationItem, testedBody: proposal.body};
  const evidence = [source, receipt];
  const after = await proof(evidence);
  assert.ok(after.verified.length > 0);
  for (const entry of [turn('continue'), turn('ask_user'), {next: []}])
    assert.equal(request(entry, evidence, {...failed, toolVerification: after}, {numericalFailure: true}).action, 'conclude');
  assert.notEqual(request(turn('continue'), [source, {...receipt, text: 'tampered'}], {...failed, toolVerification: after}).action, 'conclude');
  assert.notEqual(request(turn('continue'), evidence, failed).action, 'conclude');
  const followUp = {...before, toolVerification: after};
  assert.equal(request(turn('request_experiment'), evidence, followUp, {followUpAfterTest: true}).action, 'answer');
  assert.equal(request(turn('continue'), evidence, {...failed, toolVerification: after}, {followUpAfterTest: true}).action, 'repair');
});

test('miss or unconfirmed observation cannot close a forecast or rerun the same pointing', () => {
  const predicted = {...verification, predictions: [{body: 'outer_planet', lon: 315, tol: 1}]};
  const params = predictionParameters(predicted);
  const receipt = {...simulateTelescopeObservation(params).observationItem, testedBody: 'outer_planet'};
  assert.equal(receipt.simulation.outcome, 'empty_sky');
  const action = resolveResearchAction(turn('request_experiment'), {archives, evidence: [receipt], verification: predicted});
  assert.equal(action.action, 'ask_user');
  assert.equal(confirmsExperiment('确认执行模拟观测', action), false);
});

test('text confirmation only authorizes a specific pending experiment', () => {
  const action = {action: 'request_experiment'};
  for (const text of ['可以', '好的。', '执行模拟观测', '确认执行模拟观测']) assert.equal(confirmsExperiment(text, action), true);
  for (const text of ['暂时不要执行模拟观测', '可以先解释吗？', '现在有几种假说？'])
    assert.equal(confirmsExperiment(text, action), false);
  assert.equal(confirmsExperiment('可以', {action: 'ask_user'}), false);
});

test('an independent calibrated model can register a different forecast', () => {
  const study = {id: 'measurements', kind: 'attachment', text: 'measured positions'};
  const task = {...turn('request_experiment'),
    hypotheses: [{id: 'another_body', evidence: ['measurements']}],
    numericalModel: {outputs: [{id: 'longitude_deg', unit: 'deg'}, {id: 'tol_deg', unit: 'deg'}]}};
  const modelRun = {ok: true, checks: [{passed: true}], rows: [{longitude_deg: 310, tol_deg: 1}]};
  const modelProof = {...verification, predictions: [{body: 'another_body', lon: 310, tol: 1}]};
  const act = (run, evidence = [study]) =>
    resolveResearchAction(task, {archives: catalog, evidence, numericalRun: run, verification: modelProof}).action;
  assert.equal(act(modelRun), 'request_experiment');
  assert.equal(act(modelRun, []), 'request_evidence');
  assert.equal(act({...modelRun, rows: [{longitude_deg: 326, tol_deg: 1}]}), 'request_evidence');
});
