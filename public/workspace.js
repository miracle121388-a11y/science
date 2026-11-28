import {button, dialog, el, notify} from './ui.js';
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
async function response(r) {
  const text = await r.text();
  let d = null;
  try {
    d = text ? JSON.parse(text) : null;
  } catch {}
  if (!r.ok) {
    throw Error(
      d?.error ||
        (r.status === 403
          ? '请求来源校验未通过，请刷新页面后重试。'
          : `服务请求失败（HTTP ${r.status}），请稍后重试。`),
    );
  }
  if (!d || typeof d !== 'object') {
    throw Error('服务返回了非预期响应，请稍后重试。');
  }
  return d;
}
export async function job(id, body) {
  const url = '/api/jobs/' + id;
  let result = await response(
    await fetch(
      url,
      body
        ? {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify(body),
          }
        : {},
    ),
  );
  const deadline = Date.now() + 310000;
  let delay = 500;
  while (result.status === 'running') {
    if (Date.now() > deadline) throw Error('查询任务超时，可稍后重试');
    await sleep(delay);
    delay = Math.min(delay + 250, 2200);
    result = await response(await fetch(url, {cache: 'no-store'}));
  }
  if (result.status !== 'done') throw Error(result.error || '任务中断');
  return result.data;
}
export function library(sessions, current, create, save, select) {
  const d = dialog('符号模型库');
  const input = el('input');
  input.placeholder = '检索模型、变量或方程';
  input.setAttribute('aria-label', '检索已建模型');
  const rows = el('div');
  d.append(input, rows);
  function render() {
    rows.replaceChildren();
    const q = input.value.trim().toLowerCase();
    let n = 0;
    for (const s of [...sessions.values()].sort((a, b) => b.updated - a.updated))
      for (const item of s.messages) {
        const r = item.result;
        if (
          !r ||
          !(r.model || r.logic || r.algebra?.length) ||
          !JSON.stringify([r.title, r.model, r.logic, r.algebra]).toLowerCase().includes(q)
        )
          continue;
        n++;
        const box = el('article', null, 'paper');
        box.append(el('h3', r.title), el('small', '源会话 · ' + s.title));
        const symbols = r.model
          ? [
              r.model.axis,
              ...r.model.parameters,
              ...(r.model.states || []),
              ...(r.model.outputs || []),
            ]
              .map((v) => v.id)
              .join('，')
          : r.logic?.queries.join('，') || '多项式恒等式';
        box.append(
          el('p', symbols),
          button('查看原会话', () => {
            d.close();
            select(s);
          }),
          button('从此模型开始研究', () => {
            const t = create();
            t.title = '复用 · ' + r.title;
            t.messages.push({
              role: 'assistant',
              provider: '本地计算',
              result: structuredClone(r),
              overrides: structuredClone(item.overrides || {}),
              source: s.id,
            });
            save(t);
            d.close();
            select(t);
          }),
        );
        rows.append(box);
      }
    for (const s of sessions.values()) {
      const g = s.savedGraph;
      if (!g || !JSON.stringify(g).toLowerCase().includes(q)) continue;
      n++;
      const box = el('article', null, 'paper');
      box.append(
        el('h3', g.title),
        el('p', g.nodes.length + ' 个节点 · ' + g.edges.length + ' 条关系'),
        button('查看知识图', () => {
          d.close();
          select(s);
        }),
      );
      rows.append(box);
    }
    if (!n)
      rows.append(el('p', q ? '没有匹配模型。' : '运行示例或完成一次建模后，可在这里检索和复用。'));
  }
  input.oninput = render;
  render();
}
export function cloudUI(get, save, select, byId) {
  const open = async () => {
    const d = dialog('云端研究会话'),
      s = get(),
      rows = el('div'),
      msg = el('p', '正在读取私人云空间…');
    d.append(msg, rows);
    async function refresh() {
      try {
        const {rows: list} = await response(await fetch('/api/cloud'));
        msg.textContent = list.length ? '选择会话以载入本机。' : '暂无云端会话。';
        rows.replaceChildren();
        for (const meta of list.sort((a, b) => b.updated - a.updated)) {
          rows.append(
            button(
              meta.title,
              async () => {
                try {
                  const path = '/api/cloud/' + meta.id,
                    r = await fetch(path);
                  const remote = await response(r);
                  for (const f of remote.files)
                    if (f.storedBlob) {
                      const obj = await fetch(path + '/assets/' + f.id);
                      if (!obj.ok) throw Error('附件下载失败');
                      f.blob = await obj.blob();
                    }
                  remote.cloudETag = r.headers.get('etag');
                  const local = byId.get(remote.id);
                  if (local && local.updated > Number(local.cloudSaved || 0)) {
                    const copy = structuredClone(local);
                    copy.id = crypto.randomUUID();
                    copy.title += ' · 本机副本';
                    delete copy.cloudETag;
                    byId.set(copy.id, copy);
                    await save(copy);
                  }
                  remote.cloudSaved = Date.now() + 5;
                  byId.set(remote.id, remote);
                  await save(remote);
                  d.close();
                  select(remote);
                } catch (e) {
                  msg.textContent = e.message;
                }
              },
              'example-card',
            ),
          );
        }
      } catch (e) {
        msg.textContent = e.message;
      }
    }
    if (s) {
      const b = button(
        '保存当前会话到云端',
        async () => {
          b.disabled = true;
          try {
            const path = '/api/cloud/' + s.id;
            const snapshot = structuredClone(s);
            delete snapshot.pending;
            delete snapshot.cloudETag;
            for (const f of snapshot.files)
              if (f.blob) {
                const res = await fetch(path + '/assets/' + f.id, {method: 'PUT', body: f.blob});
                await response(res);
                delete f.blob;
                f.storedBlob = true;
              }
            const out = await response(
              await fetch(path, {
                method: 'PUT',
                headers: {
                  'Content-Type': 'application/json',
                  ...(s.cloudETag ? {'If-Match': s.cloudETag} : {}),
                },
                body: JSON.stringify(snapshot),
              }),
            );
            s.cloudETag = out.etag;
            s.cloudSaved = Date.now() + 5;
            await save(s);
            await refresh();
            notify('研究会话已保存至私人云空间');
          } catch (e) {
            msg.textContent = e.message;
          } finally {
            b.disabled = false;
          }
        },
        'primary-btn',
      );
      d.prepend(b);
    }
    await refresh();
  };
  return button('云端会话', open, 'file-link');
}
