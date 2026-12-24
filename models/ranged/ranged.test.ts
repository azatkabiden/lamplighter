// Дальнее оружие: вид и снаряды подключены, лук натянут пальцами, хват годен у пяти семейств, смена ближнего и дальнего без рывка.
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
const model = (n: string): Baked => { const m = readBaked(targetOf(`models/${n}.model.ts`)); assert.ok(m, `нет ${n}: node tools/bake/run.ts`); return m; };

test('у каждого семейства обычный и редкий вид, снаряды с моделью, папка легче 3 МБ', () => {
  assert.equal(IDS.length, 5);
  for (const id of IDS) for (const rare of [false, true]) {
    const l = look.weapons![rare ? `${id}.rare` : id], name = `ranged/${id}${rare ? '-rare' : ''}`;
    assert.equal(id === 'bow' ? l.offhand : l.model, name); assert.equal(l.model === null, id === 'bow'); assert.equal(l.family, id);
    assert.ok(MODELS.has(name), `${name} нет в MODELS`); assert.ok(model(name).points!.grip.every((v) => v === 0), `${id}: ладонь не в нуле`);
  }
  for (const id of ['bow', 'crossbow', 'sling', 'disc']) { model(look.shots![id].model); assert.ok(look.fx![0].shots![id] && !look.fx![0].shots![id].head, `${id}: поверх модели рисуется светлая головка`); }
  assert.ok(readdirSync(DIR).reduce((a, f) => a + statSync(new URL(f, DIR)).size, 0) < 3e6);
});
test('выстрел короче темпа из данных: следующий его не рвёт', () => {
  for (const [id, w] of Object.entries(ranged)) { const own = w as { time?: number; draw?: number }, pace = own.time ?? own.draw; if (pace && id !== 'wand') assert.ok(SHOTS[id].total <= pace, `${id}: ${SHOTS[id].total} с при темпе ${pace}`); }
});
test('лук: к концу натяжения тетива под пальцами, стрела на ней и смотрит вперёд', () => {
  assert.deepEqual(model('ranged/bow').bones!.slice(1).map((b) => b.name), [...BOW_BONES]);
  const h = new Hero(), b = new Bow(), T = heroTiming('bow.0'), i: HeroInput = { x: 0, z: 0, face: 0, vx: 0, vz: 0, act: null }, p = new Float64Array(3);
  take(h, 'bow'); h.offhandGuard = guard(model('ranged/bow')); h.lanternGuard = guard(model('hero/lantern'));
  for (let k = 0; k < 40; k++) { h.update(i, 1 / 60); b.update(h, i, 1 / 60); }
  assert.equal(b.loaded, false);
  for (let k = 1; k <= T.touch * 60; k++) { i.act = { id: 'bow.0', t: k / 60, ...T }; h.update(i, 1 / 60); b.update(h, i, 1 / 60); }
  fingers(p, h); assert.ok(b.loaded && b.on === 1); assert.ok(Math.hypot(p[0] - b.nock[0], p[1] - b.nock[1], p[2] - b.nock[2]) < 0.02, 'тетива мимо пальцев'); assert.ok(-b.nock[0] - BOW.brace > 0.25, `натянут на ${(-b.nock[0] - BOW.brace).toFixed(2)} м`);
  // ось стрелы в осях лука и поворот самого лука: куда она смотрит в мире
  const d = [-b.nock[0], BOW.rest - b.nock[1], -b.nock[2]], S = Math.sin(BOW.turn), O = Math.cos(BOW.turn), v = [d[0] * O + d[2] * S, d[1], -d[0] * S + d[2] * O], [x, y, z, w] = Array.from(h.offhand.turn), t = [2 * (y * v[2] - z * v[1]), 2 * (z * v[0] - x * v[2]), 2 * (x * v[1] - y * v[0])];
  const f = [v[0] + w * t[0] + y * t[2] - z * t[1], v[1] + w * t[1] + z * t[0] - x * t[2], v[2] + w * t[2] + x * t[1] - y * t[0]], off = (Math.acos(f[2] / Math.hypot(...f)) * 180) / Math.PI;
  assert.ok(off < 14, `стрела смотрит мимо на ${off.toFixed(0)}°`);
});

test('смена ближнего и дальнего в бою, стоя и на бегу, после удара и посреди него: руки не прыгают', () => {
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
  // остаток: рука уходит с древка копья или ложа посреди бега, 1–2 кадра, у прочих пар до 155 мм при пределе хвата 130; без сглаживания было 540 мм
  const over = bad.filter((l) => +l.split('|')[1] > (/^(spear → disc|crossbow → daggers|bow → spear|(hammer|axe|censer) → disc)\|/.test(l) ? 250 : 155));
  assert.ok(seen > 15000); assert.deepEqual(over, []); assert.ok(bad.length <= 48, `кадров с рывком ${bad.length}`);
});

const hard = ALL.map((w) => [`weapon=ranged/${w}`, 'hard']), fresh = [...IDS, 'bow-rare'].flatMap((id) => [0, 1].map((k) => [`weapon=ranged/${id}`, 'new', 'hard', `${k}/2`]));
const runs = gripRuns([...hard, ...fresh]);
/** Одиночные кадры: удар по герою и падение посреди чужого жеста, чаша пращи у шарфа на бегу спиной, крайний кадр переката. */
const KNOWN: Known = [[/^boost поверх переката/, /^фонарь сквозь fore\.L/, 1, 0.05], [/^boost поверх переката/, /^левая рука: рывок/, 1, 0.15], [/^death из /, /^левая рука: рывок/, 2, 0.135], [/^down из /, /^фонарь сквозь fore\.L/, 1, 0.015], [/назад влево/, /^чаша сквозь head/, 1, 0.014],
  [/^перекат назад влево/, /./, 1, 0.045], [/^перекат вправо/, /^вещь в левой руке сквозь head/, 1, 0.025], [/^падение вперёд/, /^(фонарь сквозь fore\.L|левая рука: рывок|оружие: рывок)/, 6, 0.176], [/^падение вправо/, /^фонарь сквозь fore\.L/, 1, 0.055], ...AFTER_ROLL];
const check = async (from: number, sets: string[][], least: number): Promise<void> => {
  const all = (await runs).slice(from, from + sets.length); all.forEach((r, k) => assert.ok(r.frames > least, `${sets[k]}: кадров ${r.frames}`));
  assert.equal(all.map((r, k) => [sets[k].join(' '), text(beyond(r.problems.filter((p) => !isCloth(p)), KNOWN))]).filter(([, t]) => t).join('\n'), '');
};
test('хват в стойке, беге, натяжении, луче, перекатах: обычные и редкие', () => check(0, hard, 4000));
test('выстрелы, жесты, удары по герою, падения и отдых с каждым оружием', () => check(hard.length, fresh, 9000));
