import assert from 'node:assert/strict';
import { test } from 'node:test';
import { blankZone } from '../../core/make.ts';
import * as THREE from 'three';
import { FOREVER, type Ground } from '../../core/types.ts';
import { attachWorld, flashAt, type Sky, type WorldState } from './index.ts';
import { drowned } from '../../data/worlds/raster.ts';
import { LEVEL } from '../../data/rules.ts';
import { FADE, makeSlots } from './bright.ts';
import * as SRC from './glsl.ts';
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
function fake(o: { place: Place; calm?: boolean; quality?: 'low' | 'high'; grounds?: Ground[]; beacon?: boolean; key?: string; pieces?: { piece: string; x: number; z: number }[] }) {
  const log = { layers: new Map<THREE.Object3D, number>(), options: [] as unknown[], fog: [] as number[], wind: [] as number[][], panes: [] as number[][], warm: [] as number[], lamps: [] as { at: readonly number[]; power: number }[] };
  const view = {
    shared: {}, look: { exposure: 1 }, setLamps: (l: typeof log.lamps) => void (log.lamps = l), setWarm: (w: number) => void log.warm.push(w), setFog: (k: number) => void log.fog.push(k), setPanes: (...p: number[]) => void log.panes.push(p), setWind: (...w: number[]) => void log.wind.push(w),
    addLayer(m: THREE.Object3D, order: number, ...rest: unknown[]) { log.layers.set(m, order); log.options.push(...rest); return () => void log.layers.delete(m); },
  } as unknown as Sky;
  const grounds = o.grounds ?? [ground('deep', 0, 0, 8, 5, { level: FOREVER })];
  const world = attachWorld(view, { map: { world: 'forest', grounds, spots: o.beacon ? [{ id: 'b', kind: 'beacon', x: 0, z: 0, face: 0, tags: [] }] : [], pieces: o.pieces as never }, place: o.place, key: o.key, quality: o.quality ?? 'high', calm: o.calm });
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

test('зарница: обычная яркая, при «меньше вспышек» и «меньше движения» её нет', () => {
  let top = 0, soft = 0;
  for (let t = 0; t < 28; t += 1 / 60) { top = Math.max(top, flashAt(t, false)); soft = Math.max(soft, flashAt(t, true)); }
  assert.ok(top > 0.6 && soft === 0, `${top} ${soft}`);
  const f = fake({ place: 'city' });
  f.state.env.weather = 'ливень';
  const peak = (c: { calm: boolean; lessFlashes: boolean }): number => { f.world.setComfort(c); f.state.time = 9; f.run(1, 0); return f.world.values.uFlash.value; };
  assert.ok(peak({ calm: false, lessFlashes: false }) > 0.6);
  assert.ok(peak({ calm: false, lessFlashes: true }) === 0);
  assert.equal(peak({ calm: true, lessFlashes: false }), 0);
});

test('дорога по дну: вода уходит с неё вместе с уровнем, пруд рядом оседает, но остаётся водой', () => {
  const s = makeShores({ grounds: [ground('deep', 0, 0, 10, 7), ground('floor', 0, 0, 10, 1.5, { level: -1.9 })] });
  assert.equal(s.surface(0, 0, 0), levelY(0), 'пока не звонили, дороги не видно');
  assert.ok(s.depth(0, 0, 0) > 0.5);
  assert.ok(s.depth(0, 0, -1) > 0.05 && s.depth(0, 0, -1) < 0.35, `мелко: ${s.depth(0, 0, -1)}`);
  assert.equal(s.depth(0, 0, -2), 0, 'сухо');
  assert.ok(s.surface(0, 4.5, -3) < levelY(0) && s.depth(0, 4.5, -3) > 0.3, 'омут остался омутом');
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

// ───────────── Шейдеры как текст: то, что видеокарта вправе посчитать как угодно

const SHADERS = Object.entries(SRC).filter((e): e is [string, string] => typeof e[1] === 'string').map(([name, code]) => [name, code.slice(code.indexOf('uniform float uT,uSpan') + 1).replace(/\/\/.*/g, '')] as const);
/** Доводы вызова name(…) по порядку, со вложенными скобками. */
function calls(code: string, name: string): string[][] {
  const out: string[][] = [];
  for (const m of code.matchAll(new RegExp(`(?<![\\w])${name}\\(`, 'g'))) {
    const args = ['']; let deep = 1;
    for (let i = m.index + m[0].length; deep; i++) { const c = code[i]; if (c === '(') deep++; if (c === ')') deep--; if (!deep) break; if (c === ',' && deep === 1) args.push(''); else args[args.length - 1] += c; }
    out.push(args);
  }
  return out;
}

test('шейдеры: нет ступеней наоборот, степени от отрицательного и деления на ноль', () => {
  assert.ok(SHADERS.length >= 18, String(SHADERS.length));
  for (const [name, code] of SHADERS) {
    for (const f of ['smoothstep', 'ebb']) for (const [a, b] of calls(code, f)) if (Number.isFinite(+a) && Number.isFinite(+b)) assert.ok(+a < +b, `${name}: ${f}(${a},${b})`);
    assert.ok(!/smoothstep\(uLan\.w,/.test(code), name);
    // основание степени: заведомо не меньше нуля
    for (const [base] of calls(code, 'pow')) assert.ok(/^max\(.*,0\.\)$|^rest$/.test(base), `${name}: pow(${base})`);
    assert.equal(calls(code, 'sqrt').length + calls(code, 'log').length, 0, name);
    for (const m of code.matchAll(/atan\(/g)) assert.match(code.slice(m.index - 8, m.index), />\.01\?$/, `${name}: atan без защиты от нуля`);
  }
});

test('шейдеры: texture() только до ветвления по пикселю', () => {
  for (const [name, code] of SHADERS.filter(([n]) => n.endsWith('_FS'))) {
    const main = code.slice(code.indexOf('void main(')), first = main.search(/return;|if\((?!u[A-Z]\w*(\.\w)?>0\.\))|continue;/);
    const after = first < 0 ? '' : main.slice(first), bad = calls(after, 'texture').filter(([t]) => t === 'tNoise');
    assert.equal(bad.length, 0, `${name}: texture(${String(bad[0])})`);
  }
  // общие функции зовут из любого места, поэтому в них только готовые производные
  for (const [name, code] of SHADERS) assert.equal(calls(code.slice(0, code.indexOf('void main(')), 'texture').length, 0, name);
});

test('порыв тянет туман, не трогая масштаб и поворот накопленного сноса', () => {
  const main = SRC.MIST_FS.slice(SRC.MIST_FS.indexOf('void main')), q = /q=(.*?),w=/.exec(main)![1];
  assert.ok(!/uWay|uMist|uCenter|uHero/.test(q), q);
  assert.equal((main.match(/\bq\s*[*+\-/]?=/g) ?? []).length, 1, 'координаты узора меняют второй раз');
  for (const k of [0.034, 0.085]) { assert.ok(main.includes(`q*${String(k).slice(1)}`)); assert.ok(Math.abs(k * SRC.MIST_PERIOD - Math.round(k * SRC.MIST_PERIOD)) < 1e-9, `узор ${k} не повторяется через период`); }
});

// ───────────── Час игры

test('снос за час: числа малы, шаг за кадр ровный, на сворачивании ничего не прыгает', () => {
  const f = fake({ place: 'pass', grounds: [ground('deep', 0, 0, 8, 5)] }), V = f.world.values;
  f.state.env.weather = 'метель';
  // сколько видно: место частицы в своей коробке и место узора в своём периоде
  const [a, b, c] = [SRC.BOX.fall, SRC.BOX.leaf, SRC.BOX.mote], round = (v: number): number => v - Math.round(v);
  const seen = (): number[] => { const D = V.uDrift.value, B = V.uBreeze.value, M = V.uDust.value, S = V.uSlide.value, C = V.uCloud.value, g = Math.fround; return [
    ...[19, 32, 45].flatMap((k) => [(g(D.x) * k) / 32 / a[0], (g(D.y) * k) / 32 / a[1], (g(D.z) * k) / 32 / a[2]]), ...[22, 41].flatMap((k) => [(g(B.x) * k) / 32 / b[0], (g(B.y) * k) / 32 / b[1]]), ...[16, 48].map((k) => (g(M.x) * k) / 32 / c[0]),
    g(S.x) * 0.034, g(S.z) * 0.085, g(S.w) * 0.034, C.x, C.y, C.z, g(V.uFlow.value.w) * 0.13, g(V.uFlow.value.w) * 0.19, g(V.uFlow.value.w) * 0.085]; };
  const pace = (): number[] => { let was = seen(); const top = was.map(() => 0); for (let i = 0; i < 600; i++) { f.run(1); const now = seen(); now.forEach((v, k) => { top[k] = Math.max(top[k], Math.abs(round(v - was[k]))); }); was = now; } return top; };
  f.run(120);
  const early = pace();
  for (let i = 0; i < 3600; i++) f.run(1, 1);
  const late = pace();
  late.forEach((v, k) => assert.ok(v < early[k] * 1.1 + 2e-5, `${k}: за кадр ${early[k]} в начале, ${v} через час`));
  for (const v of [...V.uDrift.value, ...V.uBreeze.value, ...V.uDust.value, ...V.uSlide.value.toArray(), ...V.uCloud.value.toArray(), V.uFlow.value.w]) assert.ok(v >= 0 && v < 1400, `${v}`);
  // скорости частиц обязаны быть кратны 1/PACE, иначе сворачивание видно
  for (const vs of [SRC.FALL_VS, SRC.LEAF_VS, SRC.MOTE_VS]) assert.match(vs, /spread\(iRnd\.xyz,box,u\w+\*(pace\(|v\))/);
  assert.match(SRC.FALL_VS, /,v=pace\(/);
});

test('осадки падают вниз, порыв в ясную погоду не рождает дождь', () => {
  const f = fake({ place: 'city' });
  f.state.env.weather = 'ливень';
  f.run(60);
  const was = f.world.values.uDrift.value.y;
  f.run(1);
  const d = f.world.values.uDrift.value.y - was;
  assert.ok(f.world.values.uWind.value.y < 0 && (d < 0 || d > SRC.BOX.fall[1]), `${d}`);
  const calm = fake({ place: 'forest' });
  calm.state.env.weather = 'ясно';
  calm.state.zones = [Object.assign(blankZone(), { from: 0, until: 99, windX: 2, shape: { ...blankZone().shape, r: 50 } })];
  calm.run(60);
  assert.ok(!calm.world.meshes().find((m) => m.name === 'fall')!.visible);
});

// ───────────── Огни

test('места для огней: ближние, меняются только через затухание, на границе не дрожат', () => {
  const s = makeSlots(3), at = [0, 2, 4, 6, 8, 10];
  let x = 0;
  const near = (i: number): number => Math.abs(at[i] - x), power = (): number[] => at.map((_, i) => { const k = s.id.indexOf(i); return k < 0 ? 0 : s.k[k]; });
  s.step(6, near, 0, true);
  assert.deepEqual(power(), [1, 1, 1, 0, 0, 0]);
  let was = power(), jump = 0;
  for (; x < 10; x += 0.06) { s.step(6, near, 1 / 60, false); const now = power(); now.forEach((v, i) => { jump = Math.max(jump, Math.abs(v - was[i])); }); was = now; }
  assert.ok(jump <= 1 / 60 / FADE + 1e-6, `${jump}`);
  for (let i = 0; i < 120; i++) s.step(6, near, 1 / 60, false);
  assert.deepEqual(power(), [0, 0, 0, 1, 1, 1]);
  // стоим ровно посередине и переминаемся: выбор держится
  x = 5;
  for (let i = 0; i < 120; i++) s.step(6, near, 1 / 60, false);
  const held = [...s.id].sort().join();
  for (let i = 0; i < 120; i++) { x = 5 + (i % 2 ? 0.2 : -0.2); s.step(6, near, 1 / 60, false); assert.equal([...s.id].sort().join(), held); assert.ok(Math.min(...s.k) === 1, `шаг ${i}`); }
  const paused = power();
  s.step(6, near, 0, false);
  assert.deepEqual(power(), paused);
  assert.doesNotThrow(() => makeSlots(0).step(6, near, 0.1, false));
});

const crystal = (x: number, z: number) => ({ at: [x, 1, z] as [number, number, number], color: '#fff', power: 5, range: 5, cold: 1, warm: 0.7, prism: true });
test('штольни: темноту открывают одни и те же огни на любом качестве, лампы рендера не щёлкают', () => {
  const list = Array.from({ length: 12 }, (_, i) => crystal((i % 4) * 7 - 10, -Math.floor(i / 4) * 7));
  const run = (quality: 'low' | 'high'): { bright: number; lamps: number; jump: number } => {
    const f = fake({ place: 'mines', quality });
    f.world.setLamps(list);
    let jump = 0, lamps = 0;
    const powers = (): Map<string, number> => new Map(f.log.lamps.map((l) => [String(l.at), l.power / 5])), prev = { now: new Map<string, number>() };
    for (let i = 0; i < 400; i++) {
      f.state.time += 1 / 60;
      f.world.update(f.state, { x: i * 0.05 - 10, z: 0 }, 1 / 60);
      const now = powers();
      lamps = Math.max(lamps, now.size);
      if (i) for (const k of new Set([...now.keys(), ...prev.now.keys()])) jump = Math.max(jump, Math.abs((now.get(k) ?? 0) - (prev.now.get(k) ?? 0)));
      prev.now = now;
    }
    const V = f.world.values;
    return { bright: V.uBright.value.slice(0, V.uBrights.value).filter((b) => b.w === 1).length, lamps, jump };
  };
  const low = run('low'), high = run('high');
  assert.equal(low.bright, 12);
  assert.equal(high.bright, 12);
  assert.ok(low.lamps === 4 && high.lamps === 8, `${low.lamps} ${high.lamps}`);
  assert.ok(low.jump < 0.05 && high.jump < 0.05, `${low.jump} ${high.jump}`);
  // погашенная лампа темноту не открывает
  const f = fake({ place: 'mines' });
  f.world.setLamps([{ ...crystal(0, 0), cold: 0 }]);
  f.run(2);
  assert.equal(f.world.values.uBrights.value, 0);
});

test('волна тепла: лампы зажигаются от маяка наружу, общий свет не прыгает', () => {
  const f = fake({ place: 'forest', beacon: true }), lit: number[] = [], spots = [2, 12, 24].map((x) => ({ ...crystal(x, 0), cold: 0, warm: 1 })), S = f.state.env;
  f.world.setLamps(spots);
  let out = 1, inner = 1, base = 0;
  for (let w = 0; w <= 1.0001; w += 1 / 300) {
    S.warm = Math.min(1, w);
    f.run(1);
    spots.forEach((p, i) => { if (lit[i] === undefined && f.log.lamps.some((l) => l.at[0] === p.at[0] && l.power > 2.5)) lit[i] = w; });
    const V = f.world.values, warm = f.log.warm.at(-1)!;
    assert.ok(Math.abs(warm - base) < 0.03, `общий свет ${base} → ${warm} при ${w}`);
    base = warm;
    if (V.uTint.value.w) { assert.ok(Math.abs(V.uOuter.value.x - out) < 0.05 && Math.abs(V.uInner.value.x - inner) < 0.2 || w < 0.01, `слой волны при ${w}`); out = V.uOuter.value.x; inner = V.uInner.value.x; }
  }
  assert.ok(lit[0] < lit[1] && lit[1] < lit[2] && lit[2] <= 1, `зажглись при ${lit.map((v) => v?.toFixed(2)).join(', ')}`);
  assert.equal(base, 1);
});

test('окна города: до маяка горит каждое восьмое, потом волна от башни проходит кадр за полторы секунды', () => {
  const f = fake({ place: 'city', beacon: true }), last = (): number[] => f.log.panes.at(-1)!;
  f.run(1);
  assert.ok(last()[2] < 0 && last()[3] >= 0.1 && last()[3] <= 0.15, `до маяка ${last()}`);
  let r = last()[2];
  for (let t = 0; t <= 1.5; t += 1 / 60) { f.state.env.warm = t / LEVEL.warmTime; f.run(1); assert.ok(last()[2] >= r, `волна пошла назад на ${t}`); r = last()[2]; if (t > 0.6 && t < 0.7) assert.ok(r > 5 && r < 60, `на ${t} с волна в ${r} м`); }
  f.state.env.warm = 1.6 / LEVEL.warmTime; f.run(1);
  assert.ok(last()[2] > 1000, 'через 1,6 с горит всё');
  const calm = fake({ place: 'city', beacon: true, calm: true }); calm.state.env.warm = 0.2; calm.run(1);
  assert.ok(calm.log.panes.at(-1)![2] < 0 && calm.log.panes.at(-1)![3] > 0.12, 'без лишнего движения волны нет, окна теплеют на местах');
  const wood = fake({ place: 'forest', beacon: true }); wood.run(1);
  assert.equal(wood.log.panes.length, 0, 'вне города окна всегда как нарисованы');
});

test('лужа посреди площади: у ближней к герою, на других уровнях её нет', () => {
  const pieces = [{ piece: 'city.clock-square', x: 60, z: 0 }, { piece: 'city.fountain-square', x: 9, z: 4 }, { piece: 'city.arcade', x: 1, z: 0 }], at = (key: string): number[] => { const f = fake({ place: 'city', key, pieces }); f.run(1); const w = f.world.values.uWet.value; return [w.z, w.w]; };
  assert.deepEqual(at('5-2'), [9, 4]);
  assert.ok(at('5-1')[0] > 1000);
});

// ───────────── Вода и sim

test('глубина как на картинке: за берег не идёт ни при каком подъёме, и расходится с sim не дальше ломаного края', () => {
  const grounds = [ground('deep', 0, 0, 7, 5, { face: 0.3 }), ground('shallow', 8, 2, 4, 3), ground('floor', -14, 0, 4, 4), ground('floor', 1, 1, 1.6, 1.4, { level: FOREVER })], s = makeShores({ grounds });
  const box = { x0: -25, z0: -15, w: 100, d: 60 };
  for (const water of [0, 1.2, 2.5]) {
    const deep = drowned(box, grounds, water), any = drowned(box, grounds.map((g) => (g.kind === 'shallow' ? { ...g, kind: 'deep' as const } : g)), water + 1);
    let wet = 0;
    for (let j = 2; j < box.d - 2; j++) for (let i = 2; i < box.w - 2; i++) {
      const at = (m: Uint8Array): number => { let n = 0; for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) n += m[(j + a) * box.w + i + b]; return n; };
      const x = box.x0 + (i + 0.5) / 2, z = box.z0 + (j + 0.5) / 2, d = s.depth(x, z, water);
      if (at(any) === 0) assert.equal(d, 0, `суша sim ${x},${z} при ${water}: ${d}`);
      if (at(deep) === 25) { wet++; assert.ok(d > 0.1, `глубина sim ${x},${z} при ${water}: ${d}`); }
    }
    assert.ok(wet > 50);
  }
});

test('берег: прямая ломается шумом, угол скруглён', () => {
  const s = makeShores({ grounds: [ground('deep', 0, 0, 12, 8)] });
  const reach = (dx: number, dz: number, x = 0, z = 0): number => { let lo = 0, hi = 30; for (let k = 0; k < 30; k++) { const m = (lo + hi) / 2; if (s.depth(x + dx * m, z + dz * m, 0) > 0.01) lo = m; else hi = m; } return lo; };
  const side = Array.from({ length: 33 }, (_, i) => reach(0, 1, i / 2 - 8));
  assert.ok(Math.max(...side) - Math.min(...side) > 0.25 && Math.max(...side) < 8.6 && Math.min(...side) > 7.5, `${Math.min(...side)}…${Math.max(...side)}`);
  for (const [a, b] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { const cut = Math.hypot(4, 4) - reach(a * Math.SQRT1_2, b * Math.SQRT1_2, a * 8, b * 4); assert.ok(cut > 0.4 && cut < 1.1, `угол срезан на ${cut}`); }
});

test('круги: на воде появляются на её поверхности, на суше нет; мокрый след высыхает', () => {
  const f = fake({ place: 'swamp', grounds: [ground('shallow', 0, 0, 5, 5), ground('floor', 20, 0, 5, 5)] }), rings = (): number => { const g = f.world.meshes().find((m) => m.name === 'rings')!.geometry.getAttribute('iAt').array; let n = 0; for (let i = 3; i < g.length; i += 4) if (g[i] > -90) n++; return n; };
  f.run(1);
  f.world.ripple(6.5, 0, 1); f.world.ripple(20, 0, 1);
  assert.equal(rings(), 0);
  f.world.ripple(0, 0, 1);
  assert.equal(rings(), 1);
  const mesh = f.world.meshes().find((m) => m.name === 'rings')!, sent = (mesh.geometry.getAttribute('iAt') as THREE.BufferAttribute).version;
  f.run(1);
  assert.ok(mesh.visible && (mesh.geometry.getAttribute('iAt') as THREE.BufferAttribute).version > sent, 'круг не дошёл до видеокарты');
  assert.ok(Math.abs(f.world.meshes().find((m) => m.name === 'rings')!.geometry.getAttribute('iAt').array[1] - levelY(0)) < 1e-6);
  (f.state.env as { water: number }).water = 2;
  f.run(1);
  for (const x of [6.2, 7, -6.5, 14, 26.5]) f.world.ripple(x, 0, 1);
  assert.equal(rings(), 1);
  f.world.ripple(20, 0, 1);
  assert.equal(rings(), 2);
  const wet = (): number => f.world.values.uSoaked.value;
  assert.equal(wet(), levelY(2));
  (f.state.env as { water: number }).water = 0;
  f.run(1);
  assert.ok(wet() > levelY(1.9));
  f.run(40, 1);
  assert.equal(wet(), levelY(0));
});

test('места не забыли своё: тина топи, сияние перевала, радуга и газ', () => {
  assert.ok(PLACES.swamp.water.weed > 0.3 && PLACES.pass.air.aurora[1] > 0.3 && PLACES.mines.air.rainbow[1] > 0.3);
  const f = fake({ place: 'swamp' });
  (f.state as unknown as { props: unknown[] }).props = [{ id: 5, def: 'gas', x: 3, z: 3 }, { id: 6, def: 'barrel', x: 0, z: 0 }];
  f.run(1);
  const gas = f.world.meshes().find((m) => m.name === 'gas')!;
  assert.ok(gas.visible);
  assert.equal((gas.geometry as THREE.InstancedBufferGeometry).instanceCount, 1);
  assert.ok(f.world.values.uWeed.value > 0.3);
});
