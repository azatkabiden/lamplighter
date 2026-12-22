import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Sim } from '../../core/api.ts';
import type { Input } from '../../core/commands.ts';
import { blow } from '../../core/make.ts';
import { hypot } from '../../core/math.ts';
import type { Slot } from '../../core/types.ts';
import { makeItem } from '../loot/index.ts';
import { loadSim } from '../sim.ts';
import { emptyInput, quiet } from './fight.ts';
import { legends } from './legends.ts';
import { snuffer } from './snuffer.ts';
import { toad } from './toad.ts';
import { transport } from './transport.ts';

const wait = (s: Sim, seconds: number, i: Partial<Input> = {}): string[] => {
  const seen: string[] = [];
  for (let n = 0; n < Math.round(seconds * 60); n++) {
    s.step({ ...emptyInput(), ...i, pressed: n === 0 ? (i.pressed ?? []) : [] });
    for (const e of s.events) seen.push(e.type);
  }
  return seen;
};
function wear(s: Sim, slot: Slot, family: string, legend: string): void {
  const item = makeItem(s.w.profile, slot, family, 1, 'legendary', legend);
  s.w.profile.bag.push(item);
  s.command({ type: 'equip', uid: item.uid });
}
const lethalBlow = blow({ tag: 'test', scale: 'raw', base: 1e6 });
const foe = { source: 0, team: 'foe' as const, x: 3, z: 0 };
const mine = (s: Sim) => ({ source: s.w.hero.id, team: 'hero' as const, x: 0, z: 0 });

test('Коновязь: третий удар держит врага, сосед получает 30%', () => {
  const s = quiet({ extra: [legends] });
  wear(s, 'melee', 'spear', 'hitch');
  const a = s.ai.spawn('dummy', 2.5, 0), b = s.ai.spawn('dummy', 2.5, 2.6);
  for (const it of [a, b]) it.hp = it.maxHp = 1000;
  wait(s, 1.05, { held: { ...emptyInput().held, melee: true } });
  assert.equal(b.hp, 1000);
  const before = a.hp;
  wait(s, 0.4, { held: { ...emptyInput().held, melee: true } });
  assert.ok(s.combat.has(a, 'stun'));
  assert.ok(Math.abs((1000 - b.hp) / (before - a.hp) - 0.3) < 1e-9);
});

test('Дверь маяка: раз в 30 с спасает от смерти, перезарядка переживает снятие', () => {
  const s = quiet({ extra: [legends] });
  wear(s, 'armor', 'shell', 'beacon-door');
  const me = s.hero.actor();
  s.combat.hit(me, lethalBlow, foe);
  assert.equal(me.hp, 1);
  assert.equal(s.combat.hit(me, lethalBlow, foe), 0, 'две секунды неуязвим');
  s.combat.hit(me, blow({ tag: 'fire', kind: 'status', element: 'fire', scale: 'raw', base: 9 }), foe);
  assert.equal(me.hp, 1, 'огонь тоже ждёт');
  wait(s, 1.8);
  s.combat.hit(me, blow({ tag: 'fire', kind: 'zone', element: 'fire', scale: 'raw', base: 9 }), foe);
  assert.equal(me.hp, 1, 'и лужа');
  wait(s, 0.3);
  const door = s.w.profile.worn.armor;
  s.command({ type: 'equip', uid: s.w.profile.bag[2].uid });
  s.command({ type: 'equip', uid: door });
  s.combat.hit(me, lethalBlow, foe);
  assert.equal(me.hp, 0);
});

test('Созвездие лиса: третий артефакт за 10 с готов сразу', () => {
  const s = quiet({ extra: [legends, { artifacts: { a2: { use() {} } } }] });
  wear(s, 'armor', 'mantle', 'fox-stars');
  s.w.profile.artifactSlots = ['bell', 'bell', 'bell'];
  const again = (): void => s.cooldown('artifact:bell', 0);
  s.artifacts.use(0); again();
  wait(s, 1);
  s.artifacts.use(1); again();
  wait(s, 1);
  s.artifacts.use(2);
  assert.ok(s.ready('artifact:bell'));
  s.artifacts.use(0);
  assert.ok(!s.ready('artifact:bell'), 'счёт начался заново');
});

test('Царь-Жаба: язык тянет, прыжок по воздуху, фазы, вдох и пасть, газ, вода', () => {
  const s = quiet({ extra: [toad] }, { difficulty: 'dark' });
  const boss = s.boss.start('toad', 8, 0), me = s.hero.actor();
  me.hp = me.maxHp = 1e5;
  const keep = (): void => { me.hp = me.maxHp; };
  let air = false, pulled = false;
  for (let i = 0; i < 60 * 12; i++) { keep(); wait(s, 1 / 60); air ||= boss.layer === 'air'; pulled ||= me.drive?.mode === 'pull'; }
  assert.ok(air && pulled);
  assert.ok(s.w.zones.some((z) => z.def === 'poison'));
  boss.wardUntil = boss.safeUntil = 0;
  s.combat.hit(boss, lethalBlow, mine(s));
  assert.equal(boss.hp, boss.maxHp * 0.65, 'порог фазы держит');
  wait(s, 0.1);
  assert.equal(s.boss.phase(boss), 1);
  assert.equal(s.w.actors.filter((a) => a.master === boss.id).length, 3);
  boss.hp -= 200;
  const hurt = boss.hp;
  // Стоящий герой до обеда не доживает, а без цели босс ждёт.
  for (let i = 0; i < 60 * 12 && s.w.actors.some((a) => a.master === boss.id); i++) { keep(); wait(s, 1 / 60); }
  assert.ok(!s.w.actors.some((a) => a.master === boss.id) && boss.hp > hurt && boss.hp <= boss.maxHp * 0.65, 'съел своих и вылечился не выше порога');
  // Газ у пасти оглушает и босса.
  const bubble = s.level.prop('gas', boss.x, boss.z);
  s.combat.strike({ kind: 'circle', r: 1, r0: 0, arc: 0, len: 0, w: 0, gaps: [] }, boss.x, boss.z, 0, blow({ tag: 'spark', element: 'fire', scale: 'raw' }), mine(s));
  assert.equal(bubble.state, 'lit');
  wait(s, 0.3);
  assert.ok(s.combat.has(boss, 'stun'));
  boss.statuses.length = 0;
  s.combat.hit(boss, lethalBlow, mine(s));
  wait(s, 1.8);
  assert.equal(s.boss.phase(boss), 2);
  boss.action = null; boss.restUntil = 0; boss.data.order = 2;
  s.place(me, boss.x - 8, boss.z > 0 ? -8 : 8);
  const d = hypot(me.x - boss.x, me.z - boss.z);
  wait(s, 1);
  assert.equal(boss.action!.id, 'toad.inhale');
  assert.ok(hypot(me.x - boss.x, me.z - boss.z) < d - 2, 'вдох тянет');
  const wind = s.zone(boss.action!.data.wind)!;
  assert.ok(boss.data.mouth);
  s.ai.interrupt(boss);
  assert.ok(boss.data.mouth === 0 && wind.dead, 'прерванный вдох закрывает пасть');
  assert.ok(s.ai.attack(boss, 'toad.inhale'));
  const hp = boss.hp;
  s.w.hero.flash = 100;
  s.place(me, boss.x - 3, boss.z);
  wait(s, 0.05, { pressed: ['flash'] });
  assert.ok(hp - boss.hp > boss.maxHp * 0.06);
  assert.ok(s.w.env.water > 0);
});

test('Гасильщик: лампы, темнота, призыв, серия, конец без убийства', () => {
  const s = quiet({ extra: [snuffer] });
  const boss = s.boss.start('snuffer', 6, 0), me = s.hero.actor();
  const lamps = s.w.props.filter((p) => p.def === 'lamp');
  assert.equal(lamps.length, 8);
  const steps = new Set<number>();
  for (let i = 0; i < 60 * 8; i++) { me.hp = me.maxHp; wait(s, 1 / 60); if (boss.action?.id === 'snuffer.combo') steps.add(boss.action.step); }
  assert.deepEqual([...steps].sort(), [0, 1, 2]);
  boss.wardUntil = boss.safeUntil = 0;
  s.combat.hit(boss, lethalBlow, mine(s));
  me.hp = me.maxHp;
  wait(s, 1.6);
  assert.ok(lamps.every((p) => p.light === 0));
  const dry = blow({ tag: 'test', scale: 'raw', base: 10 });
  boss.wardUntil = boss.safeUntil = 0;
  assert.equal(s.combat.hit(boss, dry, mine(s)), 6, 'в темноте −40%');
  me.hp = me.maxHp;
  s.place(me, lamps[2].x + 0.8, lamps[2].z);
  me.safeUntil = 1e9;
  wait(s, 1.1, { held: { ...emptyInput().held, use: true } });
  assert.equal(lamps[2].state, 'lit');
  s.place(boss, lamps[2].x, lamps[2].z);
  boss.wardUntil = boss.safeUntil = 0;
  assert.equal(s.combat.hit(boss, dry, mine(s)), 10);
  s.combat.hit(boss, lethalBlow, mine(s));
  wait(s, 1.6);
  boss.wardUntil = boss.safeUntil = 0;
  s.combat.hit(boss, lethalBlow, mine(s));
  assert.equal(boss.hp, boss.maxHp * 0.05);
  wait(s, 0.5);
  s.place(me, boss.x + 1.5, boss.z);
  assert.ok(wait(s, 0.2, { pressed: ['use'] }).includes('bossEnd'));
});

test('Гасильщик после загрузки: точная копия, а продолжение начинает бой заново без вторых ламп', () => {
  const o = { extra: [snuffer] }, s = quiet(o), boss = s.boss.start('snuffer', 6, 0);
  s.w.hero.flash = 30;
  s.combat.hit(boss, lethalBlow, mine(s));
  wait(s, 0.1);
  assert.ok(s.w.env.dark && s.w.actors.some((a) => a.master === boss.id));
  const text = s.save(), same = loadSim(text, o), again = loadSim(text, { ...o, resume: true }), b = again.boss.active()!;
  assert.equal(same.save(), text);
  assert.deepEqual([b.hp, again.boss.phase(b), again.w.hero.flash, again.w.env.dark], [b.maxHp, 0, 0, false]);
  const lamps = again.w.props.filter((p) => p.def === 'lamp');
  assert.equal(lamps.length, 8);
  assert.ok(lamps.every((p) => p.light > 0));
  wait(again, 0.1);
  assert.ok(!again.w.actors.some((a) => a.master === b.id));
  assert.equal(b.perks.filter((p) => p.id === 'snuffer.dark').length, 1);
});

test('Плот везёт героя над омутом 60 с, сойти нельзя', () => {
  const s = quiet({ extra: [transport] });
  s.map.grounds.push({ kind: 'deep', x: 0, z: 0, hw: 20, hd: 15, face: 0, level: 0 });
  s.map.walls.length = 0;
  const raft = s.level.platform({ def: 'raft', path: [{ x: -14, z: 0 }, { x: 14, z: 0 }], speed: 28 / 60, moving: true, closed: true });
  const me = s.hero.actor();
  s.place(me, -14, 0);
  me.safeUntil = 1e9;
  const seen = wait(s, 59, { moveZ: 1 });
  assert.ok(!seen.includes('fall'));
  assert.ok(s.ai.alive(100) > 0);
  assert.ok(raft.moving);
  assert.ok(Math.abs(me.x - raft.x) < 2.1 && Math.abs(me.z) <= 2.01);
  wait(s, 1.1);
  assert.ok(!raft.moving && !raft.closed);
  assert.ok(wait(s, 1, { moveZ: 1 }).includes('fall'), 'без борта падает в воду');
  assert.equal(s.nav.ground(me.x, me.z), 'floor', 'и возвращается на плот');
});

test('Клеть: три остановки, едет дальше после победы, сохраняется в пути', () => {
  let s = quiet({ extra: [transport] }, { level: 'lift' });
  s.map.walls.length = 0;
  s.level.platform({ def: 'lift', path: [0, 4, 8, 12].map((x) => ({ x, z: 0 })), speed: 4, moving: true, closed: true });
  s.hero.actor().safeUntil = 1e9;
  for (let stop = 1; stop <= 3; stop++) {
    wait(s, 1.2);
    const lift = s.w.platforms[0];
    assert.equal(lift.at, stop);
    assert.equal(s.ai.alive(100 + stop), 3);
    wait(s, 1);
    assert.ok(!lift.moving, 'ждёт конца боя');
    for (const a of [...s.w.actors]) if (a.team === 'foe') s.combat.kill(a, s.w.hero.id, 'test');
    if (stop === 1) { const map = s.map; s = loadSim(rebuilt(s.save()), { extra: [transport] }); assert.ok(map); s.map.walls.length = 0; }
  }
});

/** Тест убрал стены из карты вручную, поэтому сверку карты подменяет отпечатком настоящей. */
function rebuilt(text: string): string {
  const real = JSON.parse(quiet({}, { level: 'lift' }).save()).map;
  return JSON.stringify({ ...JSON.parse(text), map: real });
}
