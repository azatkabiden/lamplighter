import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Sim } from '../../../core/api.ts';
import { hypot } from '../../../core/math.ts';
import type { Actor, Prop } from '../../../core/types.ts';
import { data } from '../../../data/index.ts';
import { foe, of, probe, run, type Probe } from '../../ai/probe.test.ts';
import { emptyInput } from '../../examples/fight.ts';
import { starter } from '../../loot/index.ts';
import { createSim, newProfile } from '../../sim.ts';
import { FIRES } from './watchfires.ts';

const N = data.levels['1-2'].numbers;
const far = (a: { x: number; z: number }, b: { x: number; z: number }): number => hypot(a.x - b.x, a.z - b.z);
/** Настоящий уровень, без врагов кусков: они мешали бы правилам. */
function level(id: string, seed = 1, beacons = data.levels[id].number): Probe {
  const p = starter(newProfile()), log: Probe['log'] = [];
  p.beacons.dusk = beacons;
  const s = createSim({ kind: 'campaign', level: id, difficulty: 'dusk', power: 1, seed, conditions: [] }, p, { listeners: [(e) => { log.push({ t: 0, e: { ...e } }); }] });
  s.step(emptyInput());
  return { s, me: s.hero.actor(), log };
}
const prop = (s: Sim, def: string): Prop => { const p = s.w.props.find((q) => q.def === def && !q.dead); assert.ok(p, `нет ${def}`); return p; };
const calm = (p: Probe): void => { for (const a of p.s.w.actors) if (a !== p.me) a.dead = true; };
/** Встать рядом с предметом и держать E. */
function hold(p: Probe, q: Prop, seconds: number): void {
  const at = p.s.nav.nearest(q.x + q.r + p.me.r + 0.3, q.z, p.me.r);
  p.s.place(p.me, at.x, at.z);
  const i = emptyInput(); i.held.use = true; i.pressed = ['use'];
  for (let n = Math.round(seconds * 60); n > 0; n--) { calm(p); p.me.hp = p.me.maxHp; p.s.step(i); i.pressed = []; }
}
const bushAt = (p: Probe, x: number, z: number) => p.s.addZone({ def: 'bush', x, z, shape: { r: 2 }, cover: true });
const flash = (p: Probe): void => { p.s.w.hero.flash = 100; const i = emptyInput(); i.pressed = ['flash']; p.s.step(i); run(p, 0.4); };

test('куст: враг внутри не виден, листья дрожат, глаза только на свету, вспышка выдаёт', () => {
  const p = probe(), z = bushAt(p, 9, 0), a = foe(p, 'shoroh', 9, 0, 'sleep');
  a.hp = a.maxHp = 1e6;
  p.s.place(p.me, -2, 0);
  run(p, 0.1);
  assert.deepEqual([a.hidden, z.data.stir, z.data.eyes], [true, 1, 0]);
  p.s.level.prop('lantern', 9, 2, { light: 4 });
  run(p, 0.1);
  assert.equal(z.data.eyes, 1, 'фонарь рядом');
  p.s.place(p.me, 5, 0);
  flash(p);
  run(p, 0.05);
  assert.ok(a.revealUntil > p.s.w.time);
  p.s.place(a, 9, 0);
  run(p, 0.05);
  assert.ok(a.hidden && far(a, z) < 2);
  assert.deepEqual([z.data.stir, z.data.eyes], [0, 0], 'раскрытый уже не прячется');
  const e = probe(), empty = bushAt(e, 5, 0);
  run(e, 3);
  assert.deepEqual([empty.data.stir, empty.data.eyes, of(e, 'cue').length], [0, 0, 0], 'пустой куст молчит');
});

test('куст: герой внутри не виден, пока не ударит', () => {
  const p = probe(), a = foe(p, 'shoroh', 6, 0, 'idle');
  bushAt(p, 0, 0);
  run(p, 0.1);
  assert.equal(p.s.ai.target(a), null);
  const i = emptyInput(); i.held.melee = true; i.pressed = ['melee'];
  for (let n = 0; n < 40; n++) p.s.step(i);
  assert.equal(p.s.ai.target(a)?.id, p.me.id);
});

test('засада: спящий мелкий прячется в куст рядом, третий и тяжёлый остаются', () => {
  const p = level('1-3'), { s } = p;
  calm(p);
  s.step(emptyInput());
  const z = s.w.zones.find((q) => q.def === 'bush') ?? bushAt(p, p.me.x + 9, p.me.z), put = (def: string): Actor => { const at = s.nav.nearest(z.x + 3.5, z.z, 0.6), a = s.ai.spawn(def, at.x, at.z); a.ai.state = 'sleep'; return a; };
  s.place(p.me, ...((q) => [q.x, q.z] as const)(s.nav.nearest(z.x + 14, z.z, 0.5)));
  const [one, two, three, big] = [put('shoroh'), put('shoroh'), put('shoroh'), put('rogach')];
  s.step(emptyInput());
  assert.deepEqual([one, two, three, big].map((a) => far(a, z) < z.shape.r), [true, true, false, false]);
});

test('шляпка: касание и удар отбрасывают врага на push, стража не трогают', () => {
  const p = probe(), m = p.s.level.prop('mushroom', 5, 0, { r: 1.2, solid: true }), a = foe(p, 'shoroh', 7, 0, 'boss');
  p.s.place(p.me, -8, 0);
  run(p, 0.5);
  assert.ok(far(a, m) < 2.5, 'в стороне шляпка молчит');
  p.s.place(a, m.x + m.r + a.r + 0.05, 0);
  const was = a.x;
  run(p, 0.6);
  assert.ok(Math.abs(a.x - was - N.push) < 0.4, `улетел на ${a.x - was}`);
  assert.equal(m.state, 'bounce');
  run(p, 1.5);
  assert.equal(m.state, 'idle');
  const guard = p.s.ai.spawn('rogach', 5, m.r + 1.2, { rank: 'guard' }), z = guard.z;
  guard.ai.state = 'boss';
  p.s.reg.props.mushroom.hit!(p.s, m, {} as never);
  run(p, 0.6);
  assert.ok(Math.abs(guard.z - z) < 0.3);
  assert.ok(m.light > 0, 'удар зажёг шляпку');
  run(p, 7);
  assert.equal(m.light, 0);
});

test('споры: в темноте не лечат, на свету heal в секунду, вспышка зажигает', () => {
  const heal = (light: boolean, charge: boolean): number => {
    const p = level('1-2'), { s, me } = p, z = s.w.zones.find((q) => q.def === 'spores')!;
    for (const q of s.w.props) q.light = 0;
    const at = s.nav.nearest(z.x, z.z, me.r);
    s.place(me, at.x, at.z);
    if (light) s.level.prop('lantern', z.x + 1, z.z, { light: 5 });
    if (charge) flash(p);
    me.hp = 1;
    for (let n = 0; n < 120; n++) { calm(p); s.step(emptyInput()); }
    return (me.hp - 1) / me.maxHp;
  };
  assert.equal(heal(false, false), 0);
  assert.ok(Math.abs(heal(true, false) - 2 * N.heal) <= N.heal / 2 + 1e-6);
  assert.ok(heal(false, true) > N.heal);
});

test('1-1: телегу поднимают удержанием, раньше Захару не помочь', () => {
  const p = level('1-1'), { s } = p, who = prop(s, 'rescue'), lift = prop(s, 'forest.lift');
  assert.equal(who.state, 'trapped');
  assert.equal(s.reg.props.rescue.usable!(s, who), false);
  assert.ok(far(who, lift) < 3, 'Захар у борта');
  hold(p, lift, 0.8);
  assert.ok(lift.data.k > 0.3 && lift.state === 'idle', 'поднята наполовину');
  run(p, 0.6);
  assert.equal(lift.data.k, 0, 'отпустил: осела');
  hold(p, lift, 1.8);
  assert.deepEqual([lift.state, who.state], ['open', 'free']);
  assert.deepEqual(of(p, 'say').map((e) => [e.who, e.id]), [['zahar', 'rescue']]);
  const again = level('1-1', 1, 3);
  assert.ok(!again.s.w.props.some((q) => q.def === 'forest.lift' || q.def === 'rescue'), 'спасён раньше: телега просто лежит');
});

test('1-1: уроки по порядку, у куста с глазами вспышка полная один раз', () => {
  const p = level('1-1'), { s, me } = p, foes = s.w.actors.filter((a) => a.ai.group >= 900), h = s.w.hero;
  assert.deepEqual([900, 901, 902].map((g) => foes.filter((a) => a.ai.group === g).length), [1, 2, 2]);
  assert.ok(foes.every((a) => a.def === 'shoroh' && a.ai.state === 'sleep'));
  prop(s, 'forest.firepit'); prop(s, 'target');
  assert.ok(h.flash < 100);
  const eyes = foes.find((a) => a.ai.group === 902)!, at = s.nav.nearest(eyes.x + 5, eyes.z, me.r);
  s.place(me, at.x, at.z);
  run(p, 0.1);
  assert.equal(h.flash, 100);
  h.flash = 0;
  run(p, 0.1);
  assert.equal(h.flash, 0);
});

test('1-2: Галку держит кокон: удары рвут, вспышка сжигает сразу', () => {
  const p = level('1-2'), { s } = p, who = prop(s, 'rescue'), web = prop(s, 'forest.cocoon');
  const hit = (kind: string, heavy = false): void => s.reg.props['forest.cocoon'].hit!(s, web, { blow: { kind, heavy, element: 'none' } } as never);
  hit('melee'); hit('melee', true);
  assert.deepEqual([web.state, who.state], ['idle', 'trapped']);
  hit('melee');
  assert.deepEqual([web.state, who.state], ['open', 'idle']);
  hold(p, who, 0.1);
  assert.equal(who.state, 'free');
  const q = level('1-2'), other = prop(q.s, 'forest.cocoon'), near = q.s.nav.nearest(other.x + 1.6, other.z, 0.4);
  q.s.place(q.me, near.x, near.z);
  flash(q);
  assert.equal(other.state, 'open');
});

test('1-3: четыре огня из шести открывают поляну', () => {
  for (const seed of [1, 2, 3]) {
    const p = level('1-3', seed), { s } = p, fires = s.w.props.filter((q) => q.def === 'watchfire'), boss = s.map.spots.find((q) => q.kind === 'boss')!, thorns = () => s.w.walls.filter((w) => w.def === 'forest.thorns' && !w.dead).length;
    assert.equal(fires.length, 6);
    const way = (): number => s.nav.distance(fires[0], boss);
    assert.ok(thorns() > 0 && way() > 1e5, 'поляна закрыта');
    for (const q of fires.slice(0, FIRES - 1)) hold(p, q, 0.8);
    assert.deepEqual([fires.filter((q) => q.state === 'lit').length, thorns() > 0], [FIRES - 1, true]);
    hold(p, fires[FIRES - 1], 0.8);
    assert.equal(thorns(), 0);
    s.step(emptyInput());
    assert.ok(way() < 1e5, 'проход открыт');
  }
});

test('маяк леса: насквозь не пройти, но дойти можно', () => {
  for (const id of ['1-1', '1-2', '1-3']) {
    const { s } = level(id), b = prop(s, 'beacon');
    assert.ok(b.solid && !s.nav.free(b.x, b.z, 0.4), id);
    const boss = s.map.spots.find((q) => q.kind === 'boss')!, at = s.nav.nearest(b.x, b.z + b.r + 1, 0.4);
    assert.ok(s.nav.distance(boss, at) < 60, id);
  }
});


test('самая первая 1-1: в первом куске всегда есть сундук, и в нём молот', () => {
  for (let seed = 1; seed <= 25; seed++) {
    const s = createSim({ kind: 'campaign', level: '1-1', difficulty: 'dusk', power: 1, seed, conditions: [] }, starter(newProfile()));
    s.step(emptyInput());
    const chest = s.w.props.find((p) => p.def === 'chest' && p.data.room === 0);
    assert.ok(chest, `зерно ${seed}: сундука нет`);
    s.reg.props.chest.use!(s, chest, s.hero.actor());
    const it = s.w.drops.find((d) => d.kind === 'item');
    assert.equal(it?.item?.family, 'hammer', `зерно ${seed}`);
  }
});
