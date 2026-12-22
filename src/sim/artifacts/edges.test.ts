import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Sim } from '../../core/api.ts';
import type { Input } from '../../core/commands.ts';
import type { GameEvent } from '../../core/events.ts';
import { status } from '../../core/make.ts';
import type { Prop } from '../../core/types.ts';
import { emptyInput, quiet } from '../examples/fight.ts';
import { loadSim } from '../sim.ts';
import { away } from './place.ts';
import { bite, cast, extra, field, kindle, ready, spit, step, target } from './probe.test.ts';

/** Края правил: дальность, спрятанные, плоты, двери, ожидание нажатия. */

const same = (a: number, b: number, text = ''): void => assert.ok(Math.abs(a - b) < 1e-6, `${text} ${a}, а не ${b}`);
const hits = (list: GameEvent[], tag: string) => list.flatMap((e) => (e.type === 'hit' && e.tag === tag ? [e] : []));
const holes = (s: Sim): Prop[] => s.w.props.filter((p) => p.def === 'artifact.burrow' && !p.dead);
const foe = (s: Sim, x: number, z = 0) => { const a = s.ai.spawn('dummy', x, z); a.hp = a.maxHp = 1e4; return a; };

// ───────────── Гром, крюк, светлячки

test('Банка грома: первая цель не дальше 9 м от героя, прыжок может уйти дальше', () => {
  const s = field();
  foe(s, 12);
  assert.ok(!cast(s, 'thunder-jar', 20) && ready(s, 'thunder-jar'), '12 м не достать');
  const a = foe(s, 9.3);
  assert.ok(cast(s, 'thunder-jar', 20));
  assert.deepEqual(hits(s.events, 'artifact.thunder-jar').map((e) => e.target)[0], a.id);
  assert.equal(hits(s.events, 'artifact.thunder-jar').length, 2);
});

test('Банка грома: первый удар сквозь стену не идёт, прыжки вторичные', () => {
  const s = field();
  foe(s, 4);
  const wall = s.level.wall({ def: 'x', x: 3, z: -9, x2: 3, z2: 9 });
  assert.ok(!cast(s, 'thunder-jar', 4) && ready(s, 'thunder-jar'));
  s.level.dropWall(wall.id);
  foe(s, 6);
  foe(s, 8);
  assert.ok(cast(s, 'thunder-jar', 4));
  assert.deepEqual(hits(s.events, 'artifact.thunder-jar').map((e) => e.secondary), [false, true, true]);
});

test('спрятанного не берут крюк, гром и светлячки, раскрытого берут', () => {
  for (const id of ['hook', 'thunder-jar', 'fireflies']) {
    const go = (reveal: boolean): number => {
      const s = field(), a = foe(s, 4);
      const hide = (): void => { a.hidden = true; a.revealUntil = reveal ? 1e9 : 0; };
      hide();
      const used = cast(s, id, 4);
      if (id !== 'fireflies') assert.equal(used, reveal, id);
      for (let n = 0; n < 90; n++) { hide(); step(s, 1 / 60); }
      return 1e4 - a.hp;
    };
    assert.equal(go(false), 0, id);
    if (id !== 'hook') assert.ok(go(true) > 0, id);
    else go(true);
  }
});

test('Светлячки: 4 по 16 ударов, первый не теряется', () => {
  const s = field();
  foe(s, 4);
  cast(s, 'fireflies', 4);
  assert.equal(hits(step(s, 8.2), 'artifact.fireflies').length, 64);
});

test('прибавка к урону артефактов доходит до смолы и светлячков', () => {
  const least = (id: string, add: number): number => {
    const s = field(), a = foe(s, 4);
    a.speed = 0;
    s.reg.perks['test.strong'] = { mods(_s, _me, _perk, m) { m.artifactDamage += add; } };
    s.addPerk(s.hero.actor(), 'test.strong');
    step(s, 0.1);
    cast(s, id, 4);
    step(s, 0.5);
    if (id === 'tar') kindle(s, 4, 0);
    // Без крита: наименьший из ударов.
    return Math.min(...hits(step(s, 4), `artifact.${id}`).map((e) => e.amount));
  };
  for (const id of ['tar', 'fireflies']) same(least(id, 0.5) / least(id, 0), 1.5, id);
});

// ───────────── Зеркальце, смола

test('Зеркальце: удар ушёл в щит, половина всё равно возвращается', () => {
  const s = field(), a = target(s, 'normal'), me = s.hero.actor(), hp = me.hp;
  s.combat.shield(me, 100, 9);
  cast(s, 'mirror', 4);
  s.combat.hit(me, bite, { source: a.id, team: 'foe', x: 4, z: 0 });
  same(me.hp, hp);
  same(me.shield, 95);
  same(1e4 - a.hp, 5);
});

test('Зеркальце отражает дугу', { todo: 'T13: land до strike должен звать shotMeet' }, () => {
  const s = field(), a = foe(s, 4), me = s.hero.actor(), hp = me.hp;
  a.speed = 0;
  cast(s, 'mirror', 4);
  s.ranged.fire({ def: 'x', owner: a.id, team: 'foe', x: 4, z: 0, face: Math.PI, speed: 0, total: 0.5, tx: 0, tz: 0, data: { area: 1 }, blow: spit });
  step(s, 1.3);
  same(me.hp, hp, 'герой цел');
  assert.ok(a.hp < 1e4, 'дуга вернулась хозяину');
});

test('Смола ловит огонь, только когда долетела', () => {
  const s = field(), def = (): string => s.w.zones[0].def;
  cast(s, 'tar', 4);
  step(s, 0.1);
  kindle(s, 4, 0);
  assert.equal(def(), 'artifact.tar');
  step(s, 0.5);
  assert.equal(def(), 'artifact.tar', 'и потом сама не загорится');
  kindle(s, 4, 0);
  assert.equal(def(), 'artifact.tar.fire');
});

// ───────────── Плоты

test('поставленное едет и с плотом, плывущим вдоль z', () => {
  const s = field(), p = s.level.platform({ def: 'raft', path: [{ x: 0, z: 0 }, { x: 0, z: 8 }], hw: 5, hd: 5, speed: 2 });
  step(s, 0.1);
  for (const id of ['tar', 'warm-stone', 'glow-jar', 'burrow']) assert.ok(cast(s, id, 4), id);
  const all = [...s.w.zones, ...s.w.props.filter((o) => o.def.startsWith('artifact.'))], was = all.map((o) => o.z), from = p.z;
  assert.equal(all.length, 6);
  p.moving = true;
  step(s, 2);
  assert.ok(p.z - from > 1);
  all.forEach((o, i) => same(o.z - was[i], p.z - from, o.def));
});

test('Нора с закрытого плывущего плота не уводит, с открытого и стоящего уводит', () => {
  const go = (closed: boolean, moving: boolean): boolean => {
    const s = field(), p = s.level.platform({ def: 'raft', path: [{ x: 0, z: 0 }, { x: 0, z: 9 }], hw: 3, hd: 3, speed: 1 });
    step(s, 0.1);
    assert.ok(cast(s, 'burrow', 8));
    assert.deepEqual(holes(s).map((o) => o.data.raft), [p.id, 0]);
    Object.assign(p, { closed, moving });
    const no = step(s, 0.3, { moveX: 1 }).some((e) => e.type === 'denied'), out = s.hero.actor().x > 6;
    assert.equal(no, !out);
    return out;
  };
  assert.deepEqual([go(true, true), go(true, false), go(false, true)], [false, true, true]);
});

test('Нора на берегу не снимает с закрытого плота, который над ней плывёт', () => {
  const outs = (closed: boolean): number => {
    const s = field(), p = s.level.platform({ def: 'raft', path: [{ x: 0, z: 0 }, { x: 4, z: 0 }], hw: 1, hd: 1, speed: 2 });
    step(s, 0.1);
    assert.ok(cast(s, 'burrow', 8));
    assert.deepEqual(holes(s).map((o) => o.data.raft), [0, 0]);
    Object.assign(p, { closed, moving: true });
    // Плот вернул бы героя к себе, поэтому смотрим на сам выход, а не на место.
    return step(s, 0.8).filter((e) => e.type === 'cue' && e.id === 'artifact.burrow.out').length;
  };
  assert.deepEqual([outs(true), outs(false)], [0, 1]);
});

// ───────────── Нора и куст у стен

test('Нора: засыпанный выход сдвигается к первой норе, за ворота не выводит', () => {
  const s = field(), me = s.hero.actor();
  cast(s, 'burrow', 8);
  s.level.wall({ def: 'ice', x: 7.6, z: -5, x2: 7.6, z2: 5, r: 0.8, until: s.w.time + 5 });
  s.level.wall({ def: 'gate', x: 8.6, z: -14, x2: 8.6, z2: 14, r: 0.1 });
  step(s, 0.3, { moveX: 1 });
  assert.ok(me.x > 5 && me.x < 6.8, `${me.x}`);
  assert.ok(s.nav.free(me.x, me.z, me.r - 0.02));
});

test('Нора через закрытую дверь тайника не проводит', () => {
  for (const def of ['secret.crack', 'gate']) {
    const s = field();
    cast(s, 'burrow', 8);
    s.level.wall({ def, x: 5, z: -14, x2: 5, z2: 14 });
    assert.ok(step(s, 0.3, { moveX: 1 }).some((e) => e.type === 'denied'), def);
    assert.ok(s.hero.actor().x < 3, def);
  }
});

test('Семечко не растёт на тело, которому некуда отойти', () => {
  // Тело между кустом и стеной и тело ровно на линии куста.
  for (const x of [2.2, 2]) {
    const s = field(), a = foe(s, x, 1.5);
    Object.assign(a, { r: 0.45, speed: 0 });
    s.map.walls.push({ x: 2.9, z: -9, x2: 2.9, z2: 9, r: 0.2, low: false });
    step(s, 1 / 60, { aimX: 4 });
    assert.ok(cast(s, 'seed', 4));
    const w = s.w.walls.find((o) => o.def === 'artifact.seed')!;
    assert.ok(away(a.x, a.z, w.x, w.z, w.x2, w.z2) > a.r + w.r, `${x}: куст на теле`);
    step(s, 0.2);
    assert.ok(s.nav.free(a.x, a.z, a.r - 0.05), `${x}: зажат`);
  }
});

// ───────────── Ожидание нажатия

const bells = (list: GameEvent[]): number => list.filter((e) => e.type === 'artifact' && e.id === 'bell').length;
/** Колокол нажат за 0,1 с до готовности и ждёт. */
function early(s: Sim): void {
  cast(s, 'bell', 4);
  s.cooldown('artifact:bell', 0.1);
  s.step({ ...emptyInput(), aimX: 4, pressed: ['art1'] } as Input);
  assert.equal(s.w.mod.artifacts.wait, 0);
}

test('раннее нажатие переживает другую кнопку: и сработавшую, и отказ', () => {
  for (const busy of [false, true]) {
    const s = field();
    early(s);
    s.w.profile.artifactSlots[1] = 'drum';
    if (busy) s.cooldown('artifact:drum', 9);
    const seen = step(s, 0.5, { pressed: ['art2'] });
    assert.equal(seen.some((e) => e.type === 'artifact' && e.id === 'drum'), !busy);
    assert.equal(bells(seen), 1, `барабан ${busy ? 'занят' : 'готов'}`);
  }
});

test('раннее нажатие пропадает у замёрзшего и при продолжении вылазки', () => {
  const s = field();
  early(s);
  s.combat.status(s.hero.actor(), status({ id: 'frozen', time: 0.3 }), 0, 0);
  s.step(emptyInput());
  assert.equal(s.hero.actor().tempo, 0, 'замёрз');
  assert.equal(bells(step(s, 1)), 0);
  const q = quiet({ extra });
  early(q);
  const text = q.save();
  assert.equal(bells(step(loadSim(text, { extra }), 0.5)), 1, 'точная копия помнит');
  assert.equal(bells(step(loadSim(text, { extra, resume: true }), 0.5)), 0);
});
