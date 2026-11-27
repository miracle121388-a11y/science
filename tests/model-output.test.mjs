import test from 'node:test';
import assert from 'node:assert/strict';
import {api} from '../api.mjs';

test('malformed model output retries once inside the same request and preserves the approved question', async (t) => {
  const requests = [];
  const route = {
    label: '仪器偏置',
    hypothesis: '读数受仪器影响',
    criterion: '比较独立仪器',
    need: '同历元读数',
  };
  t.mock.method(globalThis, 'fetch', async (_upstream, options) => {
    requests.push(JSON.parse(options.body));
    const content = requests.length === 1 ? '{"bad":1,}' : JSON.stringify({routes: [route]});
    return Response.json({choices: [{message: {content}, finish_reason: 'stop'}]});
  });
  const question = '两次读数有偏差';
  const response = await api(
    new Request('https://example.test/api/research', {
      method: 'POST',
      body: JSON.stringify({phase: 'outline', prompt: question}),
    }),
    {DEEPSEEK_API_KEY: 'test-only'},
  );
  assert.equal(response.status, 200);
  assert.equal((await response.json()).outline.hypothesis, route.hypothesis);
  assert.equal(requests.length, 2);
  assert.ok(requests[1].messages.some((m) => m.content.includes(question)));
});
