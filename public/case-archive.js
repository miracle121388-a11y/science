// Standalone case exports. Only trusted local view modules become executable code.
const encoder = new TextEncoder();
function encode64(text) {
  const bytes = encoder.encode(text);
  let raw = '';
  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    raw += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
  }
  return btoa(raw);
}

function documentData(options) {
  if (!Array.isArray(options?.states) || !options.states.length)
    throw Error('请先选择含有推演状态的研究。');
  const index = Number.isInteger(options.index)
    ? Math.max(0, Math.min(options.index, options.states.length - 1))
    : 0;
  const archive = {
    format: 'xiangli-casebook/1',
    title: String(options.title || '研究推演记录'),
    index,
    states: options.states,
  };
  for (const key of [
    'question',
    'sourceUrl',
    'sourceTitle',
    'scienceNote',
    'scienceSourceUrl',
    'provenance',
    'dataNote',
    'isReference',
    'referenceStateIds',
  ]) {
    if (options[key] !== undefined) archive[key] = options[key];
  }
  // Capture the click-time state, including each branch's full graphs, clauses, parameters and metadata.
  return JSON.parse(JSON.stringify(archive));
}

function download(archive, text, ext, type) {
  let name = archive.title
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, '-')
    .trim()
    .slice(0, 90);
  if (!name || /^[. ]+$/.test(name)) name = '研究推演记录';
  const url = URL.createObjectURL(new Blob([text], {type}));
  const link = document.createElement('a');
  link.href = url;
  link.download = name + '.' + ext;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

export function downloadCaseData(options) {
  const archive = documentData(options);
  download(
    archive,
    JSON.stringify(archive, null, 2) + '\n',
    'json',
    'application/json;charset=utf-8',
  );
}

async function source(name) {
  const url = new URL('./' + name, import.meta.url);
  const response = await fetch(url, {credentials: 'same-origin'});
  if (!response.ok) throw Error('无法打包本地显示组件 ' + name);
  return response.text();
}

async function offlineView(moduleName, cssName, entry) {
  const [script, css] = await Promise.all([source(moduleName), source(cssName)]);
  // Reuse the exact in-app renderer and its stylesheet. Inside the single HTML file, the
  // stylesheet URL is a data URI, so the normal style-loader can append/reuse it as usual.
  const decl = 'export function ' + entry + '(';
  const relative = new RegExp(
    'new URL\\(\\s*([\'"])\\./' +
      cssName.replaceAll('.', '\\.') +
      '\\1\\s*,\\s*import\\.meta\\.url\\s*\\)\\.href',
  );
  if (!script.includes(decl) || !relative.test(script))
    throw Error('本地显示组件结构已变化：' + moduleName);
  const bundled = script
    .replace(decl, 'function ' + entry + '(')
    .replace(relative, JSON.stringify('data:text/css;charset=utf-8;base64,' + encode64(css)));
  if (
    /\bimport\s*(?:\(|\.|\{|["'])|^\s*(?:import|export)\b/m.test(bundled) ||
    /<\/script\b/i.test(bundled)
  ) {
    throw Error('本地显示组件仍依赖外部模块：' + moduleName);
  }
  return 'const ' + entry + ' = (()=>{\n' + bundled + '\nreturn ' + entry + ';\n})();';
}

function offlinePage(archive, mountCasebook, mountGraph) {
  const states = archive.states;
  const host = document.querySelector('main');
  function el(parent, tag, text, cls) {
    const item = document.createElement(tag);
    if (text !== undefined) item.textContent = String(text);
    if (cls) item.className = cls;
    parent.append(item);
    return item;
  }
  function action(parent, text, fn) {
    const b = el(parent, 'button', text);
    b.type = 'button';
    b.addEventListener('click', fn);
    return b;
  }
  function webLink(parent, text, url) {
    if (typeof url !== 'string') return;
    try {
      const u = new URL(url);
      if (!['https:', 'http:'].includes(u.protocol) || u.username || u.password) return;
      const a = el(parent, 'a', text);
      a.href = u.href;
      a.rel = 'noopener noreferrer';
      a.target = '_blank';
    } catch {}
  }
  function stateName(i) {
    return /^s\d+(?:[-.][a-z\d]+)*$/i.test(String(states[i].id))
      ? String(states[i].id).toUpperCase()
      : 'S' + i;
  }
  document.title = archive.title;
  const header = el(host, 'header');
  el(header, 'h1', archive.title);
  if (archive.question) el(header, 'p', archive.question);
  const noteItems = [archive.provenance, archive.scienceNote, archive.dataNote].filter(Boolean);
  if (noteItems.length || archive.sourceUrl || archive.scienceSourceUrl) {
    const info = el(header, 'details', undefined, 'archive-source');
    el(info, 'summary', '案例来源与说明');
    noteItems.forEach((t) => el(info, 'p', t));
    webLink(info, archive.sourceTitle || '原案例', archive.sourceUrl);
    webLink(info, '科学资料', archive.scienceSourceUrl);
  }
  const byId = new Map(states.map((s, i) => [String(s.id), i]));
  function parentIndex(i) {
    const value = states[i].parent;
    if (value == null || value === '') return -1;
    const p = byId.get(String(value)) ?? (Number.isInteger(value) ? value : -1);
    return p >= 0 && p < states.length ? p : -1;
  }
  function routeTo(i) {
    const seen = new Set(),
      route = [];
    while (i >= 0 && !seen.has(i)) {
      route.push(i);
      seen.add(i);
      i = parentIndex(i);
    }
    return route.reverse();
  }
  function succeeded(s) {
    if (s.sourceStatus === 'discovered' || s.status === '发现成立') return true;
    const summary = String(s.graph?.status || '');
    const counts = summary.match(/检验通过\s*(\d+)\s*·\s*未通过\s*(\d+)\s*·\s*未知\s*(\d+)/);
    return !!(
      counts &&
      Number(counts[1]) > 0 &&
      Number(counts[2]) === 0 &&
      Number(counts[3]) === 0 &&
      !summary.includes('执行失败')
    );
  }
  const childCounts = states.map(() => 0);
  states.forEach((s, i) => {
    const p = parentIndex(i);
    if (p >= 0) childCounts[p]++;
  });
  const selected = Number.isInteger(archive.index)
    ? Math.max(0, Math.min(states.length - 1, archive.index))
    : 0;
  let current = selected,
    tip = states.findLastIndex(succeeded),
    graphView = null,
    playTimer = null;
  if (tip < 0)
    tip =
      childCounts[selected] === 0 ? selected : states.findLastIndex((s, i) => childCounts[i] === 0);
  if (tip < 0) tip = selected;
  const nav = el(host, 'details', undefined, 'archive-nav');
  el(nav, 'summary', '路径回放');
  const routeBar = el(nav, 'div', undefined, 'archive-route');
  const routeTitle = el(routeBar, 'strong', '分支路径');
  const tipSelect = el(routeBar, 'select');
  tipSelect.setAttribute('aria-label', '选择分支终点');
  states.forEach((s, i) => {
    if (!childCounts[i] || succeeded(s) || i === tip) {
      const option = el(tipSelect, 'option', stateName(i) + ' · ' + String(s.title || '研究状态'));
      option.value = String(i);
    }
  });
  tipSelect.value = String(tip);
  const play = action(routeBar, '播放路径', () => {
    if (playTimer) {
      stop();
      return;
    }
    const route = routeTo(tip);
    let position = 0;
    selectState(route[0]);
    play.textContent = '停止播放';
    playTimer = setInterval(() => {
      if (++position >= route.length) {
        stop();
        return;
      }
      selectState(route[position]);
      if (position === route.length - 1) stop();
    }, 1700);
  });
  const crumbs = el(nav, 'div', undefined, 'archive-crumbs');
  crumbs.setAttribute('aria-label', '分支状态路径');
  const book = el(host, 'section'),
    title = el(host, 'h2'),
    graph = el(host, 'section');
  const counts = el(host, 'p', '', 'archive-counts');
  const nodeInfo = el(host, 'section', undefined, 'archive-inspector');
  const layouts = new Map();
  states.forEach((s, i) => {
    if (s.layout) layouts.set(i, s.layout);
  });
  function stop() {
    clearInterval(playTimer);
    playTimer = null;
    play.textContent = '播放路径';
  }
  function showNode(n) {
    nodeInfo.replaceChildren();
    nodeInfo.hidden = !n;
    if (!n) return;
    el(nodeInfo, 'h3', n.fullLabel || n.label || n.id);
    if (n.detail) el(nodeInfo, 'p', n.detail);
    if (n.formula) el(nodeInfo, 'pre', n.formula);
    const clauses = (states[current].predicates || []).filter(
      (p) =>
        p.nodeId === n.id || (Array.isArray(p.linkedNodeIds) && p.linkedNodeIds.includes(n.id)),
    );
    if (clauses.length) {
      el(nodeInfo, 'h4', '关联谓词');
      for (const c of clauses) el(nodeInfo, 'pre', c.code);
    }
    if (n.sourceUrl) webLink(nodeInfo, '节点来源', n.sourceUrl);
  }
  function drawRoute() {
    crumbs.replaceChildren();
    const path = routeTo(tip);
    routeTitle.textContent = succeeded(states[tip]) ? '成功路径' : '分支路径';
    for (const i of path) {
      const b = action(crumbs, stateName(i), () => {
        stop();
        selectState(i);
      });
      b.title = states[i].title || '';
      b.setAttribute('aria-label', stateName(i) + ' · ' + b.title);
      if (i === current) b.setAttribute('aria-current', 'step');
    }
    play.disabled = path.length < 2;
  }
  function selectState(index) {
    if (index < 0 || index >= states.length) return;
    current = index;
    const s = states[index],
      g = s.graph || {nodes: [], edges: []};
    graphView?.destroy();
    graphView = mountGraph(graph, g, {
      layout: layouts.get(index),
      onLayout: (value) => layouts.set(index, value),
      onSelect: showNode,
    });
    mountCasebook(book, {
      onShowGraph: () => title.scrollIntoView({block: 'start'}),
      states,
      index,
      sourceUrl: archive.sourceUrl,
      sourceTitle: archive.sourceTitle,
      walkthroughPath:
        archive.isReference && succeeded(states[tip]) ? routeTo(tip).map((i) => states[i].id) : [],
      isReference: Array.isArray(archive.referenceStateIds)
        ? archive.referenceStateIds.includes(s.id)
        : archive.isReference === true || !!archive.scienceNote,
      sourceNote: archive.scienceNote,
      scienceSourceUrl: archive.scienceSourceUrl,
      onSelectState: (i) => {
        stop();
        selectState(i);
      },
      onFocusNode: (id) => graphView?.focusNode(id),
    });
    title.textContent = stateName(index) + ' · ' + (s.title || '研究状态');
    counts.textContent =
      (g.nodes || []).length +
      ' 个节点 · ' +
      (g.edges || []).length +
      ' 条边 · ' +
      (s.predicates || []).length +
      ' 条谓词';
    showNode(null);
    drawRoute();
  }
  tipSelect.onchange = () => {
    stop();
    tip = Number(tipSelect.value);
    selectState(tip);
  };
  selectState(selected);
  window.addEventListener('pagehide', stop);
}

const baseStyles = `:root{color-scheme:light;background:#f7f8f4;color:#233128;font:16px/1.55 system-ui,-apple-system,"PingFang SC","Microsoft YaHei",sans-serif}*{box-sizing:border-box}body{margin:0}main{max-width:1440px;margin:auto;padding:24px clamp(14px,3.5vw,52px) 50px}main>header{border-bottom:1px solid #d4ded4;margin-bottom:14px;padding-bottom:12px}h1{margin:0;font:600 clamp(24px,3vw,38px)/1.25 Georgia,"Songti SC",serif}h2{font:600 21px/1.4 Georgia,"Songti SC",serif;margin:18px 0 8px}p{white-space:pre-wrap;overflow-wrap:anywhere}.archive-source{font-size:14px;color:#435348;margin:8px 0}.archive-source summary{cursor:pointer}.archive-source a,.archive-inspector a{color:#14685b;margin-right:16px}.archive-nav{padding:11px 15px;border:1px solid #d4ddd1;border-radius:7px;background:#fff}.archive-route,.archive-crumbs{display:flex;flex-wrap:wrap;gap:8px;align-items:center}.archive-route select,.archive-nav button{max-width:100%;font:inherit;font-size:14px;border:1px solid #b9c7bd;padding:5px 9px;border-radius:5px;background:#fafbf6;color:#254329}.archive-nav button{cursor:pointer}.archive-crumbs{margin-top:8px;gap:5px}.archive-crumbs button[aria-current=step]{background:#16665b;color:white}.archive-counts{font-size:14px;color:#485d4c}.archive-inspector{border-left:3px solid #37857a;padding:5px 16px;background:white}.archive-inspector pre{white-space:pre-wrap;overflow-wrap:anywhere;font:14px/1.5 ui-monospace,monospace}.archive-inspector h3,.archive-inspector h4{margin:8px 0}`;

export async function downloadCaseArchive(options) {
  const archive = documentData(options);
  const [book, graph] = await Promise.all([
    offlineView('casebook.js', 'casebook.css', 'mountCasebook'),
    offlineView('dag-view.js', 'dag-view.css', 'mountGraph'),
  ]);
  // User text only enters the documents as UTF-8 base64; all displayed text goes through DOM textContent.
  const encoded = encode64(JSON.stringify(archive));
  const boot =
    'const payload=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(document.getElementById("archive-data").textContent),c=>c.charCodeAt(0))));\n(' +
    offlinePage.toString() +
    ')(payload,mountCasebook,mountGraph);';
  const html =
    '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\' data:; img-src data:; connect-src \'none\'; base-uri \'none\'; form-action \'none\'"><title>研究推演记录</title><style>' +
    baseStyles +
    '</style></head><body><main></main><script id="archive-data" type="text/plain">' +
    encoded +
    '</script><script>' +
    book +
    '\n' +
    graph +
    '\n' +
    boot +
    '<\/script></body></html>';
  download(archive, html, 'html', 'text/html;charset=utf-8');
}
