// node tools/level/soak.ts [--count 10000] [--world sample] [--threads 6]
// Builds maps of all levels, difficulties and Abyss floors and checks each anew. Counts CPU time: neighbors don't interfere.
import { parseArgs } from 'node:util';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { build, pools } from '../../src/sim/level/build.ts';
import { inspect } from '../../src/sim/level/inspect.ts';
import { bankOf, specOf } from './bank.ts';

interface Part { from: number; to: number; world: string }
interface Result { maps: number; errors: string[]; times: number[]; cold: number; sums: Record<string, number[]>; distinct: string[] }

function run({ from, to, world }: Part): Result {
  const bank = bankOf(world), r: Result = { maps: 0, errors: [], times: [], cold: 0, sums: {}, distinct: [] };
  const fights = new Map<string, Set<string>>();
  for (let i = from; i < to; i++) {
    const spec = specOf(i, world);
    try {
      const t = process.threadCpuUsage();
      const map = build(spec, bank);
      const used = process.threadCpuUsage(t);
      const ms = (used.user + used.system) / 1000;
      // A thread's first map runs cold code: its time separately.
      if (i === from) r.cold = ms; else r.times.push(ms);
      r.maps++;
      for (const e of inspect(map, spec)) r.errors.push(`${spec.level} ${spec.difficulty} seed ${i}: ${e}`);
      if (i % 20 === 0 && JSON.stringify(build(spec, bank)) !== JSON.stringify(map)) r.errors.push(`${spec.level} seed ${i}: the map differs the second time`);
      const add = (k: string, v: number): void => { (r.sums[k] ??= []).push(v); };
      const kind = spec.kind === 'abyss' ? 'floor' : 'level', n = (...k: string[]): number => map.spots.filter((s) => k.includes(s.kind)).length;
      add(`${kind}: pieces`, map.pieces.length); add(`${kind}: chests`, n('chest', 'rescue')); add(`${kind}: secrets`, n('secret')); add(`${kind}: foes`, n('foe')); add(`${kind}: lanterns`, n('lamp')); add(`${kind}: walls`, map.walls.length);
      r.distinct.push(map.pieces.map((p) => `${p.piece}${p.layout}${p.x},${p.z}`).join());
      if (spec.kind === 'campaign') { const set = fights.get(spec.level) ?? new Set(); fights.set(spec.level, set); for (const p of map.pieces) if (bank.pieces[p.piece].role === 'fight') set.add(p.piece); }
      // Neighbors: worst case over all seeds, shared chunks no more than half of own.
      const [w, s] = spec.level.split('-').map(Number), near = spec.kind === 'campaign' && s < 3 ? pools(bank, `${w}-${s + 1}`).fight : [];
      const own = map.pieces.filter((p) => bank.pieces[p.piece].role === 'fight'), common = own.filter((p) => near.some((q) => q.id === p.piece)).length;
      if (common * 2 > own.length) r.errors.push(`${spec.level} seed ${i}: ${common} of ${own.length} combat pieces may coincide with the neighboring level`);
    } catch (e) { r.errors.push(`${spec.level} seed ${i}: ${(e as Error).stack?.split('\n').slice(0, 3).join(' ')}`); }
  }
  return r;
}

if (!isMainThread) parentPort!.postMessage(run(workerData as Part));
else {
  const { values: o } = parseArgs({ options: { count: { type: 'string', default: '10000' }, world: { type: 'string', default: 'sample' }, threads: { type: 'string', default: '6' } } });
  const count = Number(o.count), threads = Math.min(6, Number(o.threads));
  specOf(0, o.world);
  const parts = await Promise.all(Array.from({ length: threads }, (_, i) => new Promise<Result>((done, fail) => {
    const w = new Worker(new URL(import.meta.url), { workerData: { from: Math.floor((count * i) / threads), to: Math.floor((count * (i + 1)) / threads), world: o.world } satisfies Part });
    w.once('message', done); w.once('error', fail);
  })));
  const errors = parts.flatMap((p) => p.errors), times = parts.flatMap((p) => p.times).sort((a, b) => a - b), names = parts.flatMap((p) => p.distinct);
  for (const e of errors.slice(0, 40)) console.log(e);
  const at = (q: number): string => times[Math.min(times.length - 1, Math.floor(times.length * q))].toFixed(1);
  console.log(`maps ${parts.reduce((n, p) => n + p.maps, 0)}, errors ${errors.length}, distinct ${new Set(names).size}`);
  console.log(`build, CPU ms: half ${at(0.5)}, 99% ${at(0.99)}, worst ${at(1)}, over 100: ${times.filter((t) => t > 100).length}; first map of the thread: ${parts.map((p) => p.cold.toFixed(0)).join(', ')}`);
  for (const k of new Set(parts.flatMap((p) => Object.keys(p.sums)))) { const v = parts.flatMap((p) => p.sums[k] ?? []); console.log(`${k}: ${v.reduce((a, b) => Math.min(a, b))}–${v.reduce((a, b) => Math.max(a, b))}, average ${(v.reduce((a, b) => a + b, 0) / v.length).toFixed(1)}`); }
  process.exitCode = errors.length ? 1 : 0;
}
