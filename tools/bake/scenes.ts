// Какие движения и переходы проверяются: каждое само по себе, на ходу, подряд, с перебивкой, при 30, 60 и 120 кадрах в секунду.
import { HERO } from '../../src/data/rules.ts';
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
