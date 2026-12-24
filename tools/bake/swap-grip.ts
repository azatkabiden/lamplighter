// Хват, когда оружие сменил выстрел или удар: все пары ближнее и дальнее в обе стороны, покой, бег, бег боком, после переката, после своего удара и перекат сразу после смены.
// node tools/bake/swap-grip.ts [0/3] [60,30,120: частоты; без них они чередуются] [json]
import { HOLDS, take } from '../../src/view/hero/holds.ts';
import { checkGrip, kinds, type Problem, type Scene, type Step, type Things } from './check-grip.ts';
import { loadMoves } from './moves.ts';
import { readBaked, targetOf } from './store.ts';
import { FAR, NEAR } from './swap-pairs.ts';
import { heroTiming } from './timing.ts';

await loadMoves();
const get = (n: string): NonNullable<ReturnType<typeof readBaked>> => { const m = readBaked(targetOf(`models/${n}.model.ts`)); if (!m) throw new Error(`нет ${n}: node tools/bake/run.ts`); return m; };
const args = process.argv.slice(2), [part, parts] = (args.find((a) => a.includes('/')) ?? '0/1').split('/').map(Number), rates = args.find((a) => /^[\d,]+$/.test(a))?.split(',').map(Number);
const near: readonly string[] = NEAR, body = { lantern: get('hero/lantern'), body: get('hero/body'), head: get('hero/head') }, things: Record<string, Things> = {};
for (const f of [...NEAR, ...FAR]) { const m = get(`${near.includes(f) ? 'melee' : 'ranged'}/${f}`); things[f] = { ...body, weapon: f === 'bow' ? null : m, offhand: HOLDS[f].offhand ? m : null }; }
const act = (id: string, o: Partial<Step> = {}): Step => ({ act: id, ...heroTiming(id), ...o }), rest = (total: number, o: Partial<Step> = {}): Step => ({ act: null, touch: 0, total, ...o });
const first = (f: string): string => (near.includes(f) || f === 'wand' ? `${f}.0` : `${f}.shoot`), RUN = { vz: 5.2 }, SIDE = { vx: 5.2 };
const problems: Problem[] = [], worst: Record<string, number> = {}; let n = 0, frames = 0;
for (const a of NEAR) for (const b of FAR) for (const [from, to] of [[a, b], [b, a]] as const) {
  if (n++ % parts !== part) continue;
  const hit = first(to), swap = { swap: { family: to, things: things[to] } }, scenes: Scene[] = [];
  const add = (name: string, steps: Step[]): void => { for (const fps of rates ?? [[60, 30, 120][(n + scenes.length) % 3]]) scenes.push({ name: `${from} → ${to}, ${name}, ${fps} к/с`, fps, steps }); };
  add('покой', [act(hit, swap), rest(0.4)]); add('бег', [rest(0.3, RUN), act(hit, { ...RUN, ...swap }), rest(0.4, RUN)]); add('бег боком', [rest(0.3, SIDE), act(hit, { ...SIDE, ...swap }), rest(0.4)]);
  add('после переката', [act('dodge', { vz: 9 }), act(hit, { ...RUN, ...swap }), rest(0.4)]); add('после удара', [act(first(from)), act(hit, swap), rest(0.4)]); add('и сразу перекат', [act(hit, { until: 0.05, ...swap }), act('dodge', { vz: 9 }), rest(0.4)]);
  const r = checkGrip(things[from], scenes, (h) => take(h, from), false);
  frames += r.frames; problems.push(...r.problems); for (const [k, v] of Object.entries(r.worst)) worst[k] = Math.max(worst[k] ?? -Infinity, v);
}
if (args.includes('json')) process.stdout.write(JSON.stringify({ frames, problems, worst }));
else { for (const l of kinds({ frames, problems, worst, where: {} })) console.log(l); console.log(`кадров ${frames}, нарушений ${problems.length}`); }
