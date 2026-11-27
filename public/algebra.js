// Exact normalization in Q[x1,…,xn]. Monomials use sorted variable lists.
const gcd = (a, b) => (b === 0n ? (a < 0n ? -a : a) : gcd(b, a % b));
function fraction(n, d = 1n) {
  if (!d) throw Error('除数为零');
  if (n.toString().length + d.toString().length > 2400) throw Error('系数超出预算');
  const g = gcd(n, d) * (d < 0n ? -1n : 1n);
  return [n / g, d / g];
}
const add = (a, b) => fraction(a[0] * b[1] + a[1] * b[0], a[1] * b[1]);
const multiply = (a, b) => fraction(a[0] * b[0], a[1] * b[1]);
function put(poly, key, value) {
  const f = add(poly.get(key) || [0n, 1n], value);
  if (f[0]) poly.set(key, f);
  else poly.delete(key);
}
function join(a, b, sign = 1n) {
  const out = new Map(a);
  for (const [k, v] of b) put(out, k, [sign * v[0], v[1]]);
  return out;
}
function product(a, b) {
  if (a.size * b.size > 4000) throw Error('展开项数超限');
  const o = new Map();
  for (const [i, x] of a)
    for (const [j, y] of b) {
      const ids = [i, j].filter(Boolean).join('*').split('*').sort();
      if (ids.length > 48) throw Error('多项式次数超限');
      put(o, ids.join('*'), multiply(x, y));
    }
  return o;
}
const one = () => new Map([['', [1n, 1n]]]);
function parse(source) {
  if (typeof source !== 'string' || source.length > 700) throw Error('表达式长度超限');
  const tokens = source.match(/[A-Za-z][A-Za-z0-9_]*|\d+(?:\.\d+)?|[()+*/^\-]|[^\s]/g) || [];
  let i = 0;
  function primary() {
    const x = tokens[i++];
    if (x === '(') {
      const a = sum();
      if (tokens[i++] !== ')') throw Error('缺少右括号');
      return a;
    }
    if (/^[A-Za-z]\w*$/.test(x || '')) return new Map([[x, [1n, 1n]]]);
    if (/^\d+(?:\.\d+)?$/.test(x || '')) {
      const [int, dec = ''] = x.split('.'),
        f = fraction(BigInt(int + dec), 10n ** BigInt(dec.length));
      return f[0] ? new Map([['', f]]) : new Map();
    }
    throw Error('只支持有理多项式和显式乘号');
  }
  function power() {
    let p = primary();
    if (tokens[i] === '^') {
      i++;
      let n = tokens[i++];
      if (!/^\d+$/.test(n || '') || Number(n) > 24) throw Error('幂指数须是 0–24 的整数');
      let out = one();
      for (let j = 0; j < Number(n); j++) out = product(out, p);
      p = out;
    }
    return p;
  }
  function unary() {
    if (tokens[i] === '-') {
      i++;
      return join(new Map(), unary(), -1n);
    }
    if (tokens[i] === '+') {
      i++;
      return unary();
    }
    return power();
  }
  function term() {
    let a = unary();
    while (['*', '/'].includes(tokens[i])) {
      const op = tokens[i++],
        b = unary();
      if (op === '/') {
        if (b.size !== 1 || !b.has('')) throw Error('只支持除以非零有理常数');
        const [n, d] = b.get('');
        a = product(a, new Map([['', fraction(d, n)]]));
      } else a = product(a, b);
    }
    return a;
  }
  function sum() {
    let a = term();
    while (['+', '-'].includes(tokens[i])) {
      const op = tokens[i++];
      a = join(a, term(), op === '+' ? 1n : -1n);
    }
    return a;
  }
  const a = sum();
  if (i !== tokens.length) throw Error('表达式含有不支持的语法');
  return a;
}
export function identity(left, right) {
  const diff = join(parse(left), parse(right), -1n);
  return {
    proved: diff.size === 0,
    residual:
      [...diff]
        .map(([k, [n, d]]) => n.toString() + (d === 1n ? '' : '/' + d) + (k ? '*' + k : ''))
        .join(' + ') || '0',
  };
}
