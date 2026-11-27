import {distribution, coreFiles, packages} from './lab-manifest.js';
import {labWorker} from './lab-worker.js';

const example =
  'import sympy as sp\n\nx = sp.symbols("x", real=True)\nf = sp.sin(x) * sp.exp(-x)\nprint(sp.diff(f, x).simplify())';
const publicRoots = ['sympy', 'numpy', 'scipy', 'matplotlib'];
function dependencies(code) {
  const roots = publicRoots.filter((name) => new RegExp('\\b' + name + '\\b').test(code));
  if (/\b(pylab|mpl_toolkits)\b/.test(code) && !roots.includes('matplotlib'))
    roots.push('matplotlib');
  const manifest = new Map(Object.entries(coreFiles));
  function add(name) {
    const p = packages[name];
    if (manifest.has(p.file)) return;
    manifest.set(p.file, p.sha256);
    p.depends.forEach(add);
  }
  roots.forEach(add);
  return {roots, manifest};
}

async function getAsset(name, expected, signal, mirrorUsed) {
  let failure;
  for (const url of [distribution + name, '/api/lab-runtime/' + name]) {
    try {
      const response = await fetch(url, {
        credentials: url.startsWith('/') ? 'same-origin' : 'omit',
        redirect: 'error',
        signal: AbortSignal.any([signal, AbortSignal.timeout(45000)]),
      });
      if (!response.ok) throw Error('HTTP ' + response.status);
      const bytes = await response.arrayBuffer();
      const hash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), (b) =>
        b.toString(16).padStart(2, '0'),
      ).join('');
      if (hash !== expected) throw Error('SHA-256 校验未通过');
      if (url.startsWith('/')) mirrorUsed();
      return bytes;
    } catch (error) {
      if (signal.aborted) throw error;
      failure = error.message;
    }
  }
  throw Error('无法下载 ' + name + '（' + failure + '）。请检查网络或站点的运行库代理。');
}

function relay() {
  // This dedicated frame has no origin privileges and no network permissions.
  self.addEventListener(
    'message',
    (event) => {
      if (event.source !== parent || !event.ports[0]) return;
      const port = event.ports[0],
        data = event.data,
        blob = URL.createObjectURL(new Blob([data.worker], {type: 'text/javascript'}));
      let runner;
      try {
        runner = new Worker(blob);
        runner.onmessage = (e) => port.postMessage(e.data);
        runner.onerror = (e) =>
          port.postMessage({type: 'error', text: e.message || 'Python Worker 无法启动'});
        port.onmessage = () => {
          runner.terminate();
          URL.revokeObjectURL(blob);
          port.close();
        };
        const buffers = data.files.map((item) => item[1]);
        runner.postMessage({code: data.code, roots: data.roots, files: data.files}, buffers);
      } catch (e) {
        port.postMessage({type: 'error', text: e.message});
      }
    },
    {once: true},
  );
}
const isolatedDocument =
  "<!doctype html><meta charset=\"utf-8\"><meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; connect-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' blob:; worker-src blob:; object-src 'none'; form-action 'none'; base-uri 'none'\"><script>(" +
  relay.toString() +
  ')();<\/script>';

export function openPythonLab({title = '科学 Python 笔记本', code = example} = {}) {
  if (!document.getElementById('xl-lab-styles')) {
    const style = document.createElement('link');
    style.id = 'xl-lab-styles';
    style.rel = 'stylesheet';
    style.href = '/lab-ui.css';
    document.head.append(style);
  }
  const prev = document.querySelector('dialog.xl-lab');
  if (prev) prev.close();
  function add(tag, parent, text) {
    const el = document.createElement(tag);
    if (text !== undefined) el.textContent = text;
    parent.append(el);
    return el;
  }
  const dialog = add('dialog', document.body);
  dialog.className = 'xl-lab';
  dialog.setAttribute('aria-label', 'Python 笔记本');
  const header = add('header', dialog);
  add('h2', header, String(title || '科学 Python 笔记本'));
  const close = add('button', header, '关闭');
  close.type = 'button';
  close.onclick = () => dialog.close();
  const body = add('section', dialog);
  add('p', body, '审阅并编辑代码，然后点击运行。每次运行使用新的浏览器 Python 环境。');
  const details = add('details', body);
  add('summary', details, '运行环境与首次下载');
  add(
    'p',
    details,
    'Pyodide 0.27.7 · Python 3.12。首次使用会下载约 14 MB 运行时和代码所需的科学包。来源为 ' +
      distribution +
      '。直连失败时由本站 /api/lab-runtime/ 转发同版本文件，每个文件都校验 SHA-256。',
  );
  add(
    'p',
    details,
    '支持 SymPy、NumPy、SciPy、Matplotlib 和各自依赖。程序只获得当前代码及已加载的软件包。标准输出和前六幅 Matplotlib 图会出现在下方。',
  );
  const label = add('label', body, 'Python 代码');
  const edit = add('textarea', body);
  edit.id = 'xl-lab-editor';
  edit.value = String(code ?? example);
  edit.spellcheck = false;
  edit.rows = 11;
  label.htmlFor = edit.id;
  const actions = add('div', body);
  actions.className = 'xl-actions';
  const run = add('button', actions, '运行代码');
  run.className = 'primary';
  const stop = add('button', actions, '终止');
  stop.disabled = true;
  const save = add('button', actions, '下载 .py');
  function download(url, name) {
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
  }
  save.onclick = () => {
    const url = URL.createObjectURL(new Blob([edit.value], {type: 'text/x-python;charset=utf-8'}));
    download(url, 'experiment.py');
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const status = add('output', body, '待运行');
  status.setAttribute('aria-live', 'polite');
  const log = add('pre', body);
  log.setAttribute('aria-label', 'Python 文本输出');
  const images = add('div', body);
  let active = null;
  function dispose() {
    if (!active) return;
    active.abort.abort();
    active.port?.postMessage('stop');
    active.port?.close();
    active.frame?.remove();
    active = null;
    stop.disabled = true;
    run.disabled = false;
  }
  function appendLog(s) {
    if (log.textContent.length < 170000)
      log.append(document.createTextNode(String(s).slice(0, 16000) + '\n'));
  }
  stop.onclick = () => {
    dispose();
    status.textContent = '已终止，临时 Python 环境已释放';
  };
  dialog.addEventListener(
    'close',
    () => {
      dispose();
      dialog.remove();
    },
    {once: true},
  );
  run.onclick = async () => {
    const source = edit.value;
    if (!source.trim()) {
      status.textContent = '请先输入 Python 代码';
      return;
    }
    if (source.length > 240000) {
      status.textContent = '代码超过 240,000 字符';
      return;
    }
    dispose();
    const job = {abort: new AbortController()};
    active = job;
    stop.disabled = false;
    run.disabled = true;
    log.replaceChildren();
    images.replaceChildren();
    let figureCount = 0,
      completed = 0,
      viaProxy = false,
      cursor = 0;
    const {roots, manifest} = dependencies(source),
      entries = [...manifest],
      files = [];
    const progress = () => {
      if (active === job)
        status.textContent =
          '准备 Python 运行库 ' +
          completed +
          '/' +
          entries.length +
          ' · ' +
          (viaProxy ? '本站代理' : 'jsDelivr');
    };
    progress();
    try {
      async function fetchNext() {
        while (cursor < entries.length) {
          const [name, hash] = entries[cursor++];
          const data = await getAsset(name, hash, job.abort.signal, () => {
            viaProxy = true;
          });
          files.push([name, data]);
          completed++;
          progress();
        }
      }
      await Promise.all(Array.from({length: Math.min(4, entries.length)}, fetchNext));
      if (active !== job) return;
      const frame = document.createElement('iframe');
      job.frame = frame;
      frame.hidden = true;
      frame.sandbox = 'allow-scripts';
      frame.setAttribute('referrerpolicy', 'no-referrer');
      frame.title = '隔离的 Python 执行环境';
      const channel = new MessageChannel();
      job.port = channel.port1;
      channel.port1.onmessage = ({data}) => {
        if (active !== job || !data || typeof data !== 'object') return;
        if (
          data.type === 'figure' &&
          typeof data.data === 'string' &&
          data.data.length <= 6700000 &&
          data.data.startsWith('iVBORw0KGgo') &&
          figureCount < 6
        ) {
          const fig = add('figure', images),
            img = add('img', fig);
          img.alt = 'Matplotlib 图 ' + ++figureCount;
          img.src = 'data:image/png;base64,' + data.data;
          const caption = add('figcaption', fig),
            link = add('a', caption, '下载图 ' + figureCount);
          link.download = 'figure-' + figureCount + '.png';
          link.href = img.src;
        } else if (typeof data.text === 'string') {
          const text = data.text.slice(0, 16000);
          if (data.type === 'status') status.textContent = text;
          if (data.type === 'stderr' || data.type === 'stdout') appendLog(text);
          if (data.type === 'error' || data.type === 'done') {
            if (data.type === 'error') appendLog(text);
            status.textContent = data.type === 'error' ? '运行出错' : '运行完成';
            dispose();
          }
        }
      };
      frame.onload = () => {
        if (active !== job) return;
        frame.contentWindow.postMessage(
          {worker: '(' + labWorker.toString() + ')();', code: source, files, roots},
          '*',
          [channel.port2, ...files.map((f) => f[1])],
        );
      };
      frame.srcdoc = isolatedDocument;
      body.append(frame);
    } catch (error) {
      if (active === job) {
        status.textContent = '运行出错';
        appendLog(error.message);
        dispose();
      }
    }
  };
  dialog.showModal();
  edit.focus();
  return dialog;
}
