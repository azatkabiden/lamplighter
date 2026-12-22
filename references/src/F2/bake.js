// Запекает модели в .cache/refs-F2/m (только изменившиеся). bun bake.js [имя…]
import { mkdirSync, existsSync, writeFileSync, readFileSync, readdirSync } from 'fs';
import { join, dirname } from 'path';
import { pack } from './core.js';
const D = dirname(new URL(import.meta.url).pathname), OUT = join(D, '../../../.cache/refs-F2/m'); mkdirSync(OUT, { recursive: true });
const DEP = { hero: ['core', 'sheet', 'kit', 'hero'], mob: ['core', 'gear', 'mobs'], arch: ['core', 'arch'], prop: ['core', 'gear', 'props'], nat: ['core', 'gear', 'nature'], find: ['core', 'gear', 'nature', 'finds'] };
if (process.argv[2] === '--one') {
  const { MODELS } = await import('./models.js'); const n = process.argv[3], t = performance.now(), r = MODELS[n](); writeFileSync(join(OUT, n + '.bin'), pack(r.groups)); const tris = Object.values(r.groups).reduce((s, g) => s + g.idx.length / 3, 0); writeFileSync(join(OUT, n + '.json'), JSON.stringify({ ...r.meta, tris })); console.log(n, tris, 'tris', ((performance.now() - t) / 1000).toFixed(1) + 's');
} else {
  const { MODELS } = await import('./models.js'); const only = process.argv.slice(2), jobs = [];
  for (const n of Object.keys(MODELS)) { if (only.length && !only.some((o) => n.startsWith(o))) continue; const dep = DEP[n.split('_')[0]] || ['core']; const h = Bun.hash(dep.map((f) => readFileSync(join(D, f + '.js'), 'utf8')).join('')).toString(16), hf = join(OUT, n + '.h'); if (existsSync(hf) && readFileSync(hf, 'utf8') === h && existsSync(join(OUT, n + '.bin'))) continue; jobs.push([n, h, hf]); }
  const run = async () => { for (;;) { const j = jobs.shift(); if (!j) return; const p = Bun.spawn(['bun', join(D, 'bake.js'), '--one', j[0]], { stdout: 'inherit', stderr: 'inherit' }); if ((await p.exited) === 0) writeFileSync(j[2], j[1]); else { console.log('ОШИБКА', j[0]); process.exitCode = 1; } } };
  const heavy = ['arch_tower', 'prop_bridge', 'arch_ruins', 'hero_fight', 'hero_calm', 'mob_brute']; jobs.sort((a, b) => heavy.includes(b[0]) - heavy.includes(a[0])); await Promise.all(Array.from({ length: 7 }, run));
  writeFileSync(join(OUT, 'index.json'), JSON.stringify(Object.fromEntries(readdirSync(OUT).filter((f) => f.endsWith('.json') && f !== 'index.json').map((f) => [f.slice(0, -5), JSON.parse(readFileSync(join(OUT, f), 'utf8'))]))));
}
