import test from 'node:test';
import assert from 'node:assert/strict';
import {zipSync, unzipSync, strFromU8} from 'fflate';
import {researchReport, latex, printable, presentation} from '../public/paper-export.js';
import {examples} from '../public/examples.js';

test('reports recompute current parameters, include checks and quote attached evidence', () => {
  const ex = examples[0],
    entry = {
      provider: '本地计算',
      result: {
        title: ex.title,
        model: ex.model,
        evidence: [{file: '模型.md', quote: '小角近似', note: '适用假设'}],
      },
      overrides: {L: 2},
    };
  const r = researchReport(entry),
    plain = JSON.stringify(r.sections);
  assert.match(plain, /摆长 \(L\) = 2 m/);
  assert.match(plain, /数值验收/);
  assert.match(plain, /模型.md/);
  assert.equal(r.graphs.length, 5);
  assert.equal(r.graphs[0].points.length, 801);
  assert.match(latex(r), /\\begin\{axis\}/);
  assert.match(printable(r), /<polyline/);
  const packageFiles = unzipSync(presentation(r, zipSync));
  assert.ok(packageFiles['ppt/slideMasters/slideMaster1.xml']);
  const slides = Object.keys(packageFiles).filter((key) =>
    /^ppt\/slides\/slide\d+\.xml$/.test(key),
  );
  const slideText = slides.map((key) => strFromU8(packageFiles[key])).join('');
  assert.match(slideText, /数值验收/);
  assert.match(slideText, /计算曲线/);
  assert.match(slideText, /模型.md/);
  assert.ok(slides.length >= 8);
});
test('text-only long results paginate and escape markup in each file format', () => {
  const report = researchReport({
    result: {
      title: '中文与符号 <&> % θ',
      answer: '科学推理'.repeat(1020) + '最后一句',
      limits: ['尚需验证'],
    },
  });
  const safe = latex(report);
  assert.match(safe, /\\%/);
  assert.match(safe, /\\theta/);
  const html = printable(report);
  assert.match(html, /&lt;&amp;&gt;/);
  const zip = unzipSync(presentation(report, zipSync));
  const slides = Object.keys(zip).filter((s) => /^ppt\/slides\/slide\d+\.xml$/.test(s));
  assert.ok(slides.length > 8);
  assert.ok(slides.some((s) => strFromU8(zip[s]).includes('最后一句')));
  assert.ok(slides.some((s) => strFromU8(zip[s]).includes('（续）')));
});
test('verified logical and algebraic results and evaluation errors survive export', () => {
  const r = researchReport({
    result: {
      logic: {facts: ['a(x)'], rules: [{if: ['a(?x)'], then: 'b(?x)'}], queries: ['b(x)', 'a(y)']},
      algebra: [{left: '(x+1)^2', right: 'x^2+2*x+1'}],
      model: {},
    },
  });
  const plain = JSON.stringify(r);
  for (const text of ['b(x)', '当前前提无法推出', '恒等式成立', '计算错误'])
    assert.ok(plain.includes(text));
});
