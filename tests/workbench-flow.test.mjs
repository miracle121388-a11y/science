import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {
  appendDiscoveryState,
  candidatePromptsForWorkbench,
  discoverySnapshot,
  evolveDiscoveryTurn,
  forkCaseToDiscovery,
  renderDiscoveryTurn,
  renderEvidenceChoices,
  seedDiscoveryState,
} from '../public/live-discovery.js';
import {renderNeptuneBrief, renderNeptuneTrace} from '../public/neptune-demo.js';
import {readArchive} from '../public/discovery.js';
import {validateDiagram} from '../public/graph-edit.js';
import {neptuneCase} from '../public/neptune-case.js';
import {plutoCase} from '../public/pluto-case.js';

function createMiniDom() {
  class MiniElement {
    constructor(tag, ns = null) {
      this.tagName = String(tag).toUpperCase();
      this.namespaceURI = ns;
      this.className = '';
      this.id = '';
      this.hidden = false;
      this.disabled = false;
      this.type = '';
      this.value = '';
      this.title = '';
      this.dataset = {};
      this.style = {};
      this.attributes = new Map();
      this.children = [];
      this._text = '';
      this.onclick = null;
      this.oninput = null;
      this.onchange = null;
    }
    get textContent() {
      if (this.children.length === 0) return this._text;
      return this._text + this.children.map((c) => c.textContent ?? '').join('');
    }
    set textContent(v) {
      this._text = String(v ?? '');
      this.children = [];
    }
    get valueAsNumber() {
      return Number(this.value);
    }
    get childElementCount() {
      return this.children.filter((c) => c instanceof MiniElement).length;
    }
    setAttribute(k, v) {
      this.attributes.set(k, String(v));
    }
    getAttribute(k) {
      return this.attributes.get(k) ?? null;
    }
    removeAttribute(k) {
      this.attributes.delete(k);
    }
    append(...nodes) {
      for (const n of nodes) {
        if (n === null || n === undefined || n === '') continue;
        if (typeof n === 'string') {
          const t = new MiniElement('#text');
          t._text = n;
          this.children.push(t);
        } else {
          this.children.push(n);
        }
      }
    }
    replaceChildren(...nodes) {
      this.children = [];
      this._text = '';
      this.append(...nodes);
    }
    findAll(pred, acc = []) {
      if (pred(this)) acc.push(this);
      for (const c of this.children) {
        if (c instanceof MiniElement) c.findAll(pred, acc);
      }
      return acc;
    }
  }
  return {
    createElement: (tag) => new MiniElement(tag),
    createElementNS: (ns, tag) => new MiniElement(tag, ns),
    createTextNode: (txt) => {
      const t = new MiniElement('#text');
      t._text = String(txt ?? '');
      return t;
    },
  };
}

test('unified workbench index.html exposes project-bound rail, demo projects, and fork action', async () => {
  const html = await readFile(new URL('../public/index.html', import.meta.url), 'utf8');
  assert.match(html, /id="projectsTitle">项目选择</);
  assert.match(html, /id="newSession"/);
  assert.match(html, /id="caseProjects"/);
  assert.match(html, /data-reference="neptune-lab"[\s\S]*?海王星发现 · 交互式工作台/);
  assert.match(html, /data-reference="neptune"[\s\S]*?海王星发现 · 完整推演全景/);
  assert.match(html, /data-reference="pluto"[\s\S]*?冥王星发现推演/);
  assert.match(html, /<h3>我的研究<\/h3>\s*<div id="sessions"><\/div>/);
  assert.match(html, /id="forkStateBtn"/);
});

test('neptune-lab S0 seed populates 6 axioms + 7-planet baseline in Lane 0, empty Lane 1, and target anomaly in Lane 2', () => {
  const session = {reference: 'neptune-lab', states: []};
  const s0 = appendDiscoveryState(session, [], seedDiscoveryState());
  assert.equal(s0.id, 'S0');
  validateDiagram(s0.graph);
  const lane0 = s0.graph.nodes.filter((n) => n.lane === 0);
  const lane1 = s0.graph.nodes.filter((n) => n.lane === 1);
  const lane2 = s0.graph.nodes.filter((n) => n.lane === 2);
  assert.ok(lane0.length >= 10, 'Lane 0 has physical axioms and known planetary facts');
  assert.equal(lane1.length, 0, 'Lane 1 starts empty before abduction');
  assert.equal(lane2.length, 1, 'Lane 2 highlights the target 133 arcsec anomaly');
  assert.match(lane2[0].label, /133″/);
  assert.ok(s0.predicates.length >= 10, 'S0 carries real Prolog clauses');
  assert.ok(s0.predicates.some((p) => p.code.includes('gravitational_force')));
  assert.ok(s0.predicates.some((p) => p.code.includes('observed_anomaly')));

  // Custom NEPTUNE_LAB_SEED contract from neuro-agent also normalizes cleanly
  const custom = seedDiscoveryState({
    title: '自定义海王星基线',
    phenomenon: '天王星 133″ 异常',
    nodes: [
      {id: 'ax1', label: '牛顿引力', lane: 0, col: 0},
      {id: 'nep_anomaly', label: '天王星 133″ 偏差', lane: 2, col: 0, accent: true},
    ],
    edges: [],
    clauses: [
      {id: 'c1', code: 'axiom(newton_gravity).', kind: 'rule', label: '引力公理', linkedNodeIds: ['ax1']},
      {id: 'c2', code: 'observed_anomaly(uranus, 133, 1845, seven_planets).', kind: 'observation', label: '异常', linkedNodeIds: ['nep_anomaly']},
    ],
  });
  validateDiagram(custom.graph);
  assert.equal(custom.predicates.length, 2);
});

const readingModel = {
  title: '重复读数模型',
  axis: {id: 't', label: '时间', unit: '1', start: 0, end: 2, steps: 2},
  parameters: [{id: 'level', label: '读数', unit: '1', value: 12, min: 10, max: 14}],
  outputs: [{id: 'reading', label: '读数', unit: '1', expression: 'level + t * 0'}],
  checks: [{label: '读数非负', left: 'reading', right: '0', op: '>='}],
};

const signal = {
  id: 'hyp_signal', label: '可重复信号', mechanism: '同一信号被各传感器记录',
  prediction: '独立传感器复测读数相同', test: '比较第三台传感器的读数',
  status: 'supported', prologRule: 'explains_anomaly(reading_offset, repeatable_signal).',
};

const retest = {kind: 'observation', label: '独立复测', reason: '检验信号能否复现', prompt: '提交另一台传感器的读数。'};

test('workbench accumulates explicit rules and archives branches verified by Scryer', async () => {
  const session = {mode: 'discovery', states: []};
  const s0 = appendDiscoveryState(session, [], seedDiscoveryState());
  const initialEvidence = [{
    id: 'case-modern-tables', title: '用户复测记录', text: '两台传感器都读出 12。', kind: 'observation',
    groundClauses: [{id: 'untrusted', code: 'empirically_verified(injected, untrusted_packet).'}],
  }];
  const t1 = await evolveDiscoveryTurn({
    session, parentState: s0, entryId: 'e1', evidence: initialEvidence,
    turn: {
      title: '比较独立读数', summary: '两次读数一致。',
      groundedFacts: [
        {id: 'sample_a', label: 'A 读数', predicate: 'sample(sensor_a, 12).'},
        {id: 'sample_b', label: 'B 读数', predicate: 'sample(sensor_b, 12).'},
      ],
      hypotheses: [
        {
          id: 'hyp_bias', label: '单台传感器偏置', mechanism: '偏置只出现在 A 传感器',
          prediction: '传感器读数不一致', test: '比较 A 与 B 的读数', status: 'proposed',
          evidence: [initialEvidence[0].id], prologRule: 'hypothesis(single_sensor_bias).',
          conflictRule: 'integrity_conflict(single_sensor_bias, samples_agree) :- hypothesis(single_sensor_bias), sample(sensor_a, V), sample(sensor_b, V).',
        },
        {...signal, evidence: [initialEvidence[0].id]},
      ],
      next: [retest],
    },
  });
  assert.equal(t1.prologVerification.ok, true, t1.prologVerification.error);
  assert.equal(t1.prunedStates.length, 1);
  const [pruned] = t1.prunedStates;
  assert.equal(pruned.parent, 'S0');
  assert.equal(pruned.sourceStatus, 'pruned');
  assert.deepEqual(pruned.prolog.conflicts, [{conflictType: 'single_sensor_bias', detail: 'samples_agree'}]);
  assert.equal(t1.trunkState.parent, 'S0');
  assert.equal(t1.trunkState.sourceStatus, 'partial');
  assert.deepEqual(t1.prologVerification.conflicts, []);
  assert.deepEqual(t1.prologVerification.verified, []);
  assert.ok(t1.trunkState.graph.nodes.length > s0.graph.nodes.length);
  const grounded = t1.trunkState.graph.nodes.find((node) => node.detail.includes(initialEvidence[0].text));
  assert.equal(grounded.lane, 0);
  assert.equal(grounded.groundedNew, true);
  assert.ok(!t1.trunkState.predicates.some(({code}) => /untrusted_packet|bouvard_1821/.test(code)));

  const t2 = await evolveDiscoveryTurn({
    session, parentState: t1.trunkState, entryId: 'e2', evidence: initialEvidence,
    turn: {
      title: '计算预期读数', summary: '模型预期稳定在 12。',
      hypotheses: [{...signal, status: 'verified'}], numericalModel: readingModel, next: [retest],
    },
  });
  assert.equal(t2.prologVerification.ok, true, t2.prologVerification.error);
  assert.equal(t2.trunkState.parent, t1.trunkState.id);
  assert.ok(t2.trunkState.graph.nodes.some(({label}) => label === readingModel.title));
  assert.ok(t2.trunkState.predicates.some(({code}) => code === 'sample(sensor_a, 12).'));
  assert.deepEqual(t2.prologVerification.predictions, [], 'A model alone does not introduce a symbolic prediction');
  assert.notEqual(t2.trunkState.sourceStatus, 'discovered');

  const observation = {id: 'reading-c', title: 'C 读数', text: '独立传感器 C 的读数是 12。', kind: 'observation'};
  const supplied = [...initialEvidence, observation];
  const verifiedTurn = {
    title: '用独立传感器复测', summary: '独立读数与预测一致。',
    groundedFacts: [{id: 'sample_c', label: 'C 读数', predicate: 'sample(sensor_c, 12).'}],
    hypotheses: [{
      ...signal, status: 'verified', evidence: [observation.id],
      prologRule: 'empirically_verified(repeatable_signal, independent_reading) :- sample(sensor_a, V), sample(sensor_c, V).',
    }],
    next: [retest],
  };
  const draft = discoverySnapshot(verifiedTurn, supplied, t2.trunkState);
  assert.notEqual(draft.sourceStatus, 'discovered', 'A clause in an unchecked snapshot cannot establish closure');
  const t3 = await evolveDiscoveryTurn({
    session, parentState: t2.trunkState, entryId: 'e3', evidence: supplied, turn: verifiedTurn,
  });
  assert.equal(t3.prologVerification.ok, true, t3.prologVerification.error);
  assert.deepEqual(t3.prologVerification.verified, [{body: 'repeatable_signal', match: 'independent_reading'}]);
  assert.equal(t3.trunkState.sourceStatus, 'discovered');
  assert.equal(t3.trunkState.status, '实证闭环');

  const exported = {format: 'xiangli-casebook/1', title: '重复读数推演', states: session.states};
  const imported = readArchive(JSON.parse(JSON.stringify(exported)), validateDiagram);
  assert.deepEqual(imported.states.map(({id, parent, sourceStatus}) => [id, parent, sourceStatus]),
    session.states.map(({id, parent, sourceStatus}) => [id, parent, sourceStatus]));
});

test('Neptune keeps a model-declared discovery pending until its forecast was tested', async () => {
  const {simulateTelescopeObservation} = await import('../public/neptune-grounding.js');
  const session = {reference: 'neptune-lab', states: []};
  const parentState = appendDiscoveryState(session, [], seedDiscoveryState());
  const turn = {
    title: '检验候选外行星', summary: '检验搜索窗口。',
    hypotheses: [
      {...signal, id: 'outer_planet', status: 'verified', evidence: ['obs_berlin_1846_hit'], prologRule:
        'testable_prediction(outer_planet, 326.0, 1.0, 8.0, 3.0).'},
      {...signal, id: 'other', status: 'verified'},
    ],
    rulePatches: [{id: 'reported_hit', prologRule: 'empirically_verified(outer_planet, reported_hit).'}],
  };
  const pending = await evolveDiscoveryTurn({session, parentState, turn: structuredClone(turn)});
  assert.equal(pending.prologVerification.verified.length, 1);
  assert.equal(pending.trunkState.sourceStatus, 'partial');
  const report = simulateTelescopeObservation({longitudeDeg: 326, toleranceDeg: 1, useStarChart: true});
  const checkedTurn = structuredClone(turn);
  const completed = await evolveDiscoveryTurn({
    session, parentState: pending.trunkState, turn: checkedTurn,
    evidence: [{...report.observationItem, testedBody: 'outer_planet'}],
  });
  assert.equal(completed.trunkState.sourceStatus, 'discovered');
  assert.equal(completed.trunkState.status, '预测获模拟观测支持');
  assert.deepEqual(checkedTurn.hypotheses.map(hyp => hyp.status), ['verified', 'proposed']);
});

test('a verification error leaves provider conclusions unverified', async () => {
  const session = {reference: 'neptune-lab', states: []};
  const parentState = appendDiscoveryState(session, [], seedDiscoveryState());
  const failure = {ok: false, error: 'Scryer 执行异常', conflicts: [], verified: []};
  const turn = {
    title: '检查观测', summary: '待校验',
    hypotheses: [{...signal, status: 'verified'}, {id: 'try_b', label: '另一种解释', status: 'falsified'}],
  };
  const result = await evolveDiscoveryTurn({
    session, turn, parentState, verifyFn: async () => failure,
    evidence: [{id: 'case-berlin', title: '用户复测', text: '独立复测得到读数 12。'}],
  });
  assert.equal(result.trunkState.status, '符号校验失败 · 待修复');
  assert.equal(result.trunkState.title, '符号规则待修复');
  assert.equal(result.trunkState.graph.title, result.trunkState.shortTitle);
  assert.notEqual(result.trunkState.sourceStatus, 'discovered');
  assert.equal(result.prunedStates.length, 0);
  assert.deepEqual(turn.hypotheses.map(({status}) => status), ['proposed', 'proposed']);
});

test('inherited conflicts do not prune unrelated hypotheses or re-create disproved branches', async () => {
  const session = {states: []};
  const parent = appendDiscoveryState(session, [], seedDiscoveryState());
  parent.predicates.push({id: 'old_conflict', code: 'integrity_conflict(previous_rule, old_evidence).'});
  const disproved = {
    id: 'site_bias', label: '单站偏差', prologRule: 'candidate(site_bias).',
    conflictRule: 'integrity_conflict(site_bias, independent_readings) :- candidate(site_bias).',
    status: 'proposed',
  };
  const proposal = {title: '检查竞争解释', summary: '比较两条候选路径。', hypotheses: [disproved, signal]};
  const first = await evolveDiscoveryTurn({session, parentState: parent, turn: structuredClone(proposal)});
  assert.equal(first.prunedStates.length, 1);
  assert.deepEqual(first.prunedStates[0].prolog.conflicts, [{conflictType: 'site_bias', detail: 'independent_readings'}]);
  assert.ok(first.trunkState.predicates.some(p => p.code === signal.prologRule));
  assert.ok(!first.trunkState.predicates.some(p => p.code === disproved.prologRule));
  assert.deepEqual(first.prologVerification.conflicts, [{conflictType: 'previous_rule', detail: 'old_evidence'}]);
  const repeat = await evolveDiscoveryTurn({session, parentState: first.trunkState, turn: structuredClone(proposal)});
  assert.equal(repeat.prunedStates.length, 0);
  assert.equal(session.states.filter(s => s.sourceStatus === 'pruned').length, 1);
});

test('invalid model clauses can be repaired without contaminating an isolated archive prediction', async () => {
  const {NEPTUNE_OBSERVATION_ARCHIVES, simulateTelescopeObservation} = await import('../public/neptune-grounding.js');
  const session = {reference: 'neptune-lab', states: []};
  const parent = appendDiscoveryState(session, [], seedDiscoveryState());
  const forecast = NEPTUNE_OBSERVATION_ARCHIVES.find(item => item.id === 'forecast_search_window');
  const stations = NEPTUNE_OBSERVATION_ARCHIVES.find(item => item.id === 'obs_three_observatories');
  const first = await evolveDiscoveryTurn({session, parentState: parent, evidence: [stations],
    turn: {title: '比对台站与新版星历', hypotheses: []}});
  assert.deepEqual([...first.prologVerification.ruledOut].sort(), ['old_catalog_as_sole_cause', 'single_station_as_sole_cause']);
  assert.equal(first.prologVerification.toolVerification, undefined);
  const failedClause = {id: 'orbit_guess', action: 'add', prologRule:
    'explains_anomaly(uranus, By) :- By is Unbound + 1.'};
  const turn = {title: '尝试轨道模型', hypotheses: [], rulePatches: [failedClause,
    {id: 'tool_forecast_window', action: 'add', prologRule: 'made_up_position(0).'}]};
  const failed = await evolveDiscoveryTurn({session, parentState: first.trunkState, evidence: [stations, forecast], turn});
  assert.equal(failed.prologVerification.ok, false);
  assert.equal(failed.trunkState.shortTitle, '巡天预报待模拟观测');
  assert.equal(failed.prologVerification.failedQuery, 'explains_anomaly(Target, By)');
  assert.deepEqual(failed.prologVerification.rejectedClauses, [{id: failedClause.id, code: failedClause.prologRule}]);
  assert.ok(!failed.trunkState.predicates.some(p => p.id === failedClause.id || p.code.includes('made_up_position')));
  const source = failed.trunkState.predicates.find(p => p.id === 'tool_forecast_window');
  assert.ok(source.nodeIds.includes(forecast.id));
  assert.equal(source.sourceEvidenceId, forecast.id);
  assert.equal(failed.trunkState.predicates.filter(p => p.id === 'tool_station_test').length, 1);
  assert.equal(failed.trunkState.predicates.find(p => p.id === 'tool_station_test').sourceEvidenceId, stations.id);
  const isolated = failed.trunkState.prolog.toolVerification;
  assert.equal(isolated.ok, true, isolated.error);
  assert.equal(isolated.predictions.length, 1);
  assert.equal(Number(isolated.predictions[0].lon), 326);
  assert.deepEqual(isolated.verified, []);
  assert.deepEqual(isolated.ruledOut, first.prologVerification.ruledOut);

  const report = simulateTelescopeObservation({longitudeDeg: 326, toleranceDeg: 1});
  const hit = {...report.observationItem, testedBody: isolated.predictions[0].body};
  const followup = await evolveDiscoveryTurn({session, parentState: failed.trunkState,
    evidence: [stations, forecast, hit], turn: {...turn, title: '质量已求得',
      summary: '天体质量已知', numericalError: '无法计算质量', rulePatches: [
      {...failedClause, action: 'modify', prologRule: 'explains_anomaly(uranus, candidate_outer_body).'},
      {id: 'added_alias', prologRule: 'testable_prediction(other, 5, 1, 8, 1).'},
    ]}});
  assert.equal(followup.prologVerification.ok, true);
  assert.ok(followup.trunkState.predicates.some(p => p.id === failedClause.id && p.code.includes('candidate_outer_body')));
  assert.equal(followup.prologVerification.predictions.length, 2);
  assert.equal(followup.prologVerification.toolVerification.predictions.length, 1);
  assert.equal(followup.prologVerification.toolVerification.verified.length, 1);
  assert.equal(followup.trunkState.graph.title, '模拟巡天命中预测天区');
  assert.doesNotMatch(followup.trunkState.assessment + followup.trunkState.diagnosis, /质量/);
});

test('archive forks clone prior states and do not reconstruct live evidence', async () => {
  const forkedNep = forkCaseToDiscovery(neptuneCase, neptuneCase.states, 'N6');
  assert.equal(forkedNep.selectedState, 'N6');
  assert.deepEqual(forkedNep.states, neptuneCase.states.slice(0, 7));
  assert.deepEqual(forkedNep.groundedEvidence, []);
  const n6 = forkedNep.states.at(-1);
  assert.notEqual(n6.predicates, neptuneCase.states[6].predicates);
  const original = structuredClone(neptuneCase.states[6]);

  const session = {mode: 'discovery', states: forkedNep.states, selectedState: 'N6'};
  const next = await evolveDiscoveryTurn({
    session, parentState: n6, entryId: 'fork-turn-1', evidence: forkedNep.groundedEvidence,
    turn: {
      title: '添加独立测量', summary: '记录用户提供的新读数。', hypotheses: [], next: [retest],
      groundedFacts: [{id: 'fork_sample', label: '独立读数', predicate: 'fork_sample(12).'}],
    },
  });
  assert.equal(next.trunkState.parent, 'N6');
  assert.ok(next.trunkState.predicates.some(({code}) => code === 'fork_sample(12).'));
  assert.deepEqual(neptuneCase.states[6], original);

  const forkedPluto = forkCaseToDiscovery(plutoCase, plutoCase.states, 'S6');
  assert.equal(forkedPluto.selectedState, 'S6');
  assert.deepEqual(forkedPluto.states, plutoCase.states.slice(0, 7));
  assert.deepEqual(forkedPluto.groundedEvidence, []);
});

test('the lab offers real case references and reports only recorded engine work in the thread', () => {
  const previousDocument = globalThis.document;
  globalThis.document = createMiniDom();
  try {
    const intro = renderNeptuneBrief({configured: true, hasTurns: false});
    // Sending the editable composer draft is the single entry point for live research.
    assert.equal(intro.findAll(node => node.tagName === 'BUTTON').length, 0);
    const hrefs = intro.findAll(node => node.tagName === 'A').map(link => new URL(link.href, 'https://example.test').searchParams);
    assert.deepEqual(hrefs.map(params => params.get('case')), ['neptune', 'pluto']);
    for (const [index, archive] of [neptuneCase, plutoCase].entries()) {
      assert.ok(archive.states.some(state => state.id === hrefs[index].get('state')));
    }
    const failed = renderNeptuneTrace({prologVerification: {ok: false, error: '执行中断'}}, null, false);
    assert.match(failed.textContent, /执行中断/);
    assert.doesNotMatch(failed.textContent, /未推出冲突|数值检验|模拟观测支持/);
    const outcome = renderNeptuneTrace({
      prologVerification: {ok: true, clauseCount: 12},
      prunedStates: [{shortTitle: '单台仪器偏差', prolog: {ok: true, conflicts: [{detail: 'three_stations'}]}}],
    }, null, false);
    assert.match(outcome.textContent, /12/);
    assert.match(outcome.textContent, /单台仪器偏差/);
  } finally {
    globalThis.document = previousDocument;
  }
});

test('Neptune workbench offers staged prompts for editing without attaching evidence', () => {
  const prevDoc = globalThis.document;
  globalThis.document = createMiniDom();
  try {
    const groups = candidatePromptsForWorkbench();
    const prompts = groups.flatMap(({prompts}) => prompts);
    assert.deepEqual(groups.map(({label}) => label), ['复核观测', '检验假说', '定量预言', '实测检验']);
    assert.equal(prompts.length, 8);
    assert.equal(candidatePromptsForWorkbench({neptuneLab: false}).flatMap(({prompts}) => prompts).length, 1);

    const evidenceHost = globalThis.document.createElement('section');
    const drafts = [];
    renderEvidenceChoices(evidenceHost, {usePrompt: (suggestion) => drafts.push(suggestion)});
    const triggers = evidenceHost.findAll((el) => el.className === 'discovery-capsule-trigger');
    assert.equal(triggers.length, prompts.length);
    for (const trigger of triggers) {
      assert.equal(trigger.disabled, false);
      trigger.onclick();
    }
    assert.deepEqual(drafts, prompts);
    for (const suggestion of drafts) assert.deepEqual(Object.keys(suggestion).sort(), ['label', 'prompt']);
  } finally {
    globalThis.document = prevDoc;
  }
});

test('failed proposals stay in the audit, including saved turns made before repair actions existed', () => {
  const previousDocument = globalThis.document;
  globalThis.document = createMiniDom();
  try {
    const draft = '亮度反演给出半径约2.4万公里、距离约35–40 AU';
    const entry = {
      discovery: {title: draft, summary: '质量约 1 M⊕', numericalError: 'parameters 必须为最多 32 项的数组'},
      prologVerification: {ok: false, error: 'explains_anomaly 查询中断'},
    };
    const view = renderDiscoveryTurn(entry, {neptuneLab: true, canContinue: true});
    assert.match(view.textContent, /本轮模型尚未通过检验/);
    assert.doesNotMatch(view.textContent, /2\.4万|35–40|M⊕/);
    const audit = view.findAll(node => node.className === 'ns-audit-details')[0];
    audit.open = true;
    audit.ontoggle();
    assert.ok(audit.textContent.includes(draft));
    assert.match(audit.textContent, /未通过本轮检验|未通过检验/);
    assert.match(audit.textContent, /explains_anomaly 查询中断/);
    assert.match(audit.textContent, /最多 32 项/);
  } finally {
    globalThis.document = previousDocument;
  }
});

test('a failed model cannot conceal or extend an independently confirmed telescope result', async () => {
  const {NEPTUNE_OBSERVATION_ARCHIVES, simulateTelescopeObservation} = await import('../public/neptune-grounding.js');
  const previousDocument = globalThis.document;
  globalThis.document = createMiniDom();
  try {
    const body = 'trans_uranian_giant';
    const forecast = NEPTUNE_OBSERVATION_ARCHIVES.find(item => item.id === 'forecast_search_window');
    const hit = {...simulateTelescopeObservation({longitudeDeg: 326, toleranceDeg: 1}).observationItem, testedBody: body};
    const view = renderDiscoveryTurn({
      discovery: {title: '反演得出 35–40 AU', summary: '质量约 1 M⊕', numericalError: '参数格式错误'},
      context: {evidence: [forecast, hit]},
      prologVerification: {ok: false, error: '模型规则未执行', toolVerification: {
        ok: true, predictions: [{body, lon: 326, tol: 1}], verified: [{body, match: 'within_search_window'}],
      }},
    }, {neptuneLab: true, canContinue: true, action: {action: 'conclude'}});
    assert.match(view.textContent, /模拟巡天命中预测天区/);
    assert.match(view.textContent, /326\.87°/);
    assert.match(view.textContent, /模型未能求值/);
    assert.doesNotMatch(view.textContent, /35–40|M⊕|重新校验模型|执行模拟观测/);
    const stale = renderNeptuneTrace({
      prologVerification: {ok: true}, prunedStates: [
        {shortTitle: '单台仪器误差', prolog: {ok: true, conflicts: [{}]}},
        {shortTitle: '冲突规则补丁', prolog: {ok: true, conflicts: [{}]}},
      ],
    }, null, false, ['单台仪器误差']);
    assert.doesNotMatch(stale.textContent, /排除/);
  } finally {
    globalThis.document = previousDocument;
  }
});

test('turn card renders supplied evidence, symbolic results and numerical controls', () => {
  const prevDoc = globalThis.document;
  globalThis.document = createMiniDom();
  try {
    const turnCard = renderDiscoveryTurn(
      {
        stateId: 'S3',
        submittedEvidence: [{id: 'reading-a', title: 'A 读数', text: 'A 表读数为 12。'}],
        prunedStates: [{id: 'S1', shortTitle: '单台偏差', prolog: {conflicts: [{conflictType: 'sensor_bias', detail: 'samples_agree'}]}}],
        prologVerification: {
          ok: true,
          engine: 'Scryer Prolog (WASM)',
          elapsedMs: 2.1,
          clauseCount: 16,
          conflicts: [],
          explanations: [{target: 'reading_offset', by: 'repeatable_signal'}],
          predictions: [],
          verified: [],
        },
        discovery: {
          title: '核对重复读数',
          summary: '比较模型与独立读数。',
          groundedFacts: [{id: 'sample_a', label: 'A 读数', predicate: 'sample(sensor_a, 12).'}],
          hypotheses: [signal],
          rulePatches: [{action: 'modify', label: '更新读数', prologRule: 'sample(sensor_a, 12).'}],
          numericalModel: readingModel,
          next: [retest],
        },
      },
      {
        canContinue: true,
        inspect: () => {},
        inspectLogic: () => {},
        inspectTree: () => {},
        useSuggestion: () => {},
        submitSuggestion: () => {},
      },
    );

    const text = turnCard.textContent;
    assert.match(text, /数据接地/);
    assert.match(text, /假说与符号知识修改/);
    assert.match(text, /双引擎验证/);
    assert.ok(text.includes(retest.label) && text.includes(retest.reason), 'Shows the selected next step and its rationale');
    assert.match(text, /Scryer Prolog \(WASM\)/);
    assert.match(text, /~ Modified/);
    assert.ok(turnCard.findAll((el) => el.tagName === 'SVG').length >= 1, 'Renders inline SVG numerical chart');
    assert.ok(turnCard.findAll((el) => el.type === 'range').length >= 1, 'Renders interactive parameter slider');
  } finally {
    globalThis.document = prevDoc;
  }
});

test('Neptune observation archives and virtual telescope simulator return deterministic grounded outcomes', async () => {
  const {NEPTUNE_OBSERVATION_ARCHIVES, simulateTelescopeObservation} = await import(
    '../public/neptune-grounding.js'
  );
  assert.equal(NEPTUNE_OBSERVATION_ARCHIVES.filter(item => item.kind === 'observation').length, 3);
  const forecast = NEPTUNE_OBSERVATION_ARCHIVES.find(item => item.kind === 'case-prediction');
  assert.match(forecast.text, /326°/);
  assert.doesNotMatch(forecast.text, /326\.87|326°52′/);
  for (const item of NEPTUNE_OBSERVATION_ARCHIVES) {
    assert.ok(item.text.length > 40);
    assert.ok(item.suggestedPrompt.length > 20);
  }

  const invalid = simulateTelescopeObservation({longitudeDeg: -5});
  assert.equal(invalid.ok, false);

  const miss = simulateTelescopeObservation({longitudeDeg: 280, toleranceDeg: 1.0, useStarChart: true});
  assert.equal(miss.ok, true);
  assert.equal(miss.outcome, 'empty_sky');
  assert.equal(miss.observationItem.kind, 'observation');

  const noChart = simulateTelescopeObservation({longitudeDeg: 326.5, toleranceDeg: 1.0, useStarChart: false});
  assert.equal(noChart.ok, true);
  assert.equal(noChart.outcome, 'missed_no_chart');
  assert.match(noChart.reportText, /漏检/);

  const hit = simulateTelescopeObservation({longitudeDeg: 326.0, toleranceDeg: 1.0, useStarChart: true});
  assert.equal(hit.ok, true);
  assert.equal(hit.outcome, 'hit');
  assert.equal(hit.deltaDeg, 0.87);
  assert.match(hit.reportText, /326°52′/);
  assert.match(hit.reportText, /2\.5″/);
  assert.equal(hit.observationItem.id, 'obs_berlin_1846_hit');

  const prevDoc = globalThis.document;
  globalThis.document = createMiniDom();
  try {
    const host = globalThis.document.createElement('section');
    const staged = [];
    renderEvidenceChoices(host, {
      neptuneLab: true,
      usePrompt: () => {},
      onStageObservation: (item, prompt) => staged.push({item, prompt}),
    });
    const tabs = host.findAll((el) => el.getAttribute('role') === 'tab');
    assert.equal(tabs.length, 3);
    const triggers = host.findAll((el) => el.className === 'discovery-capsule-trigger');
    assert.equal(triggers.length, 8);
    const loadBtn = host.findAll((el) => el.className === 'lab-action-btn')[0];
    assert.ok(loadBtn);
    loadBtn.onclick();
    assert.equal(staged.length, 1);
    assert.equal(staged[0].item.id, 'obs_three_observatories');
  } finally {
    globalThis.document = prevDoc;
  }
});
