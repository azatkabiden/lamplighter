// Трудность мест: node tools/balance/climb.ts scene=1-1,1-2 diff=dusk bot=weak,medium times=8 [heroes=папка lead=-5 at=1 power=0 seed=1 threads=3 out=файл.jsonl] [set=путь=число …]
// heroes: герои настоящей кампании из tools/bot/campaign.ts --heroes, иначе собираются по BALANCE. scene=all все уровни, abyss спуск с этажа at, trial испытание номер at (0–2). Сводка без сторожа, поэтому быстрее tools/bot/run.ts. show=a.jsonl,b.jsonl только показать записанное.
import { appendFileSync, readFileSync } from 'node:fs';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import type { Difficulty } from '../../src/core/types.ts';
import { data } from '../../src/data/index.ts';
import type { Ascent, Climb } from './climber.ts';

if (!isMainThread) {
  // Числа меняются до загрузки sim: он собирает удары из таблиц один раз.
  const { change } = await import('./change.ts');
  (workerData as string[]).forEach(change);
  const { climb } = await import('./climber.ts');
  parentPort!.on('message', (c: Climb) => parentPort!.postMessage(climb(c)));
}

const mid = (l: number[]): number => (l.length ? [...l].sort((a, b) => a - b)[Math.floor(l.length / 2)] : NaN), pc = (n: number, all: number): string => `${Math.round((100 * n) / Math.max(1, all))}%`.padStart(4);
const most = (list: string[], n = 3): string => { const o: Record<string, number> = {}; for (const k of list) o[k] = (o[k] ?? 0) + 1; return Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => `${k} ${v}`).join(', '); };
/** Строка на место, сложность и бота: проход без гибели, с одной, с двумя, минуты победы, главный бой, кто убивал. */
export function table(all: Ascent[], by: (r: Ascent) => string): string {
  const groups = new Map<string, Ascent[]>();
  for (const r of all) { const k = by(r); groups.set(k, [...(groups.get(k) ?? []), r]); }
  return [...groups].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([k, l]) => {
    const won = l.filter((r) => r.win), big = l.flatMap((r) => r.fights.filter((f) => f.won)), name = k.padEnd(24);
    if (l[0].climb.scene === 'abyss') { const f = l.map((r) => r.floor).sort((a, b) => a - b); return `${name} n=${l.length} этаж: середина ${mid(f)}, от ${f[0]} до ${f.at(-1)}; ${mid(l.map((r) => r.seconds / 60 / Math.max(1, r.floor - r.climb.at + 1))).toFixed(1)} мин на этаж; убили ${most(l.flatMap((r) => r.killers), 5)}${l.some((r) => r.late) ? '; ВРЕМЯ ВЫШЛО' : ''}`; }
    return `${name} n=${String(l.length).padStart(3)} без гибели ${pc(won.filter((r) => !r.falls).length, l.length)}, до одной ${pc(won.filter((r) => r.falls < 2).length, l.length)}, до двух ${pc(won.length, l.length)}; ${mid(won.map((r) => r.seconds / 60)).toFixed(1)} мин; бой ${mid(big.map((f) => f.seconds)).toFixed(0)} с, до ${Math.max(0, ...big.map((f) => f.seconds)).toFixed(0)}; убили ${most(l.flatMap((r) => r.killers))}${l.some((r) => r.late) ? `; НЕ ДОШЛИ ${l.filter((r) => r.late).length}` : ''}`;
  }).join('\n');
}
const boss = (r: Ascent): boolean => !!data.levels[r.level]?.boss;
export function report(all: Ascent[]): string {
  const place = (r: Ascent): string => (r.climb.scene === 'abyss' ? `abyss с ${r.climb.at}, Сила ${r.climb.power}` : r.climb.scene === 'trial' ? `trial ${r.climb.at}` : r.climb.scene);
  const levels = all.filter((r) => data.levels[r.climb.scene]);
  return [table(all, (r) => `${r.climb.diff} ${r.climb.bot} ${place(r)}`), ...(levels.length ? ['Всего', table(levels, (r) => `${r.climb.diff} ${r.climb.bot}`), table(levels, (r) => `${r.climb.diff} ${r.climb.bot} ${boss(r) ? 'с боссом' : 'со стражем'}`)] : [])].join('\n');
}

if (isMainThread && import.meta.main) {
  const word = (k: string, or: string): string => process.argv.slice(2).find((a) => a.startsWith(`${k}=`))?.slice(k.length + 1) ?? or, show = word('show', '');
  if (show) console.log(report(show.split(',').flatMap((f) => readFileSync(f, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l) as Ascent))));
  else {
    const set = process.argv.slice(2).filter((a) => a.startsWith('set=')).map((a) => a.slice(4)), out = word('out', ''), times = Number(word('times', '8')), first = Number(word('seed', '1')), scenes = word('scene', 'all') === 'all' ? Object.keys(data.levels) : word('scene', '').split(',');
    // Зерно снаружи: прерванный прогон уже покрыл всё понемногу.
    const jobs: Climb[] = Array.from({ length: times }, (_, i) => word('diff', 'dusk').split(',').flatMap((diff) => word('bot', 'medium').split(',').flatMap((bot) => scenes.map((scene) => ({ scene, diff: diff as Difficulty, bot, seed: first + i, at: Number(word('at', scene === 'abyss' ? '1' : '0')), power: Number(word('power', '0')), heroes: word('heroes', ''), ...(word('lead', '') ? { lead: Number(word('lead', '')) } : {}) }))))).flat();
    const done: Ascent[] = [];
    let at = 0;
    await Promise.all(Array.from({ length: Math.min(3, Number(word('threads', '3')), jobs.length) }, () => new Promise<void>((ok, fail) => {
      const w = new Worker(new URL(import.meta.url), { workerData: set }), next = (): void => { if (at < jobs.length) w.postMessage(jobs[at++]); else { void w.terminate(); ok(); } };
      w.on('message', (r: Ascent) => { done.push(r); if (out) appendFileSync(out, `${JSON.stringify(r)}\n`); next(); });
      w.on('error', fail);
      next();
    })));
    console.log(report(done));
  }
}
