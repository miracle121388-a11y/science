import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewStep} from '../public/step-review.js';
const base = {
  id: 'S2',
  title: '检验解释',
  build: {question: '为什么会变化？', routes: [{need: '首次观测'}], choice: 0},
};
test('old projects expose their missing observation and later nodes reveal the next saved step', () => {
  assert.equal(reviewStep(base, {result: {summary: '待检验'}}, [base]).action.why, '首次观测');
  const child = {id: 'S3', parent: 'S2', title: '对照资料'};
  assert.equal(reviewStep(base, {result: {}}, [base, child]).action.kind, 'child');
});
test('reviewing a measurement uses the new gap, not the initial request for data', () => {
  const reviewed = {
    result: {summary: '仍缺分组资料', nextStep: {kind: 'evidence', detail: '补充两组的分配方法'}},
  };
  assert.equal(reviewStep(base, reviewed, [base]).action.why, '补充两组的分配方法');
  reviewed.result.nextStep = {kind: 'review', detail: '核对两组差值'};
  assert.equal(reviewStep(base, reviewed, [base]).action.kind, 'report');
});

test('pendulum results use the chosen node parameters and expose the computed period', async () => {
  const {examples}=await import('../public/examples.js');
  const entry={result:{model:examples[0].model}};
  const state={id:'S1',overrides:{L:2}};
  const view=reviewStep(state,entry,[state]);
  assert.equal(view.action.kind,'parameter');
  assert.equal(view.metrics.find(m=>m.label==='周期').value,'2.837 s');
  assert.match(view.summary,/8 s/);
});
