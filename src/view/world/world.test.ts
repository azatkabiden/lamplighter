import assert from 'node:assert/strict';
import { test } from 'node:test';
import { blankZone } from '../../core/make.ts';
import type { Ground } from '../../core/types.ts';
import { DETAIL } from './layers.ts';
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
  const s = makeShores({ grounds: [ground('deep', 0, 0, 8, 5), ground('floor', 0, 0, 2, 2), ground('ice', 30, 0, 5, 5), ground('shallow', 0, 20, 5, 4)] });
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
  assert.equal(makeShores({ grounds: [ground('floor', 0, 0, 5, 5), ground('pit', 9, 9, 2, 2)] }).sheet, null);
});

test('качества: ниже качество, меньше частиц и слоёв', () => {
  const keys = ['rain', 'snow', 'splash', 'leaves', 'motes', 'mist', 'mistTaps'] as const;
  for (const k of keys) assert.ok(DETAIL.high[k] >= DETAIL.medium[k] && DETAIL.medium[k] >= DETAIL.low[k], k);
});
