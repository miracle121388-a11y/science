import test from 'node:test';
import assert from 'node:assert/strict';
import {GUIDED_TURN_LIMIT, guideResearch, researchFingerprint} from '../public/guided-research.js';

const researchTurn = (action, fingerprint, extra = {}) => ({
  action: {action, ...extra}, fingerprint, checkFailed: false,
});

async function drive(turns, options = {}) {
  const executed = [], rounds = [];
  let index = 0;
  const stop = await guideResearch({
    initialFingerprint: 'baseline',
    first: () => turns[index++],
    execute: (_, action) => { executed.push(action); return turns[index++]; },
    inspect: entry => entry,
    isCurrent: () => true,
    onRound: round => rounds.push(round),
    ...options,
  });
  return {executed, rounds, stop};
}

test('one start drives evidence and internal turns, then waits before the telescope', async () => {
  const entries = [
    researchTurn('request_evidence', 'baseline', {evidenceId: 'three_observatories'}),
    researchTurn('continue', 'signal_refuted'),
    researchTurn('request_experiment', 'forecast'),
  ];
  const result = await drive(entries);
  assert.deepEqual(result.executed, entries.slice(0, 2).map(e => e.action));
  assert.deepEqual(result.rounds, [1, 2, 3]);
  assert.equal(result.stop, undefined);
  for (const choice of ['conclude', 'ask_user', 'unrecognized']) {
    assert.deepEqual((await drive([researchTurn(choice, 'forecast')])).executed, []);
  }
});

test('repeated work, duplicate evidence, engine errors and the turn budget stop the run', async () => {
  const repeat = await drive([researchTurn('continue', 'baseline')]);
  assert.deepEqual(repeat.executed, []);
  assert.match(repeat.stop.note, /没有新的/);
  const duplicated = researchTurn('request_evidence', 'same', {evidenceId: 'a'});
  assert.equal((await drive([duplicated, duplicated])).executed.length, 1);
  const failed = {...researchTurn('continue', 'unverified'), checkFailed: true};
  assert.equal((await drive([failed])).stop.entry, failed);
  const fresh = Array.from({length: GUIDED_TURN_LIMIT + 1}, (_, i) => researchTurn('continue', String(i)));
  const limited = await drive(fresh);
  assert.equal(limited.rounds.length, GUIDED_TURN_LIMIT);
  assert.equal(limited.stop.entry, fresh[GUIDED_TURN_LIMIT - 1]);
});

test('pausing or switching branches during an awaited request blocks follow-up calls', async () => {
  let finish, current = true;
  const first = new Promise(resolve => { finish = resolve; });
  const running = drive([], {first: () => first, isCurrent: () => current});
  current = false;
  finish(researchTurn('request_evidence', 'ready', {evidenceId: 'archive'}));
  assert.deepEqual((await running).executed, []);
  assert.deepEqual((await drive([undefined])).executed, []);
});

test('progress tracks actual evidence and symbolic code, ignoring regenerated ids and prose', () => {
  const fingerprint = (predicates, evidence = [], numericalModel = null) =>
    researchFingerprint({predicates}, {discovery: {numericalModel}}, evidence);
  const first = [{code: 'observed(a).', id: 'clause_a'}];
  assert.equal(fingerprint(first), fingerprint([{code: 'observed(a).', id: 'renamed', label: 'new prose'}]));
  assert.notEqual(fingerprint(first), fingerprint([{code: 'observed(b).'}]));
  assert.notEqual(fingerprint(first), fingerprint(first, [{id: 'new_evidence'}]));
  assert.notEqual(fingerprint(first), fingerprint(first, [], {outputs: ['orbit']}));
});
