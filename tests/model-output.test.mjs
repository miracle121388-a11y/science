import test from 'node:test';
import assert from 'node:assert/strict';
import {api} from '../api.mjs';
import {evolveDiscoveryTurn, seedDiscoveryState} from '../public/live-discovery.js';
import {verifySymbolicState} from '../public/prolog-engine.js';

test('the next discovery turn receives a verification error and can replace the failed clause by ID', async (t) => {
  const clause = {id: 'fact_reading', code: 'reading(bad).', kind: 'observation'};
  const parent = {...seedDiscoveryState(), id: 'S0'};
  parent.predicates.push(clause, {id: 'check_reading', kind: 'rule', code:
    'integrity_conflict(reading, above_limit) :- reading(R), R > 100.'});
  parent.prolog = await verifySymbolicState(parent.predicates);
  assert.equal(parent.prolog.ok, false);
  const session = {reference: 'neptune-lab', states: [parent]};
  t.mock.method(globalThis, 'fetch', async (_upstream, options) => {
    const {discovery} = JSON.parse(JSON.parse(options.body).messages.at(-1).content);
    assert.equal(discovery.stateId, 'S0');
    assert.equal(discovery.verificationError, parent.prolog.error);
    assert.deepEqual(discovery.priorPredicates.find(({id}) => id === clause.id), {id: clause.id, code: clause.code});
    const output = {
      title: '修正观测的表示', summary: '将用户报告的观测值 20 写为数值。',
      hypotheses: [candidate],
      rulePatches: [{id: clause.id, action: 'modify', prologRule: 'reading(2.0e1).'}],
      next: [{kind: 'observation', label: '复测', reason: '检查读数精度', prompt: '提供复测记录。'}],
    };
    return Response.json({choices: [{message: {content: JSON.stringify(output)}}]});
  });
  const context = {stateId: parent.id, priorPredicates: parent.predicates, verificationError: parent.prolog.error};
  const response = await api(new Request('https://example.test/api/research', {
    method: 'POST', body: JSON.stringify({phase: 'discovery', prompt: '实际读数为 20，请修复 Prolog 子句。', context}),
  }), {DEEPSEEK_API_KEY: 'test-only'});
  assert.equal(response.status, 200);
  const {discovery: turn} = await response.json();
  const {trunkState, clauseDiff} = await evolveDiscoveryTurn({session, turn, parentState: parent, entryId: 'repair'});
  assert.equal(trunkState.prolog.ok, true, trunkState.prolog.error);
  assert.equal(trunkState.parent, parent.id);
  assert.equal(clauseDiff.modified.find(({id}) => id === clause.id).code, 'reading(2.0e1).');
  assert.equal(trunkState.predicates.filter(({id}) => id === clause.id).length, 1);
  assert.equal(parent.predicates.find(({id}) => id === clause.id).code, 'reading(bad).');
});

const candidate = {
  label: '仪器偏差', mechanism: '仪器存在固定偏置', prediction: '独立仪器的残差不一致',
  test: '比较同历元两台独立仪器的残差', status: 'supported', evidence: ['e1', 'missing'],
};

test('discovery sends new observations to the provider and keeps known evidence links', async (t) => {
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, 'https://api.deepseek.com/chat/completions');
    const body = JSON.parse(options.body);
    calls.push(JSON.parse(body.messages.at(-1).content));
    const evidence = calls.at(-1).discovery.evidence;
    const output = {title: '轨道异常', summary: '比较独立观测', hypotheses: [{
      ...candidate, evidence: evidence.map(({id}) => id).concat(candidate.evidence),
    }], next: [
      {kind: 'observation', label: '取得另一历元', reason: '检验偏差能否复现', prompt: '提供另一历元的残差'},
    ]};
    return Response.json({choices: [{message: {content: JSON.stringify(output)}}]});
  });
  async function turn(context) {
    const response = await api(new Request('https://example.test/api/research', {
      method: 'POST', body: JSON.stringify({phase: 'discovery', prompt: '分析残差', context}),
    }), {DEEPSEEK_API_KEY: 'test-only'});
    assert.equal(response.status, 200);
    return (await response.json()).discovery;
  }
  const initial = await turn({action: 'start'});
  assert.equal(initial.hypotheses[0].status, 'proposed');
  const updated = await turn({action: 'observation', previous: initial.hypotheses,
    evidence: [{id: 'e1', text: '同历元两台仪器的残差分别为 2″ 和 12″'}],
  });
  assert.equal(updated.hypotheses[0].status, 'supported');
  assert.deepEqual(updated.hypotheses[0].evidence, ['e1']);
  assert.equal(calls[1].discovery.evidence[0].text, '同历元两台仪器的残差分别为 2″ 和 12″');

  const prediction = {id: 'case-forecast', text: '预测第二次读数为 12。', kind: 'case-prediction'};
  const forecast = await turn({action: 'evidence', evidence: [prediction]});
  assert.equal(forecast.hypotheses[0].status, 'proposed');
  assert.deepEqual(forecast.hypotheses[0].evidence, [prediction.id]);
  assert.equal(calls[2].discovery.evidence[0].text, prediction.text);
  assert.equal(calls[2].discovery.evidence[0].kind, prediction.kind);

  const observation = {id: 'retest', text: '第二台仪器读数为 12。', kind: 'observation'};
  const compared = await turn({action: 'observation', evidence: [prediction, observation]});
  assert.equal(compared.hypotheses[0].status, 'supported');
  assert.deepEqual(compared.hypotheses[0].evidence, [prediction.id, observation.id]);
  assert.equal(calls[3].discovery.evidence[1].text, observation.text);
});

test('discovery can use an observation from a mixed message in the same turn', async (t) => {
  const quote = '昨晚 A 台报告黄经残差为 12″。';
  const question = `${quote}会不会是子午仪的刻度偏了？`;
  const requests = [];
  t.mock.method(globalThis, 'fetch', async (_url, options) => {
    const input = JSON.parse(JSON.parse(options.body).messages.at(-1).content);
    requests.push(input);
    const output = {
      title: '检查刻度偏差', summary: '需要同历元的独立观测。',
      observations: [quote, 'B 台测得 2″。'],
      hypotheses: [
        {...candidate, evidence: ['new-1']},
        {...candidate, label: '另一解释', evidence: ['new-2']},
      ],
      next: [{kind: 'observation', label: '独立观测', reason: '比较仪器', prompt: '提供另一台仪器的记录。'}],
    };
    if (input.discovery.evidence.length) {
      output.hypotheses[0].evidence = [input.discovery.evidence[0].id];
    }
    return Response.json({choices: [{message: {content: JSON.stringify(output)}}]});
  });
  async function turn(prompt, evidence) {
    const response = await api(new Request('https://example.test/api/research', {
      method: 'POST', body: JSON.stringify({phase: 'discovery', prompt, context: {evidence}}),
    }), {DEEPSEEK_API_KEY: 'test-only'});
    assert.equal(response.status, 200);
    return (await response.json()).discovery;
  }
  const mixed = await turn(question, []);
  assert.equal(requests[0].question, question);
  assert.equal(mixed.observations.length, 1);
  const [observation] = mixed.observations;
  assert.equal(observation.text, quote);
  assert.equal(mixed.hypotheses[0].status, 'supported');
  assert.deepEqual(mixed.hypotheses[0].evidence, [observation.id]);
  assert.equal(mixed.hypotheses[1].status, 'proposed');

  const followup = await turn('怎么排除时钟误差？', mixed.observations);
  assert.deepEqual(followup.observations, []);
  assert.deepEqual(followup.hypotheses[0].evidence, [observation.id]);
});

test('malformed model output retries once inside the same request and preserves the approved question', async (t) => {
  const requests = [];
  const route = {
    label: '仪器偏置',
    hypothesis: '读数受仪器影响',
    criterion: '比较独立仪器',
    need: '同历元读数',
  };
  t.mock.method(globalThis, 'fetch', async (_upstream, options) => {
    requests.push(JSON.parse(options.body));
    const content = requests.length === 1 ? '{"bad":1,}' : JSON.stringify({routes: [route]});
    return Response.json({choices: [{message: {content}, finish_reason: 'stop'}]});
  });
  const question = '两次读数有偏差';
  const response = await api(
    new Request('https://example.test/api/research', {
      method: 'POST',
      body: JSON.stringify({phase: 'outline', prompt: question}),
    }),
    {DEEPSEEK_API_KEY: 'test-only'},
  );
  assert.equal(response.status, 200);
  assert.equal((await response.json()).outline.hypothesis, route.hypothesis);
  assert.equal(requests.length, 2);
  assert.ok(requests[1].messages.some((m) => m.content.includes(question)));
});

test('the Neptune agent gets searchable tool descriptions and executable facts only after retrieval', async t => {
  const {NEPTUNE_OBSERVATION_ARCHIVES} = await import('../public/neptune-grounding.js');
  const forecast = NEPTUNE_OBSERVATION_ARCHIVES.find(item => item.kind === 'case-prediction');
  const inputs = [];
  const output = {title: '复核预报', summary: '检索相关天区预报。', hypotheses: [candidate],
    groundedFacts: [{id: 'speculation', predicate: 'unsourced_mass(1).'}],
    next: [{kind: 'observation', action: 'request_evidence', evidenceId: forecast.id, label: '查预报', prompt: '调取预报'}]};
  t.mock.method(globalThis, 'fetch', async (_url, options) => {
    const {messages} = JSON.parse(options.body);
    inputs.push(JSON.parse(messages.at(-1).content).discovery);
    assert.ok(messages.some(m => m.role === 'system' && m.content.includes('parameters:[{id,label,value,min,max,unit}]')));
    return Response.json({choices: [{message: {content: JSON.stringify(output)}}]});
  });
  for (const evidence of [[], [{...forecast, text: '一个与档案同名的便笺'}], [forecast]]) {
    const res = await api(new Request('https://example.test/api/research', {method: 'POST',
      body: JSON.stringify({phase: 'discovery', prompt: '比较原因并检验预报', context: {neptuneLab: true, evidence}})}),
    {DEEPSEEK_API_KEY: 'test-only'});
    assert.equal(res.status, 200);
    assert.deepEqual((await res.json()).discovery.groundedFacts, []);
  }
  for (const input of inputs.slice(0, 2)) {
    const entry = input.availableEvidence.find(item => item.id === forecast.id);
    assert.ok(entry.topics.includes('巡天窗口'));
    assert.deepEqual(input.toolClauses, []);
    assert.doesNotMatch(JSON.stringify(input), /326|2\.5|retrograde/);
  }
  assert.equal(inputs[2].availableEvidence.some(item => item.id === forecast.id), false);
  assert.ok(inputs[2].toolClauses.some(item => item.sourceEvidenceId === forecast.id && item.code.includes('326')));
  assert.doesNotMatch(JSON.stringify(inputs[2]), /326\.87|retrograde/);
});
