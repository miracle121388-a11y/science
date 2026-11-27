import {evaluate} from './engine.js';
import {infer} from './logic.js';
import {identity} from './algebra.js';

const N = (id, label, lane, col, order, kind, accent, detail, extra = {}) => ({
  id,
  label,
  lane,
  col,
  order,
  kind,
  accent,
  detail,
  ...extra,
});
const E = (from, to, type, label, accent = false) => ({from, to, type, label, accent});

const kinds = new Set(['knowledge', 'hypothesis', 'observation', 'method', 'result']);
const types = new Set(['context', 'inference', 'evidence']);
const safeLink = (value) => {
  try {
    const url = new URL(value);
    return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password
      ? url.href
      : undefined;
  } catch {
    return undefined;
  }
};
const asText = (value, limit = 1000) =>
  typeof value === 'string' ? value.trim().slice(0, limit) : '';
const short = (s, n = 30) => (s.length > n ? s.slice(0, n - 1) + '…' : s);
const list = (value) => (Array.isArray(value) ? value : []);
function proposedGraph(candidate) {
  if (
    !candidate ||
    !Array.isArray(candidate.nodes) ||
    !candidate.nodes.length ||
    candidate.nodes.length > 100 ||
    !Array.isArray(candidate.edges) ||
    candidate.edges.length > 400
  )
    return null;
  const ids = new Set(),
    nodes = [];
  for (const [index, n] of candidate.nodes.entries()) {
    if (
      !n ||
      typeof n.id !== 'string' ||
      !n.id.trim() ||
      n.id.length > 100 ||
      ids.has(n.id) ||
      !asText(n.label)
    )
      return null;
    ids.add(n.id);
    const lane = Number.isInteger(n.lane) && n.lane >= 0 && n.lane <= 2 ? n.lane : 1;
    const col = Number.isInteger(n.col) && n.col >= 0 && n.col <= 2 ? n.col : 1;
    const extra = {},
      url = safeLink(n.sourceUrl);
    if (url) extra.sourceUrl = url;
    if (asText(n.formula)) extra.formula = asText(n.formula);
    nodes.push(
      N(
        'proposed:' + n.id,
        short(asText(n.label), 50),
        lane,
        col,
        Number.isFinite(n.order) ? n.order : index,
        kinds.has(n.kind) ? n.kind : 'hypothesis',
        n.accent === true,
        '模型提出 · 未经独立检验。' + asText(n.detail),
        extra,
      ),
    );
  }
  const indegree = new Map([...ids].map((id) => [id, 0])),
    adjacency = new Map([...ids].map((id) => [id, new Set()])),
    edges = [];
  for (const e of candidate.edges) {
    if (!e || !ids.has(e.from) || !ids.has(e.to) || e.from === e.to) return null;
    if (adjacency.get(e.from).has(e.to)) continue;
    adjacency.get(e.from).add(e.to);
    indegree.set(e.to, indegree.get(e.to) + 1);
    edges.push(
      E(
        'proposed:' + e.from,
        'proposed:' + e.to,
        types.has(e.type) ? e.type : 'context',
        asText(e.label, 80) || '模型提出的关系',
        e.accent === true,
      ),
    );
  }
  const pending = [...ids].filter((id) => indegree.get(id) === 0);
  let visited = 0;
  while (pending.length) {
    const id = pending.pop();
    visited++;
    for (const child of adjacency.get(id)) {
      const d = indegree.get(child) - 1;
      indegree.set(child, d);
      if (!d) pending.push(child);
    }
  }
  return visited === ids.size ? {nodes, edges} : null;
}

function builder(title) {
  const nodes = [],
    edges = [],
    edgeKeys = new Set(),
    count = {passed: 0, failed: 0, unknown: 0, errors: 0};
  function node(id, label, kind, lane, col, detail, formula = '', accent = false) {
    const n = N(id, label, lane, col, nodes.length, kind, accent, detail);
    if (formula) n.formula = formula;
    nodes.push(n);
    return id;
  }
  function edge(from, to, type = 'inference', label = '', accent = false) {
    const key = JSON.stringify([from, to]);
    if (from && to && from !== to && !edgeKeys.has(key)) {
      edges.push(E(from, to, type, label, accent));
      edgeKeys.add(key);
    }
  }
  function record(state) {
    count[state]++;
  }
  return {title, nodes, edges, node, edge, count, record};
}
const symbolTokens = (source) =>
  (
    String(source).match(/(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?|[a-zA-Z_][a-zA-Z_0-9]*/g) || []
  ).filter((s) => /^[a-zA-Z_]/.test(s));
function expressionEdges(b, source, bindings, target) {
  for (const token of new Set(symbolTokens(source)))
    if (bindings.has(token)) b.edge(bindings.get(token), target, 'inference', '使用 ' + token);
}
const readable = (v) => (Number.isFinite(v) ? Number(v.toPrecision(7)).toString() : String(v));

function addNumerics(b, m, overrides) {
  const r = evaluate(m, overrides);
  if (!r.ok) {
    const spec = b.node(
      'model:spec',
      '模型规格',
      'hypothesis',
      0,
      0,
      '待求值的模型。',
      asText(m.title),
    );
    const error = b.node('model:error', '模型执行失败', 'result', 2, 2, r.errors.join('；'));
    b.edge(spec, error, 'inference', '输入校验或求值失败');
    b.record('errors');
    return;
  }
  const bind = new Map(),
    axis = m.axis;
  for (const p of m.parameters || []) {
    const id = b.node(
      'p:' + p.id,
      short(p.label || p.id),
      'knowledge',
      0,
      0,
      '给定参数，在本次计算中固定。',
      p.id + ' = ' + readable(r.parameters[p.id]) + ' ' + p.unit,
    );
    bind.set(p.id, id);
  }
  const aid = b.node(
    'model:axis',
    short(axis.label || axis.id) + '范围',
    'knowledge',
    0,
    0,
    `从 ${axis.start} 到 ${axis.end} ${axis.unit}，共 ${r.rows.length} 个采样点。`,
    axis.id + ' ∈ [' + axis.start + ', ' + axis.end + '] ' + axis.unit,
  );
  bind.set(axis.id, aid);
  let assumptions;
  if (m.assumptions?.length)
    assumptions = b.node(
      'model:assumptions',
      '适用假设',
      'hypothesis',
      0,
      0,
      m.assumptions.map(String).join('\n'),
    );
  const states = m.states || [];
  if (states.length) {
    const current = b.node(
      'model:current',
      '当前步状态 yₙ',
      'knowledge',
      0,
      1,
      '首步取各分量的初条件。之后每步接收上一步求得的状态。图中显示一次更新的数据依赖。',
    );
    for (const s of states) {
      const initial = b.node(
        'initial:' + s.id,
        short(s.label || s.id) + '初值',
        'knowledge',
        0,
        0,
        '由模型指定的初始状态表达式。',
        s.id + '(' + axis.start + ') = ' + s.initial,
      );
      expressionEdges(b, s.initial, bind, initial);
      b.edge(initial, current, 'context', '初始化 ' + s.id);
    }
    const rhsBind = new Map(bind);
    for (const s of states) rhsBind.set(s.id, current);
    const step = b.node(
      'model:step',
      'RK4 状态更新',
      'method',
      1,
      1,
      '以当前状态和步长构造四个阶段，在各阶段重估所有导数，再作加权更新。',
      'yₙ₊₁ = yₙ + h (k₁ + 2k₂ + 2k₃ + k₄)/6',
      true,
    );
    b.edge(current, step, 'inference', '当前状态向量', true);
    b.edge(aid, step, 'context', '确定步长与历元');
    for (const s of states) {
      const rhs = b.node(
        'rhs:' + s.id,
        short(s.label || s.id) + '变化率',
        'method',
        1,
        0,
        '在当前状态及各中间阶段求值。',
        'd' + s.id + '/d' + axis.id + ' = ' + s.derivative,
      );
      expressionEdges(b, s.derivative, rhsBind, rhs);
      b.edge(assumptions, rhs, 'context', '建模前提');
      b.edge(rhs, step, 'inference', '阶段导数');
    }
    for (const s of states) {
      const id = b.node(
        'series:' + s.id,
        short(s.label || s.id) + '轨迹',
        'result',
        1,
        1,
        `积分产生 ${r.rows.length} 个状态样本；末值为 ${readable(r.rows.at(-1)[s.id])} ${s.unit}。`,
        s.id + '(' + axis.id + ')',
        true,
      );
      bind.set(s.id, id);
      b.edge(step, id, 'inference', '重复更新后采样', true);
    }
  }
  for (const o of m.outputs || []) {
    const id = b.node(
      'out:' + o.id,
      short(o.label || o.id),
      'result',
      1,
      1,
      `在声明的单位下求值，末值为 ${readable(r.rows.at(-1)[o.id])} ${o.unit}。`,
      o.id + ' = ' + o.expression,
    );
    expressionEdges(b, o.expression, bind, id);
    b.edge(assumptions, id, 'context', '建模前提');
    bind.set(o.id, id);
  }
  for (const [i, c] of (m.checks || []).entries()) {
    const check = r.checks[i],
      id = b.node(
        'check:' + i,
        (check.passed ? '通过 · ' : '未通过 · ') + short(check.label, 22),
        'result',
        2,
        2,
        check.detail + ' 适用范围为本次选定的采样点及所设容差。',
        c.left + ' ' + (c.op || '==') + ' ' + c.right,
        check.passed,
      );
    expressionEdges(b, c.left, bind, id);
    expressionEdges(b, c.right, bind, id);
    b.edge(aid, id, 'context', '限定检验采样点');
    b.record(check.passed ? 'passed' : 'failed');
  }
  if (!r.checks.length) b.record('unknown');
}

function addLogic(b, program) {
  const scope = b.node(
    'logic:scope',
    '事实与规则集合',
    'knowledge',
    0,
    0,
    '在给定的有限事实和正 Horn 规则上求最小闭包。缺乏推导表示当前前提不足。',
  );
  let solved;
  try {
    solved = infer(program);
  } catch (e) {
    const id = b.node('logic:error', '逻辑执行失败', 'result', 2, 2, e.message);
    b.edge(scope, id, 'context', '程序输入');
    b.record('errors');
    return;
  }
  const lookup = new Map(solved.facts.map((f, i) => [f.fact, {...f, i}])),
    shownFacts = new Map(),
    rules = new Map();
  const ancestors = new Set();
  function trace(f) {
    if (!f || ancestors.has(f.fact)) return;
    ancestors.add(f.fact);
    for (const p of f.parents) trace(lookup.get(p));
  }
  for (const q of solved.queries) if (q.derived) trace(lookup.get(q.query));
  // Large closures are displayed through the witnesses relevant to the requested queries.
  const relevant =
    solved.facts.length <= 32 ? solved.facts : solved.facts.filter((f) => ancestors.has(f.fact));
  if (relevant.length <= 80) {
    for (const f of relevant) {
      const key = 'fact:' + lookup.get(f.fact).i;
      b.node(
        key,
        short(f.fact, 27),
        f.rule ? 'result' : 'knowledge',
        f.rule ? 1 : 0,
        f.rule ? 1 : 0,
        f.rule ? '由规则 ' + f.rule + ' 和列出的已知前提推出。' : '逻辑程序声明的起始事实。',
        f.fact,
        !!f.rule,
      );
      shownFacts.set(f.fact, key);
      if (!f.rule) {
        b.edge(scope, key, 'context', '给定事实');
        continue;
      }
      if (!rules.has(f.rule)) {
        const rule = program.rules[f.rule - 1];
        rules.set(
          f.rule,
          b.node(
            'rule:' + f.rule,
            '规则 ' + f.rule,
            'method',
            0,
            1,
            '变量需用同一组绑定满足所有前提。',
            rule.if.join(' ∧ ') + ' ⇒ ' + rule.then,
          ),
        );
      }
      b.edge(rules.get(f.rule), key, 'inference', '应用规则');
      for (const p of f.parents)
        b.edge(shownFacts.get(p), key, 'inference', '实际使用的前提', true);
    }
  } else {
    const id = b.node(
      'logic:closure',
      '有限规则闭包',
      'method',
      1,
      1,
      `共 ${solved.facts.length} 项事实。查询见证涉及 ${relevant.length} 项，此图合并显示。完整推理可在结果面板查看。`,
    );
    b.edge(scope, id, 'inference', '迭代至不动点');
    for (const q of solved.queries) if (q.derived) shownFacts.set(q.query, id);
  }
  for (const [i, q] of solved.queries.entries()) {
    const id = b.node(
      'query:' + i,
      (q.derived ? '已推出 · ' : '未知 · ') + short(q.query, 21),
      'result',
      2,
      2,
      q.derived
        ? '该命题出现在前向推理的闭包内。'
        : '在给定规则和事实的闭包中找不到该命题，目前无法推出。',
      q.query,
      q.derived,
    );
    b.edge(
      q.derived ? shownFacts.get(q.query) : scope,
      id,
      q.derived ? 'inference' : 'context',
      q.derived ? '命中查询' : '当前前提范围',
      q.derived,
    );
    b.record(q.derived ? 'passed' : 'unknown');
  }
  if (!solved.queries.length) b.record('unknown');
}

function addAlgebra(b, claims) {
  for (const [i, eq] of claims.slice(0, 32).entries()) {
    const left = asText(eq?.left),
      right = asText(eq?.right),
      formula = left + ' = ' + right;
    const premise = b.node(
      'algebra:' + i,
      short(asText(eq?.label) || '待证恒等式'),
      'hypothesis',
      0,
      0,
      '把两侧解释为有理系数多元多项式。',
      formula,
    );
    let text, detail, category;
    try {
      const proof = identity(left, right);
      text = proof.proved ? '恒等式成立' : '恒等式不成立';
      detail = '同类项归并后的精确差式为 ' + proof.residual + '。';
      category = proof.proved ? 'passed' : 'failed';
    } catch (e) {
      text = '超出检验范围';
      detail = e.message;
      category = 'unknown';
    }
    const id = b.node(
      'identity:' + i,
      text,
      'result',
      2,
      2,
      detail,
      formula,
      category === 'passed',
    );
    b.edge(premise, id, 'inference', '精确系数归一化');
    b.record(category);
  }
}

export function graphFromResult(entry) {
  const result = entry?.result || entry || {},
    b = builder(asText(result.title) || '研究依赖图');
  const candidate = result.graph ? proposedGraph(result.graph) : null;
  if (candidate) {
    b.nodes.push(...candidate.nodes);
    b.edges.push(...candidate.edges);
  }
  if (result.model) addNumerics(b, result.model, entry?.overrides || {});
  if (result.logic) addLogic(b, result.logic);
  addAlgebra(b, list(result.algebra));
  for (const [i, ev] of list(result.evidence).slice(0, 32).entries()) {
    if (!ev || !asText(ev.quote)) continue;
    const source = b.node(
      'source:' + i,
      short(asText(ev.file) || '引用资料'),
      'observation',
      0,
      0,
      asText(ev.quote, 4000),
    );
    if (asText(ev.note)) {
      const link = b.node(
        'source-note:' + i,
        short(asText(ev.note), 26),
        'hypothesis',
        1,
        1,
        '结果对这段原文的解释。该关系尚待审阅。',
      );
      b.edge(source, link, 'evidence', '所引原文');
    }
  }
  if (!b.nodes.length) {
    b.node(
      'unformalized',
      '结论待形式化',
      'hypothesis',
      1,
      1,
      asText(result.answer, 3000) || '尚无可提取的符号规格、事实或证据。',
    );
  }
  const {passed, failed, unknown, errors} = b.count,
    statuses = [];
  if (candidate) statuses.push('模型提出 · 关系待核实');
  else if (result.graph) statuses.push('模型关系图无效，已忽略');
  if (passed || failed || unknown || errors)
    statuses.push(
      `检验通过 ${passed} · 未通过 ${failed} · 未知 ${unknown}` +
        (errors ? ' · 执行失败 ' + errors : ''),
    );
  else if (!candidate) statuses.push('待验证 · 尚无可执行检验');
  return {title: b.title, nodes: b.nodes, edges: b.edges, status: statuses.join(' ｜ ')};
}
