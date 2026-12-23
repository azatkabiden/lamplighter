import { Worker } from 'node:worker_threads';
import type { Job, Place } from './jobs.ts';
import type { Out } from './stands.ts';
import type { Setup } from './worker.ts';

/** Очередь замеров на потоки. Каждый замер помнится: сборка, стенд и зерно считаются один раз за прогон. */
export function makeMeter(threads: number, setup: Setup, seed = 1) {
  const memo = new Map<string, Promise<Out>>(), queue: { job: Job; ok: (o: Out) => void; fail: (e: Error) => void }[] = [], idle: Worker[] = [], all: Worker[] = [];
  const busy = new Map<Worker, { ok: (o: Out) => void; fail: (e: Error) => void }>();
  let done = 0;
  const feed = (): void => {
    while (queue.length && (idle.length || all.length < threads)) {
      const w = idle.pop() ?? spawn(), next = queue.shift()!;
      busy.set(w, next);
      w.postMessage(next.job);
    }
  };
  function spawn(): Worker {
    const w = new Worker(new URL('./worker.ts', import.meta.url), { workerData: setup });
    all.push(w);
    w.on('message', ([out, why]: [Out | null, string?]) => { const it = busy.get(w)!; busy.delete(w); idle.push(w); done++; if (out) it.ok(out); else it.fail(new Error(why)); feed(); });
    w.on('error', (e: Error) => { busy.get(w)?.fail(e); });
    return w;
  }
  return {
    get done(): number { return done; },
    get left(): number { return queue.length + busy.size; },
    /** n прогонов подряд. from: сдвиг зёрен, перепроверка берёт свежие. */
    runs(stand: string, build: string, n: number, place: Place = 'low', from = 0): Promise<Out[]> {
      const list = Array.from({ length: n }, (_, i) => {
        const job: Job = { stand, build, seed: seed * 100_000 + from + i, place }, key = `${stand}|${build}|${job.seed}|${place}`;
        let p = memo.get(key);
        if (!p) { p = new Promise<Out>((ok, fail) => { queue.push({ job, ok, fail }); }); memo.set(key, p); }
        return p;
      });
      feed();
      return Promise.all(list);
    },
    async close(): Promise<void> { await Promise.all(all.map((w) => w.terminate())); },
  };
}
export type Meter = ReturnType<typeof makeMeter>;
