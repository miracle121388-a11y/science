import {build} from 'esbuild';
import {readFile} from 'node:fs/promises';
export async function vendors() {
  const rich = await build({
    entryPoints: ['rich.mjs'],
    bundle: true,
    format: 'esm',
    platform: 'browser',
    write: false,
    minify: true,
  });
  return {
    '/rich.js': rich.outputFiles[0].contents,
    '/pdf.mjs': await readFile('node_modules/pdfjs-dist/build/pdf.min.mjs'),
    '/pdf.worker.mjs': await readFile('node_modules/pdfjs-dist/build/pdf.worker.min.mjs'),
  };
}
