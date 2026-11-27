import http from 'node:http';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {api} from './api.mjs';
const root = path.dirname(fileURLToPath(import.meta.url));
try {
  process.loadEnvFile(path.join(root, '.env.local'));
} catch (e) {
  if (e.code !== 'ENOENT') throw e;
}
const port = Number(process.env.PORT || 8765);
export const mime = {
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.css': 'text/css',
  '.html': 'text/html',
  '.json': 'application/json',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain',
};
import {vendors} from './vendors.mjs';
const vendorFiles = await vendors();
http
  .createServer(async (req, res) => {
    try {
      const u = new URL(req.url, 'http://127.0.0.1:' + port);
      if (u.pathname.startsWith('/api/')) {
        const headers = new Headers();
        for (const [k, v] of Object.entries(req.headers)) {
          if (typeof v === 'string') headers.set(k, v);
        }
        const origin = headers.get('origin');
        if (origin && !['http://localhost:' + port, 'http://127.0.0.1:' + port].includes(origin)) {
          res.writeHead(403);
          res.end();
          return;
        }
        const w = new Request((origin || u.origin) + u.pathname, {
          method: req.method,
          headers,
          ...(['POST', 'PUT'].includes(req.method) ? {body: req, duplex: 'half'} : {}),
        });
        const result = await api(
          w,
          {...process.env, LOCAL_RUNTIME: true},
          {waitUntil: (promise) => promise.catch(() => {})},
        );
        res.writeHead(result.status, Object.fromEntries(result.headers));
        res.end(Buffer.from(await result.arrayBuffer()));
        return;
      }
      let name = u.pathname === '/' ? '/index.html' : u.pathname;
      if (!/^\/[A-Za-z0-9_.-]+$/.test(name) || name.endsWith('.test.mjs')) throw Error('missing');
      const data = vendorFiles[name] || (await readFile(path.join(root, 'public' + name)));
      res.writeHead(200, {
        'Content-Type':
          (mime[path.extname(name)] || 'application/octet-stream') + '; charset=utf-8',
        'Cache-Control': 'no-cache',
        'X-Content-Type-Options': 'nosniff',
      });
      res.end(data);
    } catch {
      res.writeHead(404);
      res.end('Not found');
    }
  })
  .listen(port, '127.0.0.1', () => console.log('象理 http://127.0.0.1:' + port));
