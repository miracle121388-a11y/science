import test from 'node:test';
import assert from 'node:assert/strict';
import {jobRoute, cloudRoute} from '../jobs.mjs';
import {validateDiagram} from '../public/graph-edit.js';
import {infer} from '../public/logic.js';
import {identity} from '../public/algebra.js';
class Bucket {
  items = new Map();
  async get(k) {
    const v = this.items.get(k);
    return v && {json: async () => JSON.parse(v.value), body: v.value, etag: v.tag};
  }
  async put(k, value, o = {}) {
    const old = this.items.get(k),
      rule = o.onlyIf;
    if (rule?.etagDoesNotMatch === '*' && old) return null;
    if (rule?.etagMatches && old?.tag !== rule.etagMatches) return null;
    const tag = crypto.randomUUID();
    this.items.set(k, {value, tag, meta: o.customMetadata});
    return {etag: tag};
  }
  async list({prefix}) {
    return {
      objects: [...this.items]
        .filter(([k]) => k.startsWith(prefix))
        .map(([key, v]) => ({key, etag: v.tag, uploaded: new Date(), customMetadata: v.meta})),
      truncated: false,
    };
  }
}
function req(path, who, method = 'GET', body, headers = {}) {
  return new Request('https://private.example' + path, {
    method,
    headers: {'oai-authenticated-user-id': who, ...headers},
    body: body && JSON.stringify(body),
  });
}
test('private cloud snapshots reject stale writes and separate users', async () => {
  const env = {BUCKET: new Bucket()},
    id = crypto.randomUUID(),
    key = '/api/cloud/' + id,
    data = {id, title: '力学', messages: [], files: []};
  const response = await cloudRoute(req(key, 'a', 'PUT', data), env);
  const {etag} = await response.json();
  assert.ok(etag);
  assert.equal((await cloudRoute(req(key, 'a', 'PUT', data), env)).status, 409);
  assert.equal(
    (await cloudRoute(req(key, 'a', 'PUT', {...data, title: '修改'}, {'If-Match': etag}), env))
      .status,
    200,
  );
  assert.equal((await cloudRoute(req(key, 'b'), env)).status, 404);
  assert.equal((await (await cloudRoute(req('/api/cloud', 'a'), env)).json()).rows.length, 1);
});
test('reopening an in-flight job reuses execution and returns its retained result', async () => {
  const env = {BUCKET: new Bucket()},
    path = '/api/jobs/' + crypto.randomUUID();
  let done,
    runs = 0;
  const started = new Promise((ok) => (done = ok));
  let task;
  const ctx = {waitUntil: (p) => (task = p)};
  const execute = async () => {
    runs++;
    await started;
    return Response.json({result: 7});
  };
  await jobRoute(req(path, 'a', 'POST', {prompt: '验收'}), env, ctx, execute);
  const second = await jobRoute(req(path, 'a', 'POST', {prompt: '重试'}), env, ctx, execute);
  assert.equal((await second.json()).status, 'running');
  assert.equal(runs, 1);
  done();
  await task;
  const result = await (await jobRoute(req(path, 'a'), env, ctx, execute)).json();
  assert.deepEqual(result.data, {result: 7});
  assert.equal((await jobRoute(req(path, 'b'), env, ctx, execute)).status, 404);
});
test('DAG edits reject a cycle and a dangling dependency', () => {
  const nodes = ['a', 'b'].map((id) => ({label: id, id, lane: 0})),
    edge = {from: 'a', to: 'b'};
  assert.ok(validateDiagram({nodes, edges: [edge]}));
  assert.throws(() => validateDiagram({nodes, edges: [edge, {from: 'b', to: 'a'}]}));
  assert.throws(() => validateDiagram({nodes, edges: [{from: 'z', to: 'a'}]}));
});
test('logical implication and exact polynomial identity', () => {
  const v = infer({
    facts: ['metal(cu)'],
    rules: [{if: ['metal(?x)'], then: 'conductor(?x)'}],
    queries: ['conductor(cu)', 'conductor(wood)'],
  });
  assert.deepEqual(
    v.queries.map((q) => q.derived),
    [true, false],
  );
  assert.deepEqual(v.facts.at(-1).parents, ['metal(cu)']);
  assert.ok(identity('(a+b)^2', 'a^2+2*a*b+b^2').proved);
  assert.equal(identity('a/3', 'a/2').proved, false);
});
