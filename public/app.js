import {atlas, switchTab, fresh, takeContext, graphEditor} from './atlas.js';
import {job, library, cloudUI} from './workspace.js';
import {loadSessions, saveSession} from './db.js';
import {el, button, dialog, notify, download} from './ui.js';
import {material} from './materials.js';
import {resultView, exportEntry} from './results.js';
import {examples} from './examples.js';
import {evaluate} from './engine.js';
const $ = (s) => document.querySelector(s),
  byId = new Map(),
  busy = new Set();
let active = null;
let capabilities = {};
const here = () => byId.get(active);
function create() {
  const s = {
    id: crypto.randomUUID(),
    title: '新研究',
    files: [],
    messages: [],
    updated: Date.now(),
  };
  byId.set(s.id, s);
  active = s.id;
  location.hash = s.id;
  return s;
}
function persist(s) {
  s.updated = Date.now();
  return saveSession(s).catch((e) => notify('本机保存失败：' + e.message));
}
function select(s) {
  active = s?.id || null;
  history.replaceState(null, '', s ? '#' + s.id : location.pathname);
  $('#prompt').value = s?.draft || '';
  document.body.classList.remove('rail-open', 'files-open');
  document.querySelector('.scrim').hidden = true;
  render();
  $('#messages').scrollTop = $('#messages').scrollHeight;
}
function exportFile(entry, fmt) {
  exportEntry(entry, fmt).catch((e) => notify('导出失败：' + e.message));
}
function filePanel(s) {
  const dest = $('#fileList');
  dest.replaceChildren();
  const files = s?.files || [];
  const results = (s?.messages || []).filter((m) => m.result);
  if (!files.length && !results.length) {
    dest.append(el('p', '你添加的资料和象理生成的文件会显示在这里。', 'file-hint'));
    return;
  }
  for (const f of files) {
    const row = el('div', null, 'file-row');
    row.append(button(f.name, () => preview(s, f), 'file-link'));
    if (f.data) row.append(button('取点', () => extract(s, f), 'mini'));
    row.append(
      button(
        '移除',
        () => {
          s.files = s.files.filter((x) => x.id !== f.id);
          persist(s);
          render();
        },
        'mini',
      ),
    );
    dest.append(row);
  }
  for (const entry of results) {
    const name = entry.result.title || '研究结果';
    dest.append(el('h4', name, 'file-subtitle'));
    const group = el('div', null, 'export-files');
    for (const [key, label] of [
      ['html', '交互报告 · HTML'],
      ['ipynb', '计算笔记本 · IPYNB'],
      ['json', '符号规格 · JSON'],
      ['tex', '论文源码 · LaTeX'],
      ['pptx', '研究简报 · PPTX'],
      ['print', '打印报告 · PDF'],
      ...(entry.result.model && evaluate(entry.result.model, entry.overrides || {}).ok
        ? [['csv', '采样数据 · CSV']]
        : []),
    ])
      group.append(button(label, () => exportFile(entry, key), 'file-link'));
    dest.append(group);
  }
}
async function extract(s, f) {
  try {
    const {digitize} = await import('./digitizer.js');
    const res = await digitize(f);
    if (res) {
      s.files.push({...res, id: crypto.randomUUID()});
      await persist(s);
      render();
      notify('标定结果已加入会话文件');
    }
  } catch (e) {
    notify(e.message);
  }
}
function preview(s, f) {
  const d = dialog(f.name);
  if (f.data) {
    const img = el('img');
    img.src = f.data;
    img.alt = f.name;
    img.className = 'preview-image';
    d.append(
      img,
      button('标定并提取数据', () => {
        d.close();
        extract(s, f);
      }),
    );
  } else d.append(el('pre', f.text || '暂无文本预览', 'preview-text'));
  d.append(button('下载文件', () => download(f.name, f.blob || f.text)));
  if (f.name.endsWith('.json')) {
    try {
      const obj = JSON.parse(f.text);
      let r =
        obj.format === 'xiangli-research/1'
          ? obj.result
          : obj.axis
            ? {title: obj.title, answer: '已导入模型规格。', model: obj}
            : obj.facts
              ? {title: '逻辑规则', answer: '已导入规则与事实。', logic: obj}
              : null;
      if (obj.format === 'xiangli-dag/1' && obj.graph)
        d.append(
          button('载入知识图谱', async () => {
            try {
              const {validateDiagram} = await import('./graph-edit.js');
              s.savedGraph = validateDiagram(obj.graph);
              s.title = s.savedGraph.title;
              await persist(s);
              d.close();
              fresh(false);
              select(s);
            } catch (e) {
              notify(e.message);
            }
          }),
        );
      if (r && (r.model || r.logic || r.algebra)) {
        d.append(
          button('载入并运行规格', () => {
            s.messages.push({
              role: 'assistant',
              provider: '本地计算',
              result: r,
              overrides: obj.overrides || {},
            });
            s.title = r.title || s.title;
            persist(s);
            d.close();
            render();
          }),
        );
      }
    } catch {}
  }
}
function render() {
  const s = here();
  const messages = s?.messages || [];
  document.body.classList.toggle('in-session', !!messages.length || busy.has(active));
  $('#sessionTitle').textContent = s?.title || '对话';
  $('#status').textContent = busy.has(active)
    ? '研究中'
    : messages.some((m) => m.result)
      ? '就绪'
      : '待运行';
  $('#send').disabled = busy.has(active);
  $('#sessions').replaceChildren();
  const sessions = [...byId.values()].sort((a, b) => b.updated - a.updated);
  if (!sessions.length) $('#sessions').append(el('p', '暂无会话', 'muted'));
  for (const item of sessions) {
    const b = button(
      item.title,
      () => select(item),
      'session-item' + (item === s ? ' current' : ''),
    );
    b.title = item.title;
    $('#sessions').append(b);
  }
  const root = $('#messages');
  root.replaceChildren();
  for (const m of messages) {
    const group = el('div', null, 'turn ' + m.role);
    if (m.role === 'user') group.append(el('p', m.content, 'question'));
    else {
      group.append(
        el(
          'div',
          (m.provider === '本地计算' ? '计算内核' : '象理') + '  ·  ' + (m.provider || 'DeepSeek'),
          'byline',
        ),
      );
      if (m.error) {
        group.append(el('p', m.error, 'error'));
        if (m.retry && !busy.has(s.id)) group.append(button('重试', () => run(s, m.retry, m)));
      }
      if (m.plan) {
        const p = m.plan;
        group.append(el('h2', p.title || '研究计划'));
        for (const [label, rows] of [
          ['执行步骤', p.steps],
          ['验收条件', p.criteria],
          ['前提假设', p.assumptions],
        ]) {
          if (!Array.isArray(rows) || !rows.length) continue;
          const ol = el('ol');
          for (const x of rows) ol.append(el('li', x));
          group.append(el('h4', label), ol);
        }
        if (m.approved) group.append(el('p', '已批准计划', 'passed'));
        else if (!busy.has(s.id) && !m.superseded) {
          group.append(
            button('批准并执行', () => approve(s, m), 'primary-btn'),
            button('修改计划', () => editPlan(s, m)),
          );
        }
      }
      if (m.result) {
        try {
          group.append(
            resultView(m, () => {
              persist(s);
              filePanel(s);
              atlas(s, persist);
            }),
          );
        } catch (e) {
          group.append(el('p', '此结果格式无法展示：' + e.message, 'error'));
        }
        group.append(
          button(
            '查看知识图',
            () => {
              switchTab('graph');
              $('#graphSpace').scrollIntoView({block: 'start'});
            },
            'primary-btn',
          ),
          button('下载交互报告', () => exportFile(m, 'html')),
          button('导出笔记本', () => exportFile(m, 'ipynb')),
        );
        if (m.result.python) {
          group.append(
            button('打开 Python 计算', async () => {
              const {openPythonLab} = await import('./python-lab.js');
              await openPythonLab({title: m.result.title, code: m.result.python});
            }),
          );
        }
        if (m.result.model) {
          const runResult = evaluate(m.result.model, m.overrides || {});
          if (!runResult.ok || runResult.checks.some((c) => !c.passed)) {
            group.append(
              button(
                '为未通过项重新规划',
                () => {
                  const why = [
                    ...runResult.errors,
                    ...runResult.checks.filter((c) => !c.passed).map((c) => c.detail),
                  ].join('\n');
                  submit('请为以下失败项提出修正方案，保留原验收标准。\n' + why, 'plan');
                },
                'primary-btn',
              ),
            );
          }
        }
      }
    }
    root.append(group);
  }
  if (busy.has(active)) {
    const task = el('p', '正在等待 DeepSeek…', 'pending');
    task.setAttribute('role', 'status');
    root.append(task);
  }
  filePanel(s);
  atlas(s, persist);
  if (!messages.length && !busy.has(active)) {
    const p = el(
      'p',
      s || !$('#projectTitle').textContent.includes('海王星')
        ? '写下研究问题，或从研究工具中选择一个入口。'
        : '这个案例根据 NASA 的发现史整理。点击知识图中的节点可查看依据并开始追问。',
      'record-empty',
    );
    root.append(p);
  }
}
function editPlan(s, m) {
  const d = dialog('修改研究计划');
  const fields = {};
  for (const [k, label] of [
    ['steps', '执行步骤，每行一项'],
    ['criteria', '验收条件，每行一项'],
    ['assumptions', '前提假设，每行一项'],
  ]) {
    const l = el('label', label),
      t = el('textarea');
    t.value = (m.plan[k] || []).join('\n');
    l.append(t);
    d.append(l);
    fields[k] = t;
  }
  d.append(
    button(
      '保存修改',
      () => {
        const v = Object.fromEntries(
          Object.entries(fields).map(([k, t]) => [
            k,
            t.value
              .split('\n')
              .map((x) => x.trim())
              .filter(Boolean),
          ]),
        );
        if (!v.steps.length || !v.criteria.length)
          return notify('请至少设置一项步骤和一项验收条件');
        Object.assign(m.plan, v);
        persist(s);
        d.close();
        render();
      },
      'primary-btn',
    ),
  );
}
function approve(s, m) {
  if (busy.has(s.id) || m.approved) return;
  m.approved = true;
  run(s, {prompt: m.prompt, phase: 'run', approvedPlan: m.plan, depth: m.depth});
}
async function request(path, body) {
  const response = await fetch(path, {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify(body),
  });
  let data;
  try {
    data = await response.json();
  } catch {
    throw Error('服务端响应中断，请重试。');
  }
  if (!response.ok || data.error) throw Error(data.error || '请求失败');
  return data;
}
async function run(s, opts, retry) {
  if (busy.has(s.id)) return;
  if (retry) s.messages = s.messages.filter((m) => m !== retry);
  busy.add(s.id);
  if (capabilities.jobs && !opts.jobId) opts = {...opts, jobId: crypto.randomUUID()};
  s.pending = opts;
  await persist(s);
  render();
  $('#messages').scrollTop = $('#messages').scrollHeight;
  try {
    const files = s.files.slice(-12),
      pics = files.filter((f) => f.data);
    if (pics.length > 2) throw Error('每次模型请求最多分析两张图像，请移除其余图像后重试。');
    const history = s.messages.map((m) => ({
      role: m.role,
      content: m.content || JSON.stringify(m.result || m.plan || ''),
    }));
    if (history.at(-1)?.role === 'user') history.pop();
    const body = {
      ...opts,
      history,
      files: files.map((f) => ({name: f.name, text: f.text})),
      images: pics.map((f) => f.data),
    };
    const response = opts.jobId
      ? await job(opts.jobId, body)
      : await request('/api/research', body);
    s.messages.push({
      role: 'assistant',
      ...response,
      approvedPlan: opts.approvedPlan,
      prompt: opts.prompt,
      depth: opts.depth,
    });
    if (response.result && s.savedGraph) {
      s.priorDiagrams = [...(s.priorDiagrams || []), s.savedGraph];
      delete s.savedGraph;
    }
    if (response.plan || s.messages.filter((x) => x.result).length === 1)
      s.title = String(response.plan?.title || response.result?.title || s.title).slice(0, 100);
  } catch (e) {
    s.messages.push({role: 'assistant', error: e.message, retry: {...opts, jobId: null}});
  } finally {
    delete s.pending;
    busy.delete(s.id);
    await persist(s);
    if (active === s.id) {
      render();
      const last = $('#messages').lastElementChild;
      last?.scrollIntoView({block: 'start'});
    } else render();
  }
}
function submit(text, phase) {
  text = text.trim();
  if (!text) {
    $('#prompt').focus();
    return;
  }
  const s = here() || create();
  if (busy.has(s.id)) return;
  switchTab('chat');
  s.draft = '';
  $('#prompt').value = '';
  if (!s.messages.length) s.title = text.slice(0, 28);
  for (const m of s.messages) if (m.plan && !m.approved) m.superseded = true;
  s.messages.push({role: 'user', content: text});
  run(s, {prompt: text, context: takeContext(), phase, depth: $('#composer').dataset.depth});
}
$('#composer').onsubmit = (e) => {
  e.preventDefault();
  submit($('#prompt').value, $('#composer').dataset.mode === 'plan' ? 'plan' : 'run');
};
$('#prompt').onkeydown = (e) => {
  if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && e.keyCode !== 229) {
    e.preventDefault();
    $('#composer').requestSubmit();
  }
};
$('#prompt').oninput = () => {
  if (here()) here().draft = $('#prompt').value;
};
$('#newSession').onclick = () => {
  fresh(true);
  select(null);
  $('#prompt').focus();
};
async function localExample(ex) {
  const s = create();
  s.title = ex.title;
  s.messages.push(
    {role: 'user', content: ex.prompt},
    {
      role: 'assistant',
      provider: '本地计算',
      result: ex.result || {
        title: ex.title,
        answer: ex.description,
        model: structuredClone(ex.model),
        limits: ex.model.assumptions,
      },
    },
  );
  await persist(s);
  fresh(false);
  select(s);
}
$('#examples').onclick = () => {
  const d = dialog('科学示例库');
  const logic = {
    title: '材料分类的逻辑推理',
    description: '从实例、分类和蕴含规则推导材料属性，追溯每一步的前提。',
    category: '逻辑',
    prompt: '给定铜样品属于金属，且金属导电，可以推出哪些样品导电？',
    result: {
      title: '材料分类的逻辑推理',
      answer:
        '在给定实验条件下，将材料分类与导电性表述为事实和规则。第二个查询展示了资料不足时的结果。',
      logic: {
        facts: ['copper(sample_a)', 'glass(sample_b)'],
        rules: [
          {if: ['copper(?x)'], then: 'metal(?x)'},
          {if: ['metal(?x)'], then: 'conductive(?x)'},
        ],
        queries: ['conductive(sample_a)', 'conductive(sample_b)'],
      },
      limits: ['所有推导均依赖已声明的前提。'],
    },
  };
  for (const ex of [...examples, logic]) {
    const b = button(
      '',
      () => {
        d.close();
        localExample(ex);
      },
      'example-card',
    );
    b.append(el('small', ex.category), el('strong', ex.title), el('span', ex.description));
    d.append(b);
  }
};
const picker = $('#fileInput');
picker.accept = '.pdf,.docx,.tex,.txt,.csv,.tsv,.md,.json,.png,.jpg,.jpeg,.webp,.bib,.py,.ipynb';
async function addFiles(list) {
  if (!list.length) return;
  const s = here() || create();
  for (const file of list) {
    if (s.files.length >= 12) {
      notify('每个会话最多添加 12 份资料');
      break;
    }
    try {
      const f = await material(file);
      s.files.push(f);
      if (!s.messages.length) s.title = f.name.slice(0, 42);
      await persist(s);
    } catch (e) {
      notify(file.name + ' · ' + e.message);
    }
  }
  render();
}
picker.onchange = () => {
  addFiles([...picker.files]);
  picker.value = '';
};
document.addEventListener('dragover', (e) => {
  if (e.dataTransfer?.types.includes('Files')) e.preventDefault();
});
document.addEventListener('drop', (e) => {
  if (e.dataTransfer?.files.length) {
    e.preventDefault();
    addFiles([...e.dataTransfer.files]);
  }
});
async function searchDialog() {
  const d = dialog('检索研究文献');
  const label = el('label', '主题、论文题名或 DOI'),
    input = el('input');
  input.placeholder = '例如 optical resonator thermal noise';
  label.append(input);
  const form = el('form');
  const source = el('select');
  source.setAttribute('aria-label', '文献索引');
  for (const [v, t] of [
    ['crossref', 'Crossref 题录'],
    ['arxiv', 'arXiv 摘要与全文'],
  ]) {
    const o = el('option', t);
    o.value = v;
    source.append(o);
  }
  const go = el('button', '检索', 'primary-btn');
  form.append(label, source, go);
  const output = el('div');
  d.append(form, output);
  form.onsubmit = async (e) => {
    e.preventDefault();
    const query = input.value.trim();
    if (!query) return;
    go.disabled = true;
    output.textContent = '检索中…';
    try {
      const {papers} = await request('/api/search', {query, source: source.value});
      output.replaceChildren();
      if (!papers.length) output.textContent = '未找到匹配文献。';
      for (const p of papers) {
        const row = el('article', null, 'paper');
        const a = el('a', p.title);
        a.href = p.url;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        row.append(a, el('p', [p.authors, p.year, p.journal].filter(Boolean).join(' · ')));
        row.append(
          button('加入资料', () => {
            const s = here() || create();
            if (s.files.length >= 12) return notify('会话资料已满');
            const name = p.doi.replaceAll('/', '_') + '.txt';
            if (!s.files.some((f) => f.name === name))
              s.files.push({
                id: crypto.randomUUID(),
                name,
                text: [
                  p.title,
                  p.authors,
                  p.year,
                  p.journal,
                  p.url,
                  p.abstract || '来源：Crossref 文献元数据，仅含题录。',
                ].join('\n'),
              });
            persist(s);
            render();
            notify('已加入会话资料');
          }),
        );
        if (p.id)
          row.append(
            button('导入论文全文', async () => {
              try {
                const r = await fetch('/api/paper?id=' + encodeURIComponent(p.id));
                if (!r.ok) throw Error((await r.json()).error);
                await addFiles([
                  new File([await r.blob()], p.id.replace('/', '_') + '.pdf', {
                    type: 'application/pdf',
                  }),
                ]);
                notify('下载已完成，请在研究资料中查看导入结果。');
              } catch (e) {
                notify(e.message);
              }
            }),
          );
        output.append(row);
      }
    } catch (err) {
      output.textContent = err.message;
    } finally {
      go.disabled = false;
    }
  };
  input.focus();
}
document
  .querySelector('[data-icon="library"]')
  .closest('button')
  .addEventListener('click', searchDialog);
const toolLink = button('检索文献', searchDialog, 'literature-link');
document.querySelector('.upload-row').append(toolLink);
graphEditor(async (g) => {
  const s = here() || create();
  s.savedGraph = g;
  s.title = g.title;
  await persist(s);
  fresh(false);
  select(s);
});
$('#workHome').onclick = $('#homeBrand').onclick = () => {
  fresh(false);
  select(null);
};
$('#modelLibrary').onclick = () =>
  library(byId, here, create, persist, (s) => {
    fresh(false);
    select(s);
  });
$('#pythonTool').append(
  button('打开科学 Python 笔记本', async () => {
    $('#tasksDialog').close();
    const {openPythonLab} = await import('./python-lab.js');
    openPythonLab({
      title: '符号微分',
      code: 'import sympy as sp\nx = sp.symbols("x")\nf = sp.exp(-x) * sp.sin(x)\nprint(sp.diff(f, x).simplify())',
    });
  }),
);
try {
  capabilities = await (await fetch('/api/health')).json();
} catch {}
if (capabilities.cloud)
  document.querySelector('.drawer-actions').prepend(cloudUI(here, persist, select, byId));
try {
  const resumed = [];
  for (const s of await loadSessions()) {
    if (s.pending) {
      if (s.pending.jobId && capabilities.jobs) resumed.push(s);
      else {
        s.messages.push({
          role: 'assistant',
          error: '上次研究请求中断，可按原问题重试。',
          retry: {...s.pending, jobId: null},
        });
        delete s.pending;
        await persist(s);
      }
    }
    byId.set(s.id, s);
  }
  select(byId.get(location.hash.slice(1)) || null);
  for (const s of resumed) run(s, s.pending);
} catch (e) {
  notify('本地数据库暂不可用：' + e.message);
  render();
}
