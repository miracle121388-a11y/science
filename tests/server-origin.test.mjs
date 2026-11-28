import test from 'node:test';
import assert from 'node:assert/strict';
import {createAppServer, isAllowedOrigin} from '../server.mjs';

test('isAllowedOrigin permits localhost, reverse-proxy Host/X-Forwarded-Host, and APP_URL while blocking foreign origins', () => {
  assert.equal(isAllowedOrigin(null, new Headers(), 3000), true);
  assert.equal(isAllowedOrigin('http://localhost:3000', new Headers(), 3000), true);
  assert.equal(isAllowedOrigin('http://127.0.0.1:3000', new Headers(), 3000), true);

  const cloudRunHeaders = new Headers({
    host: 'ais-dev-demo-123.asia-east1.run.app',
    'x-forwarded-proto': 'https',
  });
  assert.equal(
    isAllowedOrigin('https://ais-dev-demo-123.asia-east1.run.app', cloudRunHeaders, 3000),
    true,
  );

  const proxyHeaders = new Headers({
    host: '127.0.0.1:3000',
    'x-forwarded-host': 'ais-pre-demo.run.app, proxy.internal',
    'x-forwarded-proto': 'https',
  });
  assert.equal(isAllowedOrigin('https://ais-pre-demo.run.app', proxyHeaders, 3000), true);

  assert.equal(
    isAllowedOrigin('https://ais-dev-app.run.app', new Headers({host: '127.0.0.1:3000'}), 3000, 'https://ais-dev-app.run.app'),
    true,
  );

  assert.equal(isAllowedOrigin('https://evil.example', cloudRunHeaders, 3000, ''), false);
  assert.equal(isAllowedOrigin('not-a-url', new Headers(), 3000, ''), false);
});

test('createAppServer accepts same-origin reverse-proxy API requests and returns JSON 403 for cross-origin requests', async () => {
  const server = createAppServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const {port} = server.address();
  try {
    const allowedRes = await fetch(`http://127.0.0.1:${port}/api/health`, {
      headers: {
        Origin: 'https://ais-dev-demo.asia-east1.run.app',
        'X-Forwarded-Host': 'ais-dev-demo.asia-east1.run.app',
        'X-Forwarded-Proto': 'https',
      },
    });
    assert.equal(allowedRes.status, 200);
    const health = await allowedRes.json();
    assert.equal(health.provider, 'DeepSeek');

    const deniedRes = await fetch(`http://127.0.0.1:${port}/api/health`, {
      headers: {
        Origin: 'https://evil.example',
        'X-Forwarded-Host': 'ais-dev-demo.asia-east1.run.app',
        'X-Forwarded-Proto': 'https',
      },
    });
    assert.equal(deniedRes.status, 403);
    const errBody = await deniedRes.json();
    assert.equal(errBody.error, '来源校验失败');
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
