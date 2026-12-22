import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Sim } from '../../core/api.ts';
import type { EventOf, EventType } from '../../core/events.ts';
import { blankZone, shape } from '../../core/make.ts';
import { cos, hypot, sin, TAU } from '../../core/math.ts';
import { makeRng, range } from '../../core/rng.ts';
import type { Actor, GameMap } from '../../core/types.ts';
import { FOREVER } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { emptyInput } from '../examples/fight.ts';
import { createSim, fingerprint, loadSim, newProfile } from '../sim.ts';
import { arena, crowdIn, distance, mapOf, maze, put, wall, water, yard } from './proving.ts';

const start = (map: GameMap, lead?: (s: Sim) => void): Sim => createSim({ kind: 'trial', level: 'test', difficulty: 'dusk', power: 1, seed: 1, conditions: [] }, newProfile(), { modules: yard(map, lead) });
const run = (s: Sim, seconds: number, each: () => void = () => {}): void => { const i = emptyInput(), n = Math.round(seconds * 60); for (let k = 0; k < n; k++) { s.step(i); each(); } };
/** Как run, но собирает события одного вида. */
const watch = <K extends EventType>(s: Sim, seconds: number, type: K, into: EventOf<K>[]): void => run(s, seconds, () => { for (const e of s.events) if (e.type === type) into.push(e as unknown as EventOf<K>); });
const go = (a: Actor, x: number, z: number, stop = 0.2): void => { Object.assign(a.move, { mode: 'to', x, z, stop }); };
const walk = (a: Actor, x: number, z: number): void => { Object.assign(a.move, { mode: 'dir', x, z }); };
/** Герой в сторонке и под землёй: не мешает. */
const aside = (s: Sim): Actor => { const h = s.hero.actor(); h.layer = 'under'; return h; };

// ───────────── Стены

test('стены: скользит вдоль, не дрожит в углу, не проходит ни на какой скорости', () => {
  const walls = [wall(3, -6, 3, 6), wall(-6, 3, 3, 3), wall(-3, -2, -1, -4, 0.2)];
  const s = start(mapOf(20, 20, walls)), h = s.hero.actor();
  walk(h, 1, 0.5);
  run(s, 1);
  assert.ok(h.z > 1.5, `вдоль стены не едет: z ${h.z}`);
  run(s, 1);
  const x = h.x, z = h.z;
  run(s, 1, () => assert.ok(hypot(h.x - x, h.z - z) < 1e-6, 'дрожит в углу'));
  const rng = makeRng(5, 'fast');
  for (let n = 0; n < 2000; n++) {
    const a = range(rng, 0, TAU), v = range(rng, 1, 400);
    h.kx = cos(a) * v; h.kz = sin(a) * v;
    run(s, 1 / 60, () => { for (const w of walls) assert.ok(distance(w, h.x, h.z) >= w.r + h.r - 1e-3, `в стене при скорости ${v}`); });
    assert.ok(Math.abs(h.x) <= 10 - h.r + 1e-6 && Math.abs(h.z) <= 10 - h.r + 1e-6, 'за краем');
    // Всё время в запертом углу: перескочить стену нельзя.
  }
});

test('твёрдый предмет не пускает, едущий предмет отодвигает', () => {
  const s = start(mapOf(20, 20)), h = s.hero.actor();
  const p = s.level.prop('stone', 2, 0);
  walk(h, 1, 0);
  run(s, 2);
  assert.ok(Math.abs(h.x - (2 - 0.5 - h.r)) < 0.01);
  h.move.mode = 'stay';
  p.vx = -1;
  run(s, 1);
  assert.ok(hypot(p.x - h.x, p.z - h.z) >= p.r + h.r - 0.01);
});

// ───────────── Путь

test('путь: в узкую щель только малый, большой идёт кругом', () => {
  // Щель 1,2 м у центра, широкий проход у края.
  const s = start(mapOf(24, 16, [wall(0, -8, 0, -0.9), wall(0, 0.9, 0, 4)]));
  aside(s);
  const small = put(s, -5, 0, { r: 0.35 }), large = put(s, -5, -3, { r: 0.94 });
  go(small, 5, 0); go(large, 5, -3);
  let far = 0, wide = 0;
  run(s, 9, () => { if (Math.abs(small.x) < 0.3) far = Math.max(far, Math.abs(small.z)); if (Math.abs(large.x) < 0.3) wide = Math.max(wide, large.z); });
  assert.ok(small.x > 4.5 && large.x > 4.5, `дошли до ${small.x.toFixed(1)} и ${large.x.toFixed(1)}`);
  assert.ok(far < 0.4 && wide > 4.9);
});

test('временная стена: путь перестраивается, после снятия снова прямой', () => {
  const s = start(mapOf(24, 16, [wall(0, -8, 0, -2), wall(0, 2, 0, 5)]));
  aside(s);
  const a = put(s, -5, 0);
  go(a, 5, 0);
  run(s, 0.3);
  const straight = s.nav.distance({ x: -5, z: 0 }, { x: 5, z: 0 });
  assert.ok(Math.abs(straight - 10) < 0.2);
  const gate = s.level.wall({ def: 'gate', x: 0, z: -2, x2: 0, z2: 2 });
  assert.ok(s.nav.distance({ x: -5, z: 0 }, { x: 5, z: 0 }) > 13, 'длина считается уже вокруг');
  let past = -9;
  run(s, 8, () => { if (Math.abs(a.x) < 0.2) past = Math.max(past, a.z); assert.ok(distance(gate, a.x, a.z) > gate.r + a.r - 1e-3); });
  assert.ok(a.x > 4.5 && past > 5, `x ${a.x}, обошёл через z ${past}`);
  s.level.dropWall(gate.id);
  go(a, -5, 0);
  past = 0;
  run(s, 5, () => { past = Math.max(past, Math.abs(a.z)); });
  assert.ok(a.x < -4.5 && past < 1.5);
});

test('стена выросла на существе: вытолкнуло наружу', () => {
  const s = start(mapOf(20, 20)), h = s.hero.actor();
  const w = s.level.wall({ def: 'seed', x: -2, z: 0.1, x2: 2, z2: 0.1 });
  run(s, 0.5);
  assert.ok(distance(w, h.x, h.z) >= w.r + h.r - 1e-3);
});

test('distance: пути нет — FOREVER; stuck растёт у запертого и гаснет на ходу', () => {
  const box = [wall(4, -2, 8, -2), wall(4, 2, 8, 2), wall(4, -2, 4, 2), wall(8, -2, 8, 2)];
  const s = start(mapOf(24, 16, box));
  aside(s);
  assert.equal(s.nav.distance({ x: 0, z: 0 }, { x: 6, z: 0 }), FOREVER);
  const a = put(s, 0, 0);
  go(a, 6, 0);
  run(s, 6);
  assert.ok(a.move.stuck > 2, `stuck ${a.move.stuck}`);
  const x = a.x, z = a.z;
  run(s, 1);
  assert.ok(a.move.stuck > 3 && hypot(a.x - x, a.z - z) < 0.5, 'ждёт у стены, а не кружит');
  go(a, -8, 0);
  run(s, 1);
  assert.equal(a.move.stuck, 0);
});

// ───────────── Вода и пропасть

test('падение: доли урона, край, событие; вода не убивает, мелкий гибнет', () => {
  const s = start(mapOf(20, 20, [], [water(5, 0, 2, 10, { kind: 'pit' })])), h = s.hero.actor(), falls: EventOf<'fall'>[] = [];
  walk(h, 1, 0);
  while (!falls.length) watch(s, 1 / 60, 'fall', falls);
  assert.ok(h.x <= 2.51 && h.x > 1.5, `край: ${h.x}`);
  // Ведёт дальше, но сразу обратно не шагнёт.
  watch(s, 0.5, 'fall', falls);
  assert.equal(falls.length, 1);
  assert.equal(h.hp, h.maxHp * 0.9);
  h.move.mode = 'stay';
  h.hp = 1;
  walk(h, 1, 0);
  run(s, 1);
  assert.equal(h.hp, 1);
  h.move.mode = 'stay';
  s.place(h, -8, 0);
  const cases: [Partial<Actor>, number][] = [[{ weight: 'small' }, 0], [{ weight: 'normal' }, 75], [{ weight: 'heavy' }, 75], [{ rank: 'elite' }, 90], [{ rank: 'guard' }, 100], [{ rank: 'boss' }, 100]];
  for (const [o, left] of cases) {
    const a = put(s, 2, 0, o);
    // Сами в пропасть не идут.
    walk(a, 1, 0);
    run(s, 1);
    assert.equal(a.hp, 100);
    a.move.mode = 'stay';
    a.kx = 24;
    run(s, 1);
    assert.equal(a.dead ? 0 : a.hp, left, JSON.stringify(o));
    assert.ok(a.dead || a.x < 3, 'вернулся на край');
    a.dead = true;
  }
});

test('вода по уровню: поднялась, стала глубокой, враг обходит', () => {
  const s = start(mapOf(24, 16, [], [water(0, 0, 2, 5, { kind: 'floor' as never, level: 0 })]));
  aside(s);
  assert.equal(s.nav.ground(0, 0), 'floor');
  s.w.env.water = 0.5;
  s.step(emptyInput());
  assert.equal(s.nav.ground(0, 0), 'shallow');
  s.w.env.water = 2;
  s.step(emptyInput());
  assert.equal(s.nav.ground(0, 0), 'deep');
  const a = put(s, -5, 0);
  go(a, 5, 0);
  run(s, 8);
  assert.ok(a.x > 4.5 && a.hp === 100);
});

test('мелкая вода вяжет всех, кроме болотных', () => {
  const s = start(mapOf(40, 20, [], [water(0, 0, 20, 10, { kind: 'shallow' })]));
  aside(s);
  const native = Object.values(data.foes).find((f) => f.world === 'swamp')!.id;
  const a = put(s, -10, -4), b = put(s, -10, 4, { def: native });
  walk(a, 1, 0); walk(b, 1, 0);
  run(s, 2);
  const slow = (a.x + 10) / (b.x + 10);
  assert.ok(Math.abs(slow - (1 - data.worlds.swamp.numbers.shallowSlow)) < 0.03, `доля ${slow}`);
});

// ───────────── Платформы

test('платформа: везёт 40 существ и никого не роняет, с бортами и без', () => {
  for (const closed of [true, false]) {
    const pit = water(0, 0, 20, 8, { kind: 'pit' });
    const s = start(mapOf(60, 20, [], [pit])), h = aside(s);
    s.place(h, -28, 8);
    const p = s.level.platform({ def: 'raft', path: [{ x: -16, z: 0 }, { x: 16, z: 0 }], hw: 6, hd: 5, closed, moving: false });
    const falls: EventOf<'fall'>[] = [];
    const all: Actor[] = [];
    for (let i = 0; i < 40; i++) all.push(put(s, p.x - 5 + (i % 8) * 1.4, p.z - 4 + Math.floor(i / 8) * 2, { r: [0.35, 0.45, 0.6][i % 3], speed: 4 }));
    const rng = makeRng(3, 'deck');
    run(s, 0.1);
    p.moving = true;
    for (let k = 0; k < 40; k++) {
      // Мечутся во все стороны, в том числе за борт.
      for (const a of all) { const t = range(rng, 0, TAU); walk(a, cos(t), sin(t)); }
      for (let n = 0; n < 30; n++) {
        watch(s, 1 / 60, 'fall', falls);
        if (closed) for (const a of all) assert.ok(Math.abs(a.x - p.x) <= p.hw && Math.abs(a.z - p.z) <= p.hd, 'за бортом');
      }
    }
    assert.equal(falls.length, 0, `с бортами: ${closed}`);
    assert.ok(all.every((a) => !a.dead && a.hp === 100));
  }
});

// ───────────── Навязанное движение

test('рывок: точная длина, вскользь едет, в лоб hitWall, drive живёт ещё шаг', () => {
  const s = start(mapOf(30, 30, [wall(6, -10, 6, 10)])), h = s.hero.actor();
  s.nav.dash(h, 3, 0, 0.2);
  run(s, 0.2);
  assert.ok(Math.abs(h.x - 3) < 1e-6 && h.drive && !h.drive.hitWall);
  run(s, 1 / 60);
  assert.equal(h.drive, null);
  s.nav.dash(h, 9, 0, 0.2);
  let hits = 0;
  run(s, 0.2, () => { if (h.drive?.hitWall) hits++; });
  assert.equal(hits, 1, 'стену видно ровно один шаг');
  assert.ok(Math.abs(h.x - (6 - 0.3 - h.r)) < 0.02);
  run(s, 0.1);
  s.nav.dash(h, h.x + 1, 6, 0.3);
  run(s, 0.4);
  assert.ok(h.z > 5.5, 'вдоль стены рывок не гаснет');
});

test('ghost проходит сквозь существ, обычный рывок нет', () => {
  for (const ghost of [true, false]) {
    const s = start(mapOf(30, 30)), h = s.hero.actor();
    put(s, 2, 0, { r: 0.9, speed: 0 });
    s.nav.dash(h, 5, 0, 0.3, ghost);
    run(s, 0.4);
    assert.equal(h.x > 4.5 && Math.abs(h.z) < 0.01, ghost);
  }
});

test('прыжок летит над стеной и водой, приземляется на землю, сорванный тоже', () => {
  const s = start(mapOf(30, 30, [wall(2, -9, 2, 9)], [water(5, 0, 2, 9)]));
  aside(s);
  const a = put(s, 0, 0), layers: EventOf<'layer'>[] = [];
  s.nav.leap(a, 9, 0, 0.5);
  watch(s, 0.25, 'layer', layers);
  assert.equal(a.layer as string, 'air');
  watch(s, 0.4, 'layer', layers);
  assert.ok(Math.abs(a.x - 9) < 0.01 && a.hp === 100);
  assert.equal(a.layer as string, 'ground');
  assert.deepEqual(layers.map((e) => e.layer).slice(-1), ['ground']);
  layers.length = 0;
  // В воду не прыгает: ближайший берег.
  s.nav.leap(a, 5, 0, 0.3);
  run(s, 0.5);
  assert.ok(s.nav.free(a.x, a.z, a.r * 0.9) && a.hp === 100);
  s.nav.leap(a, -5, 3, 0.5);
  run(s, 0.2);
  a.drive = null;
  run(s, 0.2);
  assert.equal(a.layer, 'ground');
});

test('толчок проходит k ÷ 8 метров, ветер сдувает, поднимает и несёт стоящего', () => {
  const s = start(mapOf(40, 40));
  aside(s);
  const a = put(s, 0, 0);
  a.kx = 16;
  run(s, 1.5);
  assert.ok(Math.abs(a.x - 2) < 0.02, `прошёл ${a.x}`);
  const z = Object.assign(blankZone(), { id: s.newId(), x: 0, z: 0, shape: shape({ r: 15 }), windZ: 2, until: FOREVER });
  s.w.zones.push(z);
  run(s, 1);
  assert.ok(Math.abs(a.z - 2) < 0.1, `снесло на ${a.z}`);
});

test('env.accel: столько враг разгоняется и столько же тормозит', () => {
  for (const time of [0.1, 0.5]) {
    const s = start(mapOf(60, 20));
    aside(s);
    s.w.env.accel = time;
    const a = put(s, -20, 0, { speed: 4 });
    walk(a, 1, 0);
    let n = 0;
    run(s, 1.5, () => { if (a.vx < 3.99) n++; });
    assert.ok(Math.abs(n / 60 - time) < 0.13, `разгон ${n / 60} при ${time}`);
    a.move.mode = 'stay';
    const x = a.x;
    run(s, 1);
    assert.ok(Math.abs(a.x - x - (4 * time) / 2) < 0.12, `тормозной путь ${a.x - x}`);
  }
});

// ───────────── Мир

test('resume: прыжок, рывок и толчок сняты, память пуста', () => {
  const s = start(mapOf(20, 20));
  const a = put(s, 3, 0), b = put(s, -3, 0);
  go(b, 8, 8);
  s.nav.leap(a, 6, 0, 1);
  run(s, 0.3);
  b.kx = 5;
  const next = loadSim(s.save(), { modules: yard(s.map), resume: true });
  for (const it of next.w.actors) assert.ok(!it.drive && !it.kx && it.layer !== 'air');
  assert.deepEqual(next.w.mod.nav.agents, {});
});

test('отпечаток: сохранение посреди толпы и поиска пути ничего не меняет', () => {
  for (const seed of [1, 2, 3, 4]) {
    const rng = makeRng(seed, 'save'), map = seed % 2 ? maze(rng) : arena(rng);
    const chase = (s: Sim): void => {
      const h = s.hero.actor(), t = s.w.tick;
      walk(h, cos(Math.floor(t / 70) * 2), sin(Math.floor(t / 70) * 2));
      for (const a of s.w.actors) if (a !== h) go(a, h.x, h.z, 1.1);
      if (t % 200 === 60) s.level.wall({ def: 'seed', x: h.x + 2, z: h.z - 1, x2: h.x + 2, z2: h.z + 1, until: FOREVER });
      if (t % 200 === 160) for (const w of s.w.walls) w.dead = true;
    };
    const a = start(map, chase), at = a.nav.nearest(0, 0, 0.8);
    a.place(a.hero.actor(), at.x, at.z);
    crowdIn(a, rng, 40);
    const load = (): Sim => loadSim(a.save(), { modules: yard(map, chase) });
    let b = load(), searching = 0;
    const i = emptyInput();
    for (let n = 0; n < 900; n++) {
      a.step(i); b.step(i);
      if (a.w.mod.nav.job) searching++;
      assert.equal(fingerprint(b), fingerprint(a), `зерно ${seed}, шаг ${n}`);
      if (n % 7 === 0) b = load();
    }
    assert.ok(searching > 0, 'поймали незаконченный поиск');
    assert.ok(JSON.stringify(a.w.mod.nav).length < 20_000);
  }
});
