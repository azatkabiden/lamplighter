import assert from 'node:assert/strict';
import { test } from 'node:test';
import { blankZone } from '../../core/make.ts';
import * as THREE from 'three';
import { FOREVER, type Ground } from '../../core/types.ts';
import { attachWorld, flashAt, type Sky, type WorldState } from './index.ts';
import { DETAIL, makeTiles, ORDER, scatter } from './layers.ts';
import { PLACES, type Place } from './moods.ts';
import { levelY, makeShores } from './shores.ts';
import { baseWarm, BLEND, CHANNELS, EDGE, makeAir, OMEN, waveAt, waveRadius, weatherAt, windAt } from './weather.ts';

const ground = (kind: Ground['kind'], x: number, z: number, hw: number, hd: number, o: Partial<Ground> = {}): Ground => ({ kind, x, z, hw, hd, face: 0, level: 0, ...o });
const places = Object.entries(PLACES) as [Place, (typeof PLACES)[Place]][];

test('у каждого места есть холодная и тёплая погода, силы в пределах 0…1, погода держится дольше перехода', () => {
  assert.deepEqual(Object.keys(PLACES).sort(), ['abyss', 'camp', 'city', 'forest', 'mines', 'pass', 'swamp']);
  for (const [name, p] of places) for (const plan of [p.plan.cold, p.plan.warm]) {
    assert.ok(plan.length > 0, name);
    for (const [title, seconds, air] of plan) {
      assert.ok(title && seconds > BLEND * 2, `${name}: ${title}`);
      for (const v of Object.values(air)) assert.ok(v >= 0 && v <= 1, `${name}: ${title}`);
    }
  }
  for (const [name, p] of places) for (const m of [p.mood.cold, p.mood.warm]) assert.equal(m.soil.length + m.glow.length, 16, `${name}: рендер ждёт по 8 цветов`);
});

test('погода плавная: за кадр ничего не скачет, и одно время всегда даёт одну погоду', () => {
  const a = makeAir(), b = makeAir();
  for (const [name, p] of places) for (const warm of [0, 0.5, 1]) for (let t = 0; t < 400; t += 0.25) {
    weatherAt(p.plan, t, warm, '', a);
    weatherAt(p.plan, t + 1 / 60, warm, '', b);
    for (const c of CHANNELS) assert.ok(Math.abs(a[c] - b[c]) < 0.01, `${name} ${c} на ${t} с`);
  }
  assert.deepEqual(weatherAt(PLACES.city.plan, 33, 0, '', makeAir()), weatherAt(PLACES.city.plan, 33, 0, '', makeAir()));
});

test('env.weather держит названную погоду, незнакомое имя не ломает круг', () => {
  const air = makeAir();
  for (const t of [0, 50, 95, 130]) assert.equal(weatherAt(PLACES.pass.plan, t, 0, 'метель', air).snow, 1);
  assert.deepEqual({ ...weatherAt(PLACES.pass.plan, 20, 0, 'жара', air) }, weatherAt(PLACES.pass.plan, 20, 0, '', makeAir()));
});

test('порыв: предупреждает заранее, растёт до полной силы, затихает к концу и действует только внутри зоны', () => {
  const zone = Object.assign(blankZone(), { def: 'wind', x: 0, z: 0, from: 10, until: 13, windX: 2, shape: { ...blankZone().shape, r: 20 } }), w = { x: 0, z: 0, gust: 0 };
  const at = (t: number, x = 0): number => windAt([zone], t, x, 0, w).gust;
  assert.equal(at(10 - OMEN - 0.1), 0);
  assert.ok(at(9.9) > 0.3 && at(9.9) < 0.4);
  assert.equal(at(11), 1);
  assert.equal(w.x, 2);
  assert.equal(at(13), 0);
  assert.equal(at(11, 30), 0);
  for (let t = 8; t < 13.5; t += 1 / 60) assert.ok(Math.abs(at(t) - at(t + 1 / 60)) < 0.12, `скачок на ${t}`);
});

test('полоса ветра идёт от точки вперёд по face', () => {
  const zone = Object.assign(blankZone(), { from: 0, until: 9, windZ: 1, face: Math.PI / 2, shape: { ...blankZone().shape, kind: 'line' as const, len: 10, w: 4 } }), w = { x: 0, z: 0, gust: 0 };
  assert.equal(windAt([zone], 5, 0, 8, w).gust, 1);
  assert.equal(windAt([zone], 5, 0, -8, w).gust, 0);
  assert.equal(windAt([zone], 5, 8, 5, w).gust, 0);
});

test('волна тепла: у маяка раньше, вдали позже, в конце тепло везде', () => {
  const reach = 50;
  assert.equal(waveAt(0, reach, 0), 0);
  assert.equal(waveAt(1, reach, 200), 1);
  assert.ok(waveAt(0.4, reach, 2) > waveAt(0.4, reach, 20));
  assert.ok(waveRadius(1, reach) - EDGE >= reach);
  for (const d of [0, 10, 30, 50]) for (let w = 0; w < 1; w += 0.01) assert.ok(waveAt(w + 0.01, reach, d) >= waveAt(w, reach, d));
  assert.deepEqual([baseWarm(0), baseWarm(1)], [0, 1]);
});

test('вода: дно под водой, суша сухая, остров поверх воды сухой, лёд держит', () => {
  const s = makeShores({ grounds: [ground('deep', 0, 0, 8, 5), ground('floor', 0, 0, 2, 2, { level: FOREVER }), ground('ice', 30, 0, 5, 5), ground('shallow', 0, 20, 5, 4)] });
  assert.ok(s.depth(6, 0, 0) > 0.8);
  assert.ok(s.depth(0, 20, 0) > 0.1 && s.depth(0, 20, 0) < 0.25);
  assert.equal(s.bed(15, 0), 0);
  assert.equal(s.depth(15, 0, 0), 0);
  assert.ok(Math.abs(s.bed(0, 0)) < 0.01);
  assert.equal(s.depth(30, 0, 0), 0);
  assert.deepEqual(s.flow, [1, 0]);
});

test('подъём воды: пол затапливается с того уровня, что и в sim, и высыхает обратно', () => {
  const s = makeShores({ grounds: [ground('floor', 0, 0, 5, 5, { level: 1 })] });
  assert.equal(s.depth(0, 0, 0.9), 0);
  assert.ok(s.depth(0, 0, 1.5) > 0.1);
  assert.ok(s.depth(0, 0, 2.5) > s.depth(0, 0, 1.5));
  assert.ok(levelY(2) > levelY(1));
});

test('берег не дальше полуметра от прямоугольника sim, сетка целая', () => {
  const s = makeShores({ grounds: [ground('deep', 0, 0, 8, 5, { face: 0.4 })] }), { place, kind, index } = s.sheet!;
  const c = Math.cos(0.4), n = Math.sin(0.4);
  for (let t = -5; t <= 5; t += 0.5) for (const side of [-1, 1]) {
    const at = (d: number): [number, number] => [t * c - side * d * n, t * n + side * d * c];
    assert.ok(s.depth(...at(4.4), 0) > 0, `вода у края ${t}`);
    assert.ok(s.depth(...at(5.6), 0) < 0.05, `суша за краем ${t}`);
  }
  assert.equal(place.length / 4, kind.length / 2);
  assert.ok(index.every((i) => i < place.length / 4) && place.every(Number.isFinite));
  assert.equal(makeShores({ grounds: [ground('floor', 0, 0, 5, 5, { level: FOREVER }), ground('pit', 9, 9, 2, 2)] }).sheet, null);
});

test('качества: ниже качество, меньше частиц и слоёв', () => {
  const keys = ['rain', 'snow', 'splash', 'leaves', 'motes', 'mist', 'mistTaps'] as const;
  for (const k of keys) assert.ok(DETAIL.high[k] >= DETAIL.medium[k] && DETAIL.medium[k] >= DETAIL.low[k], k);
});

/** Рендер понарошку: запоминает, что ему велели. */
function fake(o: { place: Place; calm?: boolean; quality?: 'low' | 'high'; grounds?: Ground[] }) {
  const log = { layers: new Map<THREE.Object3D, number>(), options: [] as unknown[], fog: [] as number[], wind: [] as number[][], warm: [] as number[] };
  const view = {
    shared: {}, look: { exposure: 1 }, setLamps() {}, setWarm: (w: number) => void log.warm.push(w), setFog: (k: number) => void log.fog.push(k), setWind: (...w: number[]) => void log.wind.push(w),
    addLayer(m: THREE.Object3D, order: number, ...rest: unknown[]) { log.layers.set(m, order); log.options.push(...rest); return () => void log.layers.delete(m); },
  } as unknown as Sky;
  const grounds = o.grounds ?? [ground('deep', 0, 0, 8, 5, { level: FOREVER })];
  const world = attachWorld(view, { map: { world: 'forest', grounds, spots: [] }, place: o.place, quality: o.quality ?? 'high', calm: o.calm });
  const state = { time: 10, env: { water: 0, sight: FOREVER, dark: false, warm: 0, weather: '' }, zones: [], props: [], actors: [], hero: { id: 1 } } as unknown as WorldState & { time: number; zones: unknown[]; env: { weather: string; warm: number } };
  return { world, log, state, run(n: number, dt = 1 / 60) { for (let i = 0; i < n; i++) { state.time += dt; world.update(state, { x: 0, z: 0 }, dt); } } };
}

test('слои: обычные, без глубины; темнота и туман под опасными зонами, осадки под числами урона', () => {
  const { log, world } = fake({ place: 'swamp' });
  assert.deepEqual(log.options, []);
  const at = (n: string): number => log.layers.get(world.meshes().find((m) => m.name === n)!)!;
  // 4 земля, 5,1 следы и зоны, 5,2 прозрачные преграды, 6 стекло, 8 искры, 9 числа
  for (const n of ['water', 'rings', 'tint', 'mist', 'gas']) assert.ok(at(n) >= 5 && at(n) < 5.1, n);
  assert.ok(at('water') < at('rings') && at('rings') < at('tint') && at('tint') < at('mist'));
  for (const n of ['leaves', 'motes', 'fall']) assert.ok(at(n) > 8 && at(n) < 9, n);
  assert.equal(new Set(Object.values(ORDER)).size, Object.keys(ORDER).length);
});

test('смена качества и закрытие: старых слоёв в рендере не остаётся', () => {
  const { log, world, run } = fake({ place: 'city' }), before = log.layers.size;
  run(2);
  const old = world.meshes();
  world.setDetail('low');
  assert.equal(log.layers.size, before);
  assert.ok(old.every((m) => !log.layers.has(m)) && world.meshes().every((m) => log.layers.has(m)));
  assert.ok(world.meshes().some((m) => m.visible), 'погода видна сразу, без ожидания кадра');
  world.dispose();
  assert.equal(log.layers.size, 0);
});

test('туман и ветер рендера: в пределах, плавно, порыв гнёт сильно, при «меньше движения» слабее', () => {
  const gust = (calm: boolean): { top: number; step: number } => {
    const f = fake({ place: 'pass', calm });
    f.state.env.weather = 'снег';
    f.run(60);
    f.state.zones = [Object.assign(blankZone(), { from: f.state.time + 1.5, until: f.state.time + 4.5, windX: 2, shape: { ...blankZone().shape, r: 50 } })];
    f.run(300);
    const s = f.log.wind.map((w) => w[2]);
    assert.ok(s.every((v) => v > 0 && v <= 4) && f.log.fog.every((v) => v >= 0.82 && v <= 1.2));
    assert.ok(f.log.wind.every(([x, z]) => Math.abs(Math.hypot(x, z) - 1) < 1e-6));
    return { top: Math.max(...s), step: Math.max(...s.slice(1).map((v, i) => Math.abs(v - s[i]))) };
  };
  const full = gust(false), calm = gust(true);
  assert.ok(full.top > 2.5 && full.step < 0.2, JSON.stringify(full));
  assert.ok(calm.top < full.top * 0.6);
});

test('пауза: с dt 0 ничего не движется', () => {
  const f = fake({ place: 'city' });
  f.run(30);
  // посреди порыва: ветер ещё догоняет свою силу
  f.state.zones = [Object.assign(blankZone(), { from: f.state.time, until: f.state.time + 3, windX: 2, shape: { ...blankZone().shape, r: 50 } })];
  f.run(25);
  const shot = (): string => JSON.stringify([f.world.values.uT, f.world.values.uDrift, f.world.values.uWind, f.world.values.uKind, f.world.values.uFlow, f.world.values.uSoaked, f.log.wind.at(-1), f.log.fog.at(-1)], (_, v: unknown) => (typeof v === 'number' ? +v.toFixed(9) : v)), was = shot();
  f.run(20, 0);
  assert.equal(shot(), was);
});

test('зарница: обычная яркая, мягкая слабая и медленная, при «меньше движения» её нет', () => {
  let top = 0, soft = 0, step = 0;
  for (let t = 0; t < 28; t += 1 / 60) { top = Math.max(top, flashAt(t, false)); soft = Math.max(soft, flashAt(t, true)); step = Math.max(step, Math.abs(flashAt(t, true) - flashAt(t + 1 / 60, true))); }
  assert.ok(top > 0.6 && soft <= 0.1 && step < 0.01, `${top} ${soft} ${step}`);
  const f = fake({ place: 'city' });
  f.state.env.weather = 'ливень';
  const peak = (c: { calm: boolean; lessFlashes: boolean }): number => { f.world.setComfort(c); f.state.time = 9; f.run(1, 0); return f.world.values.uFlash.value; };
  assert.ok(peak({ calm: false, lessFlashes: false }) > 0.6);
  assert.ok(peak({ calm: false, lessFlashes: true }) <= 0.1);
  assert.equal(peak({ calm: true, lessFlashes: false }), 0);
});

test('level FOREVER у воды это обычная поверхность, а не высота в миллиард', () => {
  const s = makeShores({ grounds: [ground('deep', 0, 0, 8, 5, { level: FOREVER }), ground('shallow', 0, 9, 8, 4)] }), place = s.sheet!.place;
  for (let i = 3; i < place.length; i += 4) assert.ok(place[i] === -50 || Math.abs(place[i]) < 1, `поверхность ${place[i]}`);
  assert.ok(s.depth(0, 0, 0) > 0.8 && s.depth(0, 0, 0) < 1.1);
});

test('подъём воды: пол уровня 0 тонет, пол FOREVER сухой всегда, ноги на льду стоят сверху', () => {
  const s = makeShores({ grounds: [ground('floor', 0, 0, 5, 5), ground('floor', 40, 0, 5, 5, { level: FOREVER }), ground('ice', 80, 0, 5, 5)] });
  assert.ok(s.depth(0, 0, 0) < 0.01);
  assert.ok(s.depth(0, 0, 0.6) > 0.1);
  assert.equal(s.depth(40, 0, 3), 0);
  assert.equal(s.bed(40, 0), 0);
  assert.ok(s.stand(80, 0) > -0.2 && s.bed(80, 0) < -0.6);
});

test('сетка воды: рисуется только ближнее, целиком и без перезаливки на каждом шаге', () => {
  const sheet = makeShores({ grounds: [ground('deep', 0, 0, 20, 200)] }).sheet!, t = makeTiles(sheet), n = t.pick(0, 0);
  assert.ok(n > 0 && n < sheet.index.length * 0.3, `${n} из ${sheet.index.length}`);
  assert.equal(t.pick(1, 1), -1);
  const drawn = new Set<string>(), all = (list: Uint32Array, k: number): string => [list[k], list[k + 1], list[k + 2]].join();
  for (let i = 0; i < n; i += 3) drawn.add(all(t.index, i));
  // всё, что видит камера: 26 м в стороны, 38 вдаль, 10 к себе
  for (let i = 0; i < sheet.index.length; i += 3) { const v = sheet.index[i] * 4, x = sheet.place[v], z = sheet.place[v + 1]; if (Math.abs(x) < 26 && z > -38 && z < 10) assert.ok(drawn.has(all(sheet.index, i)), `${x} ${z}`); }
  assert.ok(t.pick(0, 150) > 0);
});

test('капли: рисуется нужная доля пула, остальные в вершины не идут', () => {
  const a = scatter(500, 2).array;
  for (let i = 1; i < 500; i++) assert.ok(a[i * 4 + 3] > a[i * 4 - 1]);
  const f = fake({ place: 'city' }), fall = (w: string): number => { f.state.env.weather = w; f.run(1); return (f.world.meshes().find((m) => m.name === 'fall')!.geometry as THREE.InstancedBufferGeometry).instanceCount; };
  assert.ok(fall('морось') < fall('ливень') * 0.4);
  assert.ok(f.world.cost().triangles < 20000);
});
