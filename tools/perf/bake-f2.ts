// Bakes F2 reference models with its own generator into .cache/T02/m. node tools/perf/bake-f2.ts [name…]
import { existsSync, mkdirSync, writeFileSync, readdirSync, readFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { join } from 'node:path';

const root = join(import.meta.dirname, '../..');
const out = join(root, '.cache/T02/m');
const src = join(root, 'references/src/F2');
type Group = { idx: ArrayLike<number> };
type Built = { groups: Record<string, Group>; meta: object };
const models = (): Promise<{ MODELS: Record<string, () => Built> }> => import(join(src, 'models.js'));

if (process.argv[2] === '--one') {
  const { MODELS } = await models();
  const { pack } = await import(join(src, 'core.js'));
  for (const n of process.argv.slice(3)) {
    const r = MODELS[n]();
    const tris = Object.fromEntries(Object.entries(r.groups).map(([k, g]) => [k, g.idx.length / 3]));
    writeFileSync(join(out, n + '.bin'), pack(r.groups));
    writeFileSync(join(out, n + '.json'), JSON.stringify({ ...r.meta, tris }));
    console.log(n, JSON.stringify(tris));
  }
} else {
  mkdirSync(out, { recursive: true });
  const only = process.argv.slice(2);
  const { MODELS } = await models();
  const jobs = Object.keys(MODELS).filter((n) => (!only.length || only.some((o) => n.startsWith(o))) && !existsSync(join(out, n + '.json')));
  const heavy = /^(arch|hero|mob|prop_bridge)/;
  jobs.sort((a, b) => Number(heavy.test(b)) - Number(heavy.test(a)));
  const run = async (): Promise<void> => {
    for (let n = jobs.shift(); n; n = jobs.shift()) {
      const code = await new Promise((done) => spawn(process.execPath, [import.meta.filename, '--one', n!], { stdio: 'inherit' }).on('exit', done));
      if (code !== 0) { console.error('did not bake', n); process.exitCode = 1; }
    }
  };
  await Promise.all(Array.from({ length: 6 }, run));
  const list = readdirSync(out).filter((f) => f.endsWith('.json') && f !== 'index.json');
  writeFileSync(join(out, 'index.json'), JSON.stringify(Object.fromEntries(list.map((f) => [f.slice(0, -5), JSON.parse(readFileSync(join(out, f), 'utf8'))]))));
}
