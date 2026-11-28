const respond = (data, status = 200) =>
  Response.json(data, {status, headers: {'Cache-Control': 'no-store'}});
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const ephemeral = new Map();
async function space(request, env) {
  if (!env.BUCKET) return env.LOCAL_RUNTIME ? 'device' : null;
  const user = request.headers.get('oai-authenticated-user-id');
  if (!user) return null;
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(user));
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
export async function jobRoute(request, env, ctx, execute) {
  const path = new URL(request.url).pathname.split('/'),
    id = path[3],
    owner = await space(request, env);
  if (!owner) return respond({error: '请登录私人工作区后重试。'}, 401);
  if (!uuid.test(id)) return respond({error: '任务编号无效'}, 400);
  const key = 'jobs/' + owner + '/' + id,
    cloud = env.BUCKET;
  const read = async () => (cloud ? await (await cloud.get(key))?.json() : ephemeral.get(key));
  const write = async (v) => (cloud ? cloud.put(key, JSON.stringify(v)) : ephemeral.set(key, v));
  const current = await read();
  if (request.method === 'GET' || current) {
    if (!current) return respond({error: '该任务不存在或已过期。'}, 404);
    if (current.status === 'running' && Date.now() - current.started > 300000)
      return respond({status: 'failed', error: '后台任务已超时，请重新提交。'});
    return respond(current);
  }
  if (request.method !== 'POST') return respond({error: '方法不支持'}, 405);
  const record = {status: 'running', started: Date.now()};
  if (cloud) {
    const created = await cloud.put(key, JSON.stringify(record), {onlyIf: {etagDoesNotMatch: '*'}});
    if (!created) return respond(await read(), 202);
  } else {
    if (ephemeral.has(key)) return respond(ephemeral.get(key), 202);
    ephemeral.set(key, record);
    for (const [k, v] of ephemeral) if (Date.now() - v.started > 86400000) ephemeral.delete(k);
  }
  // Read input while the initiating request is alive. Execution is retained by the worker.
  const input = await request.text();
  if (input.length > 9500000) {
    await write({...record, status: 'failed', error: '任务输入超限'});
    return respond({error: '任务输入超限'}, 413);
  }
  const process = async () => {
    try {
      const res = await execute(
        new Request(new URL('/api/research', request.url), {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: input,
        }),
        env,
      );
      const text = await res.text();
      let data = null;
      try {
        data = text ? JSON.parse(text) : null;
      } catch {}
      await write({
        ...record,
        status: res.ok && data ? 'done' : 'failed',
        ...(res.ok && data
          ? {data}
          : {error: data?.error || `推演请求失败（HTTP ${res.status}），请重试。`}),
      });
    } catch (e) {
      await write({...record, status: 'failed', error: e.message || '后台任务执行失败'});
    }
  };
  ctx.waitUntil(process());
  return respond(record, 202);
}
export async function cloudRoute(request, env) {
  const owner = await space(request, env);
  if (!env.BUCKET || !owner) return respond({error: '云空间尚未连接'}, 403);
  const bucket = env.BUCKET,
    prefix = 'sessions/' + owner + '/',
    path = new URL(request.url).pathname.split('/'),
    id = path[3],
    part = path[4],
    asset = path[5];
  if (!id && request.method === 'GET') {
    const rows = [];
    let cursor;
    do {
      const page = await bucket.list({
        prefix: prefix + 'records/',
        cursor,
        limit: 500,
        include: ['customMetadata'],
      });
      for (const o of page.objects)
        rows.push({
          id: o.key.split('/').pop(),
          title: o.customMetadata?.title || '研究',
          updated: o.uploaded.getTime(),
          etag: o.etag,
        });
      cursor = page.truncated ? page.cursor : null;
    } while (cursor);
    return respond({rows});
  }
  if (!uuid.test(id)) return respond({error: '会话编号无效'}, 400);
  const isAsset = part === 'assets' && uuid.test(asset);
  if (part && !isAsset) return respond({error: '路径无效'}, 400);
  const key = isAsset ? prefix + 'files/' + id + '/' + asset : prefix + 'records/' + id;
  if (request.method === 'GET') {
    const object = await bucket.get(key);
    if (!object) return respond({error: '资料未找到'}, 404);
    return new Response(object.body, {
      headers: {
        'Content-Type': isAsset ? 'application/octet-stream' : 'application/json',
        'Cache-Control': 'no-store',
        ETag: object.etag,
      },
    });
  }
  if (request.method !== 'PUT') return respond({error: '方法不支持'}, 405);
  const max = isAsset ? 16 * 1024 * 1024 : 60 * 1024 * 1024;
  const size = Number(request.headers.get('content-length') || 0);
  if (size > max) return respond({error: '文件太大'}, 413);
  if (isAsset) {
    await bucket.put(key, request.body);
    return respond({ok: true});
  }
  const data = await request.json();
  if (data.id !== id || !Array.isArray(data.messages) || !Array.isArray(data.files))
    return respond({error: '研究会话格式错误'}, 400);
  const prev = request.headers.get('if-match');
  const result = await bucket.put(key, JSON.stringify(data), {
    onlyIf: prev ? {etagMatches: prev} : {etagDoesNotMatch: '*'},
    customMetadata: {title: String(data.title || '研究').slice(0, 90)},
  });
  if (!result) return respond({error: '云端会话已有新版本，请先载入或另存一份。'}, 409);
  return respond({etag: result.etag});
}
