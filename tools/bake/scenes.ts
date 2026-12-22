// Какие движения и переходы проверяются: каждое само по себе, на ходу, подряд и с перебивкой.
import { heroTiming } from './timing.ts';
import type { Scene, Step } from './check-grip.ts';

const act = (id: string, o: Partial<Step> = {}): Step => ({ act: id, ...heroTiming(id), ...o }), rest = (time: number, o: Partial<Step> = {}): Step => ({ act: null, touch: 0, total: time, ...o });
export const GAITS: Record<string, [number, number]> = { walk: [0, 1.6], run: [0, 5.2], side: [5.2, 0], back: [0, -5.2], diagonal: [-3.7, 3.7] };

/** Сцены для оружия: hits его удары, others остальные движения. */
export function scenes(hits: readonly string[], others: readonly string[] = ['dodge', 'flash', 'hurt', 'down', 'death']): Scene[] {
  const out: Scene[] = [{ name: 'покой и поворот', steps: [rest(1), rest(1, { turn: 3 }), rest(0.5)] }];
  for (const [g, [vx, vz]] of Object.entries(GAITS)) out.push({ name: g, steps: [rest(1.3, { vx, vz }), rest(0.6)] });
  for (const id of [...hits, ...others]) out.push({ name: id, steps: [act(id), rest(0.5)] });
  out.push({ name: 'серия', steps: [...hits.map((h) => act(h)), rest(0.5)] });
  for (const id of hits) {
    out.push({ name: `${id} на ходу`, steps: [rest(0.4, { vz: 5.2 }), act(id, { vz: 2.1 }), rest(0.4, { vz: 5.2 })] }, { name: `${id} боком`, steps: [act(id, { vx: 2.1 }), rest(0.3)] });
    const { touch, total } = heroTiming(id);
    out.push({ name: `${id} и перекат`, steps: [act(id, { until: touch * 0.6 }), act('dodge', { vz: 10.5 }), rest(0.4)] }, { name: `${id}, касание и сбит`, steps: [act(id, { until: (touch + total) / 2 }), act('down'), rest(0.3)] });
  }
  return out;
}
