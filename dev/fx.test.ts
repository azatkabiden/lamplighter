// Эффекты на настоящем бою: слою view нельзя запускать sim, поэтому эта проверка живёт рядом со страницей просмотра.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { readdirSync, readFileSync } from 'node:fs';
import v8 from 'node:v8';
import type { GameEvent } from '../src/core/events.ts';
import { inside, shape } from '../src/core/make.ts';
import type { Shape } from '../src/core/types.ts';
import { data } from '../src/data/index.ts';
import { short } from '../src/ui/kit/format.ts';
import { GLYPHS } from '../src/view/fx/atlas.ts';
import { emptyInput, fightInput, longFight, quiet } from '../src/sim/examples/fight.ts';
import type { View } from '../src/view/render/index.ts';
import { MAX_PUFFS, MAX_ZONES } from '../src/view/fx/engine.ts';
import { BOOKS, createFx, DENSITY, type FxOptions } from '../src/view/fx/index.ts';
import { INK, type Scheme } from '../src/view/fx/inks.ts';
import { compose, FACE } from '../src/view/fx/numbers.ts';
import type { Effect } from '../src/view/fx/look.ts';

// Числа рисует холст страницы, здесь его нет.
const pen = new Proxy({}, { get: () => () => {}, set: () => true });
Object.assign(globalThis, { document: { createElement: () => ({ getContext: () => pen, width: 0, height: 0 }) } });

const eye = new THREE.Vector3(0, 14, 16);
type Layers = { mesh: THREE.Mesh; order: number }[];
function stage(o: FxOptions = {}, seed = 0) {
  const layers: Layers = [];
  const view = { addLayer: (mesh: THREE.Mesh, order: number) => { layers.push({ mesh, order }); return () => {}; } } as unknown as View;
  const fx = createFx(view, o), listeners = [(e: GameEvent): void => fx.on(e)];
  const s = seed ? longFight(seed, { listeners }) : quiet({ listeners });
  if (!seed) s.w.props.length = 0; // костёр и сундук сами дают искры
  fx.frame(s.w, 1, 0, eye);
  const run = (seconds: number, each?: () => void): void => { for (let n = Math.round(seconds * 60); n > 0; n--) { s.step(emptyInput()); fx.frame(s.w, 1, 1 / 60, eye); each?.(); } };
  return { fx, s, layers, run };
}
const warn = { def: 'warn', owner: 0, team: 'foe', x: 4, z: 0, shape: { r: 2 } } as const;

const book = Object.assign({}, ...BOOKS.map((b) => b.effects)) as Record<string, Effect>;

test('зона заполняется ровно к удару, при любом ходе времени', () => {
  for (const tempo of [1, 0.5, 1.6]) {
    const { fx, s, run } = stage(), z = s.addZone({ ...warn, hitAt: s.w.time + 0.9, until: 99, tempo }), id = z.id;
    let last = 0, before = 0, hit = 0;
    run(2.4, () => {
      const f = fx.zones.fill(id);
      if (z.hitAt > 0 && f >= 0) { assert.ok(f >= last - 1e-9 && f <= 1); before = f; last = f; } else hit ||= s.w.time;
    });
    assert.ok(before > 1 - 1.7 * tempo / 54 && before < 1, `ход ${tempo}: перед ударом ${before}`);
    assert.ok(Math.abs(hit - 0.9 / tempo) < 0.05, `ход ${tempo}: удар в ${hit}`);
  }
});

test('ход зоны меняется посреди замаха: заполнение не прыгает', () => {
  const { fx, s, run } = stage(), z = s.addZone({ ...warn, hitAt: s.w.time + 1, until: 99 });
  let last = 0, n = 0;
  run(1.4, () => { if (++n === 20) z.tempo = 0.4; if (z.hitAt > 0) { const f = fx.zones.fill(z.id); assert.ok(f - last < 0.02 && f >= last, `${last} → ${f}`); last = f; } });
});

test('сорванный замах гаснет без удара, доведённый вспыхивает: у настоящей атаки, срыв хоть за шаг до удара', () => {
  const at = (early: boolean): [boolean, number] => {
    const { fx, s, run } = stage(), a = s.ai.spawn('schitnik', 2, 0), me = s.hero.actor();
    me.hp = me.maxHp = 1e6;
    fx.set({ numbers: false });
    let hit = false;
    s.ai.attack(a, 'schitnik.push');
    const act = a.action!, id = act.zone;
    assert.ok(id);
    for (let i = 0; i < 90 && a.action?.phase === 'windup'; i++) {
      if (early && act.t >= act.windup - 1.5 / 60) { s.ai.interrupt(a); break; }
      run(1 / 60);
    }
    run(1 / 60);
    for (let i = 0, d = fx.engine.layers.zones; i < d.count; i++) hit ||= d.data[i * 16 + 11] > 0;
    return [hit, fx.engine.layers.zones.count];
  };
  assert.deepEqual(at(true), [false, 1]);
  assert.deepEqual(at(false), [true, 1]);
});

test('зона, что пропала за шаг до срока, вспыхивает только после касания хозяина', () => {
  for (const touched of [true, false]) {
    const { fx, s, run } = stage(), a = s.ai.spawn('dummy', 5, 0), z = s.addZone({ ...warn, owner: a.id, hitAt: s.w.time + 0.5, until: 99 });
    while (s.w.time < z.hitAt - 2.4 / 60) run(1 / 60);
    z.dead = true;
    if (touched) fx.on(ev({ type: 'touch', actor: a.id, id: 'schitnik.push', step: 0 }));
    run(1 / 60);
    const l = fx.engine.layers.zones;
    assert.ok(s.w.time < z.hitAt - 1e-6);
    assert.deepEqual([l.count, l.data[11] > 0], [1, touched]);
  }
});

test('хозяин погиб в самый миг удара: зона гаснет, а не вспыхивает', () => {
  for (const killed of [true, false]) {
    const { fx, s, run } = stage(), a = s.ai.spawn('dummy', 5, 0), z = s.addZone({ ...warn, owner: a.id, hitAt: s.w.time + 0.5, until: 99 });
    while (s.w.time < z.hitAt - 1.4 / 60) run(1 / 60);
    z.dead = true;
    if (killed) fx.on(ev({ type: 'kill', target: a.id, def: 'dummy', x: 5, z: 0, rank: 'normal', weight: 'light', elite: [] }));
    run(1 / 60);
    const l = fx.engine.layers.zones;
    assert.ok(s.w.time >= z.hitAt - 1e-6);
    assert.deepEqual([l.count, l.data[11] > 0], [1, !killed]);
  }
});

test('кольцо с проходами рисуется дугами между ними', () => {
  const { fx, s, run } = stage();
  s.addZone({ ...warn, shape: { kind: 'ring', r: 3, r0: 1, gaps: [0, 1, Math.PI, 1] }, hitAt: 1, until: 9 });
  run(0.2);
  const l = fx.engine.layers.zones, d = l.data;
  assert.equal(l.count, 2);
  for (let i = 0; i < 2; i++) assert.ok(Math.abs(d[i * 16 + 7] - (Math.PI - 1)) < 1e-6);
});

test('своя зона всегда с контуром помощи, чужая с контуром опасности', () => {
  for (const team of ['hero', 'foe'] as const) for (const def of ['fire', 'poison', 'cold']) {
    const { fx, s, run } = stage();
    s.addZone({ def, owner: 0, team, x: 3, z: 0, shape: { r: 1 }, until: 9, every: 9 });
    run(0.1);
    const d = fx.engine.layers.zones.data;
    assert.deepEqual([d[13], d[14]], [INK[team === 'hero' ? 'safe' : 'danger'], team === 'hero' ? 1 : 0], `${def} ${team}`);
  }
});

const ev = (e: Partial<GameEvent> & { type: string }): GameEvent => ({ source: 1, target: 0, targetDef: 'shoroh', tag: 'x', kind: 'melee', element: 'none', amount: 10, absorbed: 0, crit: false, heavy: false, secondary: false, last: false, x: 2, z: 0, dirX: 1, dirZ: 0, ...e }) as unknown as GameEvent;

const shown = (fx: ReturnType<typeof stage>['fx']): string[] => fx.numbers.shown().map((n) => `${n.ink} ${n.value}`).sort();
const near = (a: number, b: number, e = 1e-4): boolean => Math.abs(a - b) < e;

test('числа: частые удары складываются, крит отдельно, толпа по разным целям одной суммой, выключаются', () => {
  const { fx, run } = stage(), hit = (o: object): void => fx.on(ev({ type: 'hit', target: 50, ...o }));
  for (let i = 0; i < 3; i++) { hit({}); run(0.1); }
  assert.deepEqual(shown(fx), ['number 30']);
  hit({ amount: 90, crit: true }); run(1 / 60);
  assert.deepEqual(shown(fx), ['crit 90', 'number 30']);
  run(2);
  assert.equal(shown(fx).length, 0);
  // Семь ударов по одной цели это не толпа: число стоит над ней и не крупное.
  for (let i = 0; i < 7; i++) hit({ x: 5 });
  run(1 / 60);
  assert.deepEqual(fx.numbers.shown().map((n) => [n.value, n.big, near(n.u, 5, 0.3)]), [[70, false, true]]);
  run(2);
  // Толпа с одним критом: сумма остаётся обычной, крит своим числом.
  for (let i = 0; i < 7; i++) hit({ target: 60 + i, x: i, amount: i ? 10 : 55, crit: !i });
  run(1 / 60);
  assert.deepEqual(shown(fx), ['crit 55', 'number 60']);
  run(2); fx.set({ numbers: false });
  hit({}); run(1 / 60);
  assert.equal(shown(fx).length, 0);
});

test('числа: 90 ударов за кадр дают честную сумму, хоть все цели разные', () => {
  for (const many of [90, 7, 1]) {
    const { fx, run } = stage();
    for (let i = 0; i < 90; i++) fx.on(ev({ type: 'hit', target: 50 + (i % many), x: i % many }));
    run(1 / 60);
    assert.deepEqual(shown(fx), ['number 900'], `целей ${many}`);
  }
});

test('числа: мелкое лечение копится, щит и здоровье видны оба, цвет по смыслу', () => {
  const { fx, s, run } = stage(), me = s.w.hero.id;
  for (let i = 0; i < 40; i++) { fx.on(ev({ type: 'heal', target: me, amount: 0.3, why: '' })); run(1 / 60); }
  assert.deepEqual(shown(fx), ['cure 12']);
  run(3);
  // Редкие капли, раз в 0,6 с, тоже одно число.
  for (let i = 0; i < 4; i++) { fx.on(ev({ type: 'heal', target: me, amount: 2, why: '' })); run(0.6); }
  assert.deepEqual(shown(fx), ['cure 8']);
  run(3);
  fx.on(ev({ type: 'hit', target: me, amount: 14, absorbed: 9 })); fx.on(ev({ type: 'hit', target: 50, x: 6, amount: 0, absorbed: 5 })); fx.on(ev({ type: 'hit', target: 51, x: -6, kind: 'status' })); run(1 / 60);
  assert.deepEqual(shown(fx), ['guard 5', 'guard 9', 'tick 10', 'wound 14']);
});

test('числа: урон по герою и крит вытесняют обычные, а не наоборот', () => {
  const { fx, s, run } = stage(), me = s.w.hero.id, wide = (n: number, o: object = {}): void => { for (let i = 0; i < n; i++) { fx.on(ev({ type: 'hit', target: 100 + i, x: (i % 6) * 3 - 9, z: Math.floor(i / 6) * 3 - 9, kind: 'status', ...o })); } };
  wide(40); run(1 / 60);
  const full = fx.numbers.shown().length;
  assert.ok(full <= 16, `чисел ${full}`);
  fx.on(ev({ type: 'hit', target: me, amount: 21 })); fx.on(ev({ type: 'hit', target: 400, x: 20, amount: 77, crit: true })); run(1 / 60);
  // Места заняты урону и криту, хотя они теперь старше всех: новых чисел больше, чем мест.
  for (let k = 0; k < 3; k++) { for (let i = 0; i < 24; i++) fx.on(ev({ type: 'hit', target: 900 + k * 40 + i, x: 40 + k * 40 + (i % 6) * 3, z: Math.floor(i / 6) * 3, kind: 'status', amount: 13 + k })); run(1 / 60); }
  assert.ok(shown(fx).includes('tick 15'), 'новое обычное уступает место только важному');
  assert.ok(shown(fx).includes('wound 21') && shown(fx).includes('crit 77'), shown(fx).join());
});

test('числа: все места заняты критами, обычное их не вытесняет', () => {
  const { fx, run } = stage();
  for (let i = 0; i < 16; i++) { fx.on(ev({ type: 'hit', target: 100 + i, x: i * 4, z: 0, amount: 70 + i, crit: true })); run(1 / 60); }
  const before = shown(fx).filter((t) => t.startsWith('crit')).length;
  assert.equal(before, 16);
  fx.on(ev({ type: 'hit', target: 500, x: -20, z: 0, amount: 9 })); run(1 / 60);
  assert.equal(shown(fx).filter((t) => t.startsWith('crit')).length, before, shown(fx).join());
});

test('числа: не лежат друг на друге и на лице героя', () => {
  const { fx, s, run } = stage(), me = s.w.hero.id;
  let most = 0;
  run(1.5, () => {
    const k = s.w.tick;
    if (k % 7 === 0) fx.on(ev({ type: 'hit', target: 50 + (k % 3), x: (k % 5) * 0.3 - 0.6, z: 0.3, amount: 100 + k, crit: k % 2 === 0 }));
    if (k % 20 === 0) { fx.on(ev({ type: 'hit', target: me, x: 0, z: 0, amount: 12, absorbed: 3 })); fx.on(ev({ type: 'heal', target: me, amount: 5, why: '' })); }
    fx.frame(s.w, 1, 0, eye);
    const list = fx.numbers.shown(), c = 16 / Math.hypot(14, 16), face = { u: 0, v: FACE.y * c, wide: FACE.wide, tall: FACE.tall };
    most = Math.max(most, list.length);
    for (let i = 0; i < list.length; i++) for (const b of [...list.slice(i + 1), face]) { const a = list[i]; assert.ok(Math.abs(a.u - b.u) >= a.wide + b.wide - 1e-6 || Math.abs(a.v - b.v) >= a.tall + b.tall - 1e-6, `${JSON.stringify(a)} и ${JSON.stringify(b)}`); }
  });
  assert.ok(most > 3, `чисел ${most}`);
});

test('числа: сокращения те же, что в наборе интерфейса', () => {
  const buf = new Int8Array(16), text = (v: number): string => [...buf.slice(0, compose(v, buf))].map((g) => (g < 0 ? '\u00a0' : GLYPHS[g])).join('');
  for (const v of [1, 9, 42, 999, 1000, 9999, 10_000, 12_449, 99_999, 100_500, 999_999, 1_000_000, 1_250_000, 34_900_000, 456_000_000, 2_300_000_000]) assert.equal(text(v), short(v), String(v));
});

// ───────────── Зоны

/** Та же граница, что считает шейдер зоны, по записи в буфере. */
function covers(d: Float32Array, o: number, x: number, z: number): number {
  const dx = x - d[o], dz = z - d[o + 2], c = Math.cos(d[o + 3]), n = Math.sin(d[o + 3]), px = dx * c + dz * n, pz = dz * c - dx * n, kind = d[o + 4], r = d[o + 5], r0 = d[o + 6], w = d[o + 7];
  if (kind === 3) return Math.min(w / 2 - Math.abs(pz), px, r - px);
  const p = Math.hypot(px, pz);
  let sd = r - p;
  if (r0 > 0) sd = Math.min(sd, p - r0);
  if (w < 6.27) sd = Math.min(sd, p * Math.sin(Math.max(-1.57, Math.min(1.57, w / 2 - Math.abs(Math.atan2(pz, px))))));
  return sd;
}
test('нарисованная зона это ровно та, что бьёт: все фигуры с поворотом, проходы кольца в любом порядке и внахлёст', () => {
  const list: [string, Partial<Shape>][] = [
    ['круг', { r: 2 }], ['сектор', { kind: 'sector', r: 3, arc: 1.3 }], ['широкий сектор', { kind: 'sector', r: 3, arc: 4.5 }], ['сектор с дырой', { kind: 'sector', r: 3, r0: 1, arc: 2 }], ['полоса', { kind: 'line', len: 4, w: 1.2 }],
    ['кольцо', { kind: 'ring', r: 3, r0: 1.5 }], ['проходы', { kind: 'ring', r: 3, r0: 1, gaps: [0, 1, Math.PI, 0.6] }], ['не по порядку', { kind: 'ring', r: 3, r0: 1, gaps: [4, 0.5, 1, 0.8, -1, 0.7] }],
    ['внахлёст', { kind: 'ring', r: 3, r0: 1, gaps: [1, 1.2, 1.7, 1, 1.2, 0.2] }], ['один в другом', { kind: 'ring', r: 3, r0: 1, gaps: [2, 2, 1.8, 0.4] }], ['через ноль', { kind: 'ring', r: 3, r0: 1, gaps: [0.2, 1.4, 6, 1, 3, 0.5] }], ['за круг', { kind: 'ring', r: 3, r0: 1, gaps: [7, 0.9, -8, 0.9] }],
  ];
  let checked = 0;
  for (const [name, part] of list) for (const face of [0, 0.7, -2.4, 3.1]) {
    const { fx, s, run } = stage(), full = shape(part);
    s.addZone({ ...warn, x: 3, z: -2, face, shape: part, hitAt: 9, until: 19 });
    run(1 / 60);
    const l = fx.engine.layers.zones;
    for (let i = 0; i < 1000; i++) {
      const x = 3 + fx.engine.rnd() * 9 - 4.5, z = -2 + fx.engine.rnd() * 9 - 4.5;
      let sd = -9;
      for (let k = 0; k < l.count; k++) sd = Math.max(sd, covers(l.data, k * 16, x, z));
      if (Math.abs(sd) < 0.03) continue;
      checked++;
      assert.equal(sd > 0, inside(full, 3, -2, face, x, z, 0), `${name}, поворот ${face}, точка ${x} ${z}, до края ${sd}`);
    }
  }
  assert.ok(checked > 40_000);
});

/** Записи зоны в буфере, по месту. */
const drawn = (fx: ReturnType<typeof stage>['fx'], x: number, z: number, e = 0.02): number[] => { const l = fx.engine.layers.zones, out: number[] = []; for (let i = 0; i < l.count; i++) if (near(l.data[i * 16], x, e) && near(l.data[i * 16 + 2], z, e)) out.push(i * 16); return out; };

test('Магнит и всё, что начнётся позже: контур от рождения, заполнение к началу, едет за хозяином', () => {
  const { fx, s, run } = stage(), a = s.ai.spawn('dummy', 3, 0), z = s.addZone({ def: 'elite.magnet', owner: a.id, team: 'foe', x: 3, z: 0, follow: a.id, shape: { r: 4 }, pull: 1, from: s.w.time + 0.7, until: 9 });
  a.hp = a.maxHp = 1e9; a.ai.state = 'chase'; a.ai.target = s.w.hero.id;
  let last = -1;
  for (let i = 0; i < 41; i++) {
    a.x += 0.02; run(1 / 60);
    const [o] = drawn(fx, a.x, a.z), d = fx.engine.layers.zones.data;
    assert.ok(o !== undefined, `кадр ${i}`);
    assert.ok(d[o + 8] >= last && d[o + 14] === 0 && d[o + 10] === 0, 'вид предупреждения'); last = d[o + 8];
    assert.ok(near(last, (i + 1) / 42, 0.03), `заполнение ${last}, кадр ${i}`);
  }
  run(0.1);
  assert.ok(z.from < s.w.time && fx.engine.layers.zones.data[10] === 6, 'дальше тянет');
  // Удар ещё впереди: до начала пусто, потом обычный замах.
  const later = s.addZone({ ...warn, x: -6, from: s.w.time + 0.5, hitAt: s.w.time + 1, until: 99 });
  run(0.3);
  assert.equal(fx.zones.fill(later.id), 0);
  assert.equal(drawn(fx, -6, 0).length, 1);
  run(0.45);
  assert.ok(near(fx.zones.fill(later.id), 0.5, 0.05));
});

test('каждая зона настоящего боя видна с первого кадра', () => {
  const kinds = new Map<string, number>(), check = (o: ReturnType<typeof stage>, known: Set<number>): void => {
    for (const z of o.s.w.zones) {
      if (z.dead || known.has(z.id)) continue;
      known.add(z.id);
      if (['thread', 'prism-ray', 'artifact.firefly', 'bush'].includes(z.def)) continue; // рисуются лучом, светлячком или не рисуются
      const flying = z.data.x0 !== undefined && z.from > o.s.w.time;
      kinds.set(z.def, (kinds.get(z.def) ?? 0) + 1);
      if (flying) assert.ok(o.fx.engine.layers.puffs.data[7] === -1, `${z.def}: летит`); else assert.ok(drawn(o.fx, z.x, z.z, 0.2).length, `${z.def} в ${z.x} ${z.z}`);
    }
  };
  for (const seed of [2, 5]) { const o = stage({}, seed), i = emptyInput(), known = new Set<number>(); for (let n = 0; n < 2400; n++) { o.s.step(fightInput(o.s, i)); o.fx.frame(o.s.w, 1, 1 / 60, eye); check(o, known); } }
  const o = stage(), known = new Set<number>(), me = o.s.hero.actor();
  me.hp = me.maxHp = 1e9;
  for (const id of ['magnet', 'fire-trail', 'teleport', 'icy', 'thrower']) { o.s.ai.spawn('shoroh', 3, id.length - 6, { rank: 'elite', elite: [`elite.${id}`] }); o.run(8, () => check(o, known)); }
  for (const id of Object.keys(o.s.reg.attacks)) { const a = o.s.ai.spawn('shoroh', 2.5, 0); a.hp = a.maxHp = 1e9; o.run(0.7); a.action = null; a.restUntil = 0; o.s.ai.attack(a, id); o.run(1.2, () => check(o, known)); a.dead = true; o.run(0.05); }
  console.log(`      зоны: ${[...kinds].map((k) => k.join(' ')).join(', ')}`);
  for (const def of ['warn', 'elite.magnet', 'elite.fire']) assert.ok(kinds.get(def), def);
});

test('зон больше, чем мест: опасная под героем нарисована и лежит сверху, порядок враги, лужи, свои', () => {
  const { fx, s, run } = stage(), add = (o: object, x: number, z = 0): void => { s.addZone({ def: 'fire', owner: 0, team: 'hero', x, z, shape: { r: 1.5 }, until: 99, every: 99, ...o }); };
  add({ ...warn, x: 0.3, hitAt: 50 }, 0.3);
  s.w.zones[0].x = s.w.zones[0].px = 0.3;
  for (let i = 0; i < 120; i++) add({}, 5 + (i % 9), i / 9);
  run(1 / 60);
  assert.equal(fx.engine.layers.zones.count, 121, 'сто двадцать помещаются все');
  for (let i = 0; i < 200; i++) add({ team: 'foe' }, 5 + (i % 9), i / 9);
  for (let i = 0; i < 30; i++) add({ ...warn, hitAt: 50 }, 5 + i, 0);
  run(1 / 60);
  const l = fx.engine.layers.zones, d = l.data;
  assert.equal(l.count, MAX_ZONES);
  const top = (l.count - 1) * 16;
  assert.deepEqual([near(d[top], 0.3), d[top + 10]], [true, 0], 'под героем поверх всех');
  let rank = 0, warns = 0, pools = 0;
  for (let i = 0; i < l.count; i++) { const o = i * 16, now = d[o + 14] === 1 ? 1 : d[o + 10] === 0 ? 3 : 2; assert.ok(now >= rank); rank = now; if (now === 3) warns++; if (now === 2) pools++; }
  assert.deepEqual([warns, pools], [31, 200]);
});

test('замах без своей записи в книге важнее луж, даже если лужи ближе', () => {
  const { fx, s, run } = stage(), l = fx.engine.layers.zones;
  for (let i = 0; i < MAX_ZONES + 20; i++) s.addZone({ def: 'fire', owner: 0, team: 'foe', x: 5 + (i % 5) * 0.1, z: 0, shape: { r: 1 }, until: 99, every: 99 });
  s.addZone({ ...warn, def: 'unknown-windup', x: 15, hitAt: 50, until: 99 });
  run(1 / 60);
  assert.equal(l.count, MAX_ZONES);
  assert.ok(near(l.data[(l.count - 1) * 16], 15), 'замах лежит сверху');
});

test('даль зоны до героя считается до её края: дальняя полоса, что целит в него, не вытесняется', () => {
  const { fx, s, run } = stage(), l = fx.engine.layers.zones;
  for (let i = 0; i < MAX_ZONES + 40; i++) s.addZone({ ...warn, x: 6 + (i % 5) * 0.1, shape: { r: 1 }, hitAt: 50, until: 99 });
  s.addZone({ ...warn, x: 14, z: 0, face: Math.PI, shape: { kind: 'line', len: 15, w: 1 }, hitAt: 50, until: 99 });
  run(1 / 60);
  assert.equal(l.count, MAX_ZONES);
  assert.equal(l.data[(l.count - 1) * 16 + 4], 3, 'полоса лежит сверху');
});

test('приоритет от автора сильнее общего, конец зоны и лампа играются', () => {
  const { fx, s, run } = stage();
  const puff = { shape: 'mote', ink: 'gold', n: 5, size: [0.1, 0.1], life: [1, 1], key: true } as const;
  fx.add({ effects: { 'my.end': { puffs: [puff] } }, zones: { mine: { kind: 'light', edge: 'safe', priority: 9, end: 'my.end', lamp: { ink: 'gold', power: 10, range: 6, life: 1 } } } });
  s.addZone({ ...warn, hitAt: 50, until: 99 });
  s.addZone({ def: 'mine', owner: 1, team: 'hero', x: 3, z: 1, shape: { r: 1 }, until: 1 });
  run(0.5);
  const l = fx.engine.layers.zones;
  assert.ok(near(l.data[(l.count - 1) * 16], 3));
  assert.ok(fx.lamps.length === 1 && near(fx.lamps[0].at[0], 3) && near(fx.lamps[0].power, 10, 0.01));
  assert.equal(fx.stats().puffs, 0);
  run(0.6);
  assert.deepEqual([fx.stats().puffs, fx.lamps.length], [5, 0]);
  // Ламп у зон не больше четырёх, остаются ближние.
  for (let i = 0; i < 9; i++) s.addZone({ def: 'mine', owner: 1, team: 'hero', x: 12 - i, z: 0, shape: { r: 1 }, until: 99 });
  run(0.5);
  assert.deepEqual(fx.lamps.map((q) => q.at[0]).sort((a, b) => a - b), [4, 5, 6, 7]);
});

// ───────────── Маяк, мазки, привязка, снаряды

test('маяк: горящий при загрузке светит с первого кадра, новый мир гаснет, зажжённый ждёт спираль', () => {
  const rays = (fx: ReturnType<typeof stage>['fx']): number => { const l = fx.engine.layers.rays; let n = 0; for (let i = 0; i < l.count; i++) if (l.data[i * 12 + 10] === 4) n++; return n; };
  const layers = stage(), { fx } = layers, world = (state?: string): ReturnType<typeof quiet> => { const s = quiet({ listeners: [(e) => fx.on(e)] }); s.w.props.length = 0; if (state) s.level.prop('beacon', 2, -4, { state }); return s; };
  const lit = world('lit'), idle = world('idle');
  fx.frame(lit.w, 1, 1 / 60, eye);
  assert.equal(rays(fx), 9, 'сразу после загрузки');
  assert.equal(fx.stats().slashes, 0, 'без повторной волны');
  fx.frame(world().w, 1, 1 / 60, eye);
  assert.equal(rays(fx), 0, 'в мире без маяка');
  fx.frame(idle.w, 1, 1 / 60, eye); fx.frame(idle.w, 1, 1 / 60, eye);
  assert.equal(rays(fx), 0, 'не горит');
  idle.level.setProp(idle.w.props[0], 'lit');
  fx.on(ev({ type: 'beacon', level: '1-1' }));
  let first = -1;
  for (let i = 1; i <= 90; i++) { fx.frame(idle.w, 1, 1 / 60, eye); if (first < 0 && rays(fx)) first = i / 60; }
  assert.ok(near(first, 0.95, 0.04), `лучи через ${first}`);
  for (let i = 0; i < 2400; i++) fx.frame(idle.w, 1, 1 / 60, eye);
  assert.equal(rays(fx), 9, 'и горит дальше');
});

test('кольца маяка и смены фазы: узкие, одной толщины, золотые, гаснут за полторы секунды', () => {
  for (const name of ['beacon', 'phase', 'kill.boss']) {
    const { fx, run } = stage();
    fx.play(name, 0, 0); run(1 / 60);
    const l = fx.engine.layers.slashes;
    assert.ok(l.count, name);
    for (let i = 0; i < l.count; i++) { const o = i * 16, d = l.data; assert.ok(d[o + 13] === 3 && d[o + 6] < 0.3 && d[o + 10] <= 1.5 && d[o + 12] === INK.gold, name); }
    if (name === 'phase') { const by = stage(), a = by.s.ai.spawn('dummy', 3, 0); by.run(0.1); by.fx.on(ev({ type: 'phase', actor: a.id, phase: 1 })); by.run(1 / 60); assert.ok(by.fx.stats().slashes, 'по событию у врага без своей книги'); }
    assert.ok((book[name].marks ?? []).every((m) => m.shape !== 'ring' || m.band), name);
  }
});

test('мазок доходит до середины в миг удара, срыв и вспышка его отменяют, рука доводит', () => {
  for (const id of ['sword', 'hammer', 'scythe', 'axe', 'daggers']) {
    const { fx, s, run } = stage(), me = s.w.hero.id, windup = 0.3, d = fx.engine.layers.slashes.data;
    fx.on(ev({ type: 'swing', actor: me, id, step: 0, windup, total: 0.6, face: 0.5 }));
    const start = d[8] - fx.engine.now;
    assert.ok(start > 0 && start < windup && start + d[9] > windup - 1e-6 && start + d[9] * 0.61 >= windup - 0.02 - windup * 0.6, `${id}: начало ${start}, взмах ${d[9]}`);
    assert.ok(near(windup - start, Math.min(d[9] * 0.6, windup * 0.4), 1e-3), id);
    assert.deepEqual([d[14], near(d[3], 0.5)], [0, true]);
    fx.engine.aimSlashes(0, 1.5);
    assert.ok(near(d[3], 1.5));
    fx.on(ev({ type: 'interrupted', actor: 999 }));
    assert.ok(d[8] < 1e8, 'чужой срыв не мешает');
    fx.on(ev({ type: 'interrupted', actor: me })); run(1 / 60);
    assert.equal(fx.stats().slashes, 0);
  }
});

test('в настоящем замахе мазок ложится туда, куда повернулся герой', () => {
  const { fx, s } = stage(), me = s.hero.actor(), input = emptyInput(), d = fx.engine.layers.slashes.data;
  let turned = 0;
  input.aimX = me.x + 5; input.aimZ = me.z; input.held.melee = true;
  for (let i = 0; i < 60; i++) {
    s.step(input); fx.frame(s.w, 1, 1 / 60, eye);
    const a = me.action;
    if (a?.phase !== 'windup') continue;
    // Рука ведёт прицел дальше уже после начала взмаха.
    a.face += 0.05; fx.frame(s.w, 1, 0, eye);
    if (d[8] > fx.engine.now) { assert.ok(near(d[3], a.face, 1e-3), `мазок ${d[3]}, рука ${a.face}`); turned++; }
  }
  assert.ok(turned > 0);
});

test('эффекты держатся своих тел: сорок целей сразу, каждая со своим якорем', () => {
  const { fx, s, run } = stage(), list = Array.from({ length: 40 }, (_, i) => s.ai.spawn('dummy', (i % 8) * 1.5 - 5, Math.floor(i / 8) * 1.5 + 2));
  for (const a of list) { a.hp = a.maxHp = 1e9; fx.on(ev({ type: 'heal', target: a.id, amount: 1 })); }
  run(1 / 60);
  const slots = list.map((a) => fx.engine.anchorOf(a.id)), where = (fx.engine.meshes[0].material.uniforms.uAnchor as { value: Float32Array }).value;
  assert.equal(new Set(slots).size, 40);
  assert.ok(slots.every((n) => n > 0));
  list.forEach((a, i) => { assert.ok(near(where[slots[i] * 4], a.x, 0.01) && near(where[slots[i] * 4 + 2], a.z, 0.01), `цель ${i}`); });
  // Без тела «лететь вместе» некуда: частица остаётся на месте, а не в начале координат.
  fx.play('heal', 7, 7); run(0);
  const d = fx.engine.layers.puffs.data;
  let far = 0;
  for (let i = 512; i < 512 + 400; i++) if (d[i * 20 + 7] > 0 && d[i * 20 + 16] < 0 && d[i * 20] > 6) far++;
  assert.ok(far);
});

test('стрела натянутого лука не меняет вид, пробив всех', () => {
  const { fx, s, run } = stage(), shot = s.ranged.fire({ def: 'bow', owner: s.w.hero.id, team: 'hero', x: 0, z: 0, face: 0, speed: 1, maxDist: 20, pierce: 2, blow: s.w.hero && { tag: 'x' } as never });
  run(2 / 60);
  const ink = (): number => fx.engine.layers.rays.data[9];
  assert.equal(ink(), INK.gold);
  assert.ok(fx.lamps.length, 'и светит');
  shot.pierce = 0; run(1 / 60);
  assert.equal(ink(), INK.gold);
});

test('у каждой атаки врага виден замах, ком Метателя падает в точку в миг удара', () => {
  const { fx, s, run } = stage();
  // Черта замаха идёт всё его время: частицы рождаются и после первого всплеска, либо знак живёт ровно кадр.
  const signs = (after: number): number => { const { marks, puffs } = fx.engine.layers; let n = 0; for (let i = 0; i < marks.count; i++) if (marks.data[i * 16 + 7] === -1) n++; for (let i = 0; i < puffs.data.length / 20; i++) if (puffs.data[i * 20 + 7] > 0 && puffs.data[i * 20 + 3] > after) n++; return n; };
  // Атак много: к концу списка героя уже забили бы, и бить стало бы некого.
  const prey = s.hero.actor();
  prey.safeUntil = 1e9;
  for (const id of Object.keys(s.reg.attacks)) {
    // Нить тянется только к раненому соседу.
    const a = s.ai.spawn(id.split('.')[0] in data.foes ? id.split('.')[0] : 'shoroh', 3, 0), pal = s.ai.spawn('dummy', 5, 1); a.hp = a.maxHp = 1e9; pal.maxHp = 1000; pal.hp = 500; a.restUntil = 1e9;
    run(2);
    const from = fx.engine.now;
    a.action = null; a.restUntil = 0;
    assert.ok(s.ai.attack(a, id), id);
    // За 0,2 с редкая струйка из шестнадцати частиц в секунду хоть раз да капнет.
    run(0.2);
    assert.ok(signs(from - 1e-6) > 0, id);
    // Знак живёт ровно кадр, поэтому смотреть надо, пока замах идёт: у короткого переката после него остались бы одни случайные капли.
    let line = signs(from + 0.13);
    while (a.action?.phase === 'windup' && fx.engine.now < from + 0.6) { run(1 / 60); line = Math.max(line, signs(from + 0.13)); }
    assert.ok(line > 0, `${id}: черта замаха`);
    a.dead = pal.dead = true; for (const q of [...s.w.shots, ...s.w.zones]) q.dead = true;
    run(2);
  }
  const a = s.ai.spawn('shoroh', 4, 1), me = s.hero.actor(), d = fx.engine.layers.puffs.data;
  me.hp = me.maxHp = 1e9; run(0.6); a.action = null; a.restUntil = 0;
  s.ai.attack(a, 'elite.throw');
  let last: number[] = [], top = 0;
  const { x, z } = a.action!;
  run(2, () => { if (a.action?.id !== 'elite.throw' || a.action.phase !== 'windup') return; for (let i = 0; i < 512; i++) if (d[i * 20 + 7] === -1 && d[i * 20 + 15] === INK.stone) { last = [d[i * 20], d[i * 20 + 1], d[i * 20 + 2]]; top = Math.max(top, last[1]); } });
  assert.ok(top > 1.8 && near(last[0], x, 0.5) && near(last[2], z, 0.5) && last[1] < 0.6, `верх ${top}, упал ${last}, цель ${x} ${z}`);
});

test('огненный след: куски ложатся одной дорожкой, все контуры под всеми телами', () => {
  const { fx, s, run } = stage(), l = fx.engine.layers.zones, seen: number[] = [];
  for (let i = 0; i < 4; i++) s.addZone({ def: 'elite.fire', owner: 0, team: 'foe', x: 3 + i, z: 0, shape: { kind: 'line', len: 1.2, w: 1 }, until: 9, every: 9 });
  run(1 / 60);
  for (let i = 0; i < l.count; i++) { assert.equal(l.data[i * 16 + 4], 4, 'круглые концы'); seen.push(l.data[i * 16 + 14]); }
  assert.deepEqual(seen, [3, 3, 3, 3, 4, 4, 4, 4]);
});
test('предмет светит, пока стоит в своём состоянии', () => {
  const { fx, s, run } = stage(), p = s.level.prop('rest', 3, 0, { state: 'idle' });
  fx.add({ props: { 'rest.idle': { lamp: { ink: 'fire', power: 7, range: 5, life: 1 } } } });
  run(0.1);
  assert.deepEqual([fx.lamps.length, fx.lamps[0]?.at[0], fx.lamps[0]?.power], [1, 3, 7]);
  p.state = 'other'; run(0.1);
  assert.equal(fx.lamps.length, 0);
});
test('из-под земли, под землю, взлёт и приземление: общие эффекты, нора героя своя', () => {
  const { fx, s, run } = stage(), a = s.ai.spawn('dummy', 3, 0), step = (actor: number, layer: string): number => { run(4); const n = fx.stats().puffs + fx.stats().marks; fx.on(ev({ type: 'layer', actor, layer })); return fx.stats().puffs + fx.stats().marks - n; };
  a.hp = a.maxHp = 1e9;
  const down = step(a.id, 'under'), out = step(a.id, 'ground'), air = step(a.id, 'air'), land = step(a.id, 'ground');
  assert.ok(down > 0 && out > land && air > 0 && land > 0, `${down} ${out} ${air} ${land}`);
  assert.equal(step(s.w.hero.id, 'under') + step(s.w.hero.id, 'ground'), 0);
});

// ───────────── Настройки, удобство авторам, порядок

test('схемы красят опасное и помощь на видеокарте, «меньше вспышек» приглушает удар и лампы', () => {
  const hot = (scheme: Scheme): string => { const { fx } = stage({ scheme }), v = (fx.engine.meshes[0].material.uniforms.uHot as { value: Float32Array }).value; return [...v.slice(INK.danger * 4, INK.danger * 4 + 3), ...v.slice(INK.safe * 4, INK.safe * 4 + 3)].join(); };
  assert.equal(new Set((['plain', 'red-green', 'blue-yellow'] as const).map(hot)).size, 3);
  const flash = (o: FxOptions): number[] => {
    const { fx, s, run } = stage(o); s.addZone({ ...warn, hitAt: s.w.time + 0.2, until: 9 });
    let strike = 0;
    run(0.4, () => { const l = fx.engine.layers.zones; if (l.count) strike = Math.max(strike, l.data[11]); });
    fx.play('flash.plain', 0, 0, { r: 5 }); run(1 / 60);
    const m = fx.engine.layers.marks.data;
    return [strike, m[12], (fx.engine.meshes[0].material.uniforms.uCalm as { value: number }).value];
  };
  const full = flash({}), calm = flash({ lessFlashes: true });
  assert.ok(full[0] > 0.8 && calm[0] < full[0] * 0.4 && calm[1] < full[1] * 0.5 && full[2] === 0 && calm[2] === 1, `${full} ${calm}`);
});

test('своя книга: размер из value, цель луча, частицы по линии и по фигуре', () => {
  const { fx, s, run } = stage(), puff = { shape: 'mote', ink: 'gold', n: 40, size: [0.1, 0.1], life: [9, 9], key: true } as const, d = fx.engine.layers.puffs.data;
  fx.add({ effects: {
    'try.size': { r: 'value', marks: [{ shape: 'pool', ink: 'fire', size: [1, 1], life: 1, wide: true }] },
    'try.hero': { aim: 'hero', rays: [{ style: 'beam', ink: 'fire', width: 1, life: 1 }] }, 'try.actor': { aim: 'actor', rays: [{ style: 'beam', ink: 'fire', width: 1, life: 1 }] },
    'try.line': { aim: 'face', r: 'value', puffs: [{ ...puff, on: 'line', per: true, n: 10 }] }, 'try.sector': { puffs: [{ ...puff, on: 'sector' }] }, 'try.ring': { puffs: [{ ...puff, on: 'ring' }] },
  } });
  const cue = (id: string, value = 0): void => fx.on(ev({ type: 'cue', id, actor: 0, x: 3, z: 1, value }));
  cue('try.size', 6);
  assert.equal(fx.engine.layers.marks.data[4], 6);
  const b = s.ai.spawn('dummy', 5, 4);
  run(1 / 60);
  cue('try.hero'); cue('try.actor', b.id);
  const r = fx.engine.layers.rays.data;
  assert.ok(near(r[4], s.hero.actor().x) && near(r[12 + 4], b.x, 0.05) && near(r[12 + 6], b.z, 0.05));
  const born = (): [number, number][] => { const out: [number, number][] = []; for (let i = 512; i < 512 + 200; i++) if (d[i * 20 + 7] > 0) out.push([d[i * 20] - 3, d[i * 20 + 2] - 1]); fx.engine.clear(); return out; };
  fx.engine.clear(); cue('try.line', 7);
  const line = born();
  assert.ok(line.length === 70 && line.every(([x, z]) => x >= 0 && x <= 7 && near(z, 0)) && Math.max(...line.map((p) => p[0])) > 6, `${line.length}`);
  fx.play('try.sector', 3, 1, { r: 2, arc: 1, face: 1 });
  assert.ok(born().every(([x, z]) => Math.hypot(x, z) <= 2 && Math.abs(Math.atan2(z, x) - 1) <= 0.5001));
  fx.play('try.ring', 3, 1, { r: 2 });
  assert.ok(born().every(([x, z]) => near(Math.hypot(x, z), 2, 1e-3)));
});

test('все сигналы общих частей sim есть в книгах', () => {
  const dir = new URL('../src/sim/', import.meta.url), ids = new Set<string>();
  // Содержимое миров, боссов и лагеря приносит свои книги само.
  const skip = /^(mobs|worlds|legend|camp|decor|examples|boss\/(?!core))|test\.ts$/;
  for (const f of readdirSync(dir, { recursive: true, encoding: 'utf8' })) {
    if (!f.endsWith('.ts') || skip.test(f)) continue;
    const text = readFileSync(new URL(f, dir), 'utf8');
    for (const m of text.matchAll(/emit\('cue', \{ id: '([^']+)'/g)) ids.add(m[1]);
    if (f.startsWith('artifacts')) { for (const m of text.matchAll(/\bcue\(s, '([^']+)'/g)) ids.add(`artifact.${m[1]}`); for (const m of text.matchAll(/\bbuff\(s, me, '([^']+)'/g)) ids.add(`artifact.${m[1]}.end`); }
  }
  // Карта и стенд nav ничего на земле не показывают, abyss.rest открывает экран привала: сам привал рисуется по событию rest.
  for (const id of ['map.open', 'dead', 'abyss.rest']) ids.delete(id);
  assert.ok(ids.size > 18, [...ids].join());
  assert.deepEqual([...ids].filter((id) => !book[id] && !book[`${id}.in`]), []);
});

test('dispose снимает все слои и освобождает память видеокарты', () => {
  const off: number[] = [], freed = new Set<object>(), view = { addLayer: (m: THREE.Mesh, order: number) => { m.geometry.addEventListener('dispose', () => freed.add(m)); (m.material as THREE.Material).addEventListener('dispose', () => freed.add(m.material as object)); return () => { off.push(order); }; } } as unknown as View;
  createFx(view).dispose();
  assert.deepEqual([off.length, new Set(off).size, freed.size], [7, 7, 14]);
});

test('кадр без мусора: в толпе и под градом событий не больше килобайта сверх пустого мира', () => {
  const garbage = (crowd: boolean): number => {
    const { fx, s, run } = stage(), used = (): number => v8.getHeapStatistics().used_heap_size, list: number[] = [];
    if (crowd) for (let i = 0; i < 40; i++) { const a = s.ai.spawn('dummy', (i % 8) - 4, 2 + i / 8); a.hp = a.maxHp = 1e9; a.statuses.push({ id: (['fire', 'cold', 'poison', 'stun'] as const)[i % 4], stacks: 1, until: 1e9, power: 0, source: 0, nextTick: 1e9, scripted: false }); }
    if (crowd) for (let i = 0; i < 12; i++) s.addZone({ def: i % 3 ? 'warn' : 'fire', owner: 0, team: 'foe', x: i - 6, z: i % 4, shape: { r: 2 }, hitAt: i % 3 ? 1e6 : 0, until: 1e6, every: 1e6 });
    run(1 / 60);
    const hit = ev({ type: 'hit', target: 50 });
    // Движок собирает быстрый код не сразу, на занятой машине позже: берём лучшее из окон по пять секунд.
    let best = Infinity;
    for (let i = 1; i <= 7200; i++) {
      if (i % 10 === 0) s.step(emptyInput());
      if (crowd && i % 6 === 0) fx.on(hit);
      const t = used(); fx.frame(s.w, 1, 1 / 60, eye); const after = used();
      if (after >= t) list.push(after - t);
      if (i % 300 === 0) { list.sort((a, b) => a - b); best = Math.min(best, list[list.length >> 1]); list.length = 0; }
    }
    return best;
  };
  const empty = garbage(false), full = garbage(true);
  console.log(`      мусор кадра: пусто ${empty} Б, толпа ${full} Б`);
  assert.ok(full - empty < 1024, `${full} против ${empty}`);
});

test('каждый эффект играется, числа в буферах конечные', () => {
  const { fx, run } = stage();
  for (const name of Object.keys(book)) { assert.ok(fx.play(name, 1, 2, { r: 2, tx: 3, tz: 1 }), name); run(1 / 60); for (const l of Object.values(fx.engine.layers)) assert.ok(l.data.every(Number.isFinite), name); }
  assert.equal(fx.play('нет такого', 0, 0), false);
});

test('своя книга: десяток строк, и эффект играется по сигналу', () => {
  const { fx, run } = stage();
  fx.add({ effects: { 'legend.try': { puffs: [{ shape: 'flame', ink: 'fire', n: 12, size: [0.3, 0.1], life: [1, 1], key: true }] } }, zones: { 'legend.try': { kind: 'fire' } } });
  fx.on({ type: 'cue', id: 'legend.try', actor: 1, x: 1, z: 1, value: 0 }); run(1 / 60);
  assert.equal(fx.stats().puffs, 12);
});

test('настройки: качество и «меньше движения» редеют частицы, «меньше вспышек» гасит лампы', () => {
  const count = (o: FxOptions): number => { const { fx, run } = stage(o); for (let i = 0; i < 20; i++) fx.play('flash.plain', 0, 0, { r: 5 }); run(1 / 60); return fx.stats().puffs; };
  const full = count({}), low = count({ quality: 'low' }), still = count({ lessMotion: true });
  assert.ok(low < full * (DENSITY.low + 0.1) && still < full * 0.75, `${full} ${low} ${still}`);
  const lamp = (o: FxOptions): number => { const { fx, run } = stage(o); fx.play('flash.plain', 0, 0, { r: 5 }); run(3 / 60); return fx.lamps[0].power; };
  assert.ok(lamp({ lessFlashes: true }) < lamp({}) * 0.4);
});

test('новый мир начинается с чистого экрана', () => {
  const { fx } = stage();
  fx.play('flash.heat', 0, 0, { r: 5 });
  const next = quiet().w;
  next.props.length = 0;
  fx.frame(next, 1, 1 / 60, eye);
  assert.deepEqual([fx.stats().puffs, fx.stats().marks, fx.lamps.length], [0, 0, 0]);
});

test('настоящий бой: минута без ошибок, мир эффекты не меняют', () => {
  const a = stage({}, 5), b = longFight(5), i1 = emptyInput(), i2 = emptyInput();
  for (let n = 0; n < 3600; n++) { a.s.step(fightInput(a.s, i1)); b.step(fightInput(b, i2)); a.fx.frame(a.s.w, (n % 3) / 2, 1 / 60, eye); }
  assert.equal(a.s.save(), b.save());
  for (const l of Object.values(a.fx.engine.layers)) assert.ok(l.data.every(Number.isFinite));
});

test('бюджет: 5000 частиц и 12 зон, вызовов не больше семи, скрипт в пределах', () => {
  const { fx, s, layers, run } = stage();
  assert.equal(layers.length, 7);
  for (let i = 0; i < 12; i++) s.addZone({ def: i % 3 ? 'warn' : 'fire', owner: 0, team: 'foe', x: i, z: i % 4, shape: { r: 2 }, hitAt: i % 3 ? 99 : 0, until: 99, every: 99 });
  for (let i = 0; i < 40; i++) { const a = s.ai.spawn('dummy', (i % 8) - 4, 2 + i / 8); a.statuses.push({ id: 'fire', stacks: 1, until: 99, power: 0, source: 0, nextTick: 99, scripted: false }); }
  const feed = (): void => { for (let i = 0; i < 6; i++) fx.play('kill.heavy', i, 0); };
  for (let i = 0; i < 60; i++) { feed(); fx.frame(s.w, 1, 1 / 60, eye); }
  assert.equal(fx.stats().puffs >= MAX_PUFFS * 0.9, true, String(fx.stats().puffs));
  const times: number[] = [];
  for (let i = 0; i < 400; i++) { const t = performance.now(); feed(); fx.frame(s.w, 1, 1 / 60, eye); times.push(performance.now() - t); }
  times.sort((x, y) => x - y);
  console.log(`      кадр эффектов: медиана ${times[200].toFixed(3)} мс, частиц ${fx.stats().puffs}, вызовов ${fx.stats().calls}`);
  assert.ok(fx.stats().calls <= 7);
  // Быстрая четверть: чужая нагрузка на машину в неё не попадает.
  assert.ok(times[100] < 0.6, `${times[100]} мс`);
  run(1);
});
