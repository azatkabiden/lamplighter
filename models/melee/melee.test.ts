// Melee weapons: view is wired, contact before the frame, grip is good for all eight families, common and rare.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { melee } from '../../src/data/weapons.ts';
import { Hero, type HeroInput } from '../../src/view/hero/body.ts';
import { Flail } from '../../src/view/hero/flail.ts';
import { HOLDS, take } from '../../src/view/hero/holds.ts';
import { MODELS } from '../../src/view/hero/stand.ts';
import { look } from '../../src/view/melee/index.ts';
import { AFTER_ROLL, beyond, CLOTH, gripRuns, isCloth, joined, text, type Known } from '../../tools/bake/grip-run.ts';
import { loadMoves } from '../../tools/bake/moves.ts';
import { readBaked, targetOf } from '../../tools/bake/store.ts';
import { heroTiming } from '../../tools/bake/timing.ts';

await loadMoves();
const IDS = Object.keys(melee), ALL = IDS.flatMap((id) => [id, `${id}-rare`]);
const model = (n: string): NonNullable<ReturnType<typeof readBaked>> => { const m = readBaked(targetOf(`models/${n}.model.ts`)); assert.ok(m, `no ${n}: node tools/bake/run.ts`); return m; };

test('every family has a common and rare look, models baked, inventory knows them', () => {
  assert.equal(IDS.length, 8);
  for (const id of IDS) for (const rare of [false, true]) {
    const l = look.weapons![rare ? `${id}.rare` : id], m = model(l.model!);
    assert.equal(l.model, `melee/${id}${rare ? '-rare' : ''}`); assert.equal(l.family, id); assert.ok(MODELS.has(l.model!), `${l.model} not in MODELS`);
    assert.equal(!!l.offhand, !!HOLDS[id].offhand, `${id}: item in the off hand`);
    for (const p of [l.trail?.from, l.trail?.to, l.lamp?.at]) if (p) assert.ok(p[1] < 1.9 && p[1] > -0.2 && Math.abs(p[0]) < 0.75, `${id}: point outside the item`);
    assert.ok(m.points!.grip.every((v) => v === 0), `${id}: palm not at zero`);
  }
});

/** Where the striking part is in hero axes, the farther of the two hands. For the censer it is the bowl. */
function path(id: string, n: number, fps: number): { t: number; at: number[] }[] {
  const h = new Hero(), T = heroTiming(`${id}.${n}`), flail = id === 'censer' ? new Flail() : null, i: HeroInput = { x: 0, z: 0, face: 0, vx: 0, vz: 0, act: null }, hit = model(`melee/${id}`).points!.hit, out: { t: number; at: number[] }[] = [];
  const tip = (w: { at: ArrayLike<number>; turn: ArrayLike<number> }): number[] => { const [x, y, z, q] = Array.from(w.turn), [a, b, c] = hit, t = [2 * (y * c - z * b), 2 * (z * a - x * c), 2 * (x * b - y * a)]; return [w.at[0] + a + q * t[0] + y * t[2] - z * t[1], w.at[1] + b + q * t[1] + z * t[0] - x * t[2], w.at[2] + c + q * t[2] + x * t[1] - y * t[0]]; };
  take(h, id); for (let k = 0; k < 40; k++) { h.update(i, 1 / 60); flail?.update(h, i, 1 / 60); }
  for (let k = 1; k <= T.total * fps; k++) {
    i.act = { id: `${id}.${n}`, t: k / fps, ...T }; h.update(i, 1 / fps); flail?.update(h, i, 1 / fps);
    const hands = flail ? [[...flail.nodes.at(-1)!]] : [tip(h.weapon), ...(HOLDS[id].offhand ? [tip(h.offhand)] : [])]; out.push({ t: k / fps - T.touch, at: hands.reduce((a, b) => (b[2] > a[2] ? b : a)) });
  }
  return out;
}
test('contact of each strike by frame: weapon already in front of the foe, not mid-way or returning', () => {
  for (const id of IDS) melee[id as keyof typeof melee].hits.forEach((hit, n) => {
    assert.deepEqual(heroTiming(`${id}.${n}`), { touch: hit.time * melee[id as keyof typeof melee].touch, total: hit.time });
    for (const fps of [60, 120]) {
      const p = path(id, n, fps), k = p.reduce((a, b, j) => (Math.abs(b.t) < Math.abs(p[a].t) ? j : a), 0), now = p[k].at, far = Math.max(...p.map((q) => q.at[2])), name = `${id}.${n}, ${fps} fps`;
      assert.ok(now[2] > 0.6 && now[2] >= far * 0.86, `${name}: reach at contact ${now[2].toFixed(2)} of ${far.toFixed(2)} m`);
      assert.ok(Math.hypot(now[0], now[2]) < hit.reach && Math.abs(Math.atan2(now[0], now[2])) <= hit.arc / 2 + 1e-3, `${name}: weapon outside the hit zone`);
      // before contact it flies, not drifts: the swing is visible
      let fast = 0; for (let j = Math.max(1, k - Math.round(0.09 * fps)); j <= k; j++) fast = Math.max(fast, Math.hypot(...[0, 1, 2].map((c) => p[j].at[c] - p[j - 1].at[c])) * fps);
      assert.ok(fast > 7, `${name}: limp strike, ${fast.toFixed(1)} m/s`);
    }
  });
});
test('family strikes differ: no path repeats another', () => {
  const paths = IDS.map((id) => path(id, 0, 60).filter((_, k, a) => k % Math.ceil(a.length / 12) === 0).map((q) => q.at));
  for (let a = 0; a < IDS.length; a++) for (let b = a + 1; b < IDS.length; b++) { const n = Math.min(paths[a].length, paths[b].length); let far = 0; for (let k = 0; k < n; k++) far = Math.max(far, Math.hypot(...[0, 1, 2].map((c) => paths[a][k][c] - paths[b][k][c]))); assert.ok(far > 0.35, `${IDS[a]} and ${IDS[b]}: difference ${far.toFixed(2)} m`); }
});

// the censer bowl has rare single contact frames in the roll and running backward, visible only frame by frame; an axe "on the move" happens only in the check: per data (walk 0) it strikes standing; the gloves' gaze is raised a degree above the limit for one frame
const KNOWN: Known = [...AFTER_ROLL, [/^axe\.2 while moving/, /jerk in the world/, 3, 0.102], [/^roll out of censer/, /^bowl through head/, 2, 0.05], [/^roll out of censer/, /^the bowl jumped/, 1, 41], [/^roll/, /^bowl in the ground/, 1, 0.02], [/backward left/, /^bowl through head/, 1, 0.014], [/^potion over a roll/, /^look/, 1, 32], [/^boost over a roll/, /^left arm: jerk/, 1, 0.15]];
/** Shooting with this in hand is impossible: in game Drive.slot swaps the item for the ranged one. For the hammer it is checked in grip-moves.test.ts. */
const real = (p: { scene: string }): boolean => !/shot/.test(p.scene);
/** Cloth is measured with the same limits as for the hammer. Only this goes deeper: shaft and scythe keep both hands high, the cape covers the nape in a tumble. */
const DEEPER: CLOTHS = [[/^fabric in head \(cape\)/, 0.11], [/^cape trim through the scarf/, 0.05], [/^(thigh|shin|foot)\.[LR] through cloak/, 0.045], [/^cloak through the cape/, 0.03], [/^fabric in arm\.L \(scarf\)/, 0.103], [/^fabric in \S+ \(cloak[234]\)/, 0.208], [/^spine through the cape/, 0.048]];
type CLOTHS = readonly (readonly [RegExp, number])[];

const hard = ALL.map((w) => [`weapon=melee/${w}`, 'hard']), fresh = IDS.filter((id) => id !== 'hammer').flatMap((id) => [0, 1].map((k) => [`weapon=melee/${id}`, 'new', 'hard', `${k}/2`])), cloth = IDS.filter((id) => id !== 'hammer').map((id) => [`weapon=melee/${id}`, '1/6']);
const runs = gripRuns([...cloth, ...hard, ...fresh]);
test('grip in stance, run, strikes, rolls and transitions: common and rare', async () => {
  const all = (await runs).slice(cloth.length, cloth.length + hard.length);
  all.forEach((r, k) => assert.ok(r.frames > 8000, `${ALL[k]}: frames ${r.frames}`));
  assert.equal(all.map((r, k) => [ALL[k], text(beyond(r.problems, KNOWN))]).filter(([, t]) => t).join('\n'), '');
});
test('gestures, hits on the hero and falls with every weapon', async () => {
  const all = (await runs).slice(cloth.length + hard.length);
  all.forEach((r, k) => assert.ok(r.frames > 12000, `${fresh[k]}: frames ${r.frames}`));
  assert.equal(all.map((r, k) => [fresh[k][0], text(beyond(r.problems.filter(real), KNOWN))]).filter(([, t]) => t).join('\n'), '');
});
test('cloth with every weapon no deeper than known, no new kinds', async () => {
  const r = joined((await runs).slice(0, cloth.length)), left = beyond(r.problems, KNOWN).filter((p) => !(isCloth(p) && ([...CLOTH.map(([w, , d]) => [w, d] as const), ...DEEPER].some(([w, d]) => w.test(p.what) && p.size <= d))));
  assert.ok(r.frames > 8000, `frames ${r.frames}`); assert.equal(text(left), '');
});
