// Сборка моделей в public/models. node tools/bake/run.ts [часть имени] [--force]. Печёт только изменённое, в несколько потоков.
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker } from 'node:worker_threads';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { Defined } from '../../models/kit/define.ts';
import { triangles } from '../../src/view/render/model.ts';
import { checkModel, checkSteps } from './check-models.ts';
import { finish } from './thin.ts';
import { fingerprint, nameOf, readBaked, ROOT, save, sources, targetOf } from './store.ts';

type Job = { file: string; from: string };
type Done = Job & { error?: string; issues: string[]; tris: number[]; size: number; ms: number; parts: string };

async function bake({ file, from }: Job): Promise<Done> {
  const t = performance.now(), none = { file, from, tris: [], size: 0, parts: '' };
  try {
    const spec = ((await import(pathToFileURL(join(ROOT, file)).href)) as { default: Defined }).default, r = spec.bake(), issues = [...r.issues, ...checkModel(r.model, spec), ...checkSteps(r.model)], model = finish(nameOf(file), r.model);
    const size = save(targetOf(file), { ...model, made: { from, issues } }), sum = new Map<string, number>();
    for (const p of r.parts) sum.set(p.name, (sum.get(p.name) ?? 0) + p.tris);
    return { file, from, issues, size, tris: model.lods.map(triangles), ms: performance.now() - t, parts: [...sum].map(([n, k]) => `${n} ${k}`).join(', ') };
  } catch (e) { return { ...none, issues: [], ms: performance.now() - t, error: (e as Error).stack ?? String(e) }; }
}

async function main(): Promise<void> {
  const args = process.argv.slice(2), force = args.includes('--force'), filter = args.find((a) => !a.startsWith('--')) ?? '', all = sources(filter), t = performance.now();
  if (!all.length) throw new Error(`нет моделей с именем «${filter}»: ищу models/**/*.model.ts`);
  const jobs = all.map((file) => ({ file, from: fingerprint(file) })), old = new Map(jobs.map((j) => [j.file, readBaked(targetOf(j.file))]));
  const queue = jobs.filter((j) => force || old.get(j.file)?.made?.from !== j.from), total = queue.length;
  let bad = 0;
  const tell = (name: string, issues: string[]): void => { if (!issues.length) return; bad++; for (const i of issues) console.log(`  ✗ ${name}: ${i}`); };
  for (const j of jobs) if (!queue.includes(j)) tell(nameOf(j.file), old.get(j.file)!.made.issues);
  await Promise.all(Array.from({ length: Math.min(5, availableParallelism(), total) }, () => new Promise<void>((ok, fail) => {
    const w = new Worker(new URL(import.meta.url)), next = (): void => { const j = queue.shift(); if (j) w.postMessage(j); else void w.terminate().then(() => ok()); };
    w.on('message', (d: Done) => {
      console.log(`${nameOf(d.file)}: ${d.tris.join(' / ')} тр., ${(d.size / 1024).toFixed(0)} КБ, ${(d.ms / 1000).toFixed(1)} с${args.includes('--parts') ? `\n  ${d.parts}` : ''}`);
      if (d.error) { bad++; console.log(`  ✗ ${d.error}`); } else tell(nameOf(d.file), d.issues);
      next();
    });
    w.on('error', fail);
    next();
  })));
  console.log(`Моделей ${all.length}, испечено ${total}, с проблемами ${bad}, ${((performance.now() - t) / 1000).toFixed(1)} с`);
  if (bad) process.exitCode = 1;
}

if (isMainThread) await main();
else parentPort!.on('message', async (j: Job) => parentPort!.postMessage(await bake(j)));
