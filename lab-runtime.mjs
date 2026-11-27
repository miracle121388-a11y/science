import {coreFiles, packages, distribution} from './public/lab-manifest.js';

const filenames = new Set([
  ...Object.keys(coreFiles),
  ...Object.values(packages).map((p) => p.file),
]);
export async function labRuntime(request) {
  if (!['GET', 'HEAD'].includes(request.method))
    return new Response('Method not allowed', {status: 405, headers: {Allow: 'GET, HEAD'}});
  const name = new URL(request.url).pathname.slice('/api/lab-runtime/'.length);
  if (!filenames.has(name)) return new Response('Unknown runtime asset', {status: 404});
  for (const host of ['cdn.jsdelivr.net', 'fastly.jsdelivr.net']) {
    try {
      const url = new URL(distribution + name);
      url.hostname = host;
      const response = await fetch(url, {
        method: request.method,
        redirect: 'error',
        credentials: 'omit',
        signal: AbortSignal.timeout(45000),
      });
      if (!response.ok) {
        await response.body?.cancel();
        continue;
      }
      const type = name.endsWith('.js')
        ? 'text/javascript'
        : name.endsWith('.json')
          ? 'application/json'
          : name.endsWith('.wasm')
            ? 'application/wasm'
            : 'application/octet-stream';
      return new Response(response.body, {
        headers: {
          'Content-Type': type,
          'Cache-Control': 'public, max-age=31536000, immutable',
          'X-Content-Type-Options': 'nosniff',
        },
      });
    } catch {
      /* Another public mirror can serve the same pinned file. */
    }
  }
  return new Response('当前无法连接科学运行库下载源。', {status: 502});
}
