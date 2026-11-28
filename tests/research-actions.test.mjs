import test from 'node:test';
import assert from 'node:assert/strict';
import {simulateTelescopeObservation} from '../public/neptune-grounding.js';
import {normalizeResearchAction, predictionParameters, resolveResearchAction} from '../public/research-actions.js';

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
  assert.equal(resolveResearchAction(turn('request_experiment'), {archives, verification, numericalFailure:true}).action, 'ask_user');
  assert.equal(resolveResearchAction(turn('request_experiment'), {archives, verification}).action, 'request_experiment');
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
  assert.equal(action([]), 'ask_user');
  assert.equal(action([miss]), 'ask_user');
  assert.equal(action([{...hit, testedBody: 'another_body'}]), 'ask_user');
  assert.equal(action([hit], {...proof, predictions: [{body: 'outer_planet', lon: 327, tol: 1}]}), 'ask_user');
  assert.equal(action([hit], {...proof, verified: [{body: 'another_body'}]}), 'ask_user');
  assert.equal(action([hit]), 'conclude');
});
