// node tools/bot/run.ts scene=1-1,1-2 diff=dusk,night bot=medium,weak seed=1 --times 20 --threads 5
// Прогоны ботов: каждое сочетание мест, сложностей и ботов times раз с зёрнами подряд.
import { mkdirSync, writeFileSync } from 'node:fs';
import { isMainThread, parentPort, Worker } from 'node:worker_threads';
import { ownerOf, repeat } from './owner.ts';
import { playAll } from './play.ts';
import type { Result } from './play.ts';
import { readPlan, tour } from './scene.ts';
import type { Plan } from './scene.ts';

const OUT = '.cache/bot';

/** Очередь прогонов на потоки. Итоги в порядке планов. */
export async function runAll(plans: Plan[], threads: number, seen: (r: Result, n: number) => void = () => {}): Promise<Result[]> {
  const out: Result[] = [];
  let at = 0, done = 0;
  await Promise.all(Array.from({ length: Math.min(threads, plans.length) }, () => new Promise<void>((ok, fail) => {
    const w = new Worker(new URL(import.meta.url)), next = (): void => { if (at < plans.length) w.postMessage([at, plans[at++]]); else { ok(); void w.terminate(); } };
    w.on('message', ([i, r]: [number, Result]) => { out[i] = r; seen(r, ++done); next(); });
    w.on('error', fail);
    next();
  })));
  return out;
}
if (!isMainThread && parentPort) { const port = parentPort; port.on('message', ([i, plan]: [number, Plan]) => port.postMessage([i, playAll(plan)])); }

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
    rows.push(`${name}: дошли ${list.filter((r) => r.win).length} из ${list.length} (${share(list.filter((r) => r.win).length, list.length)}), застряли ${list.filter((r) => r.found?.kind === 'stuck').length}, находок ${list.filter((r) => r.found).length}`);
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
  console.log(`${report(results)}\n${faultsOf(results) || 'ошибок нет'}\n${results.length} прогонов, ${(game / 3600).toFixed(1)} ч игры за ${wall.toFixed(0)} с: 10 минут игры за ${((600 * wall * Math.min(threads, plans.length)) / game).toFixed(1)} с потока`);
  process.exitCode = results.some((r) => r.found) ? 1 : 0;
}
