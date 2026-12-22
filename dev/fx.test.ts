// Эффекты на настоящем бою: слою view нельзя запускать sim, поэтому эта проверка живёт рядом со страницей просмотра.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import type { GameEvent } from '../src/core/events.ts';
import { emptyInput, fightInput, longFight, quiet } from '../src/sim/examples/fight.ts';
import type { View } from '../src/view/render/index.ts';
import { MAX_PUFFS } from '../src/view/fx/engine.ts';
import { BOOKS, createFx, DENSITY, type FxOptions } from '../src/view/fx/index.ts';
import { INK } from '../src/view/fx/inks.ts';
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

test('сорванный замах гаснет без удара, доведённый вспыхивает', () => {
  const at = (early: boolean): number => {
    const { fx, s, run } = stage(), z = s.addZone({ ...warn, hitAt: s.w.time + 0.5, until: 99 });
    run(early ? 0.3 : 0.49);
    z.dead = true;
    fx.frame(s.w, 1, 1 / 60, eye); run(1 / 60);
    return fx.stats().puffs;
  };
  assert.equal(at(true), 0);
  assert.ok(at(false) > 5);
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

test('числа: частые удары складываются, крит отдельно и крупнее, толпа одной суммой, выключаются', () => {
  const { fx, run } = stage();
  for (let i = 0; i < 3; i++) { fx.on(ev({ type: 'hit', target: 50 })); run(0.1); }
  assert.deepEqual(fx.numbers.shown().map((n) => n.value), [30]);
  fx.on(ev({ type: 'hit', target: 50, amount: 90, crit: true })); run(1 / 60);
  assert.deepEqual(fx.numbers.shown().map((n) => [n.value, n.big]).sort(), [[30, false], [90, true]]);
  run(2);
  assert.equal(fx.numbers.shown().length, 0);
  for (let i = 0; i < 7; i++) fx.on(ev({ type: 'hit', target: 60 + i }));
  run(1 / 60);
  assert.deepEqual(fx.numbers.shown().map((n) => n.value), [70]);
  run(2); fx.set({ numbers: false });
  fx.on(ev({ type: 'hit', target: 50 })); run(1 / 60);
  assert.equal(fx.numbers.shown().length, 0);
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
