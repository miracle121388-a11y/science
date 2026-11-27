export const el = (tag, txt, cls) => {
  const e = document.createElement(tag);
  if (txt !== undefined && txt !== null) e.textContent = String(txt);
  if (cls) e.className = cls;
  return e;
};
export function button(label, fn, cls = 'tool-btn') {
  const b = el('button', label, cls);
  b.type = 'button';
  b.onclick = fn;
  return b;
}
export function details(label) {
  const d = el('details', null, 'details'),
    s = el('summary', label);
  d.append(s);
  return d;
}
export function dialog(title) {
  const d = el('dialog', null, 'work-dialog');
  const header = el('div', null, 'modal-head');
  const close = button('关闭', () => d.close());
  header.append(el('h2', title), close);
  d.append(header);
  document.body.append(d);
  d.addEventListener('close', () => d.remove(), {once: true});
  d.showModal();
  return d;
}
export function notify(message) {
  let n = document.querySelector('.notice');
  if (!n) {
    n = el('div', null, 'notice');
    n.setAttribute('role', 'status');
    document.body.append(n);
  }
  n.textContent = message;
  clearTimeout(n.timer);
  n.timer = setTimeout(() => n.remove(), 6500);
}
export function download(name, value, type = 'text/plain;charset=utf-8') {
  const blob = value instanceof Blob ? value : new Blob([value], {type}),
    u = URL.createObjectURL(blob),
    a = el('a');
  a.download = name;
  a.href = u;
  a.click();
  setTimeout(() => URL.revokeObjectURL(u), 12000);
}
export const nf = (n) => (typeof n === 'number' ? Number(n.toPrecision(7)).toString() : String(n));
export function chart(run, id) {
  const x = run.columns[0],
    y = run.columns.find((c) => c.id === id) || run.columns[1];
  const wrap = el('figure', null, 'graph');
  if (!y || !run.rows.length) return wrap;
  const rows = run.rows;
  let ymin = Math.min(...rows.map((r) => r[y.id])),
    ymax = Math.max(...rows.map((r) => r[y.id]));
  if (ymin === ymax) {
    const p = Math.abs(ymin) * 0.05 || 1;
    ymin -= p;
    ymax += p;
  }
  const svgNS = 'http://www.w3.org/2000/svg',
    svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('viewBox', '0 0 620 214');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', x.label + ' 对 ' + y.label + ' 的曲线');
  function draw(tag, attrs, txt) {
    const a = document.createElementNS(svgNS, tag);
    for (const [k, v] of Object.entries(attrs)) a.setAttribute(k, v);
    if (txt) a.textContent = txt;
    svg.append(a);
  }
  const px = (v) => 78 + ((v - rows[0][x.id]) / (rows.at(-1)[x.id] - rows[0][x.id] || 1)) * 512,
    py = (v) => 170 - ((v - ymin) / (ymax - ymin)) * 140;
  for (let i = 0; i < 5; i++) {
    let yy = 30 + i * 35;
    draw('line', {x1: 78, x2: 590, y1: yy, y2: yy, stroke: '#dfe6dc'});
    draw(
      'text',
      {x: 72, y: yy + 5, 'text-anchor': 'end'},
      Number((ymax - ((ymax - ymin) * i) / 4).toPrecision(4)).toString(),
    );
  }
  for (let i = 0; i < 5; i++) {
    let v = rows[0][x.id] + ((rows.at(-1)[x.id] - rows[0][x.id]) * i) / 4;
    draw('text', {x: px(v), y: 193, 'text-anchor': 'middle'}, Number(v.toPrecision(4)).toString());
  }
  draw('polyline', {
    points: rows.map((r) => px(r[x.id]).toFixed(2) + ',' + py(r[y.id]).toFixed(2)).join(' '),
    fill: 'none',
    stroke: '#267347',
    'stroke-width': 2.4,
  });
  wrap.append(
    svg,
    el('figcaption', x.label + ' (' + x.unit + ')  ·  ' + y.label + ' (' + y.unit + ')'),
  );
  return wrap;
}
