// A deliberately small expression language. No source text is passed to JavaScript execution.
const scalar = [0, 0, 0, 0, 0, 0, 0]; // m, kg, s, A, K, mol, cd
const combine = (a, b, sign) => a.map((value, i) => value + sign * b[i]);
const power = (dim, n) => dim.map((value) => value * n);
const same = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < 1e-9);
const fail = (message) => {
  throw new Error(message);
};
const finite = (value, name) => {
  if (typeof value !== 'number' || !Number.isFinite(value)) fail(`${name} 必须是有限数值`);
  return value;
};
const functions = new Set([
  'sin',
  'cos',
  'tan',
  'asin',
  'acos',
  'atan',
  'sqrt',
  'abs',
  'exp',
  'log',
  'ln',
  'log10',
  'min',
  'max',
]);
const forbidden = new Set([
  ...functions,
  'pi',
  'e',
  'constructor',
  'prototype',
  '__proto__',
  'toString',
  'valueOf',
]);
const units = new Map();
function addUnit(names, dim, scale = 1) {
  for (const name of names.split(' ')) units.set(name, {dim, scale});
}
addUnit('m', [1, 0, 0, 0, 0, 0, 0]);
addUnit('kg', [0, 1, 0, 0, 0, 0, 0]);
addUnit('s', [0, 0, 1, 0, 0, 0, 0]);
addUnit('A', [0, 0, 0, 1, 0, 0, 0]);
addUnit('K', [0, 0, 0, 0, 1, 0, 0]);
addUnit('mol', [0, 0, 0, 0, 0, 1, 0]);
addUnit('cd', [0, 0, 0, 0, 0, 0, 1]);
addUnit('rad', scalar);
addUnit('deg', scalar, Math.PI / 180);
addUnit('Hz', [0, 0, -1, 0, 0, 0, 0]);
addUnit('N', [1, 1, -2, 0, 0, 0, 0]);
addUnit('Pa', [-1, 1, -2, 0, 0, 0, 0]);
addUnit('J', [2, 1, -2, 0, 0, 0, 0]);
addUnit('W', [2, 1, -3, 0, 0, 0, 0]);
addUnit('V', [2, 1, -3, -1, 0, 0, 0]);
addUnit('Ohm ohm', [2, 1, -3, -2, 0, 0, 0]);
addUnit('F', [-2, -1, 4, 2, 0, 0, 0]);
addUnit('C', [0, 0, 1, 1, 0, 0, 0]);
addUnit('H', [2, 1, -2, -2, 0, 0, 0]);
addUnit('L', [3, 0, 0, 0, 0, 0, 0], 0.001);
addUnit('g', [0, 1, 0, 0, 0, 0, 0], 0.001);
addUnit('h', [0, 0, 1, 0, 0, 0, 0], 3600);
addUnit('min', [0, 0, 1, 0, 0, 0, 0], 60);
const prefixes = {G: 1e9, M: 1e6, k: 1e3, c: 1e-2, m: 1e-3, u: 1e-6, n: 1e-9, p: 1e-12};
function unitSymbol(name) {
  if (units.has(name)) return units.get(name);
  const base = units.get(name.slice(1)),
    factor = prefixes[name[0]];
  if (base && factor && !['kg', 'min', 'h', 'deg'].includes(name.slice(1)))
    return {dim: base.dim, scale: base.scale * factor};
  fail(`不支持的单位 ${name}`);
}

function parse(source) {
  if (typeof source === 'number') source = String(source);
  if (typeof source !== 'string' || !source.trim() || source.length > 400)
    fail('表达式应包含 1–400 个字符');
  const tokens = [];
  const scanner =
    /\s+|(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?|[A-Za-z_][A-Za-z0-9_]*|\*\*|[+\-*/^(),]/gy;
  while (scanner.lastIndex < source.length) {
    const token = scanner.exec(source);
    if (!token) fail(`表达式中包含不支持的字符：${source}`);
    if (token[0].trim()) tokens.push(token[0]);
  }
  let pos = 0;
  const accept = (token) => tokens[pos] === token && ++pos > 0;
  const expect = (token) => {
    if (!accept(token)) fail(`表达式缺少 ${token}：${source}`);
  };
  function atom() {
    if (accept('(')) {
      const n = sum();
      expect(')');
      return n;
    }
    const term = tokens[pos++];
    if (!term) fail('表达式缺少操作数');
    if (/^[0-9.]/.test(term)) return {type: 'number', value: finite(Number(term), '常量')};
    if (!/^[A-Za-z_]/.test(term)) fail(`非法操作数 ${term}`);
    if (!accept('(')) return {type: 'id', name: term};
    const args = [sum()];
    while (accept(',')) args.push(sum());
    expect(')');
    return {type: 'call', name: term, args};
  }
  function unary() {
    if (accept('-')) return {type: 'neg', arg: unary()};
    if (accept('+')) return unary();
    let n = atom();
    if (accept('^') || accept('**')) n = {type: '^', left: n, right: unary()};
    return n;
  }
  function prod() {
    let n = unary();
    while (['*', '/'].includes(tokens[pos])) n = {type: tokens[pos++], left: n, right: unary()};
    return n;
  }
  function sum() {
    let n = prod();
    while (['+', '-'].includes(tokens[pos])) n = {type: tokens[pos++], left: n, right: prod()};
    return n;
  }
  const result = sum();
  if (pos !== tokens.length) fail(`表达式无法解析：${source}`);
  return result;
}
function constant(node) {
  if (node.type === 'number') return node.value;
  if (node.type === 'neg' && node.arg.type === 'number') return -node.arg.value;
  return undefined;
}
function unit(text) {
  if (typeof text !== 'string' || !text.trim()) fail('缺少单位，无量纲请使用 1');
  const ast = parse(text.replace(/[µμ]/g, 'u').replaceAll('Ω', 'Ohm').replaceAll('·', '*'));
  function visit(node) {
    if (node.type === 'number' && node.value === 1) return {dim: scalar, scale: 1};
    if (node.type === 'id') return unitSymbol(node.name);
    if (node.type === '^') {
      const a = visit(node.left),
        n = constant(node.right);
      if (!Number.isInteger(n) || Math.abs(n) > 12) fail('单位指数必须是 -12 至 12 的整数');
      return {dim: power(a.dim, n), scale: a.scale ** n};
    }
    if (node.type === '*' || node.type === '/') {
      const a = visit(node.left),
        b = visit(node.right),
        sign = node.type === '*' ? 1 : -1;
      return {dim: combine(a.dim, b.dim, sign), scale: a.scale * b.scale ** sign};
    }
    fail(`单位格式无效：${text}`);
  }
  const result = visit(ast);
  if (!Number.isFinite(result.scale) || result.scale <= 0) fail('单位换算比例无效');
  return result;
}
function compatible(a, b) {
  if (!a.zero && !b.zero && !same(a.dim, b.dim)) fail('等式、比较或加减两侧的量纲不一致');
  return a.zero ? b.dim : a.dim;
}
function expression(source, symbols, expected) {
  const ast = parse(source);
  function build(n) {
    if (n.type === 'number') return {dim: scalar, zero: n.value === 0, run: () => n.value};
    if (n.type === 'id') {
      if (n.name === 'pi' || n.name === 'e')
        return {dim: scalar, run: () => (n.name === 'pi' ? Math.PI : Math.E)};
      if (!symbols.has(n.name)) fail(`表达式引用了未定义的符号 ${n.name}`);
      return {dim: symbols.get(n.name), run: (env) => env[n.name]};
    }
    if (n.type === 'neg') {
      const a = build(n.arg);
      return {...a, run: (env) => -a.run(env)};
    }
    if (n.type === 'call') {
      if (!functions.has(n.name)) fail(`不支持的函数 ${n.name}`);
      const args = n.args.map(build),
        a = args[0];
      const many = n.name === 'min' || n.name === 'max';
      if ((many && args.length < 2) || (!many && args.length !== 1))
        fail(`${n.name} 参数个数不正确`);
      let dim = scalar;
      if (many)
        dim = args.reduce((acc, arg) => ({
          dim: compatible(acc, arg),
          zero: acc.zero && arg.zero,
        })).dim;
      else if (n.name === 'abs') dim = a.dim;
      else if (n.name === 'sqrt') dim = power(a.dim, 0.5);
      else if (!same(a.dim, scalar)) fail(`${n.name} 的输入必须无量纲`);
      const op = Math[n.name === 'ln' ? 'log' : n.name];
      return {dim, run: (env) => op(...args.map((arg) => arg.run(env)))};
    }
    const a = build(n.left),
      b = build(n.right);
    if (n.type === '+' || n.type === '-') {
      const sign = n.type === '+' ? 1 : -1;
      return {
        dim: compatible(a, b),
        zero: a.zero && b.zero,
        run: (env) => a.run(env) + sign * b.run(env),
      };
    }
    if (n.type === '*')
      return {dim: combine(a.dim, b.dim, 1), run: (env) => a.run(env) * b.run(env)};
    if (n.type === '/')
      return {dim: combine(a.dim, b.dim, -1), run: (env) => a.run(env) / b.run(env)};
    if (!same(b.dim, scalar)) fail('指数必须无量纲');
    const exponent = constant(n.right);
    if (exponent === undefined && !same(a.dim, scalar)) fail('有量纲底数需使用常数指数');
    return {
      dim: exponent === undefined ? scalar : power(a.dim, exponent),
      run: (env) => a.run(env) ** b.run(env),
    };
  }
  const compiled = build(ast);
  if (expected && !compiled.zero && !same(expected, compiled.dim))
    fail(`表达式与声明单位的量纲不符：${source}`);
  return {...compiled, run: (env) => finite(compiled.run(env), `表达式 ${source} 的结果`)};
}

function simulate(model, overrides) {
  if (!model || typeof model !== 'object' || !model.axis) fail('模型必须声明一条自变量轴');
  if (!overrides || typeof overrides !== 'object' || Array.isArray(overrides))
    fail('参数覆盖值格式错误');
  function list(key, max) {
    const items = model[key] ?? [];
    if (
      !Array.isArray(items) ||
      items.length > max ||
      items.some((x) => !x || typeof x !== 'object')
    )
      fail(`${key} 必须为最多 ${max} 项的数组`);
    return items;
  }
  const parameters = list('parameters', 32),
    states = list('states', 16),
    outputs = list('outputs', 32),
    checks = list('checks', 32);
  if (!states.length && !outputs.length) fail('至少需要一个状态变量或输出量');
  const symbols = new Map(),
    ids = new Set();
  const declare = (item) => {
    if (
      typeof item.id !== 'string' ||
      !/^[A-Za-z][A-Za-z0-9_]{0,39}$/.test(item.id) ||
      forbidden.has(item.id) ||
      ids.has(item.id)
    )
      fail(`符号名称无效或重复：${item.id}`);
    ids.add(item.id);
    return unit(item.unit);
  };
  const env = Object.create(null),
    inputs = Object.create(null);
  for (const p of parameters) {
    const u = declare(p);
    finite(p.value, p.id);
    const value = finite(Object.hasOwn(overrides, p.id) ? overrides[p.id] : p.value, p.id);
    const min = p.min === undefined ? -Infinity : finite(p.min, p.id);
    const max = p.max === undefined ? Infinity : finite(p.max, p.id);
    if (p.value < min || p.value > max || value < min || value > max) fail(`参数 ${p.id} 超出范围`);
    inputs[p.id] = value;
    env[p.id] = finite(value * u.scale, p.id);
    symbols.set(p.id, u.dim);
  }
  for (const key of Object.keys(overrides)) if (!symbols.has(key)) fail(`未知参数 ${key}`);
  const axis = model.axis,
    axisUnit = declare(axis);
  const start = finite(axis.start, '自变量起点'),
    end = finite(axis.end, '自变量终点'),
    count = finite(axis.steps, '采样步数');
  if (end <= start || !Number.isInteger(count) || count < 1 || count > 2000)
    fail('终点应大于起点，步数应为 1–2000 的整数');
  symbols.set(axis.id, axisUnit.dim);
  env[axis.id] = start * axisUnit.scale;
  const stateInfo = states.map((s) => {
    const u = declare(s);
    return {item: s, u, initial: expression(s.initial, symbols, u.dim)};
  });
  for (const {item, u, initial} of stateInfo) {
    env[item.id] = initial.run(env);
    symbols.set(item.id, u.dim);
  }
  for (const s of stateInfo)
    s.rate = expression(s.item.derivative, symbols, combine(s.u.dim, axisUnit.dim, -1));
  const outputInfo = outputs.map((item) => {
    const u = declare(item),
      fn = expression(item.expression, symbols, u.dim);
    symbols.set(item.id, u.dim);
    return {item, u, fn};
  });
  const axisValues = Array.from({length: count + 1}, (_, i) =>
    i === count ? end : start + ((end - start) * i) / count,
  );
  function pointIndex(target) {
    finite(target, '指定检验点 x');
    if (target < start || target > end)
      fail(`指定检验点 ${axis.id}=${target} ${axis.unit} 超出采样区间`);
    // Decimal inputs such as 0.3 can differ from a grid node by a rounding bit.
    const roundoff = 4 * Number.EPSILON * Math.max(Math.abs(start), Math.abs(end));
    const tolerance = Math.min(roundoff, ((end - start) / count) * 1e-9);
    const matches = axisValues
      .map((v, i) => (Math.abs(v - target) <= tolerance ? i : -1))
      .filter((i) => i >= 0);
    if (matches.length !== 1)
      fail(`指定检验点 ${axis.id}=${target} ${axis.unit} 未命中唯一采样点，请调整采样网格`);
    return matches[0];
  }
  const checkInfo = checks.map((item) => {
    const a = expression(item.left, symbols),
      b = expression(item.right, symbols);
    compatible(a, b);
    const at = item.at ?? 'all',
      op = item.op ?? '==';
    if (
      !['first', 'last', 'all', 'point'].includes(at) ||
      !['==', '<=', '>=', '<', '>'].includes(op)
    )
      fail('不支持的检验范围或关系符');
    if (at !== 'point' && item.x !== undefined) fail('指定检验坐标 x 时应使用 at="point"');
    const index =
      at === 'point' ? pointIndex(item.x) : at === 'first' ? 0 : at === 'last' ? count : null;
    const atol = finite(item.atol ?? 1e-9, '绝对容差'),
      rtol = finite(item.rtol ?? 1e-6, '相对容差');
    if (atol < 0 || rtol < 0) fail('检验容差应为非负值');
    return {
      a,
      b,
      at,
      index,
      op,
      atol,
      rtol,
      result: {
        label: String(item.label ?? item.left + ' ' + op + ' ' + item.right),
        passed: true,
        detail: '',
        samples: 0,
        maxAbsError: 0,
      },
    };
  });
  const h = ((end - start) / count) * axisUnit.scale;
  const getRates = (x, y) => {
    env[axis.id] = x;
    stateInfo.forEach((s, i) => {
      env[s.item.id] = y[i];
    });
    return stateInfo.map((s) => s.rate.run(env));
  };
  let y = stateInfo.map((s) => env[s.item.id]);
  const rows = [];
  for (let i = 0; i <= count; i++) {
    const axisValue = axisValues[i];
    const x = finite(axisValue * axisUnit.scale, axis.id);
    env[axis.id] = x;
    const row = {[axis.id]: axisValue};
    stateInfo.forEach(({item, u}, j) => {
      env[item.id] = finite(y[j], item.id);
      row[item.id] = finite(y[j] / u.scale, item.id);
    });
    for (const {item, u, fn} of outputInfo) {
      env[item.id] = fn.run(env);
      row[item.id] = finite(env[item.id] / u.scale, item.id);
    }
    rows.push(row);
    for (const c of checkInfo) {
      if (c.index !== null && i !== c.index) continue;
      const left = c.a.run(env),
        right = c.b.run(env),
        delta = left - right;
      const tol = c.atol + c.rtol * Math.max(Math.abs(left), Math.abs(right));
      const pass =
        c.op === '=='
          ? Math.abs(delta) <= tol
          : c.op === '<='
            ? delta <= tol
            : c.op === '>='
              ? delta >= -tol
              : c.op === '<'
                ? left < right
                : left > right;
      c.result.samples++;
      c.result.maxAbsError = Math.max(c.result.maxAbsError, Math.abs(delta));
      if (!pass && c.result.passed) {
        c.result.passed = false;
        c.result.counterexample = {index: i, x: axisValue, left, right, delta};
      }
    }
    if (i < count && stateInfo.length) {
      const stage = (rate, step) => y.map((v, j) => v + step * rate[j]);
      const k1 = getRates(x, y),
        k2 = getRates(x + h / 2, stage(k1, h / 2));
      const k3 = getRates(x + h / 2, stage(k2, h / 2)),
        k4 = getRates(x + h, stage(k3, h));
      y = y.map((v, j) => v + (h * (k1[j] + 2 * k2[j] + 2 * k3[j] + k4[j])) / 6);
    }
  }
  for (const {result, op, at, index} of checkInfo) {
    const ce = result.counterexample;
    const location =
      at === 'point' ? `指定点 ${axis.id}=${axisValues[index]} ${axis.unit} 的 ` : '';
    result.detail = ce
      ? `反例：${axis.id}=${ce.x} ${axis.unit} 时，左值 ${ce.left}，右值 ${ce.right}，差值（左−右，SI）${ce.delta.toExponential(6)}。`
      : `${location}${result.samples} 个采样点满足 ${op}` +
        (op === '==' ? `，最大绝对偏差 ${result.maxAbsError.toExponential(2)}（SI）。` : '。');
  }
  const columns = [axis, ...states, ...outputs].map(({id, label, unit}) => ({
    id,
    label: label || id,
    unit,
  }));
  return {
    ok: true,
    errors: [],
    parameters: inputs,
    columns,
    rows,
    checks: checkInfo.map((c) => c.result),
  };
}

/** ok means the model ran. Check results independently describe the sampled assertions. */
export function evaluate(model, overrides = {}) {
  try {
    return simulate(model, overrides);
  } catch (error) {
    return {
      ok: false,
      errors: [String(error.message || error)],
      rows: [],
      columns: [],
      checks: [],
      parameters: {},
    };
  }
}
