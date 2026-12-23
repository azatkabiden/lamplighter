// node tools/bot/spoil.ts [--threads 3] [--only 05,17]     порчи sim по одной: сторож обязан поймать каждую
// Каждая порча меняет одно место в своей копии исходников (.cache/bot-spoil-…) и играет, пока сторож не найдёт ошибку. Код 1: порча прошла молча или место в sim сменилось.
import { spawn } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { runAll, SLOW } from './run.ts';
import { readPlan, writePlan } from './scene.ts';
import { PLANS, SPOILS } from './spoils.ts';

const ROOT = resolve(import.meta.dirname, '../..');
/** Без порчи на этих же планах чисто: иначе порчу «поймала» бы чужая ошибка. */
async function clean(threads: number): Promise<boolean> {
  const bad = (await runAll(Object.values(PLANS).map((text) => readPlan(text.split(' '))), threads)).filter((r) => r.found);
  for (const { plan, found } of bad) console.log(`✗ без порчи, ${writePlan(plan)}: ${found!.kind}, шаг ${found!.step}: ${found!.what}`);
  return !bad.length;
}
/** Играет в копии, пока сторож молчит. */
async function hunt(names: string[]): Promise<void> {
  for (const name of [...new Set([...names, ...Object.keys(PLANS)])]) {
    const [r] = await runAll([readPlan(PLANS[name].split(' '))], 1, () => {}, 20);
    const what = r.found ? `${r.found.kind}, ${name}, шаг ${r.found.step}: ${r.found.what}` : r.ms > SLOW * 2 ? `предупреждение, ${name}: шаг ${r.ms.toFixed(1)} мс` : '';
    if (what) { console.log(what); return; }
  }
  process.exitCode = 2;
}

if (import.meta.main) {
  const args = process.argv.slice(2), opt = (key: string, or: string): string => { const i = args.indexOf(key); return i < 0 ? or : args.splice(i, 2)[1]; };
  const threads = Number(opt('--threads', '3')), only = opt('--only', '').split(',').filter(Boolean), plans = opt('--hunt', '-');
  if (plans !== '-') await hunt(plans.split(',').filter(Boolean));
  else if (!(await clean(threads))) process.exitCode = 1;
  else {
    const list = SPOILS.filter(([name]) => !only.length || only.some((o) => name.startsWith(o))), home = join(ROOT, `.cache/bot-spoil-${process.pid}`);
    let at = 0, silent = 0;
    process.on('exit', () => rmSync(home, { recursive: true, force: true }));
    for (const [signal, code] of [['SIGINT', 130], ['SIGTERM', 143]] as const) process.once(signal, () => process.exit(code));
    await Promise.all(Array.from({ length: Math.min(threads, list.length) }, async (_, k) => {
      const dir = join(home, String(k));
      mkdirSync(dir, { recursive: true });
      for (const f of ['src', 'tools', 'package.json', 'tsconfig.json']) cpSync(join(ROOT, f), join(dir, f), { recursive: true });
      symlinkSync(join(ROOT, 'node_modules'), join(dir, 'node_modules'));
      while (at < list.length) {
        const [name, file, from, to, first = ''] = list[at++], path = join(dir, 'src/sim', file), was = readFileSync(path, 'utf8'), n = was.split(from).length - 1, start = performance.now();
        if (n !== 1) { silent++; console.log(`✗ ${name}: место в ${file} встретилось ${n} раз, поправь порчу`); continue; }
        writeFileSync(path, was.replace(from, () => to));
        const out = await new Promise<string>((ok) => {
          const p = spawn(process.execPath, ['--no-warnings', 'tools/bot/spoil.ts', '--hunt', first], { cwd: dir }), text: string[] = [];
          for (const io of [p.stdout, p.stderr]) io.on('data', (b: Buffer) => text.push(b.toString()));
          p.on('close', (code) => ok(code === 0 ? text.join('').trim() : code === 2 ? '' : `!${text.join('').trim().slice(-300)}`));
        });
        writeFileSync(path, was);
        const bad = !out || out[0] === '!';
        if (bad) silent++;
        console.log(`${bad ? '✗' : '✓'} ${name} (${((performance.now() - start) / 1000).toFixed(0)} с): ${out || 'прошла молча'}`);
      }
    }));
    console.log(`поймано ${list.length - silent} из ${list.length}`);
    process.exitCode = silent ? 1 : 0;
  }
}
