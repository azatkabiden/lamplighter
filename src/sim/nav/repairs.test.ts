import assert from 'node:assert/strict';
import { QUEUED } from './paths.ts';
import { test } from 'node:test';
import type { Sim } from '../../core/api.ts';
import { blankZone, shape } from '../../core/make.ts';
import { cos, hypot, sin } from '../../core/math.ts';
import { makeRng } from '../../core/rng.ts';
import type { Actor, GameMap, Platform } from '../../core/types.ts';
import { FOREVER } from '../../core/types.ts';
import { emptyInput } from '../examples/fight.ts';
import { createSim, fingerprint, loadSim, newProfile } from '../sim.ts';
import { makeGrid } from './grid.ts';
import { crowdIn, distance, mapOf, maze, put, wall, water, yard } from './proving.ts';

const start = (map: GameMap, lead?: (s: Sim) => void): Sim => createSim({ kind: 'trial', level: 'test', difficulty: 'dusk', power: 1, seed: 1, conditions: [] }, newProfile(), { modules: yard(map, lead) });
const run = (s: Sim, steps: number, each: () => void = () => {}): void => { const i = emptyInput(); for (let k = 0; k < steps; k++) { s.step(i); each(); } };
const walk = (a: Actor, x: number, z: number): void => { Object.assign(a.move, { mode: 'dir', x, z }); };
const aside = (s: Sim): Actor => { const h = s.hero.actor(); h.layer = 'under'; return h; };
const raft = (s: Sim, o: Partial<Platform> = {}): Platform => s.level.platform({ def: 'raft', path: [{ x: 0, z: 0 }, { x: 12, z: 0 }], hw: 3, hd: 3, moving: true, ...o });

// ───────────── Загрузка и поиск

test('загрузка на каждом шаге поисков ничего не меняет', () => {
  const rng = makeRng(7, 'load'), map = maze(rng);
  const lead = (s: Sim): void => {
    const t = s.w.tick, all = s.w.actors;
    // Много просьб в один шаг: бюджет кончается посреди очереди.
    if (t % 40 === 1) all.forEach((a, i) => { const to = all[(i * 7 + t) % all.length]; Object.assign(a.move, { mode: 'to', x: to.ai.homeX, z: to.ai.homeZ, stop: 0.3 }); });
    if (t % 90 === 30) s.level.wall({ def: 'seed', x: all[3].x + 1, z: all[3].z - 1, x2: all[3].x + 1, z2: all[3].z + 1, until: FOREVER });
    if (t % 90 === 80) for (const w of s.w.walls) w.dead = true;
  };
  const a = start(map, lead);
  aside(a);
  crowdIn(a, rng, 40);
  let b = a, counts = new Set<number>();
  const i = emptyInput();
  for (let n = 0; n < 400; n++) {
    b = loadSim(a.save(), { modules: yard(map, lead) });
    a.step(i); b.step(i);
    assert.equal(b.save(), a.save(), `шаг ${n}`);
    const job = a.w.mod.nav.job;
    if (job) { assert.ok(job.n >= 0, `раскрыто ${job.n} клеток`); counts.add(job.n); }
  }
  assert.ok(counts.size > 3, 'поиски прерывались');
});

test('distance верна в тот же шаг, когда стена выросла или пропала', () => {
  const box = [wall(4, -2, 8, -2), wall(4, 2, 8, 2), wall(8, -2, 8, 2)];
  const from = { x: 0, z: 0 }, into = { x: 6, z: 0 }, other = { x: 0, z: 6 }, corner = { x: 7, z: 1.3 };
  const seen: string[] = [], s = start(mapOf(24, 16, box), (it) => {
    // Зовёт до шага nav, как ai: сетка уже новая, память прошлая.
    if (it.w.tick > 1) seen.push(`${it.nav.distance(corner, other) < FOREVER} ${it.nav.distance(from, other) < FOREVER} ${it.nav.distance(into, { x: 5, z: 1 }) < FOREVER}`);
  });
  aside(s);
  // Запертый внутри и рвущийся внутрь заполняют память о глухих местах.
  const a = put(s, 0, 0), b = put(s, 6, 0);
  for (let k = 0; k < 6; k++) {
    const gate = s.level.wall({ def: 'gate', x: 4, z: -2, x2: 4, z2: 2 });
    s.place(a, 0, 0); s.place(b, 6, 0);
    Object.assign(a.move, { mode: 'to', x: 6, z: 0, stop: 0.2 });
    Object.assign(b.move, { mode: 'to', x: 0, z: k, stop: 0.2 });
    seen.length = 0;
    run(s, 50);
    assert.deepEqual([...new Set(seen)], ['false true true']);
    assert.ok(a.x < 4 && b.x > 4);
    s.level.dropWall(gate.id);
    seen.length = 0;
    if (k) assert.ok(s.w.mod.nav.sealed.length, 'глухое место запомнено');
    run(s, 1);
    assert.equal(s.w.mod.nav.sealed.length, 0, 'проход открыт: память сброшена');
    run(s, 49);
    assert.deepEqual([...new Set(seen)], ['true true true']);
  }
  // Ворота снова закрыты, а внутрь зовут уже другого: путь снаружи не должен пропасть.
  s.level.wall({ def: 'gate', x: 4, z: -2, x2: 4, z2: 2 });
  s.place(a, 0, 0);
  Object.assign(a.move, { mode: 'to', x: -9, z: 6, stop: 0.2 });
  run(s, 240);
  assert.ok(hypot(a.x + 9, a.z - 6) < 0.6);
});

// ───────────── Вода у стены

test('стена не выталкивает в воду: враг сам, герой сразу после возврата; толчок может', () => {
  // Косая стена подходит к воде: шаг вдоль неё уводит за край.
  const map = mapOf(30, 30, [wall(-6, 3, 3, -0.6)], [water(4, 0, 2, 12)]);
  for (let k = 0; k < 24; k++) {
    const s = start(map), h = aside(s), a = put(s, 1, -1 - k * 0.08, { speed: 5 }), t = 0.15 + k * 0.05;
    walk(a, cos(t), sin(t));
    run(s, 90);
    assert.equal(a.hp, 100, `враг упал сам, угол ${t}`);
    a.dead = true;
    h.layer = 'ground';
    h.move.mode = 'stay';
    s.place(h, 1, -1 - k * 0.08);
    s.w.mod.nav.dry = s.w.time + 0.5;
    walk(h, cos(t), sin(t));
    run(s, 29);
    assert.equal(h.hp, h.maxHp, `герой упал в защищённое время, угол ${t}`);
  }
  const s = start(map);
  aside(s);
  const a = put(s, 1, -3);
  a.kx = 20;
  run(s, 60);
  assert.equal(a.hp, 75);
});

test('герой: разгон об стену рядом с водой не роняет, толпа и ветер не роняют босса', () => {
  const s = start(mapOf(30, 30, [wall(-3, 2, 3, 2)], [water(5, 0, 2, 12)]));
  aside(s);
  const boss = put(s, 1, 0, { r: 1.2, rank: 'boss' });
  s.w.zones.push(Object.assign(blankZone(), { id: s.newId(), x: 0, z: 0, shape: shape({ r: 20 }), windX: 6, windZ: 2, until: FOREVER }));
  let falls = 0, far = 0;
  run(s, 300, () => { falls += s.events.filter((e) => e.type === 'fall').length; far = Math.max(far, boss.x); assert.equal(s.nav.ground(boss.x, boss.z), 'floor'); });
  assert.ok(falls === 0 && far > 2.5 && boss.x > 2.5, `стоит у края: ${boss.x}`);
});

test('ветер у пропасти роняет героя не чаще раза в 1,2 с: и стоящего, и идущего поперёк, и рвущегося в воду', () => {
  for (const [x, z] of [[0, 0], [0, 1], [0.7, 0.7], [0.35, 0.35], [0.3, -0.3], [1, 0], [-0.3, 0.9], [0.2, 0.4]]) for (let q = 0; q < 6; q++) {
    const s = start(mapOf(40, 40, [], [water(5 + q * 0.007, 0, 2, 19, { kind: 'pit' })])), h = s.hero.actor(), at: number[] = [];
    s.place(h, 2.4, 0);
    h.maxHp = h.hp = 1e9;
    s.w.zones.push(Object.assign(blankZone(), { id: s.newId(), x: 0, z: 0, shape: shape({ r: 60 }), windX: 1.4, windZ: 1.4, until: FOREVER }));
    walk(h, x, z);
    run(s, 420, () => { if (s.events.some((e) => e.type === 'fall')) at.push(s.w.time); if (Math.abs(h.z) > 15) s.place(h, 2.4, 0); });
    assert.ok(at.every((t, k) => !k || t - at[k - 1] > 1.19), `ход ${x}, ${z}: ${at.map((t) => t.toFixed(2))}`);
    if (x === 1) assert.ok(at.length > 2, 'сам шагнуть в пропасть он волен');
  }
});

test('враг не ждёт за спиной бьющего босса, а обходит его', () => {
  const s = start(mapOf(40, 40)), h = s.hero.actor();
  h.layer = 'ground';
  s.place(h, 0, 0);
  const boss = put(s, 0.6, 2.6, { r: 1.8, rank: 'boss', speed: 0 }), a = put(s, 1.2, 4.95, { r: 0.4 });
  boss.move.mode = 'stay';
  boss.action = { id: 'x' } as Actor['action'];
  Object.assign(a.move, { mode: 'to', x: 0, z: 0, stop: 1.2 });
  run(s, 240, () => { a.move.mode = 'to'; });
  assert.ok(hypot(a.x, a.z) < 1.5, `(${a.x}, ${a.z})`);
});

test('ветер ведёт босса вдоль берега, а не упирает', () => {
  const s = start(mapOf(30, 30, [], [water(5, 0, 2, 12)]));
  aside(s);
  const boss = put(s, 1, 0, { r: 1.2, rank: 'boss' });
  s.w.zones.push(Object.assign(blankZone(), { id: s.newId(), x: 0, z: 0, shape: shape({ r: 20 }), windX: 6, windZ: 2, until: FOREVER }));
  run(s, 240);
  assert.ok(boss.hp === 100 && boss.x < 3 && boss.z > 7, `(${boss.x}, ${boss.z})`);
});

test('возврат не ближе полуметра к воде, где бы ни шла граница клеток', () => {
  for (let k = 0; k < 30; k++) {
    const edge = 2 + k * 0.037, s = start(mapOf(30, 20, [], [water(edge + 2, 0, 2, 9, { kind: 'pit' })])), h = s.hero.actor();
    walk(h, 1, 0);
    let back = false;
    for (let n = 0; n < 90 && !back; n++) run(s, 1, () => { back = s.events.some((e) => e.type === 'fall'); });
    assert.ok(back && h.x <= edge - 0.499, `край ${edge}, вернулся в ${h.x}`);
  }
});

test('берег считается точно на всю ширину шага быстрого', () => {
  // Самый быстрый шаг врага под усилением: за раз больше 0,1 м.
  for (let k = 0; k < 40; k++) {
    const s = start(mapOf(40, 20, [], [water(6 + k * 0.03, 0, 2, 9, { kind: 'pit' })]));
    aside(s);
    const a = put(s, 0, 0, { speed: 24 });
    walk(a, 1, 0);
    run(s, 60);
    assert.equal(a.hp, 100, `вода с ${4 + k * 0.03}`);
  }
});

// ───────────── Стены

test('временная стена, выросшая на существе, не проталкивает сквозь постоянную', () => {
  const fixed = wall(0, -5, 0, 5, 0.15);
  for (const who of ['foe', 'hero']) for (let k = 0; k < 40; k++) {
    const s = start(mapOf(20, 20, [fixed])), a = who === 'hero' ? s.hero.actor() : (aside(s), put(s, 0, 0));
    s.place(a, -0.15 - a.r - 0.02, 0);
    const c = cos(k * 0.157), n = sin(k * 0.157), x = a.x - 0.3 + (k % 5) * 0.08;
    s.level.wall({ def: 'seed', x: x - n, z: -c, x2: x + n, z2: c, r: 0.4 });
    run(s, 5, () => {
      assert.ok(a.x < 0, `${who} ${k}: перебросило на ${a.x}`);
      assert.ok(distance(fixed, a.x, a.z) >= fixed.r + a.r - 0.01);
    });
  }
});

test('скольжение мелкое: тонкую стену не перепрыгнуть и толчком', () => {
  const thin = wall(0, -8, 0, 8, 0.05);
  for (let k = 0; k < 60; k++) {
    const s = start(mapOf(30, 20, [thin]));
    aside(s);
    const a = put(s, -2 - k * 0.05, 0, { r: 0.35 });
    a.kx = 60 + k * 40;
    run(s, 40, () => assert.ok(a.x < 0, `толчок ${60 + k * 40}`));
  }
});

test('шажок скольжения мельче тела: в один рывок стену не перешагнуть', () => {
  for (let k = 0; k < 40; k++) {
    const s = start(mapOf(30, 20, [wall(0, -8, 0, 8, 0.05)]));
    aside(s);
    const a = put(s, -0.42 - k * 0.025, 0, { r: 0.35 });
    a.kx = 88;
    run(s, 1);
    assert.ok(Math.abs(a.x + 0.4) < 0.01, `не доехал до стены: с ${-0.42 - k * 0.025} в ${a.x}`);
  }
});

// ───────────── Прыжок

test('прыжок не уводит туда, откуда нет хода, а через пропасть с обходом летит', () => {
  // За стеной глухая комната.
  const room = [wall(4, -10, 4, 10), wall(0, 8, 0, 8.1)];
  const s = start(mapOf(24, 20, room));
  aside(s);
  const a = put(s, 0, 0);
  s.nav.leap(a, 8, 0, 0.3);
  run(s, 30);
  assert.ok(a.x < 4 && a.x > 2.5, `приземлился в ${a.x}`);
  assert.ok(s.nav.free(a.x, a.z, a.r));
  // В стене есть проход: перелетает.
  const open = start(mapOf(24, 20, [wall(4, -10, 4, 6)]));
  aside(open);
  const b = put(open, 0, 0);
  open.nav.leap(b, 8, 0, 0.3);
  run(open, 30);
  assert.ok(Math.abs(b.x - 8) < 0.01);
  // Пропасть: с обходом летит, на остров без обхода нет, на платформу и с неё да.
  const pit = start(mapOf(24, 20, [], [water(5, -2, 2, 8, { kind: 'pit' })]));
  aside(pit);
  const c = put(pit, 0, 0);
  pit.nav.leap(c, 9, 0, 0.3);
  run(pit, 30);
  assert.ok(Math.abs(c.x - 9) < 0.01 && c.hp === 100);
  const far = start(mapOf(24, 20, [], [water(5, 0, 2, 10, { kind: 'pit' })]));
  aside(far);
  const d = put(far, 0, 0);
  far.nav.leap(d, 9, 0, 0.3);
  run(far, 30);
  assert.ok(d.x < 3 && d.hp === 100, `остался на своём берегу: ${d.x}`);
  const p = raft(far, { path: [{ x: 5, z: 0 }], hw: 1.5, hd: 1.5, moving: false });
  far.nav.leap(d, 5, 0, 0.3);
  run(far, 30);
  assert.ok(d.platform === p.id && Math.abs(d.x - 5) < 0.01);
  far.nav.leap(d, 9, 0, 0.3);
  run(far, 30);
  assert.ok(Math.abs(d.x - 9) < 0.01);
});

test('прыжок сорван над стеной: остаётся на своей стороне и не в стене', () => {
  const w = wall(4, -10, 4, 10, 1.5);
  for (let k = 1; k < 30; k++) {
    const s = start(mapOf(24, 20, [wall(4, -10, 4, 6, 1.5)]));
    aside(s);
    const a = put(s, 0, 0);
    s.nav.leap(a, 8, 0, 0.5);
    run(s, k);
    if (a.x > 2 && a.x < 3.9) {
      a.drive = null;
      run(s, 1);
      assert.ok(distance(w, a.x, a.z) >= w.r + a.r - 0.01 && a.x < 4, `шаг ${k}: ${a.x}`);
    }
  }
});

// ───────────── Платформа

test('рывок по едущей платформе той же длины, прыжок на неё попадает в то же место палубы', () => {
  const s = start(mapOf(60, 30, [], [water(0, 0, 20, 8, { kind: 'pit' })]));
  aside(s);
  const p = raft(s, { path: [{ x: -8, z: 0 }, { x: 12, z: 0 }], speed: 4 }), a = put(s, -9, 0);
  run(s, 5);
  const x = a.x - p.x;
  s.nav.dash(a, a.x + 2, a.z + 1, 0.4);
  run(s, 26);
  assert.ok(Math.abs(a.x - p.x - x - 2) < 0.01 && Math.abs(a.z - 1) < 0.01, `сдвиг ${a.x - p.x - x}`);
  const b = put(s, p.x, 9.5);
  const spot = { x: p.x + 1, z: -1 }, deck = 1;
  s.nav.leap(b, spot.x, spot.z, 0.5);
  run(s, 32);
  assert.ok(Math.abs(b.x - p.x - deck) < 0.01 && Math.abs(b.z + 1) < 0.01 && b.platform === p.id && b.hp === 100);
});

test('платформа привезла место прыжка к стене: приземлился рядом, а не в ней', () => {
  const w = wall(5, -6, 5, 6);
  for (let k = 0; k < 12; k++) {
    const s = start(mapOf(60, 30, [w], [water(0, 0, 20, 5)]));
    aside(s);
    raft(s, { speed: 4 });
    const a = put(s, 1, 6);
    s.nav.leap(a, 1.9 + k * 0.1, 0, 0.5);
    let landed = 0;
    run(s, 40, () => { if (a.layer === 'ground') { landed++; assert.ok(distance(w, a.x, a.z) >= w.r + a.r - 0.01, `${k}: в стене (${a.x})`); } });
    assert.ok(landed);
  }
});

test('груз платформы: неподвижное едет, самоходное, ведомое, с data.raft и береговое нет', () => {
  const s = start(mapOf(60, 30, [], [water(0, 0, 8, 8)]));
  aside(s);
  const p = raft(s, { path: [{ x: -8, z: 0 }, { x: 8, z: 0 }], speed: 4 });
  const zone = (x: number, o: object = {}) => s.addZone({ def: 'test', owner: 0, team: 'none', x, z: 0, shape: shape({ r: 1 }), ...o } as never);
  const prop = (x: number, z: number, o: object = {}) => s.level.prop('box', x, z, { solid: false, ...o });
  const still = zone(-8), follows = zone(-8, { follow: s.w.hero.id }), own = zone(-8, { data: { raft: 0 } });
  const box = prop(-9, 1), flying = prop(-8, 1, { vz: 0.01 }), mine = prop(-8, 1, { data: { raft: 0 } }), shore = prop(9, 0), solid = prop(-6.5, 1, { solid: true, r: 0.4 });
  const a = put(s, -7.2, 1);
  run(s, 60);
  const went = p.x + 8;
  assert.ok(went > 3);
  assert.ok(Math.abs(still.x + 8 - went) < 1e-9 && Math.abs(box.x + 9 - went) < 1e-9 && Math.abs(solid.x + 6.5 - went) < 1e-9);
  assert.deepEqual([follows.x, own.x, flying.x, mine.x, shore.x], [-8, -8, -8, -8, 9]);
  assert.ok(Math.abs(a.x + 7.2 - went) < 0.25, 'предмет рядом не сталкивает попутчика');
  // Поставленное на ходу едет, а груз переживает загрузку и продолжение.
  const late = prop(p.x, -1), x = late.x - p.x;
  run(s, 1);
  const next = loadSim(s.save(), { modules: yard(s.map), resume: true }), q = next.w.platforms[0];
  run(next, 30);
  assert.ok(Math.abs(next.prop(late.id)!.x - q.x - x) < 1e-9);
  // Доехала до берегового и назад: его не увозит, а высаженное остаётся там, где вышло.
  run(s, 150);
  box.x = 12.5;
  run(s, 1);
  assert.ok(hypot(p.x - 8, p.z) < 2.5);
  for (let k = 0; k < 200; k++) run(s, 1);
  assert.ok(shore.x === 9 && box.x === 12.5, `${shore.x} ${box.x}`);
  assert.ok(s.w.mod.nav.cargo.length < 8);
});

test('борт у стены: пассажир отходит по палубе, в стену не вдавлен', () => {
  // Берег сужается: корма толкает вперёд, стена вбок.
  const s = start(mapOf(60, 30, [wall(0, 3.5, 5, -0.5)], [water(0, 0, 25, 3.2)]));
  aside(s);
  const p = raft(s, { path: [{ x: -8, z: 0 }, { x: 20, z: 0 }], closed: true });
  const all = [0, 1, 2].map((k) => put(s, -10.5 + k * 0.95, 2.4));
  run(s, 600, () => { for (const a of all) { assert.ok(distance(s.map.walls[0], a.x, a.z) >= 0.3 + a.r - 0.03); assert.ok(Math.abs(a.x - p.x) <= p.hw && Math.abs(a.z - p.z) <= p.hd); } });
});

test('едущий твёрдый груз не перестраивает сетку каждый шаг', () => {
  const s = start(mapOf(60, 30, [], [water(0, 0, 20, 8)]));
  aside(s);
  raft(s);
  s.level.prop('box', 1, 1);
  const grid = makeGrid(s, s.map);
  run(s, 3);
  grid.sync();
  const { version } = grid;
  run(s, 60, () => {
    grid.sync();
    // Начало следующего шага: прошлое место уже равно нынешнему.
    for (const it of s.w.props) { it.px = it.x; it.pz = it.z; }
    grid.sync();
    assert.equal(grid.version, version);
  });
});

// ───────────── Возврат из воды

test('возврат: не в стену, выросшую на краю, и не в чужое тело', () => {
  for (const blocked of ['wall', 'bodies']) {
    const s = start(mapOf(30, 20, [], [water(5, 0, 2, 9, { kind: 'pit' })])), h = s.hero.actor();
    s.place(h, 2, 0);
    run(s, 2);
    const others: Actor[] = [];
    if (blocked === 'wall') s.level.wall({ def: 'seed', x: 0.5, z: -1.5, x2: 2.4, z2: 1.5 });
    else for (let k = 0; k < 3; k++) others.push(put(s, 2.1 - k * 0.2, (k - 1) * 0.95, { r: 0.45, speed: 0 }));
    h.x = 5;
    let back = false;
    for (let k = 0; k < 10 && !back; k++) run(s, 1, () => { back = s.events.some((e) => e.type === 'fall'); });
    assert.ok(back, blocked);
    assert.ok(s.nav.free(h.x, h.z, h.r - 0.01), `${blocked}: место занято (${h.x}, ${h.z})`);
    for (const o of others) assert.ok(hypot(o.x - h.x, o.z - h.z) >= o.r + h.r - 0.01, 'в чужом теле');
  }
});

// ───────────── Герой в толпе

test('герой не проваливается в запертых врагов', () => {
  const s = start(mapOf(30, 20, [wall(-10, 1.3, 10, 1.3), wall(-10, -1.3, 10, -1.3), wall(-10, -1.3, -10, 1.3), wall(10, -1.3, 10, 1.3)])), h = s.hero.actor();
  s.place(h, -5, 0);
  // Один большой встречный во весь проход: ни стоя, ни навстречу он героя сквозь себя не пустит.
  const a = put(s, 0, 0, { r: 0.94, weight: 'heavy' }), b = put(s, 2, 0, { r: 0.94, weight: 'heavy' });
  for (const it of [a, b]) Object.assign(it.move, { mode: 'to', x: -9, z: 0, stop: 0.2 });
  walk(h, 1, 0);
  const firm = (): void => {
    for (const it of [a, b]) assert.ok(hypot(it.x - h.x, it.z - h.z) > it.r + h.r - 0.12, 'герой внутри врага');
    assert.ok(h.x < a.x, 'герой прошёл насквозь');
    assert.ok(!s.w.mod.nav.agents[a.id].trouble?.soft, 'из-за героя не протискиваются');
  };
  run(s, 400, firm);
  // Упёрся в боковую стену, а враги жмут его в тупик.
  walk(h, 0, -1);
  run(s, 600, firm);
  assert.ok(h.move.stuck > 3, 'упёрся');
  // Даже тот, кто протискивается сквозь своих.
  s.w.mod.nav.agents[a.id].trouble = { detour: 0, again: 0, soft: s.w.time + 9, avoid: [] };
  run(s, 120, () => assert.ok(hypot(a.x - h.x, a.z - h.z) > a.r + h.r - 0.12));
});

test('великан дошёл и отдыхает поодаль: мелкий за ним не ждёт в очереди, а обходит или протискивается', () => {
  // В поле и в проходе, где рядом с великаном мелкому не хватает 10 см.
  for (const [half, limit] of [[9, 3], [1.9, 4]] as const) {
    const s = start(mapOf(30, 20, [wall(-14, half + 0.3, 14, half + 0.3), wall(-14, -half - 0.3, 14, -half - 0.3)]));
    s.place(s.hero.actor(), 13, 0);
    const big = put(s, 0, 0, { r: 1.6, weight: 'heavy' }), small = put(s, -2.1, 0.2, { r: 0.35 });
    Object.assign(big.move, { mode: 'to', x: 3.2, z: 0, stop: 3.2 });
    Object.assign(small.move, { mode: 'to', x: 3.2, z: 0, stop: 0.5 });
    run(s, limit * 60);
    assert.ok(small.x > 1.5, `проход ${half}: стоит в (${small.x}; ${small.z})`);
  }
});

test('замерший без дела поодаль от цели очереди не держит: за ним не ждут, а обходят', () => {
  const s = start(mapOf(30, 20, []));
  s.place(s.hero.actor(), 0, 0);
  const still = put(s, -2.6, 0, { r: 0.94, weight: 'heavy' }), foe = put(s, -4.1, 0.1, { r: 0.45 });
  still.move.mode = 'stay';
  Object.assign(foe.move, { mode: 'to', x: 0, z: 0, stop: 1.8 });
  run(s, 1);
  // Упёрся в него и встал в очередь.
  Object.assign(s.w.mod.nav.agents[foe.id], { rest: QUEUED, gain: 0, tx: 0, tz: 0 });
  run(s, 180);
  assert.ok(hypot(foe.x, foe.z) < 2, `стоит в (${foe.x}; ${foe.z})`);
});

test('замерший на месте идущего держит очередь недолго: через секунду его обходят, и великан великана тоже', () => {
  // Манекен под взглядом и Щитник; отдыхающий близнец и второй.
  for (const [at, r, from, foeR, stop, rank] of [[[0.25, 1.68], 0.94, [1.93, 2.07], 0.45, 1.8, 'normal'], [[0.48, 1.47], 0.8, [1.01, 3.07], 0.8, 1.86, 'guard']] as const) {
    const s = start(mapOf(30, 20, []));
    s.place(s.hero.actor(), 0, 0);
    const still = put(s, at[0], at[1], { r, weight: 'heavy' }), foe = put(s, from[0], from[1], { r: foeR });
    still.rank = foe.rank = rank as Actor['rank'];
    still.move.mode = 'stay';
    Object.assign(foe.move, { mode: 'to', x: 0, z: 0, stop });
    run(s, 1);
    Object.assign(s.w.mod.nav.agents[foe.id], { rest: QUEUED, gain: 0, tx: 0, tz: 0 });
    run(s, 40);
    assert.ok(hypot(foe.x - from[0], foe.z - from[1]) < 0.1, `${rank} не подождал`);
    run(s, 200);
    assert.ok(hypot(foe.x, foe.z) < stop + 0.35, `${rank} стоит в (${foe.x}; ${foe.z})`);
  }
});

test('вернувшийся на берег враг не падает снова 0,8 с: ни от ветра, ни от толчков, ни от толпы', () => {
  const s = start(mapOf(30, 20, [], [water(10, 0, 10, 9)]));
  aside(s);
  const foe = put(s, -0.6, 0, { hp: 1e6, maxHp: 1e6 }), falls: number[] = [];
  for (let i = 0; i < 4; i++) put(s, -1.6 - i * 0.3, i * 0.4 - 0.6, { weight: 'heavy' });
  run(s, 600, () => {
    foe.kx = 30; foe.kz = 0;
    for (const e of s.events) if (e.type === 'fall' && e.actor === foe.id) falls.push(s.w.time);
  });
  assert.ok(falls.length > 3, 'толчок всё ещё роняет');
  for (let i = 1; i < falls.length; i++) assert.ok(falls[i] - falls[i - 1] > 0.79, `снова через ${falls[i] - falls[i - 1]}`);
});
