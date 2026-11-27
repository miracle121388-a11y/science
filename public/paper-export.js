import {evaluate} from './engine.js';
import {infer} from './logic.js';
import {identity} from './algebra.js';
import {download} from './ui.js';

const n = (value) => String(Number(value.toPrecision(8)));
const list = (value) => (Array.isArray(value) ? value : []);
const xml = (value) =>
  String(value ?? '')
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
    .replace(
      /[&<>"']/g,
      (char) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;'})[char],
    );
const quantity = (col) => (col.label || col.id) + ' / ' + (col.unit || '1');

export function researchReport(entry) {
  if (!entry?.result) throw Error('此消息没有可导出的研究结果。');
  const r = entry.result,
    sections = [],
    graphs = [];
  function add(title, lines) {
    const paragraphs = lines
      .flatMap((line) => String(line ?? '').split(/\r?\n/))
      .filter((s) => s.trim());
    if (paragraphs.length) sections.push({title, paragraphs});
  }
  add('研究问题', [entry.prompt]);
  add('研究说明', [r.answer]);
  const model = r.model;
  if (model) {
    add('适用假设', list(model.assumptions));
    const run = evaluate(model, entry.overrides || {});
    if (!run.ok) {
      add(
        '待验证参数',
        list(model.parameters)
          .filter((p) => p && typeof p === 'object')
          .map((p) => {
            const actual = entry.overrides?.[p.id] ?? p.value;
            return (p.label || p.id) + ' (' + p.id + ') = ' + String(actual) + ' ' + (p.unit || '');
          }),
      );
      add('计算错误', run.errors);
    } else {
      const axis = run.columns[0],
        first = run.rows[0],
        last = run.rows.at(-1);
      add('参数与采样', [
        ...list(model.parameters).map(
          (p) => (p.label || p.id) + ' (' + p.id + ') = ' + n(run.parameters[p.id]) + ' ' + p.unit,
        ),
        quantity(axis) +
          '，从 ' +
          n(first[axis.id]) +
          ' 到 ' +
          n(last[axis.id]) +
          '，共 ' +
          run.rows.length +
          ' 个采样点。',
      ]);
      add('方程与初始条件', [
        ...list(model.states).map(
          (s) =>
            'd' +
            s.id +
            '/d' +
            axis.id +
            ' = ' +
            s.derivative +
            '，初值 ' +
            s.initial +
            ' [' +
            s.unit +
            ']',
        ),
        ...list(model.outputs).map((o) => o.id + ' = ' + o.expression + ' [' + o.unit + ']'),
      ]);
      add(
        '数值结果',
        run.columns.slice(1).map((col) => {
          const values = run.rows.map((row) => row[col.id]);
          const lo = Math.min(...values),
            hi = Math.max(...values);
          graphs.push({
            x: quantity(axis),
            y: quantity(col),
            points: run.rows.map((row) => [row[axis.id], row[col.id]]),
          });
          return (
            quantity(col) +
            '　初值 ' +
            n(first[col.id]) +
            '，终值 ' +
            n(last[col.id]) +
            '，区间 [' +
            n(lo) +
            ', ' +
            n(hi) +
            ']。'
          );
        }),
      );
      add(
        '数值验收',
        run.checks.length
          ? run.checks.map((c, i) => {
              const criterion = model.checks[i],
                op = criterion.op || '==';
              const where =
                criterion.at === 'point'
                  ? '指定采样点 ' + axis.id + '=' + criterion.x + ' ' + axis.unit
                  : {first: '起点', last: '终点', all: '全部采样点'}[criterion.at || 'all'];
              const tolerance =
                op === '<' || op === '>'
                  ? '严格比较'
                  : '绝对容差 ' +
                    (criterion.atol ?? 1e-9) +
                    '，相对容差 ' +
                    (criterion.rtol ?? 1e-6);
              return (
                (c.passed ? '通过' : '未通过') +
                ' · ' +
                c.label +
                '。' +
                criterion.left +
                ' ' +
                op +
                ' ' +
                criterion.right +
                '（' +
                where +
                '，' +
                tolerance +
                '）。' +
                c.detail
              );
            })
          : ['此模型尚未定义数值验收条件。'],
      );
    }
  }
  if (r.logic) {
    try {
      const out = infer(r.logic);
      add('逻辑前提与规则', [
        ...list(r.logic.facts),
        ...list(r.logic.rules).map(
          (rule, i) => '规则 ' + (i + 1) + '　' + list(rule.if).join(' ∧ ') + ' ⇒ ' + rule.then,
        ),
      ]);
      add(
        '逻辑查询',
        out.queries.map(
          (q) => q.query + '　' + (q.derived ? '可由当前前提推出' : '当前前提无法推出'),
        ),
      );
      add(
        '推导依据',
        out.facts
          .filter((f) => f.rule)
          .map((f) => f.fact + '　← 规则 ' + f.rule + '，前提 ' + f.parents.join(' ∧ ')),
      );
    } catch (error) {
      add('逻辑计算错误', [error.message]);
    }
  }
  add(
    '多项式恒等检验',
    list(r.algebra).map((a) => {
      try {
        const result = identity(a.left, a.right);
        return (
          (result.proved ? '恒等式成立' : '恒等式不成立') +
          ' · ' +
          (a.label || '') +
          '　' +
          a.left +
          ' = ' +
          a.right +
          '，差式 ' +
          result.residual
        );
      } catch (error) {
        return (a.label || '恒等式') + ' · ' + error.message;
      }
    }),
  );
  add('结论边界', list(r.limits));
  const evidence = list(r.evidence);
  add('来源与原文依据', [
    entry.provider ? '结果来源 · ' + entry.provider : '',
    ...evidence.map((e) =>
      [e.file, e.quote ? '“' + e.quote + '”' : '', e.note].filter(Boolean).join('　'),
    ),
    ...(!evidence.length ? ['本次结果未附原文引句。'] : []),
  ]);
  return {title: String(r.title || '科学研究报告'), sections, graphs};
}

function plotBounds(graph) {
  const xs = graph.points.map((p) => p[0]),
    ys = graph.points.map((p) => p[1]);
  let y0 = Math.min(...ys),
    y1 = Math.max(...ys);
  if (y0 === y1) {
    const pad = Math.abs(y0) * 0.05 || 1;
    y0 -= pad;
    y1 += pad;
  }
  return {x0: xs[0], x1: xs.at(-1), y0, y1};
}
// Subtract a displayed reference when a large baseline would make adjacent ticks identical.
function displayAxis(label, min, max) {
  const span = max - min;
  const offset = Math.abs(min) > 1e4 * span ? min : 0;
  return {
    label: offset ? label + '（减去基准 ' + String(offset) + '）' : label,
    offset,
    tick(value) {
      const shifted = value - offset;
      return Math.abs(shifted) < span * 1e-5 ? '0' : String(Number(shifted.toPrecision(5)));
    },
  };
}
function plotSVG(graph) {
  const w = 720,
    h = 290,
    l = 103,
    r = 690,
    t = 24,
    b = 228;
  const {x0, x1, y0, y1} = plotBounds(graph);
  const xaxis = displayAxis(graph.x, x0, x1),
    yaxis = displayAxis(graph.y, y0, y1);
  const px = (x) => l + ((x - x0) / (x1 - x0)) * (r - l),
    py = (y) => b - ((y - y0) / (y1 - y0)) * (b - t);
  const ticks = [];
  for (let i = 0; i <= 4; i++) {
    const v = y0 + ((y1 - y0) * i) / 4,
      x = x0 + ((x1 - x0) * i) / 4;
    ticks.push(
      `<line x1="${l}" x2="${r}" y1="${py(v)}" y2="${py(v)}" stroke="#dbe2da"/><text x="${l - 8}" y="${py(v) + 4}" text-anchor="end">${yaxis.tick(v)}</text><text x="${px(x)}" y="${b + 20}" text-anchor="middle">${xaxis.tick(x)}</text>`,
    );
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="${xml(graph.y)}"><g font-size="13" font-family="sans-serif" fill="#465044"><text x="${l}" y="15">${xml(yaxis.label)}</text>${ticks.join('')}<text x="${(l + r) / 2}" y="276" text-anchor="middle">${xml(xaxis.label)}</text></g><polyline points="${graph.points.map(([x, y]) => px(x).toFixed(2) + ',' + py(y).toFixed(2)).join(' ')}" fill="none" stroke="#20603d" stroke-width="2.3"/></svg>`;
}
export function printable(report) {
  const sections = report.sections
    .map(
      (s) =>
        '<section><h2>' +
        xml(s.title) +
        '</h2>' +
        s.paragraphs.map((p) => '<p>' + xml(p) + '</p>').join('') +
        '</section>',
    )
    .join('');
  const charts = report.graphs
    .map((g) => '<figure><figcaption>' + xml(g.y) + '</figcaption>' + plotSVG(g) + '</figure>')
    .join('');
  return (
    '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><title>' +
    xml(report.title) +
    '</title><style>@page{size:A4;margin:19mm 18mm}*{box-sizing:border-box}body{max-width:180mm;margin:18mm auto;font:11pt/1.72 "PingFang SC","Microsoft YaHei",sans-serif;color:#202b22;overflow-wrap:anywhere}h1{font-size:23pt;line-height:1.3}h2,figcaption{font-weight:650;color:#1e5536}h2{font-size:14pt;margin:1.4em 0 .35em;border-bottom:1px solid #d4ded3;padding-bottom:.15em;break-after:avoid}p{margin:.35em 0;white-space:pre-wrap;widows:2;orphans:2}figure{margin:12mm 0 0;break-inside:avoid}svg{width:100%;height:auto}figcaption{font-size:13pt}@media print{body{margin:0;max-width:none}h1{break-after:avoid}}</style></head><body><h1>' +
    xml(report.title) +
    '</h1>' +
    sections +
    charts +
    '</body></html>'
  );
}

const texMap = {
  '\\': '\\textbackslash{}',
  '{': '\\{',
  '}': '\\}',
  '#': '\\#',
  $: '\\$',
  '%': '\\%',
  '&': '\\&',
  _: '\\_',
  '~': '\\textasciitilde{}',
  '^': '\\textasciicircum{}',
  θ: '\\ensuremath{\\theta}',
  π: '\\ensuremath{\\pi}',
  ω: '\\ensuremath{\\omega}',
  μ: '\\ensuremath{\\mu}',
  λ: '\\ensuremath{\\lambda}',
  Δ: '\\ensuremath{\\Delta}',
  α: '\\ensuremath{\\alpha}',
  β: '\\ensuremath{\\beta}',
  γ: '\\ensuremath{\\gamma}',
  σ: '\\ensuremath{\\sigma}',
  Ω: '\\ensuremath{\\Omega}',
  '∧': '\\ensuremath{\\land}',
  '⇒': '\\ensuremath{\\Rightarrow}',
  '←': '\\ensuremath{\\leftarrow}',
  '→': '\\ensuremath{\\rightarrow}',
  '≈': '\\ensuremath{\\approx}',
  '≤': '\\ensuremath{\\le}',
  '≥': '\\ensuremath{\\ge}',
  '±': '\\ensuremath{\\pm}',
  '×': '\\ensuremath{\\times}',
  '∑': '\\ensuremath{\\sum}',
  '∂': '\\ensuremath{\\partial}',
  '∞': '\\ensuremath{\\infty}',
  '−': '\\ensuremath{-}',
  '₀': '\\ensuremath{{}_{0}}',
  '²': '\\ensuremath{{}^{2}}',
  '³': '\\ensuremath{{}^{3}}',
};
function tex(value) {
  let streak = 0;
  return Array.from(String(value), (char) => {
    streak = /[A-Za-z0-9]/.test(char) ? streak + 1 : 0;
    return (streak > 1 && streak % 16 === 0 ? '\\allowbreak{}' : '') + (texMap[char] ?? char);
  }).join('');
}
export function latex(report) {
  const sections = report.sections
    .map(
      (s) =>
        '\\section*{' + tex(s.title) + '}\n' + s.paragraphs.map((p) => tex(p) + '\\par').join('\n'),
    )
    .join('\n\n');
  const graphs = report.graphs.map((g) => {
    const {x0, x1, y0, y1} = plotBounds(g);
    const xaxis = displayAxis(g.x, x0, x1),
      yaxis = displayAxis(g.y, y0, y1);
    const points = g.points
      .map(([x, y]) => '(' + String(x - xaxis.offset) + ',' + String(y - yaxis.offset) + ')')
      .join('\n');
    return (
      '\\subsection*{' +
      tex(g.y) +
      '}\n\\begin{center}\n\\begin{tikzpicture}\n\\begin{axis}[width=.94\\linewidth,height=6cm,grid=major,xlabel={' +
      tex(xaxis.label) +
      '},ylabel={' +
      tex(yaxis.label) +
      '}]\n\\addplot[mark=none,thick,color=teal] coordinates {\n' +
      points +
      '\n};\n\\end{axis}\n\\end{tikzpicture}\n\\end{center}'
    );
  });
  return (
    '% !TeX program = xelatex\n% UTF-8. Compile with XeLaTeX and the ctex and pgfplots packages.\n\\documentclass[11pt,UTF8]{ctexart}\n\\usepackage[a4paper,margin=22mm]{geometry}\n\\usepackage{amsmath,pgfplots}\n\\pgfplotsset{compat=1.17}\n\\setlength{\\parindent}{0pt}\n\\setlength{\\parskip}{.5em}\n\\setlength{\\emergencystretch}{3em}\n\\begin{document}\n{\\LARGE\\bfseries ' +
    tex(report.title) +
    '\\par}\n' +
    sections +
    '\n' +
    (graphs.length ? '\\section*{采样曲线}\n' + graphs.join('\n') : '') +
    '\n\\end{document}\n'
  );
}

const pNS = 'http://schemas.openxmlformats.org/presentationml/2006/main';
const aNS = 'http://schemas.openxmlformats.org/drawingml/2006/main';
const rNS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const pkgNS = 'http://schemas.openxmlformats.org/package/2006/relationships';
const head = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const namespaces = ' xmlns:p="' + pNS + '" xmlns:a="' + aNS + '" xmlns:r="' + rNS + '"';
const group =
  '<p:nvGrpSpPr><p:cNvPr id="1" name="Group"/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>';
const colors =
  'accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" bg1="lt1" bg2="lt2" tx1="dk1" tx2="dk2" hlink="hlink" folHlink="folHlink"';
const units = (p) => Math.round(p * 12700);
function position(x, y, w, h) {
  return (
    '<a:xfrm><a:off x="' +
    units(x) +
    '" y="' +
    units(y) +
    '"/><a:ext cx="' +
    units(w) +
    '" cy="' +
    units(h) +
    '"/></a:xfrm>'
  );
}
function prop(id, name) {
  return (
    '<p:nvSpPr><p:cNvPr id="' + id + '" name="' + xml(name) + '"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr>'
  );
}
function textbox(id, text, x, y, w, h, size = 19, options = {}) {
  const paragraphs = String(text)
    .split('\n')
    .map(
      (line) =>
        '<a:p><a:pPr algn="' +
        (options.align || 'l') +
        '"/><a:r><a:rPr lang="zh-CN" sz="' +
        Math.round(size * 100) +
        '" b="' +
        (options.bold ? '1' : '0') +
        '"><a:solidFill><a:srgbClr val="' +
        (options.color || '26342B') +
        '"/></a:solidFill><a:latin typeface="Arial"/><a:ea typeface="Microsoft YaHei"/></a:rPr><a:t xml:space="preserve">' +
        xml(line) +
        '</a:t></a:r><a:endParaRPr lang="zh-CN" sz="' +
        Math.round(size * 100) +
        '"/></a:p>',
    )
    .join('');
  return (
    '<p:sp>' +
    prop(id, '文本 ' + id) +
    '<p:spPr>' +
    position(x, y, w, h) +
    '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/></p:spPr><p:txBody><a:bodyPr wrap="none" lIns="0" tIns="0" rIns="0" bIns="0"/><a:lstStyle/>' +
    paragraphs +
    '</p:txBody></p:sp>'
  );
}
function pathShape(id, name, points, x, y, w, h, color, width) {
  const nodes = points
    .map(
      ([px, py], i) =>
        '<a:' +
        (i ? 'lnTo' : 'moveTo') +
        '><a:pt x="' +
        Math.round(px) +
        '" y="' +
        Math.round(py) +
        '"/></a:' +
        (i ? 'lnTo' : 'moveTo') +
        '>',
    )
    .join('');
  return (
    '<p:sp>' +
    prop(id, name) +
    '<p:spPr>' +
    position(x, y, w, h) +
    '<a:custGeom><a:avLst/><a:gdLst/><a:ahLst/><a:cxnLst/><a:rect l="l" t="t" r="r" b="b"/><a:pathLst><a:path w="10000" h="10000" fill="none">' +
    nodes +
    '</a:path></a:pathLst></a:custGeom><a:noFill/><a:ln w="' +
    units(width) +
    '"><a:solidFill><a:srgbClr val="' +
    color +
    '"/></a:solidFill></a:ln></p:spPr></p:sp>'
  );
}
function wrapText(text, limit) {
  const lines = [];
  let line = '',
    width = 0;
  for (const char of String(text)) {
    const measure = /[\u0000-\u02ff]/u.test(char) ? (/[MW@%]/u.test(char) ? 1.6 : 1.05) : 2;
    if (width + measure > limit && line) {
      lines.push(line);
      line = '';
      width = 0;
    }
    line += char;
    width += measure;
  }
  if (line) lines.push(line);
  return lines;
}
function slideXML(shapes) {
  return (
    head +
    '<p:sld' +
    namespaces +
    '><p:cSld><p:bg><p:bgPr><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill><a:effectLst/></p:bgPr></p:bg><p:spTree>' +
    group +
    shapes.join('') +
    '</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>'
  );
}
function slideContent(report) {
  const slides = [];
  // Explicit widths and row positions avoid presentation-viewer-specific text flow.
  const titleLines = wrapText(report.title, 47);
  for (let i = 0; i < titleLines.length; i += 6) {
    const lines = titleLines.slice(i, i + 6),
      shapes = [textbox(2, '象理  /  科学研究报告', 48, 45, 840, 22, 16, {color: '267046'})];
    lines.forEach((line, j) =>
      shapes.push(textbox(j + 3, line, 48, 130 + j * 50, 865, 49, 34, {bold: true})),
    );
    slides.push(slideXML(shapes));
  }
  for (const section of report.sections) {
    const rows = section.paragraphs.flatMap((text) => wrapText(text, 84));
    for (let offset = 0; offset < rows.length; offset += 11) {
      const shapes = [
        textbox(2, section.title + (offset ? '（续）' : ''), 48, 42, 850, 49, 29, {
          bold: true,
          color: '185236',
        }),
      ];
      rows
        .slice(offset, offset + 11)
        .forEach((line, j) => shapes.push(textbox(j + 3, line, 50, 116 + j * 33, 866, 30, 19)));
      slides.push(slideXML(shapes));
    }
  }
  for (const graph of report.graphs) {
    const shapes = [],
      {x0, x1, y0, y1} = plotBounds(graph);
    const xaxis = displayAxis(graph.x, x0, x1),
      yaxis = displayAxis(graph.y, y0, y1);
    let id = 2;
    shapes.push(textbox(id++, '采样曲线', 48, 38, 850, 46, 29, {bold: true, color: '185236'}));
    // Reserve a full line for the label and include the complete label in the results section.
    shapes.push(textbox(id++, wrapText(yaxis.label, 87)[0], 50, 92, 865, 27, 17, {bold: true}));
    const left = 141,
      top = 147,
      width = 716,
      height = 270;
    for (let i = 0; i <= 4; i++) {
      const fraction = i / 4,
        yy = top + height * (1 - fraction);
      shapes.push(
        pathShape(
          id++,
          '网格线',
          [
            [0, 0],
            [10000, 0],
          ],
          left,
          yy,
          width,
          0.1,
          'D5DED6',
          0.65,
        ),
      );
      shapes.push(
        textbox(id++, yaxis.tick(y0 + (y1 - y0) * fraction), 18, yy - 9, 113, 20, 13, {align: 'r'}),
      );
      shapes.push(
        textbox(
          id++,
          xaxis.tick(x0 + (x1 - x0) * fraction),
          left + width * fraction - 55,
          top + height + 10,
          110,
          22,
          13,
          {align: 'ctr'},
        ),
      );
    }
    shapes.push(
      pathShape(
        id++,
        '计算曲线',
        graph.points.map(([x, y]) => [
          (10000 * (x - x0)) / (x1 - x0),
          10000 * (1 - (y - y0) / (y1 - y0)),
        ]),
        left,
        top,
        width,
        height,
        '267046',
        2,
      ),
    );
    shapes.push(textbox(id, wrapText(xaxis.label, 87)[0], 50, 472, 862, 26, 16, {align: 'ctr'}));
    slides.push(slideXML(shapes));
  }
  return slides;
}
function relationships(rows) {
  return (
    head +
    '<Relationships xmlns="' +
    pkgNS +
    '">' +
    rows
      .map(
        ([id, type, target]) =>
          '<Relationship Id="' + id + '" Type="' + rNS + '/' + type + '" Target="' + target + '"/>',
      )
      .join('') +
    '</Relationships>'
  );
}
function themeXML() {
  const palette = {
    dk1: '17231B',
    lt1: 'FFFFFF',
    dk2: '32473A',
    lt2: 'F0F5ED',
    accent1: '267046',
    accent2: '738C63',
    accent3: '4777A3',
    accent4: 'C08238',
    accent5: '855B78',
    accent6: '659999',
    hlink: '1D638D',
    folHlink: '764479',
  };
  const scheme = Object.entries(palette)
    .map(([key, value]) => '<a:' + key + '><a:srgbClr val="' + value + '"/></a:' + key + '>')
    .join('');
  const fonts =
    '<a:latin typeface="Arial"/><a:ea typeface="Microsoft YaHei"/><a:cs typeface="Arial"/>';
  const fill = '<a:solidFill><a:schemeClr val="phClr"/></a:solidFill>';
  const line = '<a:ln w="12700">' + fill + '<a:prstDash val="solid"/></a:ln>';
  const effect = '<a:effectStyle><a:effectLst/></a:effectStyle>';
  return (
    head +
    '<a:theme xmlns:a="' +
    aNS +
    '" name="象理"><a:themeElements><a:clrScheme name="象理">' +
    scheme +
    '</a:clrScheme><a:fontScheme name="研究报告"><a:majorFont>' +
    fonts +
    '</a:majorFont><a:minorFont>' +
    fonts +
    '</a:minorFont></a:fontScheme><a:fmtScheme name="研究报告"><a:fillStyleLst>' +
    fill.repeat(3) +
    '</a:fillStyleLst><a:lnStyleLst>' +
    line.repeat(3) +
    '</a:lnStyleLst><a:effectStyleLst>' +
    effect.repeat(3) +
    '</a:effectStyleLst><a:bgFillStyleLst>' +
    fill.repeat(3) +
    '</a:bgFillStyleLst></a:fmtScheme></a:themeElements></a:theme>'
  );
}
export function presentation(report, zipSync) {
  const slides = slideContent(report),
    files = {};
  const encoder = new TextEncoder();
  function put(path, text) {
    files[path] = encoder.encode(text);
  }
  const parts = [
    ['/ppt/presentation.xml', 'presentation.main'],
    ['/ppt/slideMasters/slideMaster1.xml', 'slideMaster'],
    ['/ppt/slideLayouts/slideLayout1.xml', 'slideLayout'],
    ...slides.map((_, i) => ['/ppt/slides/slide' + (i + 1) + '.xml', 'slide']),
  ];
  put(
    '[Content_Types].xml',
    head +
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>' +
      parts
        .map(
          ([path, kind]) =>
            '<Override PartName="' +
            path +
            '" ContentType="application/vnd.openxmlformats-officedocument.presentationml.' +
            kind +
            '+xml"/>',
        )
        .join('') +
      '</Types>',
  );
  put('_rels/.rels', relationships([['rId1', 'officeDocument', 'ppt/presentation.xml']]));
  put('ppt/theme/theme1.xml', themeXML());
  put(
    'ppt/slideMasters/slideMaster1.xml',
    head +
      '<p:sldMaster' +
      namespaces +
      '><p:cSld><p:spTree>' +
      group +
      '</p:spTree></p:cSld><p:clrMap ' +
      colors +
      '/><p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst><p:txStyles><p:titleStyle/><p:bodyStyle/><p:otherStyle/></p:txStyles></p:sldMaster>',
  );
  put(
    'ppt/slideLayouts/slideLayout1.xml',
    head +
      '<p:sldLayout' +
      namespaces +
      ' type="blank" preserve="1"><p:cSld name="Blank"><p:spTree>' +
      group +
      '</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>',
  );
  put(
    'ppt/slideMasters/_rels/slideMaster1.xml.rels',
    relationships([
      ['rId1', 'slideLayout', '../slideLayouts/slideLayout1.xml'],
      ['rId2', 'theme', '../theme/theme1.xml'],
    ]),
  );
  put(
    'ppt/slideLayouts/_rels/slideLayout1.xml.rels',
    relationships([['rId1', 'slideMaster', '../slideMasters/slideMaster1.xml']]),
  );
  put(
    'ppt/presentation.xml',
    head +
      '<p:presentation' +
      namespaces +
      '><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst><p:sldIdLst>' +
      slides.map((_, i) => '<p:sldId id="' + (256 + i) + '" r:id="rId' + (2 + i) + '"/>').join('') +
      '</p:sldIdLst><p:sldSz cx="12192000" cy="6858000"/><p:notesSz cx="6858000" cy="9144000"/></p:presentation>',
  );
  put(
    'ppt/_rels/presentation.xml.rels',
    relationships([
      ['rId1', 'slideMaster', 'slideMasters/slideMaster1.xml'],
      ...slides.map((_, i) => ['rId' + (i + 2), 'slide', 'slides/slide' + (i + 1) + '.xml']),
    ]),
  );
  for (const [index, slide] of slides.entries()) {
    put('ppt/slides/slide' + (index + 1) + '.xml', slide);
    put(
      'ppt/slides/_rels/slide' + (index + 1) + '.xml.rels',
      relationships([['rId1', 'slideLayout', '../slideLayouts/slideLayout1.xml']]),
    );
  }
  return zipSync(files, {level: 6});
}

export async function paperExport(entry, format) {
  const report = researchReport(entry);
  const name = report.title.replace(/[\\/:*?"<>|]/g, '-').slice(0, 60) || '研究报告';
  if (format === 'tex') {
    download(name + '.tex', latex(report), 'application/x-tex;charset=utf-8');
    return;
  }
  if (format === 'pptx') {
    const {zipSync} = await import('./rich.js');
    download(
      name + '.pptx',
      presentation(report, zipSync),
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    );
    return;
  }
  if (format === 'print') {
    const html = printable(report);
    const frame = document.createElement('iframe');
    frame.title = '研究报告打印视图';
    frame.style.cssText =
      'position:fixed;right:0;bottom:0;width:1px;height:1px;border:0;opacity:0;pointer-events:none';
    return new Promise((resolve, reject) => {
      frame.onload = async () => {
        const page = frame.contentWindow;
        try {
          await page.document.fonts.ready;
          page.addEventListener('afterprint', () => setTimeout(() => frame.remove(), 250), {
            once: true,
          });
          page.focus();
          page.print();
          resolve();
        } catch (error) {
          frame.remove();
          reject(error);
        }
      };
      frame.srcdoc = html;
      document.body.append(frame);
    });
  }
  throw Error('未知的报告格式。');
}
