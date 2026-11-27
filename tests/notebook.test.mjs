import assert from 'node:assert/strict';
import test from 'node:test';
import {spawnSync} from 'node:child_process';
import {readFile} from 'node:fs/promises';
import {notebook, portableReport} from '../public/notebook.js';
import {examples} from '../public/examples.js';
import {evaluate} from '../public/engine.js';

const proof = {
  algebra: [{label: '平方展开', left: '(x+y)^2', right: 'x^2+2*x*y+y^2'}],
  logic: {
    facts: ['metal(copper)'],
    rules: [{if: ['metal(?x)'], then: 'conductor(?x)'}],
    queries: ['conductor(copper)', 'conductor(wood)'],
  },
};
for (const {model} of examples) {
  test('Jupyter Python reproduces ' + model.title, () => {
    const overrides = {[model.parameters[0].id]: model.parameters[0].max};
    const book = notebook({title: model.title, model, ...proof}, overrides);
    const code = book.cells
      .filter((c) => c.cell_type === 'code')
      .map((c) => c.source.join(''))
      .join('\n');
    const out = spawnSync('python3', ['-'], {
      input: code + '\nprint(json.dumps([rows[-1],checks,logic_checks,algebra_checks]))',
      encoding: 'utf8',
      env: {...process.env, MPLBACKEND: 'Agg'},
    });
    assert.equal(out.status, 0, out.stderr);
    const [last, checks, logic, algebra] = JSON.parse(out.stdout.trim().split('\n').at(-1));
    const reference = evaluate(model, overrides);
    for (const [field, val] of Object.entries(last))
      assert.ok(Math.abs(val - reference.rows.at(-1)[field]) < 1e-7 * (1 + Math.abs(val)), field);
    assert.deepEqual(
      checks.map((c) => c.passed),
      reference.checks.map((c) => c.passed),
    );
    assert.deepEqual(
      logic.map((q) => q.derived),
      [true, false],
    );
    assert.equal(algebra[0].proved, true);
  });
}
test('portable HTML packs offline code and encodes all untrusted content', async (t) => {
  t.mock.method(
    globalThis,
    'fetch',
    async (path) =>
      new Response(await readFile(new URL('../public' + path, import.meta.url), 'utf8')),
  );
  const html = await portableReport({
    title: '</script><img src=x onerror=alert(1)>',
    model: examples[0].model,
    ...proof,
  });
  assert.ok(!html.includes('<img'));
  assert.equal([...html.matchAll(/<script>/g)].length, 1);
  assert.equal([...html.matchAll(/<\/script>/g)].length, 1);
  assert.ok(html.includes('Content-Security-Policy'));
});

test('Python point assertions match the browser grid, with no interpolation', () => {
  const model = {
    axis: {id: 'V', unit: 'V', start: 0, end: 5, steps: 10},
    parameters: [
      {id: 'R', unit: 'Ohm', value: 100},
      {id: 'expected', unit: 'A', value: 0.02},
    ],
    outputs: [{id: 'I', unit: 'A', expression: 'V/R'}],
    checks: [{label: '2 V 处的电流', left: 'I', right: 'expected', at: 'point', x: 2}],
  };
  const book = notebook({model});
  const code = book.cells
    .filter((c) => c.cell_type === 'code')
    .map((c) => c.source.join(''))
    .join('\n');
  const checks =
    "\nassert checks[0]['passed'] and checks[0]['samples']==1 and checks[0]['point']['V']==2\nmodel['checks'][0]['x']=2.25\ntry:\n   simulate(model,{})\nexcept ValueError as e:\n   assert '采样点' in str(e)\nelse:\n   raise AssertionError('off-grid point accepted')";
  const p = spawnSync('python3', ['-'], {
    input: code + checks,
    encoding: 'utf8',
    env: {...process.env, MPLBACKEND: 'Agg'},
  });
  assert.equal(p.status, 0, p.stderr);
});
