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

test('the tree shows proposed siblings until their actual hypothesis is tested',async()=>{
  const {researchTree}=await import('../public/research-tree.js');
  const routes=[{label:'蒸发',hypothesis:'蒸发带走热量'},{label:'对流',hypothesis:'空气流动带走热量'}];
  const root={id:'S0',title:'明确问题与已知条件'};
  const a={id:'S1',parent:'S0',build:{knownState:'S0',routes,choice:0,hypothesis:routes[0].hypothesis,targetLabel:'两杯温差'}};
  const run={id:'S2',parent:'S1',build:a.build};
  const tree=researchTree([root,a,run]);
  assert.equal(tree[0].treeLabel,'两杯温差');
  assert.equal(tree[3].parent,'S0');
  assert.equal(tree[3].suggested,true);
  assert.equal(tree[3].title,'对流');
  const b={id:'S3',parent:'S0',build:{...a.build,choice:1,hypothesis:routes[1].hypothesis}};
  assert.equal(researchTree([root,a,run,b]).length,4);
  assert.equal(root.treeLabel,undefined);
});

test('an observed difference keeps its units and supersedes a reversed generated headline',async()=>{
  const {measuredDifference,researchTree}=await import('../public/research-tree.js');
  const text='观测记录显示：带盖甲杯54 °C、敞口乙杯49 °C，相差5 °C；这是课堂模拟记录。';
  assert.equal(measuredDifference(text),'相差5 °C');
  assert.equal(measuredDifference('模拟记录显示：两杯温度不同，差值约5 K（模拟）。'),'差值约5 K');
  assert.equal(measuredDifference('若实测两杯降温不同，相差5 °C。'),'');
  const s={id:'S2',title:'盖杯多降5度',entryId:'m2',build:{sourceNames:['观测.csv']},assessment:text};
  assert.equal(researchTree([s])[0].treeLabel,'相差5 °C');
});
