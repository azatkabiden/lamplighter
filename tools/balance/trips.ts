import { data } from '../../src/data/index.ts';
import type { Result } from '../bot/play.ts';
// Only from the main thread: in a measurement thread bot/run.ts would take our tasks as its own.
import { runAll } from '../bot/run.ts';
import { readPlan, writePlan } from '../bot/scene.ts';
import { nameFoe } from './duels.ts';
import { KILL, LEVELS } from './norms.ts';
import { num } from './probe.ts';
import type { Desk } from './probe.ts';
import { est, median, share } from './stats.ts';

export interface Trip { diff: string; bot: string; gear: number; runs: number; wins: number; minutes: number; range: string }
/** Bots per level: first-try clear, length, long fights. times: seeds per level. */
export async function trips(d: Desk, threads: number, times: number, seed: number, seen: (n: number, all: number) => void): Promise<{ trips: Trip[]; long: string[]; broken: string[] }> {
  const levels = Object.keys(data.levels), sets = [['dusk', 'medium', 0], ['night', 'medium', 0], ['dark', 'medium', 0], ['dusk', 'weak', 0], ['dusk', 'medium', -5]] as const;
  const plans = sets.flatMap(([diff, bot, gear], k) => levels.flatMap((scene, i) => Array.from({ length: times }, (_, t) => readPlan([`scene=${scene}`, `diff=${diff}`, `bot=${bot}`, `gear=${gear}`, `seed=${seed * 1000 + (gear ? 0 : k) * 500 + i * times + t}`]))));
  const out = await runAll(plans, threads, (_r, n) => seen(n, plans.length)), rows: Trip[] = [], of = (diff: string, bot: string, gear: number): Result[] => out.filter((r) => r.plan.diff === diff && r.plan.bot === bot && r.plan.gear === gear && !r.found);
  for (const [diff, bot, gear] of sets) {
    const list = of(diff, bot, gear), wins = list.filter((r) => r.win && !r.runs.some((x) => x.deaths)).length, done = list.filter((r) => r.win), minutes = median(done.map((r) => r.seconds / 60)), p = share(wins, list.length), e = { v: p.v, err: (p.hi - p.lo) / 2, n: list.length, cv: 0 }, repeat = `node tools/bot/run.ts scene=${levels.join(',')} diff=${diff} bot=${bot} gear=${gear} seed=${seed * 1000} --times ${times}`;
    rows.push({ diff, bot, gear, runs: list.length, wins: done.length, minutes, range: `${num(p.lo * 100, 0)}–${num(p.hi * 100, 0)}%` });
    const want = gear || bot !== 'medium' ? null : LEVELS.pass[diff], q = { id: `levels.${diff}`, what: `average bot, ${DIFF[diff]}: clear without deaths, share of runs`, law: true, lo: want?.[0], hi: want?.[1], repeat, advice: () => 'foe strength of this difficulty; decide after foe habits' };
    if (!want) continue;
    d.log(q, e);
    if (p.lo > want[1]) d.add(q, e, 1); else if (p.hi < want[0]) d.add(q, e, -1);
    const t = { id: `levels.${diff}`, what: `length of a winning run, ${DIFF[diff]}, minutes (median)`, law: true, lo: LEVELS.minutes[0], hi: LEVELS.minutes[1], repeat }, len = { v: minutes, err: 0, n: done.length, cv: 0 };
    d.log(t, len);
    if (done.length && (minutes < t.lo || minutes > t.hi)) d.add(t, len, minutes < t.lo ? -1 : 1);
  }
  const long = out.flatMap((r) => r.long.map((l) => ({ ...l, r }))).sort((a, b) => b.seconds - a.seconds).slice(0, 12).map((l) => `${nameFoe(l.def)}: ${num(l.seconds, 0)} s, \`node tools/bot/run.ts ${writePlan(l.r.plan)}\``);
  return { trips: rows, long, broken: out.filter((r) => r.found).map((r) => `${r.found!.kind}: ${r.found!.what} (\`node tools/bot/run.ts ${writePlan(r.plan)}\`)`) };
}
export interface BossRow { id: string; diff: string; runs: number; wins: number; seconds: number }
/** Medium bot vs boss on a flat arena, in gear of this difficulty. Time is from boss appearance to fight end. */
export async function bosses(d: Desk, threads: number, times: number, seed: number, only: readonly string[] = []): Promise<{ rows: BossRow[]; broken: string[] }> {
  const ids = Object.keys(data.bosses).filter((id) => !only.length || only.includes(id)), diffs = ['dusk', 'night', 'dark'];
  // The scene name may not be in the bot's list, yet a fight by it starts for any boss.
  const plans = ids.flatMap((id) => diffs.flatMap((diff) => Array.from({ length: times }, (_, t) => ({ ...readPlan(['scene=test', `diff=${diff}`, 'bot=medium', `seed=${seed * 1000 + t}`]), scene: `boss.${id}` }))));
  const out = await runAll(plans, threads), rows: BossRow[] = [];
  for (const id of ids) for (const diff of diffs) {
    const list = out.filter((r) => r.plan.scene === `boss.${id}` && r.plan.diff === diff && !r.found), won = list.filter((r) => r.win), e = est(won.map((r) => r.seconds)), [lo, hi] = KILL.boss;
    rows.push({ id, diff, runs: list.length, wins: won.length, seconds: won.length ? e.v : NaN });
    if (!won.length) continue;
    const q = { id: `boss.${id}`, what: `${data.bosses[id].name}, ${DIFF[diff]}: average bot's winning fight, s`, law: true, lo, hi, repeat: `boss ${id}`, advice: (v: number, b: number) => `boss health ×${num(b / v)}` };
    d.log(q, e);
    if (e.v - e.err > hi) d.add(q, e, 1); else if (e.v + e.err < lo) d.add(q, e, -1);
  }
  return { rows, broken: out.filter((r) => r.found).map((r) => `${r.plan.scene}, ${r.plan.diff}, seed ${r.plan.seed}: ${r.found!.kind}, ${r.found!.what}`) };
}
export const DIFF: Record<string, string> = { dusk: 'Dusk', night: 'Night', dark: 'Darkness' };
