// Собирает пробу в один файл, который открывается двойным щелчком без сервера: node tools/perf/pack.ts [out=путь]
import { build, type Rollup } from 'vite';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { cache, needProbe, root } from './browser.ts';

needProbe();
const out = resolve(process.argv.find((a) => a.startsWith('out='))?.slice(4) ?? join(root, 'shots/T02/proba.html'));
const result = (await build({
  root, configFile: false, logLevel: 'warn', publicDir: false,
  build: { write: false, target: 'es2022', rollupOptions: { input: join(root, 'tools/perf/page.ts'), output: { codeSplitting: false } } },
})) as Rollup.RollupOutput;
// закрывающий тег внутри строки оборвал бы скрипт
const code = result.output.flatMap((f) => (f.type === 'chunk' ? [f.code] : [])).join('\n').replaceAll('</script', '<\\/script');
const data = [0, 1].map((i) => `<script type="text/plain" id="shot-${i}">${gzipSync(readFileSync(join(cache, `probe-${i}.json`)), { level: 9 }).toString('base64')}</script>`);
const loader = `<script>window.__PROBE=async(i)=>{const b=Uint8Array.from(atob(document.getElementById('shot-'+i).textContent),(c)=>c.charCodeAt(0));return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).json();};</script>`;
const page = readFileSync(join(root, 'dev/render.html'), 'utf8');
const html = page.replace(/<script type="module"[^>]*><\/script>/, () => `${data.join('\n')}\n${loader}\n<script type="module">${code}</script>`);
if (html === page) throw new Error('в dev/render.html не нашлось места для скрипта');
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, html);
console.log(out, (html.length / 1048576).toFixed(1) + ' МБ');
