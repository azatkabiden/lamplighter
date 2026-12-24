import { variant } from '../../audio/core/mixer.ts';
import { catalog } from '../../audio/sfx/catalog.ts';
import { pitches, rate } from '../../audio/sfx/synth.ts';
import type { Voice, Wish } from './voices.worker.ts';

/**
 * Звуки игры. Все варианты каталога весят 140 МБ, а один считается до 40 мс.
 * Поэтому их считает Worker: сразу по одному варианту на звук, остальные три, когда звук впервые прозвучал.
 */
export function makeVoices(c: AudioContext): { buffers: Map<string, AudioBuffer[]>; played: (id: string) => void } {
  const buffers = new Map<string, AudioBuffer[]>(), full = new Set<string>(), waiting = new Map<string, Wish>();
  let worker: Worker | null = null;
  const put = (id: string, b: AudioBuffer): void => { const l = buffers.get(id); if (l) l.push(b); else buffers.set(id, [b]); };
  const wish = (id: string, index: number): void => { const w = { id, index }; waiting.set(`${id}|${index}`, w); worker?.postMessage(w); };
  /** Worker не запустился: считаем сами, понемногу за кадр. */
  let busy = false;
  async function alone(): Promise<void> {
    if (busy) return;
    busy = true;
    let from = performance.now();
    for (const [key, { id, index }] of waiting) {
      waiting.delete(key);
      put(id, variant(c, catalog.get(id)!, index));
      if (performance.now() - from > 5) { await new Promise((ok) => setTimeout(ok)); from = performance.now(); }
    }
    busy = false;
  }
  try {
    worker = new Worker(new URL('./voices.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data: { id, index, data } }: MessageEvent<Voice>) => {
      if (!waiting.delete(`${id}|${index}`)) return;
      const b = c.createBuffer(1, data.length, rate);
      b.copyToChannel(data, 0);
      put(id, b);
    };
    worker.onerror = () => { worker = null; void alone(); };
  } catch { worker = null; }
  for (const id of catalog.keys()) wish(id, 0);
  if (!worker) void alone();
  return {
    buffers,
    played(id) {
      if (full.has(id)) return;
      full.add(id);
      for (let i = 1; i < pitches.length; i++) wish(id, i);
      if (!worker) void alone();
    },
  };
}
