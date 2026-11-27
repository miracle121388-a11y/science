function calibration(anchors, values, mode) {
  const [origin, xRef, yRef] = anchors;
  const [x0, y0, x1, y1] = values;
  if (!origin || !xRef || (mode === 'three' && !yRef)) throw new Error('请在图中点全标定位置。');
  if (!values.every(Number.isFinite) || x0 === x1 || y0 === y1)
    throw new Error('请填写有效刻度，两个 X 刻度和两个 Y 刻度应各不相同。');
  const a = xRef.u - origin.u;
  const b = mode === 'three' ? yRef.u - origin.u : 0;
  const c = mode === 'three' ? xRef.v - origin.v : 0;
  const d = (mode === 'three' ? yRef.v : xRef.v) - origin.v;
  const determinant = a * d - b * c;
  const scale = Math.hypot(a, c) * Math.hypot(b, d);
  if (Math.min(Math.hypot(a, c), Math.hypot(b, d)) < 1 || Math.abs(determinant) < 0.001 * scale)
    throw new Error('标定点过近或几乎共线，请重新选择相距更远的刻度。');
  const xx = ((x1 - x0) * d) / determinant,
    xy = (-(x1 - x0) * b) / determinant;
  const yx = (-(y1 - y0) * c) / determinant,
    yy = ((y1 - y0) * a) / determinant;
  return {
    project({u, v}) {
      return [
        x0 + xx * (u - origin.u) + xy * (v - origin.v),
        y0 + yx * (u - origin.u) + yy * (v - origin.v),
      ];
    },
    pixelError: [Math.abs(xx) + Math.abs(xy), Math.abs(yx) + Math.abs(yy)],
  };
}
function formatNumber(number, digits = 9) {
  return String(Number(number.toPrecision(digits)));
}
function toCSV(points, transform) {
  const rows = points.map((point) =>
    [...transform.project(point), point.u, point.v].map((n) => formatNumber(n, 12)).join(','),
  );
  return ['x,y,pixel_x,pixel_y', ...rows].join('\n') + '\n';
}
function element(tag, className, text) {
  const result = document.createElement(tag);
  if (className) result.className = className;
  if (text !== undefined) result.textContent = text;
  return result;
}
function loadStyles() {
  if (document.querySelector('#digitizer-style')) return;
  const link = element('link');
  link.id = 'digitizer-style';
  link.rel = 'stylesheet';
  link.href = new URL('./digitizer.css', import.meta.url).href;
  document.head.append(link);
}
const labels = {
  two: ['第一组刻度', '第二组刻度'],
  three: ['公共交点 O', '同一 X 轴上的刻度 X', '同一 Y 轴上的刻度 Y'],
};
const markNames = {two: ['A', 'B'], three: ['O', 'X', 'Y']};

/** Digitize a user-supplied local image and return a CSV artifact on confirmation. */
export async function digitize(file) {
  if (!file || typeof file.data !== 'string' || !file.data.startsWith('data:image/'))
    throw new Error('请选择包含图表的图片文件。');
  loadStyles();
  const image = element('img', 'dig-img');
  image.alt = '待取点的原始图表';
  image.draggable = false;
  image.src = file.data;
  try {
    await image.decode();
  } catch {
    throw new Error('这张图片无法解码，请重新导出为 PNG 或 JPEG。');
  }
  const dialog = element('dialog', 'digitizer');
  dialog.setAttribute('aria-label', '从图表提取数据');
  dialog.innerHTML = `
    <div class="dig-header"><div><h2>从图表提取数据</h2><small data-name></small></div><button type="button" data-cancel aria-label="关闭取点工具">关闭</button></div>
    <div class="dig-body">
      <section class="dig-plot">
        <div class="dig-tools"><strong data-hint aria-live="polite"></strong><label>缩放 <select data-zoom><option value="1">适合宽度</option><option value="1.5">150%</option><option value="2">200%</option><option value="3">300%</option></select></label></div>
        <div class="dig-scroll"><div class="dig-stage"><div class="dig-overlay" aria-hidden="true"></div></div></div>
        <details class="dig-precise"><summary>按原图像素输入位置</summary><div><label>横坐标 <input data-px type="number" min="0" step="any"></label><label>纵坐标 <input data-py type="number" min="0" step="any"></label><button type="button" data-place>记录位置</button></div><small data-size></small></details>
      </section>
      <section class="dig-side">
        <h3>坐标标定</h3>
        <select data-method aria-label="标定方法"><option value="three">三点标定 · 斜轴或正交轴</option><option value="two">两点标定 · 水平 X 轴、竖直 Y 轴</option></select>
        <p data-directions></p><div class="dig-anchor-list"></div>
        <div class="dig-fields"></div>
        <p class="dig-warning" role="status"></p>
        <div class="dig-review"><h3>已取数据 <span data-count>0</span></h3><button type="button" data-undo>撤销上一点</button></div>
        <div class="dig-table-wrap"><table><thead><tr><th>点</th><th>X</th><th>Y</th></tr></thead><tbody></tbody></table></div>
        <p data-error></p>
      </section>
    </div>
    <footer class="dig-footer"><span>仅适用于线性二维坐标。请按图中单位解读数据。</span><button type="button" data-finish disabled>生成 CSV</button></footer>`;
  const find = (selector) => dialog.querySelector(selector);
  const stage = find('.dig-stage'),
    overlay = find('.dig-overlay'),
    warning = find('.dig-warning'),
    finish = find('[data-finish]');
  stage.prepend(image);
  find('[data-name]').textContent = file.name || '图表';
  find('[data-size]').textContent =
    `原图 ${image.naturalWidth} × ${image.naturalHeight} 像素，左上角为 (0, 0)。`;
  const points = [];
  let anchors = [],
    selected = 0,
    mode = 'three',
    transform = null,
    output = null;
  const inputs = ['X 起始刻度', 'Y 起始刻度', 'X 参照刻度', 'Y 参照刻度'].map((name, i) => {
    const label = element('label', null, name),
      input = element('input');
    input.type = 'number';
    input.step = 'any';
    input.value = i < 2 ? 0 : 1;
    input.addEventListener('input', render);
    label.append(input);
    find('.dig-fields').append(label);
    return input;
  });
  function marker(point, label, isAnchor) {
    const mark = element('span', 'dig-marker' + (isAnchor ? ' dig-cal' : ''));
    mark.style.left = (point.u / image.naturalWidth) * 100 + '%';
    mark.style.top = (point.v / image.naturalHeight) * 100 + '%';
    mark.append(element('b', null, label));
    overlay.append(mark);
  }
  function render() {
    const names = labels[mode];
    const anchorList = find('.dig-anchor-list');
    anchorList.replaceChildren();
    find('[data-directions]').textContent =
      mode === 'three'
        ? '依次点选两轴公共交点及各轴一个参照刻度，填写真实刻度值。公共交点可取任意已知刻度交点。'
        : '依次点选两个已知刻度交点。两点在 X、Y 两个方向上均须有间距，分别填写两点的刻度。';
    names.forEach((name, i) => {
      const button = element(
        'button',
        selected === i ? 'current' : '',
        name + ' · ' + (anchors[i] ? '已定位' : '待点选'),
      );
      button.type = 'button';
      button.addEventListener('click', () => {
        selected = i;
        render();
      });
      anchorList.append(button);
    });
    overlay.replaceChildren();
    anchors.forEach((point, i) => {
      if (point) marker(point, markNames[mode][i], true);
    });
    points.forEach((point, i) => marker(point, String(i + 1), false));
    const complete = names.every((_, i) => anchors[i]);
    transform = null;
    warning.textContent = '';
    if (complete) {
      try {
        transform = calibration(
          anchors,
          inputs.map((el) => el.valueAsNumber),
          mode,
        );
      } catch (err) {
        warning.textContent = err.message;
      }
    }
    find('[data-hint]').textContent =
      selected !== null
        ? '在图中点选' + names[selected]
        : transform
          ? '在图中点选数据点'
          : '请检查标定位置与刻度';
    const table = find('tbody');
    table.replaceChildren();
    points.forEach((p, i) => {
      const tr = element('tr'),
        xy = transform?.project(p);
      [String(i + 1), xy ? formatNumber(xy[0]) : '—', xy ? formatNumber(xy[1]) : '—'].forEach(
        (value) => tr.append(element('td', null, value)),
      );
      table.append(tr);
    });
    find('[data-count]').textContent = String(points.length);
    find('[data-undo]').disabled = !points.length;
    finish.disabled = !transform || !points.length;
    find('[data-error]').textContent = transform
      ? `每个方向点击偏差 ±1 原图像素，对应 X 最大约 ±${formatNumber(transform.pixelError[0], 3)}、Y 最大约 ±${formatNumber(transform.pixelError[1], 3)}。另有标定和线宽误差。`
      : '取点精度受原图分辨率与线宽影响。请尽量用远距离刻度标定。';
  }
  function place(point) {
    if (selected !== null) {
      anchors[selected] = point;
      const missing = labels[mode].findIndex((_, i) => !anchors[i]);
      selected = missing >= 0 ? missing : null;
    } else if (transform) {
      points.push(point);
    }
    render();
  }
  find('[data-method]').addEventListener('change', (e) => {
    mode = e.target.value;
    anchors = [];
    selected = 0;
    render();
  });
  find('[data-zoom]').addEventListener(
    'change',
    (e) => (stage.style.width = Number(e.target.value) * 100 + '%'),
  );
  stage.addEventListener('click', (event) => {
    const rect = image.getBoundingClientRect();
    const u = ((event.clientX - rect.left) / rect.width) * image.naturalWidth;
    const v = ((event.clientY - rect.top) / rect.height) * image.naturalHeight;
    if (u >= 0 && u <= image.naturalWidth && v >= 0 && v <= image.naturalHeight) place({u, v});
  });
  find('[data-place]').addEventListener('click', () => {
    const u = find('[data-px]').valueAsNumber,
      v = find('[data-py]').valueAsNumber;
    if (
      !Number.isFinite(u) ||
      !Number.isFinite(v) ||
      u < 0 ||
      u > image.naturalWidth ||
      v < 0 ||
      v > image.naturalHeight
    ) {
      warning.textContent = '请输入原图范围内的有效像素位置。';
      return;
    }
    place({u, v});
  });
  find('[data-undo]').addEventListener('click', () => {
    points.pop();
    render();
  });
  finish.addEventListener('click', () => {
    if (!transform || !points.length) return;
    const base = (file.name || '图表').replace(/\.[^.]+$/, '') || '图表';
    output = {name: base + '-取点.csv', text: toCSV(points, transform)};
    dialog.close();
  });
  find('[data-cancel]').addEventListener('click', () => dialog.close());
  render();
  document.body.append(dialog);
  const completed = new Promise((resolve) =>
    dialog.addEventListener(
      'close',
      () => {
        dialog.remove();
        resolve(output);
      },
      {once: true},
    ),
  );
  dialog.showModal();
  return completed;
}
