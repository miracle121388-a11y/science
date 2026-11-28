import {readFile, mkdir, copyFile, readdir} from 'node:fs/promises';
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
        : file.endsWith('.wasm')
          ? 'application/wasm'
          : 'text/plain';
  await add('/' + file, 'public/' + file, type);
}
import {vendors} from './vendors.mjs';
for (const [url, bytes] of Object.entries(await vendors())) {
  const mime = url.endsWith('.wasm') ? 'application/wasm' : 'text/javascript';
  assets[url] = {mime, data: gzipSync(bytes, {level: 9}).toString('base64')};
}
const code = `import {api} from './api.mjs';
const assets=${JSON.stringify(assets)};
export default {async fetch(request,env,ctx){const p=new URL(request.url).pathname;if(p.startsWith('/api/'))return api(request,env,ctx);const a=assets[p==='/'?'/index.html':p];if(!a)return new Response('Not found',{status:404});const bin=atob(a.data),bytes=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);const ct=a.mime==='application/wasm'?a.mime:a.mime+'; charset=utf-8';return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')),{headers:{'Content-Type':ct,'X-Content-Type-Options':'nosniff'}})}};`;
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
