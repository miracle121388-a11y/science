import test from 'node:test';
import assert from 'node:assert/strict';
import {NEPTUNE_OBSERVATION_ARCHIVES, neptuneToolClauses, isGroundedForecast, matchesTelescopeReceipt, simulateTelescopeObservation} from '../public/neptune-grounding.js';
import {verifySymbolicState} from '../public/prolog-engine.js';

const forecast = NEPTUNE_OBSERVATION_ARCHIVES.find(item => item.kind === 'case-prediction');
const prediction = {body: 'trans_uranian_giant', longitudeDeg: 326, toleranceDeg: 1};
function observe(params, body = prediction.body) {
  return {...simulateTelescopeObservation(params).observationItem, testedBody: body};
}

test('archive facts keep their source; observations alone do not produce a survey forecast', async () => {
  const observations = NEPTUNE_OBSERVATION_ARCHIVES.filter(item => item.kind === 'observation');
  const clauses = neptuneToolClauses(observations);
  assert.deepEqual(new Set(clauses.map(item => item.sourceEvidenceId)), new Set(observations.map(item => item.id)));
  const checked = await verifySymbolicState(clauses);
  assert.equal(checked.ok, true, checked.error);
  assert.deepEqual(checked.ruledOut.toSorted(), ['old_catalog_as_sole_cause', 'single_station_as_sole_cause']);
  const residualOnly = await verifySymbolicState(neptuneToolClauses(observations.filter(item => item.id === 'obs_uranus_residuals')));
  assert.deepEqual(residualOnly.ruledOut ?? [], []);
  assert.deepEqual(checked.predictions, []);
  assert.deepEqual(checked.verified, []);
  assert.deepEqual(neptuneToolClauses([{...forecast, text: '伪预报'}]), []);
  assert.equal(isGroundedForecast([{...forecast, kind: 'observation'}], prediction), false);
  assert.equal(isGroundedForecast([forecast], prediction), true);
});

test('Scryer checks exactly the registered case prediction against a simulated observation', async () => {
  const before = neptuneToolClauses([forecast]);
  const prior = await verifySymbolicState(before);
  assert.equal(prior.ok, true, prior.error);
  assert.deepEqual(prior.predictions.map(({body, lon, tol}) => [body, Number(lon), Number(tol)]),
    [[prediction.body, 326, 1]]);
  assert.deepEqual(prior.verified, []);
  assert.doesNotMatch(JSON.stringify(before), /326\.87|2\.5|retrograde/);

  const hit = observe(prediction);
  assert.equal(matchesTelescopeReceipt(hit, prediction), true);
  const clauses = neptuneToolClauses([forecast, hit]);
  const checked = await verifySymbolicState(clauses);
  assert.equal(checked.ok, true, checked.error);
  assert.deepEqual(checked.verified, [{body: prediction.body, match: 'within_search_window'}]);
  assert.equal(clauses.find(item => item.id === 'tool_scope_hit').sourceEvidenceId, hit.id);

  for (const other of [
    {...hit, text: '一个自报命中'}, {...hit, testedBody: undefined},
    observe(prediction, 'different_body'), observe({...prediction, longitudeDeg: 326.5}),
    observe({...prediction, toleranceDeg: 2}), observe({...prediction, longitudeDeg: 300}),
    observe({...prediction, useStarChart: false}),
  ]) assert.deepEqual(neptuneToolClauses([forecast, other]), before);
  assert.deepEqual(neptuneToolClauses([hit]), []);
  const noChart = observe({...prediction, useStarChart: false});
  assert.equal(matchesTelescopeReceipt(noChart, prediction), true);
  assert.equal(matchesTelescopeReceipt({...hit, simulation: {...hit.simulation, longitudeDeg: null}}, prediction), false);
});
