import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeResearchAction, predictionParameters, resolveResearchAction} from '../public/research-actions.js';

const archives = [{id: 'a', title: 'Archive'}];
const verification = {ok: true, conflicts: [], predictions: [{lon: '326', tol: '1.0'}], verified: []};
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
  assert.equal(predictionParameters({...verification, conflicts:[{}]}), null);
  assert.equal(resolveResearchAction(turn('request_experiment'), {archives, verification, numericalFailure:true}).action, 'ask_user');
  assert.equal(resolveResearchAction(turn('request_experiment'), {archives, verification}).action, 'request_experiment');
  assert.equal(resolveResearchAction(turn('request_experiment'), {verification}).action, 'ask_user');
});

test('conclusion requires successful symbolic verification and no failed numerical checks', () => {
  assert.equal(resolveResearchAction(turn('conclude'), {verification}).action, 'ask_user');
  assert.equal(resolveResearchAction(turn('conclude'), {verification:{...verification,verified:[{}]}}).action, 'conclude');
  assert.equal(resolveResearchAction(turn('conclude'), {verification:{...verification,verified:[{}]},numericalFailure:true}).action, 'ask_user');
});
