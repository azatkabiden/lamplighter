import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { cos, sin, TAU } from '../../core/math.ts';
import { chance, int, makeRng, pick, range } from '../../core/rng.ts';
import { data } from '../../data/index.ts';
import { emptyInput, quiet } from '../examples/fight.ts';
import { makeItem } from '../loot/index.ts';
import { loadSim } from '../sim.ts';
import { pairs, smart } from './probe.test.ts';

/** Fights per pair, threads, fight limit in world seconds. Acceptance: PAIR_FIGHTS=200, about four minutes. */
const FIGHTS = Number(process.env.PAIR_FIGHTS ?? 10), THREADS = 3, LIMIT = 150;
interface Tally { n: number; sum: number; worst: number }
interface Totals { fights: number; bad: string[]; pairs: Record<string, Tally> }

/** Elite with a trait pair and plain ones around; the hero doesn't die, so an endless fight shows. */
function fight(pair: readonly string[], seed: number, out: Totals): void {
  const name = pair.join('+'), rng = makeRng(seed, name), rewards: number[] = [];
  const say = (text: string): void => { if (out.bad.length < 20) out.bad.push(`${name}, fight ${seed}: ${text}`); };
  let s = quiet({ listeners: [(e) => { if (e.type === 'kill' && e.rank === 'elite') rewards.push(e.reward); }] }, { seed, difficulty: pick(rng, ['dusk', 'night', 'dark']) });
  const p = s.w.profile, sword = makeItem(p, 'melee', pick(rng, Object.keys(data.melee)), 1);
  p.bag.push(sword);
  s.command({ type: 'equip', uid: sword.uid });
  s.w.hero.flash = chance(rng, 0.5) ? 100 : 0;
  const kinds = Object.keys(data.foes).filter((id) => s.reg.mobs[id] && id !== 'candlesnuff'), place = () => { const a = range(rng, 0, TAU), d = range(rng, 4, 11); return s.nav.nearest(cos(a) * d, sin(a) * d, 0.7); };
  const at = place(), a = s.ai.spawn(pick(rng, kinds), at.x, at.z, { group: 1, elite: pair.map((id) => `elite.${id}`) });
  a.ai.state = 'chase';
  for (let n = int(rng, 0, 4); n > 0; n--) { const q = place(); s.ai.spawn(chance(rng, 0.15) ? 'candlesnuff' : pick(rng, kinds), q.x, q.z, { group: 1 }).ai.state = 'chase'; }
  const reload = chance(rng, 0.1) ? int(rng, 60, 600) : 0, i = emptyInput();
  const elites = (): boolean => s.w.actors.some((o) => o.rank === 'elite' && !o.dead);
  let ticks = 0, over = 0;
  for (; ticks < LIMIT * 60 && (s.ai.alive() > 0); ticks++) {
    const h = s.hero.actor();
    h.hp = h.maxHp;
    s.step(smart(s, i));
    if (!over && !elites()) over = s.w.time;
    if (ticks === reload && reload) s = loadSim(s.save(), { listeners: [(e) => { if (e.type === 'kill' && e.rank === 'elite') rewards.push(e.reward); }], resume: chance(rng, 0.5) });
  }
  if (s.ai.alive() > 0) say(`did not end in ${LIMIT} s: ${s.w.actors.filter((o) => o.team === 'foe').map((o) => `${o.def} ${o.rank} ${o.hp.toFixed(0)}/${o.maxHp.toFixed(0)} ${o.ai.state} (${o.x.toFixed(1)}; ${o.z.toFixed(1)})`).join(', ')}, hero (${s.hero.actor().x.toFixed(1)}; ${s.hero.actor().z.toFixed(1)})`);
  else if (rewards.reduce((v, r) => v + r, 0) !== 1) say(`rewards for the elite: ${rewards}`);
  for (let n = 0; n < 360; n++) s.step(emptyInput());
  const rubbish = s.w.zones.filter((z) => z.def.startsWith('elite.'));
  if (rubbish.length && s.ai.alive() === 0) say(`zones left ${rubbish.map((z) => z.def)}`);
  s.save();
  const t = (out.pairs[name] ??= { n: 0, sum: 0, worst: 0 });
  t.n++;
  t.sum += over || LIMIT;
  t.worst = Math.max(t.worst, over || LIMIT);
  out.fights++;
}

if (!isMainThread && workerData?.pairs) {
  const out: Totals = { fights: 0, bad: [], pairs: {} }, all = pairs();
  for (let k = workerData.from; k < all.length * FIGHTS; k += THREADS) {
    const pair = all[k % all.length], seed = Math.floor(k / all.length) + 1;
    try { fight(pair, seed, out); } catch (e) { out.bad.push(`${pair.join('+')}, fight ${seed}: ${(e as Error).stack}`); }
  }
  parentPort!.postMessage(out);
} else {
  test(`all allowed trait pairs, fights per pair: ${FIGHTS}`, { timeout: 1200000 }, async () => {
    const parts = await Promise.all(Array.from({ length: THREADS }, (_, from) => new Promise<Totals>((done, fail) => {
      new Worker(new URL(import.meta.url), { workerData: { pairs: true, from } }).on('message', done).on('error', fail);
    })));
    const bad = parts.flatMap((p) => p.bad), sum: Record<string, Tally> = {};
    for (const p of parts) for (const [k, t] of Object.entries(p.pairs)) { const o = (sum[k] ??= { n: 0, sum: 0, worst: 0 }); o.n += t.n; o.sum += t.sum; o.worst = Math.max(o.worst, t.worst); }
    const list = Object.entries(sum).map(([k, t]) => ({ k, mean: t.sum / t.n, worst: t.worst })).sort((a, b) => b.mean - a.mean);
    console.log(`fights ${parts.reduce((n, p) => n + p.fights, 0)}, an elite lives ${(list.reduce((v, t) => v + t.mean, 0) / list.length).toFixed(1)} s on average; longest ${list.slice(0, 4).map((t) => `${t.k} ${t.mean.toFixed(1)} (worst ${t.worst.toFixed(0)})`).join(', ')}`);
    assert.deepEqual(bad, []);
    assert.equal(list.length, pairs().length);
    assert.ok(Object.values(sum).every((t) => t.n === FIGHTS));
  });
}
