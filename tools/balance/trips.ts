import { data } from '../../src/data/index.ts';
import type { Result } from '../bot/play.ts';
// Только из главного потока: в потоке замеров bot/run.ts принял бы наши задания за свои.
import { runAll } from '../bot/run.ts';
import { readPlan, writePlan } from '../bot/scene.ts';
import { nameFoe } from './duels.ts';
import { LEVELS } from './norms.ts';
import { num } from './probe.ts';
import type { Desk } from './probe.ts';
import { median, share } from './stats.ts';

export interface Trip { diff: string; bot: string; gear: number; runs: number; wins: number; minutes: number; range: string }
/** Боты по уровням: проход с первой попытки, длина, долгие бои. times: зёрен на уровень. */
export async function trips(d: Desk, threads: number, times: number, seed: number, seen: (n: number, all: number) => void): Promise<{ trips: Trip[]; long: string[]; broken: string[] }> {
  const levels = Object.keys(data.levels), sets = [['dusk', 'medium', 0], ['night', 'medium', 0], ['dark', 'medium', 0], ['dusk', 'weak', 0], ['dusk', 'medium', -5]] as const;
  const plans = sets.flatMap(([diff, bot, gear], k) => levels.flatMap((scene, i) => Array.from({ length: times }, (_, t) => readPlan([`scene=${scene}`, `diff=${diff}`, `bot=${bot}`, `gear=${gear}`, `seed=${seed * 1000 + (gear ? 0 : k) * 500 + i * times + t}`]))));
  const out = await runAll(plans, threads, (_r, n) => seen(n, plans.length)), rows: Trip[] = [], of = (diff: string, bot: string, gear: number): Result[] => out.filter((r) => r.plan.diff === diff && r.plan.bot === bot && r.plan.gear === gear && !r.found);
  for (const [diff, bot, gear] of sets) {
    const list = of(diff, bot, gear), wins = list.filter((r) => r.win && !r.runs.some((x) => x.deaths)).length, done = list.filter((r) => r.win), minutes = median(done.map((r) => r.seconds / 60)), p = share(wins, list.length), e = { v: p.v, err: (p.hi - p.lo) / 2, n: list.length, cv: 0 }, repeat = `node tools/bot/run.ts scene=${levels.join(',')} diff=${diff} bot=${bot} gear=${gear} seed=${seed * 1000} --times ${times}`;
    rows.push({ diff, bot, gear, runs: list.length, wins: done.length, minutes, range: `${num(p.lo * 100, 0)}–${num(p.hi * 100, 0)}%` });
    const want = gear || bot !== 'medium' ? null : LEVELS.pass[diff], q = { id: `levels.${diff}`, what: `средний бот, ${DIFF[diff]}: проход без гибели, доля вылазок`, law: true, lo: want?.[0], hi: want?.[1], repeat, advice: () => 'сила врагов этой сложности; решать после повадок врагов' };
    if (!want) continue;
    d.log(q, e);
    if (p.lo > want[1]) d.add(q, e, 1); else if (p.hi < want[0]) d.add(q, e, -1);
    const t = { id: `levels.${diff}`, what: `длина победной вылазки, ${DIFF[diff]}, минут (середина)`, law: true, lo: LEVELS.minutes[0], hi: LEVELS.minutes[1], repeat }, len = { v: minutes, err: 0, n: done.length, cv: 0 };
    d.log(t, len);
    if (done.length && (minutes < t.lo || minutes > t.hi)) d.add(t, len, minutes < t.lo ? -1 : 1);
  }
  const long = out.flatMap((r) => r.long.map((l) => ({ ...l, r }))).sort((a, b) => b.seconds - a.seconds).slice(0, 12).map((l) => `${nameFoe(l.def)}: ${num(l.seconds, 0)} с, \`node tools/bot/run.ts ${writePlan(l.r.plan)}\``);
  return { trips: rows, long, broken: out.filter((r) => r.found).map((r) => `${r.found!.kind}: ${r.found!.what} (\`node tools/bot/run.ts ${writePlan(r.plan)}\`)`) };
}
export const DIFF: Record<string, string> = { dusk: 'Сумерки', night: 'Ночь', dark: 'Тьма' };
