// node tools/bot/run.ts scene=1-1,1-2 diff=dusk,night bot=medium,weak seed=1 --times 20 --threads 5
// Прогоны ботов: каждое сочетание мест, сложностей и ботов times раз с зёрнами подряд. Код 1: есть находка или прогон не дошёл за предел времени.
import { mkdirSync, writeFileSync } from 'node:fs';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { covered } from './cover.ts';
import { ownerOf, repeat } from './owner.ts';
import { hung, playAll } from './play.ts';
import type { Result } from './play.ts';
import { readPlan, tour } from './scene.ts';
import type { Plan } from './scene.ts';
import { codeMark } from './stamp.ts';

const OUT = '.cache/bot';
/** Один шаг длиннее стольких секунд: завис. Шаг дольше стольких мс в среднем: предупреждение. */
const HANG = 60;
export const SLOW = 1;

/** Очередь прогонов на потоки. Итоги в порядке планов. Поток, чей шаг завис, сменяется новым, а завис записан находкой. */
export async function runAll(plans: Plan[], threads: number, seen: (r: Result, n: number) => void = () => {}, hang = HANG): Promise<Result[]> {
  const out: Result[] = [], code = codeMark();
  let at = 0, done = 0;
  const line = (): Promise<void> => new Promise((ok, fail) => {
    // Поток пишет сюда номер шага: зависший сам о себе уже не скажет.
    const step = new Int32Array(new SharedArrayBuffer(4));
    const w = new Worker(new URL(import.meta.url), { workerData: { code, step } });
    let mine = -1, last = -1, since = performance.now();
    const finish = (r: Result): void => { out[mine] = r; seen(r, ++done); };
    const next = (): void => { if (at < plans.length) { mine = at++; last = -1; since = performance.now(); Atomics.store(step, 0, 0); w.postMessage(plans[mine]); } else { clearInterval(watch); ok(); void w.terminate(); } };
    const watch = setInterval(() => {
      const now = Atomics.load(step, 0);
      if (now !== last) { last = now; since = performance.now(); } else if (performance.now() - since > hang * 1000) {
        clearInterval(watch);
        finish(hung(plans[mine], now, hang));
        void w.terminate().then(line).then(ok, fail);
      }
    }, 1000);
    w.on('message', (r: Result) => { finish(r); next(); });
    w.on('error', (e) => { clearInterval(watch); fail(e); });
    next();
  });
  await Promise.all(Array.from({ length: Math.min(threads, plans.length) }, line));
  return out;
}
if (!isMainThread && parentPort) {
  const port = parentPort, { code, step } = workerData as { code: string; step: Int32Array };
  port.on('message', (plan: Plan) => port.postMessage(playAll(plan, false, code, (n) => Atomics.store(step, 0, n))));
}

const mid = (list: number[]): number => (list.length ? [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)] : 0);
const share = (n: number, all: number): string => `${Math.round((100 * n) / Math.max(1, all))}%`;
const top = (o: Record<string, number>, n = 5): string => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => `${k} ${v}`).join(', ') || 'нет';

/** Сводка: строка на каждое сочетание, для кампании ещё и по уровням. */
export function report(results: Result[]): string {
  const rows: string[] = [], groups = new Map<string, Result[]>();
  for (const r of results) { const k = `${r.plan.scene} ${r.plan.diff} ${r.plan.bot}`; groups.set(k, [...(groups.get(k) ?? []), r]); }
  for (const [name, list] of groups) {
    const runs = list.flatMap((r) => r.runs), wins = runs.filter((r) => r.over === 'win'), deaths: Record<string, number> = {};
    for (const r of list) for (const [k, v] of Object.entries(r.deaths)) deaths[k] = (deaths[k] ?? 0) + v;
    rows.push(`${name}: дошли ${list.filter((r) => r.win).length} из ${list.length} (${share(list.filter((r) => r.win).length, list.length)}), не дошли за предел ${list.filter((r) => r.found?.kind === 'late' || r.found?.kind === 'stuck').length}, находок ${list.filter((r) => r.found).length}`);
    if (runs.length) {
      rows.push(`  вылазки: победы ${share(wins.length, runs.length)} из ${runs.length}, без гибели ${share(wins.filter((r) => !r.deaths).length, runs.length)}, время победы ${(mid(wins.map((r) => r.seconds)) / 60).toFixed(1)} мин, гибелей на вылазку ${(runs.reduce((v, r) => v + r.deaths, 0) / runs.length).toFixed(1)}`);
      rows.push(`  Сила ${mid(runs.map((r) => r.power)).toFixed(1)} при нужной ${mid(runs.map((r) => r.need))}, угольки за вылазку ${mid(runs.map((r) => r.earned))}, на руках ${mid(runs.map((r) => r.embers))}`);
    }
    rows.push(`  гибель от: ${top(deaths)}`);
    if (tour(list[0].plan)) {
      const levels = new Map<string, typeof runs>();
      for (const r of runs) { const k = `${r.diff} ${r.level}`; levels.set(k, [...(levels.get(k) ?? []), r]); }
      for (const [k, l] of levels) { const w = l.filter((r) => r.over === 'win'); rows.push(`    ${k}: вылазок ${l.length}, победы ${share(w.length, l.length)}, ${(mid(w.map((r) => r.seconds)) / 60).toFixed(1)} мин, Сила ${mid(l.map((r) => r.power)).toFixed(0)}/${l[0].need}, угольки ${mid(l.map((r) => r.embers))}`); }
    }
  }
  return rows.join('\n');
}

/** Бои с одним врагом дольше двух минут: для баланса, не ошибка. */
export function longFights(results: Result[]): string {
  const by = new Map<string, { n: number; most: number; r: Result }>();
  for (const r of results) for (const l of r.long) {
    const k = `${l.def} ${r.plan.diff} ${r.plan.bot}`, was = by.get(k);
    by.set(k, { n: (was?.n ?? 0) + 1, most: Math.max(was?.most ?? 0, l.seconds), r: was && was.most >= l.seconds ? was.r : r });
  }
  return `долгие бои: ${[...by].sort((a, b) => b[1].most - a[1].most).map(([k, v]) => `${k} ×${v.n}, до ${v.most} с (scene=${v.r.plan.scene} seed=${v.r.plan.seed})`).join('; ') || 'нет'}`;
}

/** Одинаковые ошибки одной строкой: числа в тексте не в счёт. */
export function faultsOf(results: Result[]): string {
  const groups = new Map<string, Result[]>();
  for (const r of results) if (r.found) { const k = `${r.found.kind} ${ownerOf(r.found)} ${r.found.what.replace(/-?\d+(\.\d+)?/g, '#').slice(0, 60)}`; groups.set(k, [...(groups.get(k) ?? []), r]); }
  return [...groups.values()].map((l) => {
    const r = l.reduce((a, b) => (b.steps < a.steps ? b : a)), f = r.found!, at = f.stack.split('\n').slice(1, 3).map((x) => x.trim().replace(/file:\/\/\S*?\/src\//, 'src/')).join(' ← ');
    return `${f.kind} ×${l.length}, ${ownerOf(f)}: ${f.what}${at ? `\n  ${at}` : ''}\n  ${repeat(r.plan, f)}`;
  }).join('\n');
}

if (isMainThread && import.meta.main) {
  const args = process.argv.slice(2), num = (key: string, or: number): number => { const i = args.indexOf(key); return i < 0 ? or : Number(args.splice(i, 2)[1]); };
  const times = num('--times', 1), threads = num('--threads', 4);
  // Списки через запятую дают все сочетания.
  let words: string[][] = [[]];
  for (const arg of args) { const [key, v = ''] = arg.split('='); words = words.flatMap((w) => v.split(',').map((it) => [...w, `${key}=${it}`])); }
  const plans = words.flatMap((w) => { const p = readPlan(w); return Array.from({ length: times }, (_, i) => ({ ...p, seed: p.seed + i })); });
  const from = performance.now();
  const results = await runAll(plans, threads, (r, n) => {
    if (r.found) { mkdirSync(OUT, { recursive: true }); writeFileSync(`${OUT}/${r.plan.scene}-${r.plan.diff}-${r.plan.bot}-${r.plan.seed}.rec`, r.record); }
    if (process.stderr.isTTY || n % 50 === 0) process.stderr.write(`${n} из ${plans.length}\n`);
  });
  const wall = (performance.now() - from) / 1000, game = results.reduce((v, r) => v + r.seconds, 0);
  const slow = results.filter((r) => r.ms > SLOW);
  if (slow.length) console.log(`предупреждение: шаг sim дольше ${SLOW} мс в ${slow.length} прогонах, самый долгий в среднем ${Math.max(...slow.map((r) => r.ms)).toFixed(2)} мс`);
  console.log(`${report(results)}\n${covered(results)}\n${longFights(results)}\n${faultsOf(results) || 'ошибок нет'}\n${results.length} прогонов, ${(game / 3600).toFixed(1)} ч игры за ${wall.toFixed(0)} с: 10 минут игры за ${((600 * wall * Math.min(threads, plans.length)) / game).toFixed(1)} с потока, шаг sim ${mid(results.map((r) => r.ms * 1000)).toFixed(0)} мкс`);
  process.exitCode = results.some((r) => r.found) ? 1 : 0;
}
