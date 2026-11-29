import test from 'node:test';
import assert from 'node:assert/strict';
import {
  compilePrologProgram,
  initPrologEngine,
  verifySymbolicState,
  runPrologQuery,
} from '../public/prolog-engine.js';
import {neptuneCase} from '../public/neptune-case.js';
import {plutoCase} from '../public/pluto-case.js';
import {vendors} from '../vendors.mjs';
import {sanitizePrologClause} from '../discovery-agent.mjs';

test('live clause cleanup preserves exponents and negation, and stored discovery clauses still evaluate', async () => {
  assert.equal(sanitizePrologClause('sample(2.7e3, -1.2e-4, 3e+2).'), 'sample(2.7e3, -1.2e-4, 3e+2).');
  assert.equal(sanitizePrologClause('check(X) :- not measured(X).'), 'check(X) :- \\+ measured(X).');
  assert.equal(sanitizePrologClause('check(X) :- \\+ measured(X).'), 'check(X) :- \\+ measured(X).');
  const stored = [
    "order_of_magnitude_gap(predicted_offset_arcsec(0.05), observed_offset_arcsec(133.0), ratio(2'.7e3')).",
    "order_of_magnitude_gap(predicted_offset_arcsec(0.05), observed_offset_arcsec(133.0), ratio('2''.7e3')).",
    'inverse_square_verified(au_range(0.4, 35.1)).',
    'tolerance_available(inverse_square_verified, au_range(0.4, 35.1), unknown) :- inverse_square_verified(au_range(0.4, 35.1)), not tolerance_arcsec(35.1, _).',
    "model_estimate(external_giant_perturbation, max_uranus_lon_offset_arcsec(170'.0_to_4300.0'), band_au(30.0, 38.8), mass_band_mearth(17, 35)).",
  ];
  const res = await runPrologQuery(stored, 'order_of_magnitude_gap(_, _, ratio(R)), R > 100, tolerance_available(inverse_square_verified, _, unknown), model_estimate(external_giant_perturbation, max_uranus_lon_offset_arcsec(Low, High), _, _).');
  assert.equal(res.ok, true, res.error);
  assert.deepEqual(res.solutions, Array.from({length: 2}, () => ({R: '2700', Low: '170', High: '4300'})));
});

test('vendors() exposes clean split /scryer.js and binary /scryer_prolog_bg.wasm', async () => {
  const bundle = await vendors();
  assert.ok(bundle['/scryer.js'], 'expected /scryer.js vendor asset');
  assert.ok(bundle['/scryer_prolog_bg.wasm'], 'expected /scryer_prolog_bg.wasm vendor asset');

  const wasm = bundle['/scryer_prolog_bg.wasm'];
  assert.equal(wasm[0], 0x00);
  assert.equal(wasm[1], 0x61); // 'a'
  assert.equal(wasm[2], 0x73); // 's'
  assert.equal(wasm[3], 0x6d); // 'm'
  assert.ok(wasm.byteLength > 1_000_000, 'expected full Scryer Prolog WASM binary');

  const jsText = Buffer.from(bundle['/scryer.js']).toString('utf8');
  assert.ok(jsText.length < 150_000, 'expected stripped JS glue without multi-MB base64 string');
  assert.ok(!jsText.includes('AGFzbQEAAAAB'), 'expected WASM base64 removed from /scryer.js');

  // Verify the vendored browser JS module initializes cleanly with the split WASM binary
  const browserMod = await import(
    'data:text/javascript;base64,' + Buffer.from(jsText, 'utf8').toString('base64')
  );
  const compiledMod = await browserMod.init(wasm);
  assert.ok(compiledMod instanceof WebAssembly.Module);
  const pl = new browserMod.Prolog({concurrency: 'interrupt'});
  pl.consultText('planet_check(neptune, 1846).');
  const ans = pl.queryOnce('planet_check(Body, Year).');
  assert.ok(ans);
  assert.equal(ans.bindings.Body.toString(), 'neptune');
  assert.equal(ans.bindings.Year, 1846);
});

test('compilePrologProgram handles multi-clause strings, strips comments safely, and declares mandatory dynamic predicates', () => {
  const clauses = [
    {
      id: 'c1',
      code: "% Header comment\nplanet('uranus % 100% real').\norbit(uranus, au(19.19)). % inline comment",
      kind: 'fact',
    },
    "derived_fact(X) :- planet(X), /* block % comment */ undefined_helper(X).",
  ];
  const program = compilePrologProgram(clauses);

  for (const mandatory of [
    'integrity_conflict/2',
    'explains_anomaly/2',
    'explained_phenomenon/2',
    'testable_prediction/5',
    'empirically_verified/2',
    'observed_anomaly/4',
    'planet/1',
    'orbit/2',
    'derived_fact/1',
    'undefined_helper/1',
  ]) {
    assert.ok(
      program.includes(`:- discontiguous(${mandatory}).`),
      `missing discontiguous for ${mandatory}`,
    );
    assert.ok(program.includes(`:- dynamic(${mandatory}).`), `missing dynamic for ${mandatory}`);
  }

  assert.ok(!program.includes('Header comment'));
  assert.ok(!program.includes('inline comment'));
  assert.ok(program.includes("'uranus % 100% real'"));
});

test('verifySymbolicState audits every Neptune state N0 through N11 in genuine Scryer Prolog WASM', async () => {
  const statesById = new Map(neptuneCase.states.map((s) => [s.id, s]));
  assert.equal(statesById.size, 12);

  const results = new Map();
  for (const state of neptuneCase.states) {
    const res = await verifySymbolicState(state.predicates);
    assert.equal(res.ok, true, `State ${state.id} failed Prolog verification: ${res.error}`);
    assert.equal(res.engine, 'Scryer Prolog (WASM)');
    assert.ok(res.clauseCount >= 24, `Expected >=24 compiled clauses in ${state.id}, got ${res.clauseCount}`);
    assert.ok(Number.isFinite(res.elapsedMs) && res.elapsedMs >= 0);
    results.set(state.id, res);
  }

  // N0: Epistemic gap (0 conflicts, 0 explanations, active observed_anomaly)
  const n0 = results.get('N0');
  assert.equal(n0.conflicts.length, 0);
  assert.equal(n0.explanations.length, 0);
  assert.equal(n0.predictions.length, 0);
  assert.equal(n0.verified.length, 0);
  assert.equal(n0.anomalies.length, 1);
  assert.equal(n0.anomalies[0].target, 'uranus_longitude');

  // N1-N5: Pruned falsified hypotheses each trigger >= 1 real Scryer Prolog integrity_conflict
  const expectedConflicts = {
    N1: 'modern_deviation_persists',
    N2: 'multi_station_sync',
    N3: 'resonance_lock_broken',
    N4: 'non_conservative_mismatch',
    N5: 'halley_35au_violation',
  };
  for (const [stateId, expectedType] of Object.entries(expectedConflicts)) {
    const r = results.get(stateId);
    assert.ok(r.conflicts.length >= 1, `Expected conflict in ${stateId}`);
    assert.equal(r.conflicts[0].conflictType, expectedType);
  }

  // N6 & N8: Latent planet breakthrough & Le Verrier relaxed inversion yield explanations >= 1 and 0 conflicts
  for (const stateId of ['N6', 'N8']) {
    const r = results.get(stateId);
    assert.equal(r.conflicts.length, 0, `Expected 0 conflicts in ${stateId}`);
    assert.ok(r.explanations.length >= 1, `Expected >=1 explanation in ${stateId}`);
    assert.equal(r.explanations[0].target, 'uranus_longitude');
  }

  // N7: Stalled Adams Bode-bound solution has 0 logical contradictions and exposes stalled_verification/2
  const n7 = results.get('N7');
  assert.equal(n7.conflicts.length, 0);
  const n7Stall = await runPrologQuery(
    statesById.get('N7').predicates,
    'stalled_verification(Solution, Reason).',
  );
  assert.equal(n7Stall.ok, true);
  assert.equal(n7Stall.solutions.length, 1);
  assert.equal(n7Stall.solutions[0].Solution, 'adams_1845_10');

  // N9: Sharp testable prediction yields predictions >= 1 and 0 conflicts
  const n9 = results.get('N9');
  assert.equal(n9.conflicts.length, 0);
  assert.ok(n9.predictions.length >= 1);
  assert.equal(n9.predictions[0].body, 'trans_uranian_giant');
  assert.match(n9.predictions[0].lon, /aquarius_lon_deg\(326/);
  assert.equal(n9.predictions[0].mag, 'mag_range(8, 9)');

  // N10: Cambridge Challis blind sweep miss preserves prediction and records observational_bottleneck
  const n10 = results.get('N10');
  assert.equal(n10.conflicts.length, 0);
  assert.ok(n10.predictions.length >= 1);
  const n10Miss = await runPrologQuery(
    statesById.get('N10').predicates,
    'observational_bottleneck(Site, Cause).',
  );
  assert.equal(n10Miss.ok, true);
  assert.equal(n10Miss.solutions[0].Site, 'cambridge_blind_sweep');

  // N11: Empirical closure at Berlin Observatory yields verified >= 1 and explained_phenomenon
  const n11 = results.get('N11');
  assert.equal(n11.conflicts.length, 0);
  assert.ok(n11.verified.length >= 1);
  assert.equal(n11.verified[0].body, 'planet_neptune_1846');
  assert.equal(n11.verified[0].match, 'berlin_observatory_0_52_deg_match');
  assert.ok(n11.explainedPhenomena.length >= 1);
  assert.equal(n11.explainedPhenomena[0].phenomenon, 'uranus_longitude_133_arcsec');
  assert.equal(n11.explainedPhenomena[0].by, 'explained_by(planet_neptune_1846)');

  const closedQuery = await runPrologQuery(
    statesById.get('N11').predicates,
    '?- explained_phenomenon(Phenomenon, Source)',
  );
  assert.equal(closedQuery.ok, true);
  assert.equal(closedQuery.solutions.length, 1);
  assert.equal(closedQuery.solutions[0].Phenomenon, 'uranus_longitude_133_arcsec');
  assert.equal(closedQuery.solutions[0].Source, 'explained_by(planet_neptune_1846)');

  // Keep the warm-machine budget, allowing for OS scheduling when suites run in parallel.
  const machine = (await initPrologEngine()).pl;
  const durations = [];
  for (let sample = 0; sample < 3; sample++) {
    const warmCheck = await verifySymbolicState(statesById.get('N11').predicates);
    assert.equal(warmCheck.ok, true);
    assert.equal((await initPrologEngine()).pl, machine);
    durations.push(warmCheck.elapsedMs);
  }
  assert.ok(Math.min(...durations) < 80, `Expected a warm verification under 80ms, got ${durations}ms`);
});

test('runPrologQuery supports ISO Prolog unification, solution caps, and inference limits on recursive loops', async () => {
  const n0Preds = neptuneCase.states[0].predicates;
  const obsQuery = await runPrologQuery(
    n0Preds,
    'observed_anomaly(Target, Dev, Epoch, Why).',
  );
  assert.equal(obsQuery.ok, true);
  assert.equal(obsQuery.engine, 'Scryer Prolog (WASM)');
  assert.equal(obsQuery.solutions.length, 1);
  assert.equal(obsQuery.solutions[0].Target, 'uranus_longitude');
  assert.equal(obsQuery.solutions[0].Epoch, 'epoch(1845)');

  // Empty conflict query on N0 succeeds cleanly with 0 solutions (no existence_error)
  const emptyConflict = await runPrologQuery(n0Preds, 'integrity_conflict(A, B).');
  assert.equal(emptyConflict.ok, true);
  assert.deepEqual(emptyConflict.solutions, []);

  // Solution limit cap (default 20)
  const manyFacts = Array.from({length: 35}, (_, i) => `sample_point(p_${i}).`).join('\n');
  const capped = await runPrologQuery(manyFacts, 'sample_point(P).');
  assert.equal(capped.ok, true);
  assert.equal(capped.solutions.length, 20);

  // Infinite recursion is safely bounded by call_with_inference_limit
  const infRes = await runPrologQuery(
    'infinite_chain(X) :- infinite_chain(X).',
    'infinite_chain(Z).',
    {inferenceLimit: 600},
  );
  assert.equal(infRes.ok, false);
  assert.match(infRes.error, /inference|上限/i);

  // Pluto archive compatibility (normalizing pseudo-numeric range tokens like 1690_1905)
  for (const idx of [0, 13]) {
    const plutoRes = await verifySymbolicState(plutoCase.states[idx].predicates);
    assert.equal(plutoRes.ok, true, `Pluto state ${idx} failed: ${plutoRes.error}`);
  }
});

test('wasm traps and malformed goals return friendly errors and the engine keeps working', async () => {
  const {runPrologQuery, verifySymbolicState, checkGoalSyntax, isEngineTrap} = await import('../public/prolog-engine.js');
  const {neptuneCase} = await import('../public/neptune-case.js');
  const clauses = neptuneCase.states[8].predicates;
  assert.ok(isEngineTrap(new Error('recursive use of an object detected which would lead to unsafe aliasing in rust')));
  assert.match(checkGoalSyntax('foo('), /括号未闭合/);
  assert.equal(checkGoalSyntax("atom_length('a(b', N)"), '');
  const bad = await runPrologQuery(clauses, 'foo(');
  assert.equal(bad.ok, false);
  assert.match(bad.error, /语法错误/);
  const lengths = await runPrologQuery(clauses, 'length(L,N).', {maxSolutions: 2});
  assert.equal(lengths.ok, true);
  assert.deepEqual(lengths.solutions.map(row => row.N), ['0', '1']);
  for (const goal of ['between(1,inf,X).', 'X is Y + 1.']) {
    const res = await runPrologQuery(clauses, goal);
    assert.equal(res.ok, false);
    assert.doesNotMatch(res.error, /unsafe aliasing/);
    assert.match(res.error, /error\((?:type_error|instantiation_error)/);
    const after = await runPrologQuery(clauses, 'explains_anomaly(T,B).');
    assert.equal(after.ok, true);
    assert.equal(after.solutions.length, 1);
  }
  assert.equal((await verifySymbolicState(clauses)).ok, true);
});

test('81-clause hypothesis programs use list predicates and return the actual ISO query error', async () => {
  const measurements = Array.from({length: 80}, (_, index) => `offset(site_${index}, ${index}).`);
  async function check(body) {
    return verifySymbolicState([...measurements, 'explains_anomaly(Target, By) :- ' + body + '.']);
  }
  const valid = 'offset(Target, By), member(By, [2, 3]), between(1, 3, By)';
  const initial = await check(valid);
  assert.equal(initial.ok, true, initial.error);
  assert.equal(initial.clauseCount, 81);
  assert.deepEqual(initial.explanations.map(row => row.target), ['site_2', 'site_3']);
  const unbound = await check('offset(Target, Value), By is Value + Unbound');
  assert.equal(unbound.ok, false);
  assert.equal(unbound.failedQuery, 'explains_anomaly(Target, By)');
  assert.match(unbound.error, /instantiation_error, is\/2/);
  const invalidExpression = await verifySymbolicState([...measurements,
    'explains_anomaly(uranus, beyond) :- N is missing_term + 2, N > 0.']);
  assert.equal(invalidExpression.failedQuery, 'explains_anomaly(Target, By)');
  assert.match(invalidExpression.error, /type_error\(evaluable, missing_term\/0\)/);
  assert.ok(!invalidExpression.engineTrap);
  const missing = await check('call(missing_ephemeris(Target, By))');
  assert.equal(missing.ok, false);
  assert.match(missing.error, /existence_error\(procedure, missing_ephemeris\/2\)/);
  const repaired = await check(valid);
  assert.equal(repaired.ok, true, repaired.error);
  assert.deepEqual(repaired.explanations, initial.explanations);
});
