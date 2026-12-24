// Какие движения и переходы проверяются: каждое само по себе, на ходу, подряд, с перебивкой, при 30, 60 и 120 кадрах в секунду.
import { HERO } from '../../src/data/rules.ts';
import { GESTURES } from '../../src/view/hero/gestures.ts';
import { heroTiming } from './timing.ts';
import type { Scene, Step } from './check-grip.ts';

const act = (id: string, o: Partial<Step> = {}): Step => ({ act: id, ...heroTiming(id), ...o }), rest = (time: number, o: Partial<Step> = {}): Step => ({ act: null, touch: 0, total: time, ...o });
const RUN = HERO.run, SLOW = RUN * HERO.attackWalk, D = Math.SQRT1_2;
/** Куда идёт герой относительно взгляда: [vx, vz] в долях скорости. */
export const WAYS: Record<string, [number, number]> = { вперёд: [0, 1], назад: [0, -1], влево: [1, 0], вправо: [-1, 0], 'вперёд вправо': [-D, D], 'назад влево': [D, -D] };
export const FPS = [30, 60, 120] as const;
const ROLL = HERO.dodge.distance / HERO.dodge.time;

/** Сцены для оружия: hits его удары. full: полный набор, иначе твёрдая выборка из него для обычного теста. */
export function scenes(hits: readonly string[], full = false): Scene[] {
  const out: Scene[] = [], add = (name: string, steps: (dt: number) => Step[], every = 1): void => {
    // в выборке каждая сцена идёт при одной частоте, частоты чередуются
    const n = out.length;
    if (full) for (const fps of FPS) out.push({ name: `${name}, ${fps} к/с`, fps, steps: steps(1 / fps) });
    else if (every <= 1 || n % every === 0) { const fps = FPS[n % 3]; out.push({ name: `${name}, ${fps} к/с`, fps, steps: steps(1 / fps) }); }
  };
  add('покой и поворот', () => [rest(1), rest(1, { turn: 3 }), rest(0.4), rest(0.6, { turn: -6 }), rest(0.3)]);
  for (const [g, [x, z]] of Object.entries(WAYS)) add(`бег ${g}`, () => [rest(1.3, { vx: x * RUN, vz: z * RUN }), rest(0.5)]);
  add('шаг вперёд', () => [rest(1.6, { vz: 1.6 }), rest(0.4)]);
  add('шаг назад и вбок', () => [rest(1, { vz: -SLOW }), rest(1, { vx: SLOW })]);
  add('повороты и смена бега', () => [rest(0.4, { vz: RUN }), rest(0.35, { vx: RUN, turn: 5 }), rest(0.35, { vz: -RUN, turn: -5 }), rest(0.35, { vx: -RUN, turn: 7 }), rest(0.3, { vz: RUN, turn: -7 }), rest(0.4)]);
  add('разворот на бегу', () => [rest(0.5, { vz: RUN, turn: 3 }), rest(0.5, { vx: RUN, vz: 0, turn: 10 }), rest(0.3)]);
  // взгляд ведёт за целью, бег не меняется: лицом, боком, спиной и обратно, в обе стороны
  for (const [v, w] of [[RUN, 2], [RUN, -2], [RUN, 4.5], [SLOW, -3], [1.6, 2.5]] as const) add(`взгляд по кругу ${w} рад/с на ходу ${v.toFixed(1)}`, () => [rest(0.3, { vz: v }), rest((Math.PI * 2) / Math.abs(w) + 0.2, { vz: v, turn: w })]);
  add('взгляд дрожит у границы бега спиной', () => [rest(0.9, { vz: RUN, turn: 2.2 }), ...Array.from({ length: 16 }, (_, k) => rest(0.1, { vz: RUN, turn: k % 2 ? 5 : -5 }))]);
  add('бег туда и обратно', () => [rest(0.5, { vx: RUN }), rest(0.5, { vx: -RUN }), rest(0.4, { vz: -RUN }), rest(0.5, { vz: RUN }), rest(0.4, { vx: -D * RUN, vz: -D * RUN }), rest(0.3)]);
  for (const id of hits) add(id, () => [act(id), rest(0.8)]);
  for (const id of ['hurt', 'down', 'death']) add(id, () => [act(id), rest(0.4)]);
  add('серия', () => [...hits.map((h) => act(h)), rest(0.9)]);
  add('серия ×1,5', () => [...hits.map((h) => act(h, heroTiming(h, 1.5))), rest(0.4)]);
  add('вспышка в покое', () => [act('flash'), rest(0.3)]);
  for (const [g, [x, z]] of Object.entries(WAYS)) {
    const v = { vx: x * RUN, vz: z * RUN }, slow = { vx: x * SLOW, vz: z * SLOW };
    add(`вспышка на бегу ${g}`, () => [rest(0.3, v), act('flash', v), rest(0.3, v)]);
    add(`перекат ${g}`, () => [rest(0.2, v), act('dodge', { vx: x * ROLL, vz: z * ROLL, dash: undefined }), rest(0.3, v)]);
    hits.forEach((id, k) => { if (full || k === Object.keys(WAYS).indexOf(g) % hits.length) add(`${id} на ходу ${g}`, () => [rest(0.25, v), act(id, slow), rest(0.3, v)]); });
  }
  for (const id of hits) {
    const { touch, total } = heroTiming(id);
    // перекат из каждого кадра удара; в выборке каждый седьмой, со сдвигом у каждого удара
    for (const fps of FPS) for (let k = 1; k <= Math.floor(total * fps); k++) if (full || (k * 60) / fps % 21 === (hits.indexOf(id) * 7 + fps / 30) % 21) out.push({ name: `перекат из ${id}, кадр ${k}, ${fps} к/с`, fps, steps: [act(id, { until: k / fps }), act('dodge', { vz: ROLL }), rest(0.35)] });
    for (const [what, at] of [['на замахе', touch * 0.5], ['в касание', touch], ['после', (touch + total) / 2]] as const) {
      add(`гибель из ${id} ${what}`, () => [act(id, { until: at }), act('death'), rest(0.9)]);
      add(`падение из ${id} ${what}`, () => [act(id, { until: at }), act('down'), rest(0.3)]);
      add(`вспышка из ${id} ${what}`, () => [act(id, { until: at }), act('flash'), rest(0.9)]);
      if (full) for (const next of hits) add(`${next} из ${id} ${what}`, () => [act(id, { until: at }), act(next), rest(0.9)]);
    }
  }
  return out;
}

/** Сцены T24: жесты сами по себе, на бегу и поверх ударов, удары по герою с разных сторон, падения, вставание, отдых, выстрел и переходы между всем этим. full: все частоты и каждый кадр начала. */
export function gestureScenes(hits: readonly string[], full = false): Scene[] {
  const out: Scene[] = [], add = (name: string, steps: () => Step[]): void => { for (const fps of full ? FPS : [FPS[out.length % 3]]) out.push({ name: `${name}, ${fps} к/с`, fps, steps: steps() }); };
  const ids = Object.keys(GESTURES), length = (id: string): number => heroTiming(id).total, over = (id: string, o: Partial<Step> = {}): Step => rest(length(id) + 0.05, { over: id, ...o });
  const ways = Object.entries(WAYS).map(([g, [x, z]]) => [g, { vx: x * RUN, vz: z * RUN }] as const), SIDES = [['спереди', 0, -1], ['в спину', 0, 1], ['слева', -1, 0], ['справа', 1, 0], ['наискось', D, -D]] as const;
  for (const id of ids) {
    add(id, () => [over(id), rest(0.8)]);
    for (const [g, v] of ways) add(`${id} на бегу ${g}`, () => [rest(0.3, v), over(id, v), rest(0.4, v)]);
    add(`${id} и остановка на полпути`, () => [rest(0.3, ways[0][1]), rest(0.2, { ...ways[0][1], over: id }), rest(1.2)]);
    add(`${id} и бег с полпути`, () => [rest(0.2, { over: id }), rest(1.2, ways[0][1])]);
    // прерывается всем, что занимает руку, и ударом, который её не занимает
    for (const by of ['dodge', 'down', 'death', ...hits]) for (const cut of full ? [0.1, 0.2, 0.35, 0.5] : [[0.12, 0.3, 0.45][out.length % 3]]) add(`${by} из ${id} на ${cut} с`, () => [rest(cut, { over: id }), act(by, by === 'dodge' ? { vz: ROLL } : {}), rest(0.8)]);
    for (const hit of hits) for (const at of full ? [0.1, 0.3, 0.6] : [0.2]) add(`${id} поверх ${hit} на ${at} с`, () => [act(hit, { over: id, at }), rest(0.9)]);
    for (const at of full ? [0.05, 0.15, 0.3] : [0.15]) add(`${id} поверх переката на ${at} с`, () => [act('dodge', { vz: ROLL, over: id, at }), rest(0.9)]);
    for (const next of ids) if (next !== id && (full || (ids.indexOf(next) + ids.indexOf(id)) % 4 === 0)) add(`${next} из ${id}`, () => [rest(0.3, { over: id }), over(next), rest(0.6)]);
  }
  for (const [g, x, z] of SIDES) for (const power of [0.2, 1]) {
    add(`удар ${g}, сила ${power}`, () => [rest(0.8, { hurt: [x, z, power] })]);
    add(`удар ${g} на бегу, сила ${power}`, () => [rest(0.3, ways[0][1]), rest(0.6, { ...ways[0][1], hurt: [x, z, power] })]);
    add(`удар ${g} под молотом, сила ${power}`, () => [act(hits[0] ?? 'shoot', { until: 0.25 }), act(hits[1] ?? 'shoot', { hurt: [x, z, power] }), rest(0.4)]);
  }
  add('удар за ударом', () => [...Array.from({ length: 5 }, (_, k) => rest(0.12, { hurt: [k % 2 ? 1 : -1, -0.5, 1] })), rest(0.6)]);
  add('удар под зелье', () => [rest(0.3, { over: 'potion' }), rest(1.2, { hurt: [0, -1, 1] })]);
  for (const [g, dash] of [['назад', Math.PI], ['вперёд', 0], ['влево', Math.PI / 2 + 0.1], ['вправо', -Math.PI / 2 + 0.1]] as const) {
    add(`падение ${g}`, () => [act('down', { dash }), rest(0.5)]);
    add(`падение ${g} с бега`, () => [rest(0.3, ways[0][1]), act('down', { dash }), rest(0.4, ways[0][1])]);
  }
  add('гибель и вставание', () => [act('death'), rest(0.01), act('death', { until: 0.01 }), act('rise'), rest(0.5)].filter((_, k) => k === 0 || k > 2));
  add('вставание оборвано бегом', () => [act('death'), act('rise', { until: 0.3 }), rest(0.6, ways[0][1])]);
  add('отдых у костра', () => [act('rest', { until: 2.5 }), rest(0.6)]);
  add('отдых оборван бегом', () => [act('rest', { until: 1.2 }), rest(0.6, ways[0][1])]);
  add('отдых оборван перекатом', () => [act('rest', { until: 1.2 }), act('dodge', { vz: ROLL }), rest(0.5)]);
  for (const [g, v] of [['стоя', {}], ...ways] as const) add(`три выстрела ${g}`, () => [act('shoot', { ...v, until: 0.2 }), act('shoot', { ...v, until: 0.2 }), act('shoot', v), rest(0.4, v)]);
  add('выстрел и зелье', () => [act('shoot', { over: 'potion', at: 0.1 }), rest(1.2)]);
  add('долгий покой', () => [rest(14)]);
  return out;
}

/** Переходы: из каждого кадра каждого движения в другое. Все пары, у каждой каждый пятый кадр со сдвигом, поэтому любой кадр кем-нибудь да прерван. every: 1 все кадры всех пар. */
export function pairScenes(hits: readonly string[], every = 5): Scene[] {
  const out: Scene[] = [], moves = [...hits, 'dodge', 'down', 'death', 'rise', 'rest', 'shoot'], gestures = Object.keys(GESTURES).filter((g) => g !== 'look'), all = [...moves, ...gestures, 'бег'], run = { vz: RUN };
  // конец сцены это бег или стойка: отсюда рука забирает фонарь
  const play = (id: string, until?: number): Step => { const n = Math.min(until ?? 9, id === 'rest' ? 1.2 : id === 'бег' ? 0.5 : heroTiming(id).total); return id === 'бег' ? rest(n, run) : GESTURES[id] ? rest(n, { over: id }) : act(id, { until: n, ...(id === 'dodge' ? { vz: ROLL } : {}) }); };
  all.forEach((a, i) => all.forEach((b, j) => {
    // чего в мире не бывает: встают только после гибели, лёжа и мёртвым не бьют, удар обрывают лишь перекат, падение и гибель (жест идёт поверх него), а перекат обрывают лишь гибель и, когда неуязвимость кончилась, падение
    if ((a === 'death') !== (b === 'rise')) return;
    const fps = FPS[(i + j) % 3], total = Math.min(1, play(a).until ?? play(a).total), whole = (a === 'down' && b !== 'death') || (a === 'dodge' && b !== 'down' && b !== 'death') || a === 'death' || (hits.includes(a) && !['dodge', 'down', 'death'].includes(b));
    for (let k = whole ? Math.floor(total * 60) - 1 : a === 'dodge' && b === 'down' ? Math.ceil(HERO.dodge.safe * 60) : 1 + ((i * 3 + j * 7) % every); k < total * 60; k += every) out.push({ name: `${b} из ${a} на ${(k / 60).toFixed(3)} с, ${fps} к/с`, fps, steps: [...(a === 'rise' ? [play('death')] : []), play(a, Math.max(1, Math.round((k / 60) * fps)) / fps), play(b), rest(0.25, j % 2 ? run : {})] });
  }));
  return out;
}
