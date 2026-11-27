// Finite, function-free, positive Datalog. Every derived fact keeps its first witness.
const atomPattern =
  /^([a-zA-Z_][\w]*)\(\s*([\w?\u3400-\u9fff]+(?:\s*,\s*[\w?\u3400-\u9fff]+)*)\s*\)$/;
function atom(source) {
  const match = typeof source === 'string' && source.trim().match(atomPattern);
  if (!match) throw Error('谓词语法错误：' + String(source).slice(0, 100));
  const args = match[2].split(',').map((x) => x.trim());
  if (args.length > 8 || args.some((x) => !/^\??[\w\u3400-\u9fff]+$/.test(x)))
    throw Error('非法逻辑项');
  return {name: match[1], args};
}
const format = (a, env = Object.create(null)) =>
  a.name + '(' + a.args.map((v) => env[v] ?? v).join(',') + ')';
export function infer(program) {
  if (
    !program ||
    !Array.isArray(program.facts) ||
    !Array.isArray(program.rules) ||
    !Array.isArray(program.queries) ||
    program.facts.length > 200 ||
    program.rules.length > 40 ||
    program.queries.length > 40
  )
    throw Error('逻辑程序格式或规模超限');
  const facts = new Map(),
    arities = new Map();
  let steps = 0;
  function read(source, ground = false) {
    const a = atom(source);
    if (ground && a.args.some((v) => v.startsWith('?'))) throw Error('事实和查询必须为闭合命题');
    if (arities.has(a.name) && arities.get(a.name) !== a.args.length)
      throw Error('同名谓词的元数需要一致');
    arities.set(a.name, a.args.length);
    return a;
  }
  for (const s of program.facts) {
    const a = read(s, true);
    facts.set(format(a), {atom: a, rule: null, parents: []});
  }
  const rules = program.rules.map((r) => {
    if (!Array.isArray(r.if) || !r.if.length || r.if.length > 6) throw Error('规则需要 1–6 个前提');
    const body = r.if.map((s) => read(s)),
      head = read(r.then);
    if (head.args.some((v) => v.startsWith('?') && !body.some((a) => a.args.includes(v))))
      throw Error('结论中的变量须出现在前提中');
    return {body, head};
  });
  const qs = program.queries.map((s) => format(read(s, true)));
  let changed = true;
  while (changed) {
    changed = false;
    for (const [index, r] of rules.entries()) {
      let matches = [{bindings: Object.create(null), parents: []}];
      for (const p of r.body) {
        const next = [];
        for (const m of matches)
          for (const [key, f] of facts) {
            if (++steps > 200000) throw Error('推理超过当前计算预算');
            if (p.name !== f.atom.name) continue;
            const b = Object.assign(Object.create(null), m.bindings);
            if (
              p.args.every((v, i) => {
                const term = f.atom.args[i];
                if (!v.startsWith('?')) return v === term;
                if (b[v] !== undefined) return b[v] === term;
                b[v] = term;
                return true;
              })
            )
              next.push({bindings: b, parents: [...m.parents, key]});
          }
        matches = next;
      }
      for (const m of matches) {
        const key = format(r.head, m.bindings);
        if (!facts.has(key)) {
          facts.set(key, {atom: atom(key), rule: index + 1, parents: m.parents});
          changed = true;
          if (facts.size > 2000) throw Error('派生事实数量超限');
        }
      }
    }
  }
  return {
    facts: [...facts].map(([fact, v]) => ({fact, rule: v.rule, parents: v.parents})),
    queries: qs.map((query) => ({query, derived: facts.has(query)})),
  };
}
