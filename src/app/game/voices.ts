import { variant } from '../../audio/core/mixer.ts';
import { catalog, spanOf } from '../../audio/sfx/catalog.ts';
import { pitches, rate } from '../../audio/sfx/synth.ts';
import type { Order, Voice, Wish } from './voices.worker.ts';

/**
 * Звуки игры. Все варианты каталога весят 140 МБ, а один считается до 40 мс.
 * Поэтому их считает Worker: сразу по одному варианту на звук, остальные три, когда звук впервые прозвучал в этом месте.
 * Отсчёты ходят в двух постоянных массивах: свой массив на каждый звук оставлял странице 150 МБ неотданной памяти.
 */
export function makeVoices(c: AudioContext): { buffers: Map<string, AudioBuffer[]>; played: (id: string) => void; /** Новое место: лишние варианты прежнего больше не нужны. */ trim: () => void } {
  const buffers = new Map<string, AudioBuffer[]>(), full = new Set<string>(), waiting = new Map<string, Wish>();
  let worker: Worker | null = null;
  const put = (id: string, b: AudioBuffer): void => { const l = buffers.get(id); if (l) l.push(b); else buffers.set(id, [b]); };
  const longest = Math.max(...[...catalog.values()].map((s) => s.patch.size));
  const queue: Wish[] = [], rooms = [0, 1].map(() => new Float32Array(longest));
  const send = (): void => { while (worker && queue.length && rooms.length) { const room = rooms.pop()!; worker.postMessage({ ...queue.shift()!, room } satisfies Order, [room.buffer]); } };
  const wish = (id: string, index: number): void => { const w = { id, index }; waiting.set(`${id}|${index}`, w); queue.push(w); };
  /** Worker не запустился: считаем сами, понемногу за кадр. */
  let busy = false;
  async function alone(): Promise<void> {
    if (busy) return;
    busy = true;
    let from = performance.now();
    for (const [key, { id, index }] of waiting) {
      waiting.delete(key);
      put(id, variant(c, catalog.get(id)!, index, spanOf(id, catalog.get(id)!)));
      if (performance.now() - from > 5) { await new Promise((ok) => setTimeout(ok)); from = performance.now(); }
    }
    busy = false;
  }
  try {
    worker = new Worker(new URL('./voices.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data: { id, index, room, size } }: MessageEvent<Voice>) => {
      if (waiting.delete(`${id}|${index}`)) {
        const b = c.createBuffer(1, size, rate);
        b.copyToChannel(room.subarray(0, size), 0);
        put(id, b);
      }
      rooms.push(room);
      send();
    };
    worker.onerror = () => { worker = null; void alone(); };
  } catch { worker = null; }
  for (const id of catalog.keys()) wish(id, 0);
  if (worker) send(); else void alone();
  return {
    buffers,
    played(id) {
      if (full.has(id)) return;
      full.add(id);
      for (let i = 1; i < pitches.length; i++) wish(id, i);
      if (worker) send(); else void alone();
    },
    trim() {
      full.clear();
      for (const [key, w] of waiting) if (w.index) waiting.delete(key);
      for (let i = queue.length; i--;) if (queue[i].index) queue.splice(i, 1);
      for (const l of buffers.values()) l.length = 1;
    },
  };
}
