import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hypot } from '../../../core/math.ts';
import type { Actor } from '../../../core/types.ts';
import { data } from '../../../data/index.ts';
import { foeDamage, foeHealth } from '../../../data/formulas.ts';
import { emptyInput } from '../../examples/fight.ts';
import { foe, of, probe, run, until, wall, winding, type Probe } from '../../ai/probe.test.ts';

const near = (a: number, b: number, e = 1e-6): void => assert.ok(Math.abs(a - b) <= e, `${a} вместо ${b}`);
const cues = (p: Probe, id: string) => of(p, 'cue').filter((e) => e.id === id);
const hits = (p: Probe, tag: string) => of(p, 'hit').filter((e) => e.tag === tag && e.target === p.me.id);
const when = (p: Probe, type: string, id: number): number => p.log.find((l) => l.e.type === type && (l.e as { actor?: number }).actor === id)!.t;
const field = (o: Parameters<typeof probe>[0] = {}): Probe => { const p = probe(o); p.s.map.walls.length = 0; p.s.w.navVersion++; return p; };
const dist = (a: Actor, b: Actor): number => hypot(a.x - b.x, a.z - b.z);
/** Страж в бою, вступление прошло. */
function guard(p: Probe, def: string, x: number): Actor { const a = p.s.boss.start(def, x, 0); run(p, 1.6); return a; }
/** Своя атака стража сейчас же. */
function own(p: Probe, a: Actor, id: string): void { a.restUntil = 0; a.action = null; assert.ok(p.s.ai.attack(a, id), id); }
const stun = (p: Probe, a: Actor, time = 1): void => p.s.combat.status(a, { id: 'stun', chance: 1, stacks: 1, time, power: 0, scripted: true }, p.me.id, 0);

const roll = (p: Probe, x: number, z: number): void => { p.s.w.hero.dodge.charges = 2; p.s.step({ ...emptyInput(), moveX: x, moveZ: z, pressed: ['dodge'] }); };
const lamp = (p: Probe, x: number, z: number, def = 'lamp') => p.s.level.prop(def, x, z, { light: 5, state: 'lit' });

test('таблица города: вес, здоровье, скорость, урон и замах', () => {
  const table = [['ten', 'normal', 115, 4.6, 'ten.strike', 20, 0.45], ['maneken', 'heavy', 270, 5.2, 'maneken.slam', 30, 0.7], ['fonarnik', 'normal', 115, 3.2, 'fonarnik.strike', 16, 0.5]] as const;
  for (const [def, weight, hp, speed, id, damage, windup] of table) {
    const p = field(), a = foe(p, def, -3, 0);
    assert.deepEqual([a.weight, a.maxHp, a.speed], [weight, hp * foeHealth(1), speed]);
    p.me.face = 0;
    assert.ok(until(p, () => hits(p, id).length > 0, 12), def);
    near(when(p, 'touch', a.id) - when(p, 'windup', a.id), windup, 0.02);
    near(hits(p, id)[0].amount, damage * foeDamage(1));
  }
});

test('Тень повторяет перекат героя через 0,3 с в ту же сторону и сразу бьёт', () => {
  const p = field(), a = foe(p, 'ten', 3.4, 0);
  a.restUntil = 99;
  run(p, 0.2);
  const t = p.s.w.time, z = a.z;
  roll(p, 0, 1);
  assert.ok(until(p, () => cues(p, 'ten.roll').length > 0, 1));
  near(p.s.w.time - t, data.foes.ten.numbers.delay, 0.05);
  run(p, 0.45);
  assert.ok(a.z - z > 2, `${a.z - z}`);
  assert.equal(cues(p, 'ten.roll').length, 1);
  a.x = p.me.x + 1.4; a.z = p.me.z; a.data.eager = 1;
  run(p, 0.05);
  assert.equal(a.action?.id, 'ten.strike');
});

test('в свете мира Тень замирает и бросает замах, во тьме оживает', () => {
  const p = field(), a = winding(p, 'ten'), l = lamp(p, a.x, a.z, 'city.window');
  run(p, 0.05);
  assert.ok(!a.action);
  const x = a.x, z = a.z, n = of(p, 'windup').length;
  run(p, 3);
  near(hypot(a.x - x, a.z - z), 0, 0.3);
  assert.equal(of(p, 'windup').length, n);
  l.light = 0;
  assert.ok(until(p, () => a.action?.phase === 'windup', 3));
});

test('Манекен стоит под взглядом и идёт, когда герой отвернулся; начатый удар доводит', () => {
  const p = field(), a = foe(p, 'maneken', 7, 0);
  const look = (face: number): void => { p.s.w.hero.aimX = p.me.x + Math.cos(face) * 5; p.s.w.hero.aimZ = p.me.z + Math.sin(face) * 5; p.me.face = face; };
  run(p, 1, () => look(0));
  const x = a.x;
  run(p, 2, () => look(0));
  near(a.x, x, 0.05);
  assert.equal(cues(p, 'maneken.freeze').length, 1);
  run(p, 0.8, () => look(Math.PI));
  assert.ok(a.x < x - 2, `${a.x}`);
  assert.equal(cues(p, 'maneken.wake').length, 1);
  assert.ok(until(p, () => { look(a.action ? 0 : Math.PI); return hits(p, 'maneken.slam').length > 0; }, 6));
});

test('Фонарник подходит к огню и гасит его за полторы секунды, маяк и тайный фонарь не трогает', () => {
  const p = field(), a = foe(p, 'fonarnik', 6, 0), l = lamp(p, 6, 5), keep = [lamp(p, 6, 3, 'beacon'), lamp(p, 6, -3, 'deadlamp')];
  assert.ok(until(p, () => a.action?.id === 'fonarnik.snuff', 6));
  const t = p.s.w.time;
  assert.ok(until(p, () => l.light === 0, 3));
  near(p.s.w.time - t, data.attacks['fonarnik.snuff'].windup, 0.05);
  assert.equal(cues(p, 'fonarnik.out').length, 1);
  assert.ok(keep.every((k) => k.light === 5));
});

test('сбитый Фонарник не гасит', () => {
  const p = field(), a = foe(p, 'fonarnik', 6, 0), l = lamp(p, 6, 1.5);
  assert.ok(until(p, () => a.action?.id === 'fonarnik.snuff', 6));
  run(p, 1);
  stun(p, a);
  run(p, 0.8);
  assert.equal(l.light, 5);
});

test('в темноте Фонарника чужие бьют на 15% сильнее, сам он и освещённые нет', () => {
  const blow = (setup: (p: Probe) => void): number => {
    const p = field(), a = foe(p, 'shoroh', 1.6, 0);
    setup(p);
    assert.ok(until(p, () => { a.ai.state = 'chase'; return hits(p, 'shoroh.bite').length > 0; }, 8));
    return hits(p, 'shoroh.bite')[0].amount;
  };
  const plain = blow(() => {});
  const gloom = (p: Probe): void => { const f = foe(p, 'fonarnik', 3, 2); f.restUntil = 99; f.data.snuffAt = 99; };
  near(blow(gloom) / plain, 1 + data.foes.fonarnik.numbers.damage, 0.001);
  near(blow((p) => { gloom(p); lamp(p, 0, 0); }) / plain, 1, 0.001);
});

test('Дворник метёт дугой: тьма лежит четыре секунды и гасит огни под собой', () => {
  const p = field(), a = guard(p, 'dvornik', 4);
  own(p, a, 'dvornik.sweep');
  const l = lamp(p, 1, 1), behind = lamp(p, a.x + 3, 0);
  assert.ok(until(p, () => cues(p, 'dvornik.dark').length > 0, 2));
  assert.deepEqual([l.light, behind.light, hits(p, 'dvornik.sweep').length], [0, 5, 1]);
  const t = p.s.w.time;
  assert.ok(until(p, () => !p.s.w.zones.some((z) => z.def === 'dvornik.dark' && !z.dead), 6));
  near(p.s.w.time - t, data.attacks['dvornik.sweep'].numbers.dark, 0.05);
});

test('Близнецы: стоит тот, на кого смотришь, второй идёт; клещи сжимают вместе', () => {
  const p = field(), a = p.s.boss.start('bliznetsy', 6, 0), b = p.s.w.actors.find((it) => it.body === a.id)!;
  let one = 0, both = 0, n = 0;
  run(p, 40, () => {
    a.hp = a.maxHp;
    p.me.face = Math.atan2(a.z - p.me.z, a.x - p.me.x);
    if (p.s.w.time < 2 || a.action || b.action) return;
    n++;
    if (a.data.own) one++;
    if (a.data.own && b.data.own) both++;
  });
  assert.ok(one > n * 0.5 && both === 0, `${one} ${both} ${n}`);
  assert.ok(of(p, 'touch').some((e) => e.actor === b.id));
  const q = field(), c = guard(q, 'bliznetsy', 5);
  run(q, 60, () => { c.hp = c.maxHp; q.me.face += 0.05; });
  const seen = new Set(of(q, 'touch').filter((e) => q.s.actor(e.actor)?.def === 'bliznetsy').map((e) => e.id));
  assert.deepEqual(['maneken.slam', 'guard.swing', 'bliznetsy.pincer'].filter((id) => !seen.has(id)), []);
});

test('Дворник за бой показывает все свои атаки', () => {
  const p = field(), a = guard(p, 'dvornik', 6);
  lamp(p, 3, 6);
  run(p, 45, () => { a.hp = a.maxHp; });
  const seen = new Set(of(p, 'touch').filter((e) => e.actor === a.id).map((e) => e.id));
  assert.deepEqual(['fonarnik.strike', 'fonarnik.snuff', 'dvornik.sweep'].filter((id) => !seen.has(id)), []);
});

test('замерший Манекен и Тень на свету не держат остальных в стороне: Шорохи бьют как обычно', () => {
  for (const def of ['maneken', 'ten']) {
    const p = field(), a = foe(p, def, 3, 0), rest = [foe(p, 'shoroh', -4, 2), foe(p, 'shoroh', -4, -2)];
    if (def === 'ten') lamp(p, 3, 0, 'city.window');
    let still = 0;
    run(p, 40, () => { p.s.w.hero.aimX = p.me.x + 5; p.s.w.hero.aimZ = p.me.z; p.me.face = 0; if (a.move.mode === 'stay') still++; });
    assert.ok(still > 2200, `${def} стоял ${still}`);
    for (const r of rest) {
      const at = of(p, 'windup').filter((e) => e.actor === r.id).length;
      assert.ok(at >= 8, `${def}: Шорох ударил ${at} раз за 40 с`);
    }
  }
});

test('Тень на свету, от которой герой ушёл за стену, через 6 с идёт домой', () => {
  const p = field(), a = foe(p, 'ten', 3, 0);
  lamp(p, 3, 0, 'city.window');
  run(p, 8);
  assert.equal(a.ai.state, 'chase');
  wall(p, 1.5, -9, 1.5, 9);
  assert.ok(until(p, () => a.ai.state === 'home', 7), a.ai.state);
});

test('Тень на свету за стеной не уходит домой, пока в её куске идёт бой и герой там', () => {
  const p = field(), a = foe(p, 'ten', 3, 0);
  p.s.map.pieces[0] = { ...p.s.map.pieces[0], x: 0, z: 0, w: 40, d: 40 };
  p.s.w.mod.level.rooms[0] = { ...p.s.w.mod.level.rooms[0], state: 'fight' };
  a.ai.group = 10;
  lamp(p, 3, 0, 'city.window');
  run(p, 1);
  wall(p, 1.5, -9, 1.5, 9);
  run(p, 12, () => assert.equal(a.ai.state, 'chase'));
});

test('Тень и после переката держит полсекунды передышки, а за спиной замершей подруги не стоит столбом', () => {
  const p = field(), a = winding(p, 'ten');
  while (a.action) run(p, 1 / 60);
  const end = p.s.w.time, n = of(p, 'windup').length;
  a.restUntil = 99; a.data.eager = 1; a.x = p.me.x + 1.4; a.z = p.me.z;
  assert.ok(until(p, () => of(p, 'windup').length > n, 2));
  assert.ok(p.s.w.time - end >= 0.45 && p.s.w.time - end < 0.7, `${p.s.w.time - end}`);

  const q = field(), first = foe(q, 'ten', 1.3, 0), next = foe(q, 'ten', 3, 0);
  wall(q, -2, -0.9, 6, -0.9); wall(q, -2, 0.9, 6, 0.9); lamp(q, 1.3, 0, 'city.window').light = 0.9;
  // Дальше выходит из коридора и ищет путь кругом: это уже дело навигации.
  let from = 0, most = 0, x = next.x, z = next.z;
  run(q, 4, () => { assert.ok(first.data.lit || q.s.w.time < 0.1); if (next.action || next.data.lit || hypot(next.x - x, next.z - z) > 0.05) { from = q.s.w.time; x = next.x; z = next.z; } most = Math.max(most, q.s.w.time - from); });
  assert.ok(most < 2.6, `стояла ${most}`);
});

test('Шорох не стоит столбом за замершим Манекеном: обходит и бьёт', () => {
  const p = field(), a = foe(p, 'maneken', 2, 0), b = foe(p, 'shoroh', 4.2, 0);
  let still = 0, most = 0;
  run(p, 20, () => { p.s.w.hero.aimX = p.me.x + 5; p.s.w.hero.aimZ = p.me.z; p.me.face = 0; still = b.action || hypot(b.vx, b.vz) > 0.1 ? 0 : still + 1 / 60; most = Math.max(most, still); });
  assert.ok(a.data.still && most < 2.2, `стоял ${most}`);
  assert.ok(of(p, 'windup').filter((e) => e.actor === b.id).length >= 4);
});

test('Тень исчезает и бьёт из-за спины: метка и полоса видны с начала замаха, в конце она там', () => {
  const row = data.attacks['ten.blink'], p = field(), a = foe(p, 'ten', 5, 0);
  own(p, a, row.id);
  const z = p.s.w.zones.find((o) => o.owner === a.id && o.def === 'warn')!;
  run(p, 0.02);
  const [mark] = cues(p, 'ten.mark');
  assert.ok(z.x < -1.5 && z.hitAt > p.s.w.time + 0.75, 'за спиной героя');
  assert.deepEqual([mark.x, mark.z], [z.x, z.z]);
  run(p, row.windup);
  near(hypot(a.x - z.x, a.z - z.z), 0, 0.3);
  near(hits(p, row.id)[0].amount, row.damage * foeDamage(1));
});
test('Тень не вырастает на свету и за стеной, со света не прыгает, свет срывает удар', () => {
  const p = field(), a = foe(p, 'ten', 5, 0), can = (): boolean => p.s.reg.mobs.ten.can!(p.s, a, 'ten.blink');
  assert.ok(can());
  // Окно за спиной героя: берёт место сбоку, а не там.
  const l = lamp(p, -3.5, 0, 'city.window');
  l.light = 2;
  assert.ok(p.s.level.lit(-2.2, 0));
  own(p, a, 'ten.blink');
  assert.ok(!p.s.level.lit(a.action!.data.x, a.action!.data.z));
  const lit = lamp(p, a.x, a.z, 'city.window');
  run(p, 0.1);
  assert.ok(!a.action && !p.s.w.zones.some((z) => z.owner === a.id && !z.dead && z.def === 'warn'));
  assert.ok(!can(), 'сама на свету');
  lit.light = 0; l.light = 9;
  assert.ok(!can(), 'вокруг героя светло');
});
test('Манекен вплотную раскручивается, под взглядом нет', () => {
  const p = field(), a = foe(p, 'maneken', 2, 0), look = (face: number) => (): void => { p.s.w.hero.aimX = p.me.x + Math.cos(face) * 5; p.s.w.hero.aimZ = p.me.z + Math.sin(face) * 5; p.me.face = face; };
  run(p, 25, look(0));
  const can = (): boolean => p.s.reg.mobs.maneken.can!(p.s, a, 'maneken.spin');
  assert.ok(!of(p, 'windup').some((e) => e.id === 'maneken.spin') && !can(), 'под взглядом не кружится');
  run(p, 0.2, look(Math.PI));
  assert.ok(can());
  assert.ok(until(p, () => { look(Math.PI)(); return hits(p, 'maneken.spin').length > 0; }, 25));
});
test('Фонарник издали кидает тёмный фонарь в круг, вблизи бьёт шестом', () => {
  const p = field(), a = foe(p, 'fonarnik', 7.5, 0), at: [string, number][] = [];
  run(p, 40, () => { for (const e of p.s.events) if (e.type === 'windup') at.push([e.id, dist(a, p.me)]); if (at.length % 3 === 2 && !a.action) p.s.place(a, p.me.x + 7, p.me.z); });
  assert.ok(at.some((x) => x[0] === 'fonarnik.toss') && at.some((x) => x[0] === 'fonarnik.strike'));
  for (const [id, d] of at) assert.ok(id === 'fonarnik.toss' ? d > 4.4 : d < 2.6, `${id} с ${d}`);
  assert.ok(hits(p, 'fonarnik.toss').length > 0);
});
