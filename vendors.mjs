import {build} from 'esbuild';
import {readFile} from 'node:fs/promises';

export function splitScryerBundle(rawSource) {
  const match = rawSource.match(
    /var scryer_prolog_bg_default = __toBinary\("([A-Za-z0-9+/=]+)"\);/,
  );
  if (!match) {
    throw new Error('Unable to extract embedded WASM binary from scryer/dist/scryer.js');
  }
  const wasmBytes = Buffer.from(match[1], 'base64');
  let jsSource = rawSource.replace(
    /var scryer_prolog_bg_default = __toBinary\("[A-Za-z0-9+/=]+"\);/,
    'var scryer_prolog_bg_default = null;',
  );
  const initPattern = /var initOnce =[\s\S]*?__name\(init2, "init"\);/;
  if (!initPattern.test(jsSource)) {
    throw new Error('Unable to patch Scryer WASM init() bootstrap in scryer/dist/scryer.js');
  }
  const lazyInit = `var compiledWasmModule = null;
var initOnce = null;
async function init2(moduleOrPath) {
  if (!initOnce) {
    initOnce = (async () => {
      let mod = moduleOrPath;
      if (!mod) {
        const wasmUrl = new URL('/scryer_prolog_bg.wasm', import.meta.url);
        const res = await fetch(wasmUrl);
        if (!res.ok) throw new Error('Failed to load Scryer WASM: HTTP ' + res.status);
        const ct = (res.headers.get('content-type') || '').toLowerCase().split(';')[0].trim();
        if (typeof WebAssembly.compileStreaming === 'function' && ct === 'application/wasm') {
          compiledWasmModule = await WebAssembly.compileStreaming(res);
        } else {
          compiledWasmModule = await WebAssembly.compile(await res.arrayBuffer());
        }
        mod = compiledWasmModule;
      } else if (mod instanceof WebAssembly.Module) {
        compiledWasmModule = mod;
      } else if (ArrayBuffer.isView(mod) || mod instanceof ArrayBuffer) {
        compiledWasmModule = await WebAssembly.compile(mod);
        mod = compiledWasmModule;
      }
      await scryer_prolog_default({ module_or_path: mod });
      return compiledWasmModule;
    })().catch((err) => {
      initOnce = null;
      throw err;
    });
  }
  return initOnce;
}
__name(init2, "init");`;
  jsSource = jsSource.replace(initPattern, lazyInit);
  jsSource = jsSource.replace(/\/\/# sourceMappingURL=.*$/m, '');
  return {
    jsBytes: Buffer.from(jsSource, 'utf8'),
    wasmBytes,
    jsSource,
  };
}

export async function vendors() {
  const [rich, graphEngine] = await Promise.all([
    build({
      entryPoints: ['rich.mjs'],
      bundle: true,
      format: 'esm',
      platform: 'browser',
      write: false,
      minify: true,
    }),
    build({
      entryPoints: ['graph-engine.mjs'],
      bundle: true,
      format: 'iife',
      platform: 'browser',
      write: false,
      minify: true,
    }),
  ]);
  const scryerRaw = await readFile('node_modules/scryer/dist/scryer.js', 'utf8');
  const {jsBytes, wasmBytes} = splitScryerBundle(scryerRaw);
  return {
    '/rich.js': rich.outputFiles[0].contents,
    '/graph-engine.js': graphEngine.outputFiles[0].contents,
    '/pdf.mjs': await readFile('node_modules/pdfjs-dist/build/pdf.min.mjs'),
    '/pdf.worker.mjs': await readFile('node_modules/pdfjs-dist/build/pdf.worker.min.mjs'),
    '/scryer.js': jsBytes,
    '/scryer_prolog_bg.wasm': wasmBytes,
  };
}
