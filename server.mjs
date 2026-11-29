import http from 'node:http';
import {existsSync, readFileSync} from 'node:fs';
import {readFile} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {sharedTrees} from './shared-trees.mjs';
import {api} from './api.mjs';
const root = path.dirname(fileURLToPath(import.meta.url));
try {
  process.loadEnvFile(path.join(root, '.env.local'));
} catch (e) {
  if (e.code !== 'ENOENT') throw e;
}
if (!process.env.DEEPSEEK_API_KEY) {
  const llmEnvPath = path.join(os.homedir(), '.llmenv');
  if (existsSync(llmEnvPath)) {
    for (const rawLine of readFileSync(llmEnvPath, 'utf8').split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) continue;
      const body = line.replace(/^export\s+/, '');
      const eq = body.indexOf('=');
      if (eq <= 0) continue;
      const key = body.slice(0, eq).trim();
      if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key) || process.env[key]) continue;
      let val = body.slice(eq + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      process.env[key] = val;
    }
  }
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
  '.wasm': 'application/wasm',
};
export function contentTypeFor(name) {
  const ext = path.extname(name);
  const contentType = mime[ext] || 'application/octet-stream';
  return ext === '.wasm' ? contentType : contentType + '; charset=utf-8';
}
import {vendors} from './vendors.mjs';
const vendorFiles = await vendors();
export function isAllowedOrigin(origin, headers, listenPort = port, appUrl = process.env.APP_URL) {
  if (!origin) return true;
  let originUrl;
  try {
    originUrl = new URL(origin);
  } catch {
    return false;
  }
  const localOrigins = new Set([
    `http://localhost:${listenPort}`,
    `http://127.0.0.1:${listenPort}`,
    `https://localhost:${listenPort}`,
    `https://127.0.0.1:${listenPort}`,
  ]);
  if (localOrigins.has(originUrl.origin)) return true;
  if (appUrl) {
    try {
      if (new URL(appUrl).origin === originUrl.origin) return true;
    } catch {}
  }
  const hostCandidates = [
    ...(headers.get('x-forwarded-host') || '').split(','),
    ...(headers.get('host') || '').split(','),
  ]
    .map((h) => h.trim().toLowerCase())
    .filter(Boolean);
  if (hostCandidates.includes(originUrl.host.toLowerCase())) return true;
  return false;
}
export function createAppServer() {
  return http.createServer(async (req, res) => {
    try {
      const u = new URL(req.url, 'http://127.0.0.1:' + port);
      if (u.pathname.startsWith('/api/')) {
        const headers = new Headers();
        for (const [k, v] of Object.entries(req.headers)) {
          if (typeof v === 'string') headers.set(k, v);
        }
        const origin = headers.get('origin');
        if (!isAllowedOrigin(origin, headers, port)) {
          res.writeHead(403, {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'no-store',
          });
          res.end(JSON.stringify({error: '来源校验失败'}));
          return;
        }
        const forwardedProto = (headers.get('x-forwarded-proto') || '').split(',')[0].trim() || 'http';
        const forwardedHost = (headers.get('x-forwarded-host') || headers.get('host') || '')
          .split(',')[0]
          .trim();
        const reqOrigin = origin || (forwardedHost ? `${forwardedProto}://${forwardedHost}` : u.origin);
        const w = new Request(reqOrigin + u.pathname + u.search, {
          method: req.method,
          headers,
          ...(['POST', 'PUT'].includes(req.method) ? {body: req, duplex: 'half'} : {}),
        });
        const result = /^\/api\/trees(?:\/|$)/.test(u.pathname) ? await sharedTrees(w) : await api(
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
        'Content-Type': contentTypeFor(name),
        'Cache-Control': 'no-cache',
        'X-Content-Type-Options': 'nosniff',
      });
      res.end(data);
    } catch {
      res.writeHead(404);
      res.end('Not found');
    }
  });
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  createAppServer().listen(port, '127.0.0.1', () => console.log('象理 http://127.0.0.1:' + port));
}
