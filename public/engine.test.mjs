import test from 'node:test';
import assert from 'node:assert/strict';
import {evaluate} from './engine.js';
import {examples} from './examples.js';

for (const example of examples) {
  test(example.title, () => {
    for (const key of ['value', 'min', 'max']) {
      const overrides = Object.fromEntries(example.model.parameters.map((p) => [p.id, p[key]]));
      const result = evaluate(example.model, overrides);
      assert.equal(result.ok, true, result.errors.join());
      assert.equal(result.rows.length, example.model.axis.steps + 1);
      assert.deepEqual(
        result.checks.filter((x) => !x.passed),
        [],
      );
    }
  });
}
test('SI quantities and prefix conversion agree with numerical benchmarks', () => {
  const pendulum = evaluate(examples[0].model),
    rc = evaluate(examples[1].model),
    gas = evaluate(examples[2].model);
  assert.ok(Math.abs(pendulum.rows[0].period - 2.00606668) < 1e-7);
  assert.ok(Math.abs(rc.rows[50].v - 5 / Math.E) < 1e-7);
  assert.ok(Math.abs(gas.rows.at(-1).P - 124.71693927) < 1e-8);
  assert.ok(Math.abs(gas.rows.at(-1).work - 3.4578877929) < 1e-6);
});
test('a failed assertion produces the first sampled counterexample', () => {
  const model = structuredClone(examples[2].model);
  model.checks = [{label: '错误假设：压强恒定', left: 'P', right: 'P0', op: '==', at: 'all'}];
  const result = evaluate(model);
  assert.equal(result.ok, true);
  assert.equal(result.checks[0].passed, false);
  assert.equal(result.checks[0].counterexample.index, 1);
  assert.equal(result.checks[0].samples, 151);
});
test('malformed models fail without returning fabricated output', () => {
  for (const source of [
    '1+t',
    'constructor.constructor()',
    '1/0',
    'unknown',
    'ln(t)',
    'theta^t',
    '1;globalThis',
    '1e9999',
  ]) {
    const model = structuredClone(examples[0].model);
    model.outputs[0].expression = source;
    assert.equal(evaluate(model).ok, false, source);
  }
  assert.equal(evaluate(examples[0].model, {L: -1}).ok, false);
  assert.equal(evaluate(examples[0].model, {length: 1}).ok, false);
});
test('power binds before unary minus and associates to the right', () => {
  const model = {
    axis: {id: 'x', start: 0, end: 1, steps: 1, unit: '1'},
    outputs: [{id: 'y', unit: '1', expression: '-2^2 + 2^3^2 + 2^-2'}],
  };
  assert.equal(evaluate(model).rows[0].y, 508.25);
});

test('point checks use exactly one existing sample, in the declared axis unit', () => {
  const model = {
    axis: {id: 'V', unit: 'mV', start: 0, end: 5000, steps: 10},
    parameters: [
      {id: 'R', unit: 'Ohm', value: 100},
      {id: 'expected', unit: 'A', value: 0.02},
    ],
    outputs: [{id: 'I', unit: 'A', expression: 'V/R'}],
    checks: [{label: '2 V 处的电流', left: 'I', right: 'expected', at: 'point', x: 2000}],
  };
  let result = evaluate(model);
  assert.equal(result.ok, true);
  assert.equal(result.checks[0].samples, 1);
  assert.equal(result.checks[0].passed, true);
  assert.match(result.checks[0].detail, /V=2000 mV/);
  model.checks[0].x = 2;
  result = evaluate(model);
  assert.equal(result.ok, false);
  assert.match(result.errors[0], /采样点/);
  model.checks[0].x = 6000;
  assert.match(evaluate(model).errors[0], /超出采样区间/);
  delete model.checks[0].x;
  assert.equal(evaluate(model).ok, false);
});
test('point matching admits floating precision and reports tiny discrepancies without hiding the difference', () => {
  const model = {
    axis: {id: 'x', unit: '1', start: 0.1, end: 0.4, steps: 3},
    outputs: [{id: 'y', unit: '1', expression: 'x'}],
    checks: [{left: 'y', right: '0.30000000001', at: 'point', x: 0.3, atol: 0, rtol: 0}],
  };
  const check = evaluate(model).checks[0];
  assert.equal(check.samples, 1);
  assert.equal(check.passed, false);
  assert.equal(check.counterexample.index, 2);
  assert.ok(check.counterexample.delta < 0);
  assert.match(check.detail, /e-\d+/);
  model.checks[0].x = 0.3001;
  assert.equal(evaluate(model).ok, false);
  model.checks[0].at = 'all';
  assert.equal(evaluate(model).ok, false);
});
