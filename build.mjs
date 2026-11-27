import {readFile, writeFile, mkdir, copyFile, readdir} from 'node:fs/promises';
import {gzipSync} from 'node:zlib';
import {build} from 'esbuild';
const assets = {};
async function add(url, file, mime) {
  assets[url] = {mime, data: gzipSync(await readFile(file), {level: 9}).toString('base64')};
}
for (const file of await readdir('public')) {
  if (file.endsWith('.test.mjs')) continue;
  const type = file.endsWith('.css')
    ? 'text/css'
    : file.endsWith('.html')
      ? 'text/html'
      : file.endsWith('.js')
        ? 'text/javascript'
        : 'text/plain';
  await add('/' + file, 'public/' + file, type);
}
import {vendors} from './vendors.mjs';
for (const [url, bytes] of Object.entries(await vendors()))
  assets[url] = {mime: 'text/javascript', data: gzipSync(bytes).toString('base64')};
const code = `import {api} from './api.mjs';
const assets=${JSON.stringify(assets)};
export default {async fetch(request,env,ctx){const p=new URL(request.url).pathname;if(p.startsWith('/api/'))return api(request,{...env,requiresSignIn:!request.headers.get('oai-authenticated-user-id')},ctx);const a=assets[p==='/'?'/index.html':p];if(!a)return new Response('Not found',{status:404});const bytes=Uint8Array.from(atob(a.data),c=>c.charCodeAt(0));return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')),{headers:{'Content-Type':a.mime+'; charset=utf-8','X-Content-Type-Options':'nosniff'}})}};`;
await mkdir('dist/.openai', {recursive: true});
await copyFile('.openai/hosting.json', 'dist/.openai/hosting.json');
await build({
  stdin: {contents: code, resolveDir: process.cwd(), sourcefile: 'worker.mjs'},
  outfile: 'dist/server/index.js',
  bundle: true,
  platform: 'browser',
  format: 'esm',
  target: 'es2022',
});
console.log('Worker built with ' + Object.keys(assets).length + ' assets.');
