import {evaluate} from './engine.js';
import {infer} from './logic.js';
import {identity} from './algebra.js';
import {el, button, details, chart, nf, dialog, notify, download} from './ui.js';
import {renderText} from './rich.js';
const list = (items) => {
  const u = el('ul');
  for (const x of items) u.append(el('li', x));
  return u;
};
function renderModel(container, entry, changed) {
  const m = entry.result.model,
    overrides = entry.overrides || {},
    r = evaluate(m, overrides);
  const panel = el('section', null, 'model-panel');
  container.append(panel);
  const redraw = () => {
    panel.remove();
    renderModel(container, entry, changed);
  };
  const head = el('div', null, 'result-head');
  head.append(el('h3', m.title || '可计算模型'));
  panel.append(head);
  if (!r.ok) {
    panel.append(el('p', '计算未通过 · ' + r.errors.join('；'), 'error'));
  } else {
    head.append(el('span', r.rows.length + ' 个采样点', 'small-tag'));
    if (m.assumptions?.length) {
      const a = details('适用假设');
      a.append(list(m.assumptions));
      panel.append(a);
    }
    const eq = details('状态与方程');
    eq.open = true;
    for (const s of m.states || [])
      eq.append(
        el(
          'code',
          'd' +
            s.id +
            '/d' +
            m.axis.id +
            ' = ' +
            s.derivative +
            '    ·    ' +
            s.id +
            '₀ = ' +
            s.initial,
          'equation',
        ),
      );
    for (const o of m.outputs || [])
      eq.append(el('code', o.id + ' = ' + o.expression + '    [' + o.unit + ']', 'equation'));
    panel.append(eq);
    if (m.parameters?.length) {
      const form = el('form', null, 'parameter-form');
      const items = el('div', null, 'parameters'),
        inputs = {};
      for (const p of m.parameters) {
        const l = el('label');
        l.append(el('span', (p.label || p.id) + ' · ' + p.id + ' [' + p.unit + ']'));
        const inp = el('input');
        inp.type = 'number';
        inp.step = 'any';
        inp.required = true;
        inp.value = overrides[p.id] ?? p.value;
        if (Number.isFinite(p.min)) inp.min = p.min;
        if (Number.isFinite(p.max)) inp.max = p.max;
        if (p.min === p.max && p.min !== undefined) inp.readOnly = true;
        l.append(inp);
        items.append(l);
        inputs[p.id] = inp;
      }
      const action = el('button', '重新计算', 'tool-btn');
      form.append(items, action);
      form.onsubmit = (ev) => {
        ev.preventDefault();
        const values = Object.fromEntries(
          Object.entries(inputs).map(([k, i]) => [k, i.valueAsNumber]),
        );
        const result = evaluate(m, values);
        if (!result.ok) {
          notify(result.errors.join('；'));
          return;
        }
        entry.overrides = values;
        changed();
        redraw();
      };
      panel.append(form);
    }
    if (r.columns.length > 1) {
      const bar = el('div', null, 'plotbar');
      bar.append(el('strong', '仿真曲线'));
      const select = el('select');
      select.setAttribute('aria-label', '选择纵轴变量');
      for (const c of r.columns.slice(1)) {
        const o = el('option', c.label + ' [' + c.unit + ']');
        o.value = c.id;
        select.append(o);
      }
      const graph = el('div');
      const show = () => graph.replaceChildren(chart(r, select.value));
      select.onchange = show;
      bar.append(select);
      panel.append(bar, graph);
      show();
    }
    const ver = el('section', null, 'verifications');
    ver.append(el('h4', '数值检验'));
    if (!r.checks.length) ver.append(el('p', '已计算，尚未定义验收条件。'));
    for (const c of r.checks) {
      const line = el('div', null, c.passed ? 'passed' : 'error');
      line.append(
        el('b', c.passed ? '通过' : '未通过'),
        document.createTextNode('  ' + c.label),
        el('small', c.detail),
      );
      ver.append(line);
    }
    panel.append(ver);
    const data = details('查看数值表（前 12 行）');
    const table = el('table');
    const h = el('tr');
    for (const c of r.columns) h.append(el('th', c.id + ' [' + c.unit + ']'));
    table.append(h);
    for (const row of r.rows.slice(0, 12)) {
      const tr = el('tr');
      for (const c of r.columns) tr.append(el('td', nf(row[c.id])));
      table.append(tr);
    }
    data.append(table);
    panel.append(data);
  }
  const edit = button('编辑模型规格', () => {
    const d = dialog('编辑可执行模型');
    const t = el('textarea');
    t.className = 'source-editor';
    t.value = JSON.stringify(m, null, 2);
    const msg = el('p', null, 'error');
    d.append(
      t,
      msg,
      button('验证并应用', () => {
        try {
          const v = JSON.parse(t.value),
            test = evaluate(v);
          if (!test.ok) throw Error(test.errors.join('；'));
          entry.result.model = v;
          entry.overrides = {};
          changed();
          d.close();
          redraw();
        } catch (e) {
          msg.textContent = e.message;
        }
      }),
    );
  });
  panel.append(edit);
}
export function resultView(entry, changed) {
  const r = entry.result,
    box = el('article', null, 'research-result');
  box.append(el('h2', r.title || '研究结果'));
  const prose = el('div', null, 'prose');
  renderText(prose, r.answer);
  box.append(prose);
  if (r.model) renderModel(box, entry, changed);
  if (r.logic) {
    const p = el('section', null, 'model-panel');
    p.append(el('h3', '逻辑推演'));
    try {
      const a = infer(r.logic);
      for (const q of a.queries)
        p.append(
          el(
            'p',
            (q.derived ? '可推出  ' : '当前前提无法推出  ') + q.query,
            q.derived ? 'passed' : 'neutral',
          ),
        );
      const det = details('查看事实、规则与推导依据');
      for (const f of a.facts)
        det.append(
          el(
            'code',
            f.fact +
              (f.rule ? '  ←  规则 ' + f.rule + ' · ' + f.parents.join(' ∧ ') : '  ·  给定事实'),
            'equation',
          ),
        );
      for (const rule of r.logic.rules)
        det.append(el('code', rule.if.join(' ∧ ') + ' ⇒ ' + rule.then, 'equation'));
      p.append(det);
    } catch (e) {
      p.append(el('p', e.message, 'error'));
    }
    box.append(p);
  }
  if (Array.isArray(r.algebra) && r.algebra.length) {
    const a = el('section', null, 'model-panel');
    a.append(el('h3', '多项式恒等检验'));
    for (const test of r.algebra.slice(0, 16)) {
      try {
        const v = identity(test.left, test.right);
        a.append(
          el('p', (v.proved ? '恒等式成立' : '恒等式不成立') + ' · ' + (test.label || '')),
          el('code', test.left + ' = ' + test.right + '  ·  差式 ' + v.residual, 'equation'),
        );
      } catch (e) {
        a.append(el('p', '超出验证范围 · ' + e.message, 'neutral'));
      }
    }
    box.append(a);
  }
  if (r.evidence?.length) {
    const d = details('原文依据 · ' + r.evidence.length);
    for (const e of r.evidence) {
      d.append(
        el('h4', e.file + (e.page ? ' · 第 ' + e.page + ' 页' : '')),
        el('blockquote', e.quote),
        el('p', e.note),
      );
    }
    box.append(d);
  }
  if (entry.approvedPlan?.criteria?.length) {
    const d = details('获批计划的验收记录');
    d.open = true;
    const ran = r.model ? evaluate(r.model, entry.overrides || {}) : null;
    for (const [i, text] of entry.approvedPlan.criteria.entries()) {
      const match = (Array.isArray(r.criteriaMap) ? r.criteriaMap : []).find(
          (x) => x.criterion === i + 1,
        ),
        test = ran?.checks?.[match?.check - 1];
      d.append(
        el(
          'p',
          (test ? (test.passed ? '关联检验通过' : '关联检验未通过') : '待人工核验') + ' · ' + text,
        ),
      );
      if (test) d.append(el('small', test.label + ' · ' + test.detail));
    }
    box.append(d);
  }
  if (r.limits?.length) {
    const d = details('结论边界');
    d.append(list(r.limits));
    box.append(d);
  }
  return box;
}
export function csvData(entry) {
  const r = evaluate(entry.result.model, entry.overrides || {});
  if (!r.ok) throw Error(r.errors.join('；'));
  return [
    r.columns.map((c) => c.id + ' [' + c.unit + ']').join(','),
    ...r.rows.map((row) => r.columns.map((c) => row[c.id]).join(',')),
  ].join('\r\n');
}
export async function exportEntry(entry, ext) {
  const r = entry.result,
    name = (r.title || '研究报告').replace(/[\\/:*?"<>|]/g, '-').slice(0, 54);
  if (['tex', 'pptx', 'print'].includes(ext)) {
    const {paperExport} = await import('./paper-export.js');
    await paperExport(entry, ext);
    return;
  }
  if (ext === 'json') {
    download(
      name + '.json',
      JSON.stringify(
        {format: 'xiangli-research/1', result: r, overrides: entry.overrides || {}},
        null,
        2,
      ),
      'application/json',
    );
    return;
  }
  if (ext === 'csv') {
    download(name + '.csv', '\uFEFF' + csvData(entry), 'text/csv;charset=utf-8');
    return;
  }
  const lib = await import('./notebook.js');
  if (ext === 'html')
    download(
      name + '.html',
      await lib.portableReport(r, entry.overrides),
      'text/html;charset=utf-8',
    );
  if (ext === 'ipynb')
    download(
      name + '.ipynb',
      JSON.stringify(lib.notebook(r, entry.overrides), null, 2),
      'application/x-ipynb+json',
    );
}
