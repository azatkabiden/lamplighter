import { toHostError } from '../host.ts';
import type { Host } from '../host.ts';
import type { Answer, Ask } from './send.worker.ts';

export type Send = (key: string, text: string) => Promise<void>;

/**
 * Обычная запись. У serve.py тело уходит через fetch, а он копирует его на главном потоке дольше 2 мс, поэтому зовётся в Worker.
 * У оболочки Mac это postMessage, он и так дешёвый. Последнюю запись при закрытии Worker не успеет: она идёт мимо, с keepalive.
 */
export function makeSend(host: Host): Send {
  const waiting = new Map<number, { ok: () => void; no: (e: Error) => void }>();
  let worker: Worker | null = null, id = 0;
  const direct: Send = (key, text) => host.save(key, text);
  const start = async (): Promise<void> => {
    if (typeof Worker === 'undefined' || (await host.info()).kind !== 'serve') return;
    const w = new Worker(new URL('./send.worker.ts', import.meta.url), { type: 'module' });
    w.onmessage = (e: MessageEvent<Answer>) => {
      const it = waiting.get(e.data.id);
      waiting.delete(e.data.id);
      if (e.data.code) it?.no(toHostError(e.data.code)); else it?.ok();
    };
    // Не запустился: дальше пишем с главного потока, а начатое повторит расписание.
    w.onerror = () => { worker = null; for (const it of waiting.values()) it.no(toHostError('io')); waiting.clear(); };
    worker = w;
  };
  void start().catch(() => {});
  return (key, text) => {
    const w = worker;
    if (!w) return direct(key, text);
    return new Promise((ok, no) => { waiting.set(++id, { ok, no }); w.postMessage({ id, key, text } satisfies Ask); });
  };
}
