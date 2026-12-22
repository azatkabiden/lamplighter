import type { GameEvent } from '../../src/core/events.ts';
import { makeBot } from './bot.ts';
import { makeGame } from './game.ts';
import type { Game } from './game.ts';
import { makeGuard } from './guard.ts';
import type { Found } from './guard.ts';
import { makeHooligan } from './hooligan.ts';
import { makeRecorder } from './record.ts';
import { tour, WAVES } from './scene.ts';
import type { Plan } from './scene.ts';
import type { Turn } from './words.ts';

export interface Result {
  plan: Plan;
  win: boolean;
  /** Игровых секунд и шагов. */
  seconds: number; steps: number;
  /** Вылазки: уровень, исход, сколько шла, с какой попытки, герой, угольки и Сила в конце. */
  runs: { level: string; diff: string; over: string; seconds: number; deaths: number; hero: number; power: number; need: number; earned: number; embers: number }[];
  /** Кто убил: метка последнего удара. */
  deaths: Record<string, number>;
  kills: number;
  found: Found | null;
  /** Запись ввода: есть, если просили или сторож что-то нашёл. */
  record: string;
}

const blank = (plan: Plan): Result => ({ plan, win: false, seconds: 0, steps: 0, runs: [], deaths: {}, kills: 0, found: null, record: '' });

/** Цель места достигнута. */
function reached(g: Game, plan: Plan, waves: number): boolean {
  const { s } = g;
  // Хулигану цели не нужно: играет, пока не кончится время.
  if (plan.bot === 'hooligan') return false;
  if (tour(plan)) return s.w.run.kind === 'camp' && s.w.profile.beacons[plan.diff] >= plan.until;
  if (plan.scene === 'test') return waves > WAVES;
  if (plan.scene.startsWith('boss.')) return g.events.some((e) => e.type === 'bossEnd');
  const deck = s.w.platforms[0];
  if (plan.scene === 'raft' || plan.scene === 'lift') return !!deck && deck.at >= deck.path.length - (deck.moving ? 0 : 1) && !deck.moving && s.ai.alive() === 0 && s.w.time > 10;
  return s.w.run.over === 'win';
}

/** Один прогон: по шагам, чтобы повтор мог остановиться в любом месте. turns — готовые ходы вместо бота. */
export function makePlay(plan: Plan, turns: Iterator<Turn> | null = null) {
  const g = makeGame(plan), guard = makeGuard(plan), tape = makeRecorder(), goal = { diff: plan.diff, until: plan.until };
  const bot = turns ? null : plan.bot === 'hooligan' ? makeHooligan(plan.seed, goal) : makeBot(plan.bot, plan.seed, goal);
  const result = blank(plan);
  let events: GameEvent[] = [], blow = '', down = 0, waves = 0, end = false, start = 0;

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
    /** Один ход. false — прогон кончился. */
    step(): boolean {
      if (end) return false;
      const n = g.steps;
      try {
        const it = turns?.next(), turn = bot ? bot.turn(g.s, events) : it && !it.done ? it.value : null;
        if (!turn) end = true;
        else {
          guard.before(g.s, turn, n);
          tape.add(turn);
          g.play(turn);
          events = [...g.events];
          result.found = guard.after(g.s, events, turn, n);
          count();
          if (reached(g, plan, waves)) result.win = end = true;
        }
      } catch (e) {
        result.found = { kind: 'crash', step: n, what: String(e), stack: (e as Error).stack ?? '' };
      }
      const over = g.s.w.run.over;
      if (result.found || (!tour(plan) && plan.bot !== 'hooligan' && (over === 'lost' || over === 'left')) || g.steps >= plan.min * 3600) end = true;
      result.steps = g.steps;
      result.seconds = g.steps / 60;
      return !end;
    },
    record: (): string => tape.text(plan),
  };
  return play;
}

/** Прогон до конца. */
export function playAll(plan: Plan, keep = false): Result {
  let p: ReturnType<typeof makePlay>;
  // Уровень не собрался: это тоже находка, до первого шага.
  try { p = makePlay(plan); } catch (e) { return { ...blank(plan), found: { kind: 'crash', step: 0, what: String(e), stack: (e as Error).stack ?? '' } }; }
  while (p.step());
  if (keep || p.result.found) p.result.record = p.record();
  return p.result;
}
