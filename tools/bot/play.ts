import type { GameEvent } from '../../src/core/events.ts';
import { makeBot } from './bot.ts';
import { makeCover } from './cover.ts';
import type { Met } from './cover.ts';
import { makeGame } from './game.ts';
import type { Game } from './game.ts';
import { makeGuard } from './guard.ts';
import type { Found } from './guard.ts';
import { makeHooligan } from './hooligan.ts';
import { makeRecorder, markOf } from './record.ts';
import { tour, WAVES } from './scene.ts';
import type { Plan } from './scene.ts';
import type { Turn } from './words.ts';
import { TRIALS } from '../../src/data/rules.ts';

export interface Result {
  plan: Plan;
  win: boolean;
  /** Game seconds and ticks. */
  seconds: number; steps: number;
  /** Runs: level, outcome, duration, attempt, hero, embers and Power at end. */
  runs: { level: string; diff: string; over: string; seconds: number; deaths: number; hero: number; power: number; need: number; earned: number; embers: number }[];
  /** Who killed: tag of the last hit. */
  deaths: Record<string, number>;
  kills: number;
  found: Found | null;
  /** Fights with one foe longer than two minutes: balance info. */
  long: { def: string; seconds: number }[];
  /** Mean tick of sim itself, ms. Machine-dependent, so a warning, not a finding. */
  ms: number;
  /** What was met during the run. */
  met: Met;
  /** Input record: present if asked or the watchdog found something. */
  record: string;
}

const blank = (plan: Plan): Result => ({ plan, win: false, seconds: 0, steps: 0, runs: [], deaths: {}, kills: 0, found: null, long: [], ms: 0, met: {}, record: '' });

/** Tick step never ended. */
export const hung = (plan: Plan, step: number, seconds: number): Result => ({ ...blank(plan), steps: step, seconds: step / 60, found: { kind: 'hang', step, what: `step ${step} did not finish in ${seconds} s`, stack: '' } });

/** Place goal reached. */
function reached(g: Game, plan: Plan, waves: number, runs: number): boolean {
  const { s } = g;
  // Hooligan needs no goal: plays until time runs out.
  if (plan.bot === 'hooligan') return false;
  if (plan.scene === 'abyss') return s.w.run.kind === 'camp' && runs > 0;
  // Three trials and the daily chest.
  if (plan.scene === 'trial') return s.w.run.kind === 'camp' && runs >= TRIALS.power.length && !s.w.profile.parts.trials?.chests.length;
  if (tour(plan)) return s.w.run.kind === 'camp' && s.w.profile.beacons[plan.diff] >= plan.until;
  if (plan.scene === 'test') return waves > WAVES;
  if (plan.scene.startsWith('boss.')) return g.events.some((e) => e.type === 'bossEnd');
  const deck = s.w.platforms[0];
  if (plan.scene === 'raft' || plan.scene === 'lift') return !!deck && deck.at >= deck.path.length - (deck.moving ? 0 : 1) && !deck.moving && s.ai.alive() === 0 && s.w.time > 10;
  return s.w.run.over === 'win';
}

/** No point playing on with these: the world is broken or stuck. */
const DEAD: readonly string[] = ['crash', 'nan', 'outside', 'stuck', 'endless', 'late', 'hang', 'record'];

/** One run: stepwise so a replay can stop anywhere. turns — ready moves instead of a bot, changed — what changed since recording. through — findings go here and the run continues. */
export function makePlay(plan: Plan, turns: Iterator<Turn> | null = null, changed = '', through: Found[] | null = null) {
  const guard = makeGuard(plan), g = makeGame(plan, guard.watch), cover = makeCover(), tape = makeRecorder(), goal = { diff: plan.diff, until: plan.until, scene: plan.scene };
  const bot = turns ? null : plan.bot === 'hooligan' ? makeHooligan(plan.seed, goal) : makeBot(plan.bot, plan.seed, goal);
  const result = blank(plan);
  let events: GameEvent[] = [], blow = '', down = 0, waves = 0, end = false, start = 0, same = 0;

  function count(): void {
    const { s } = g, me = s.w.hero.id;
    for (const e of g.events) {
      if (e.type === 'hit' && e.target === me && e.amount > 0) blow = e.tag;
      if (e.type === 'heroDown') { down++; result.deaths[blow || '?'] = (result.deaths[blow || '?'] ?? 0) + 1; }
      if (e.type === 'kill' && e.source === me) result.kills++;
      if (e.type === 'wave' && e.state === 'start') waves = Math.max(waves, e.wave);
      if (e.type === 'runOver') {
        const { run, profile } = s.w;
        result.runs.push({ level: run.level, diff: run.difficulty, over: e.result, seconds: (g.steps - start) / 60, deaths: down, hero: profile.level, power: s.hero.power(), need: run.power, earned: run.embers, embers: profile.embers });
      }
      if (e.type === 'travel') { down = 0; start = g.steps; }
    }
  }

  const play = {
    game: g, result,
    get end(): boolean { return end; },
    get goal(): string { return bot?.goal ?? ''; },
    /** One move. false — run over. */
    step(): boolean {
      if (end) return false;
      const n = g.steps;
      try {
        const it = turns?.next(), turn = bot ? bot.turn(g.s, events) : it && !it.done ? it.value : null;
        if (!turn) end = true;
        else if (turn.mark !== undefined && turn.mark !== markOf(g.s)) {
          result.found = { kind: 'record', step: n, what: `the game diverged from the recording between steps ${same} and ${n}${changed ? `: since then changed ${changed}` : ''}`, stack: '' };
        } else {
          if (turn.mark !== undefined) same = n;
          guard.before(g.s, turn, n);
          tape.add(turn, g.s);
          g.play(turn);
          events = [...g.events];
          result.found = guard.after(g.s, events, n);
          count();
          cover.add(g.s, events, turn);
          if (reached(g, plan, waves, result.runs.length)) result.win = end = true;
        }
      } catch (e) {
        result.found = guard.early ? { ...guard.early, step: n, stack: '' } : { kind: 'crash', step: n, what: String(e), stack: (e as Error).stack ?? '' };
      }
      if (through && result.found && !DEAD.includes(result.found.kind)) { through.push(result.found); result.found = null; guard.forgive(); }
      // Hooligan has nowhere to go, the rest must arrive or lose honestly.
      const late = g.steps >= plan.min * 3600;
      if (late && !end && !result.found && plan.bot !== 'hooligan') result.found = { kind: 'late', step: n, what: `did not reach in ${plan.min} min: ${g.s.w.run.kind} ${g.s.w.run.level}, goal “${bot?.goal ?? ''}”, beacons ${g.s.w.profile.beacons[plan.diff]}`, stack: '' };
      const over = g.s.w.run.over;
      if (result.found || (!tour(plan) && plan.bot !== 'hooligan' && (over === 'lost' || over === 'left')) || late) end = true;
      result.steps = g.steps;
      result.seconds = g.steps / 60;
      result.ms = g.ms / Math.max(1, g.steps);
      result.met = cover.met;
      result.long = [...guard.long];
      return !end;
    },
    record: (code = '-'): string => tape.text(plan, code),
  };
  return play;
}

/** Run to the end. code — source fingerprint for the record, seen is called before each move. */
export function playAll(plan: Plan, keep = false, code = '-', seen: (step: number) => void = () => {}): Result {
  let p: ReturnType<typeof makePlay>;
  // Level didn't build: also a finding, before the first tick.
  try { p = makePlay(plan); } catch (e) { return { ...blank(plan), found: { kind: 'crash', step: 0, what: String(e), stack: (e as Error).stack ?? '' } }; }
  do seen(p.game.steps); while (p.step());
  if (keep || p.result.found) p.result.record = p.record(code);
  return p.result;
}
