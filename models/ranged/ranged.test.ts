// Ranged weapons: view and projectiles are wired, the bow is drawn with fingers, grip is good for five families, melee-ranged swap without a jerk.
import assert from 'node:assert/strict';
import { readdirSync, statSync } from 'node:fs';
import { test } from 'node:test';
import { melee, ranged } from '../../src/data/weapons.ts';
import { guard } from '../../src/view/hero/avoid.ts';
import { Hero, type HeroInput } from '../../src/view/hero/body.ts';
import { Bow, BOW, BOW_BONES, fingers } from '../../src/view/hero/bow.ts';
import { SHOTS } from '../../src/view/hero/drive.ts';
import { HOLDS, take } from '../../src/view/hero/holds.ts';
import { MODELS } from '../../src/view/hero/stand.ts';
import { look } from '../../src/view/ranged/index.ts';
import { ALLOW, handOf } from '../../tools/bake/check-grip.ts';
import { AFTER_ROLL, beyond, gripRuns, isCloth, text, type Known } from '../../tools/bake/grip-run.ts';
import { loadMoves } from '../../tools/bake/moves.ts';
import { readBaked, targetOf } from '../../tools/bake/store.ts';
import { heroTiming } from '../../tools/bake/timing.ts';

await loadMoves();
const IDS = Object.keys(ranged), ALL = IDS.flatMap((id) => [id, `${id}-rare`]), DIR = new URL('../../public/models/ranged/', import.meta.url);
type Baked = NonNullable<ReturnType<typeof readBaked>>;
const model = (n: string): Baked => { const m = readBaked(targetOf(`models/${n}.model.ts`)); assert.ok(m, `no ${n}: node tools/bake/run.ts`); return m; };

test('every family has a common and rare look, projectiles have models, folder under 3 MB', () => {
  assert.equal(IDS.length, 5);
  for (const id of IDS) for (const rare of [false, true]) {
    const l = look.weapons![rare ? `${id}.rare` : id], name = `ranged/${id}${rare ? '-rare' : ''}`;
    assert.equal(id === 'bow' ? l.offhand : l.model, name); assert.equal(l.model === null, id === 'bow'); assert.equal(l.family, id);
    assert.ok(MODELS.has(name), `${name} not in MODELS`); assert.ok(model(name).points!.grip.every((v) => v === 0), `${id}: palm not at zero`);
  }
  for (const id of ['bow', 'crossbow', 'sling', 'disc']) { model(look.shots![id].model); assert.ok(look.fx![0].shots![id] && !look.fx![0].shots![id].head, `${id}: a light head is drawn over the model`); }
  assert.ok(readdirSync(DIR).reduce((a, f) => a + statSync(new URL(f, DIR)).size, 0) < 3e6);
});
test('shot shorter than the data tempo: the next one does not cut it', () => {
  for (const [id, w] of Object.entries(ranged)) { const own = w as { time?: number; draw?: number }, pace = own.time ?? own.draw; if (pace && id !== 'wand') assert.ok(SHOTS[id].total <= pace, `${id}: ${SHOTS[id].total} s at tempo ${pace}`); }
});
test('bow: at full draw the string is under the fingers, arrow on it pointing forward', () => {
  assert.deepEqual(model('ranged/bow').bones!.slice(1).map((b) => b.name), [...BOW_BONES]);
  const h = new Hero(), b = new Bow(), T = heroTiming('bow.0'), i: HeroInput = { x: 0, z: 0, face: 0, vx: 0, vz: 0, act: null }, p = new Float64Array(3);
  take(h, 'bow'); h.offhandGuard = guard(model('ranged/bow')); h.lanternGuard = guard(model('hero/lantern'));
  for (let k = 0; k < 40; k++) { h.update(i, 1 / 60); b.update(h, i, 1 / 60); }
  assert.equal(b.loaded, false);
  for (let k = 1; k <= T.touch * 60; k++) { i.act = { id: 'bow.0', t: k / 60, ...T }; h.update(i, 1 / 60); b.update(h, i, 1 / 60); }
  fingers(p, h); assert.ok(b.loaded && b.on === 1); assert.ok(Math.hypot(p[0] - b.nock[0], p[1] - b.nock[1], p[2] - b.nock[2]) < 0.02, 'string misses the fingers'); assert.ok(-b.nock[0] - BOW.brace > 0.25, `drawn by ${(-b.nock[0] - BOW.brace).toFixed(2)} m`);
  // arrow axis in bow axes and the rotation of the bow itself: where it points in the world
  const d = [-b.nock[0], BOW.rest - b.nock[1], -b.nock[2]], S = Math.sin(BOW.turn), O = Math.cos(BOW.turn), v = [d[0] * O + d[2] * S, d[1], -d[0] * S + d[2] * O], [x, y, z, w] = Array.from(h.offhand.turn), t = [2 * (y * v[2] - z * v[1]), 2 * (z * v[0] - x * v[2]), 2 * (x * v[1] - y * v[0])];
  const f = [v[0] + w * t[0] + y * t[2] - z * t[1], v[1] + w * t[1] + z * t[0] - x * t[2], v[2] + w * t[2] + x * t[1] - y * t[0]], off = (Math.acos(f[2] / Math.hypot(...f)) * 180) / Math.PI;
  assert.ok(off < 14, `arrow points off by ${off.toFixed(0)}°`);
});

test('melee and ranged swap in combat, standing and running, after and mid-strike: hands do not jump', () => {
  const guards = new Map<string, ReturnType<typeof guard>>(), G = (n: string): ReturnType<typeof guard> => { let g = guards.get(n); if (!g) guards.set(n, (g = guard(model(n)))); return g; };
  const M = Object.keys(melee), arm = (h: Hero, f: string): void => { take(h, f); const n = `${IDS.includes(f) ? 'ranged' : 'melee'}/${f}`; h.weaponGuard = f === 'bow' ? null : G(n); h.offhandGuard = HOLDS[f].offhand ? G(n) : null; };
  const act = (f: string): string => (IDS.includes(f) ? 'shoot' : `${f}.0`), T = (f: string) => heroTiming(IDS.includes(f) ? `${f}.shoot` : `${f}.0`), bad: string[] = []; let seen = 0;
  for (const a of [...M, ...IDS]) for (const b of IDS.includes(a) ? M : IDS) for (const v of [0, 5]) for (const early of [true, false]) {
    const h = new Hero(), i: HeroInput = { x: 0, z: 0, face: 0, vx: 0, vz: v, act: null }, from = 0.5, swap = from + T(a).total * (early ? 0.6 : 1) + (early ? 0 : 0.4), P: number[][] = []; let cur = a;
    h.lanternGuard = G('hero/lantern'); arm(h, a);
    for (let k = 0; k < (swap + 0.4) * 60; k++) {
      const time = k / 60; i.z += v / 60; if (cur === a && time >= swap) { cur = b; arm(h, b); }
      const s = time - (cur === a ? from : swap); i.act = s >= 0 && s < T(cur).total ? { id: act(cur), t: s, ...T(cur) } : null; h.update(i, 1 / 60);
      P.push((['L', 'R'] as const).flatMap((n) => { const q = handOf(h, n); return [...q.elbow, ...q.palm]; })); seen++;
      if (time > swap - 0.02) for (const o of [0, 3, 6, 9]) { const [p, q, r] = P.slice(-3), j = Math.hypot(...[0, 1, 2].map((c) => r[o + c] - 2 * q[o + c] + p[o + c])); if (j > ALLOW.jerk) bad.push(`${a} → ${b}|${(j * 1000).toFixed(0)}`); }
    }
  }
  // remainder: 1 frame for the pair at a grip limit of 130 mm
  const over = bad.filter((l) => +l.split('|')[1] > (l.startsWith('censer → disc|') ? 205 : 152));
  assert.ok(seen > 15000); assert.deepEqual(over, []); assert.ok(bad.length <= 22, `frames with a jerk ${bad.length}`);
});

const hard = ALL.map((w) => [`weapon=ranged/${w}`, 'hard']), fresh = [...IDS, 'bow-rare'].flatMap((id) => [0, 1].map((k) => [`weapon=ranged/${id}`, 'new', 'hard', `${k}/2`]));
const runs = gripRuns([...hard, ...fresh]);
/** Single frames: a hit on the hero and a fall in the middle of another gesture, the sling cup by the scarf running backward, the last frame of a roll. */
const KNOWN: Known = [[/^boost over a roll/, /^lantern through fore\.L/, 1, 0.05], [/^boost over a roll/, /^left arm: jerk/, 1, 0.15], [/^death from \S+ at /, /^left arm: jerk/, 2, 0.135], [/^down from /, /^lantern through fore\.L/, 1, 0.015], [/backward left/, /^bowl through head/, 1, 0.014],
  [/^roll backward left/, /./, 1, 0.045], [/^roll rightward/, /^item in the left hand through head/, 1, 0.025], [/^fall forward/, /^(lantern through fore\.L|left arm: jerk|weapon: jerk)/, 6, 0.176], [/^fall rightward/, /^lantern through fore\.L/, 1, 0.055], ...AFTER_ROLL];
const check = async (from: number, sets: string[][], least: number): Promise<void> => {
  const all = (await runs).slice(from, from + sets.length); all.forEach((r, k) => assert.ok(r.frames > least, `${sets[k]}: frames ${r.frames}`));
  assert.equal(all.map((r, k) => [sets[k].join(' '), text(beyond(r.problems.filter((p) => !isCloth(p)), KNOWN))]).filter(([, t]) => t).join('\n'), '');
};
test('grip in stance, run, draw, beam, rolls: common and rare', () => check(0, hard, 4000));
test('shots, gestures, hits on the hero, falls and rest with every weapon', () => check(hard.length, fresh, 9000));
