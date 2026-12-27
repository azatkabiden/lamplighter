import type { Module, Sim } from '../../core/api.ts';
import { hashText, makeRng, pick, type RngState } from '../../core/rng.ts';
import type { Difficulty, Item, Run, Slot } from '../../core/types.ts';
import { INCOME, incomePerRun, trialRules } from '../../data/formulas.ts';
import { data } from '../../data/index.ts';
import { STORAGE, TRIALS } from '../../data/rules.ts';

interface Trial {
  level: string; difficulty: Difficulty; power: number; conditions: string[];
  /** Temporary item. */
  slot: 'melee' | 'ranged'; family: string;
  embers: number;
  /** Reward for this date already given. */
  done: boolean;
  /** Already started today: until a win only the day reward, no finds or XP. */
  tried?: boolean;
}
interface Chest { day: string; choice: Item[] }
interface Part {
  day: string; list: Trial[];
  /** When this day was taken: by clock, ms, and by game time, s. */
  at: number; played: number;
  /** What was rewarded: 'date:number'. Nothing is removed from here, so changing the clock gives no second reward. */
  paid: string[];
  /** What was started, same key: Power and rules fixed at first entry. Old records lack the section. */
  begun?: Record<string, Pick<Trial, 'power' | 'difficulty'>>;
  /** Opened chests in order: the first awaits a choice. There's one per day. */
  chests: Chest[]; keys: string[];
  /** Ongoing trial. */
  run: { day: string; index: number; seed: number; trial: Trial; /** Repeat entry. */ again?: boolean } | null;
}
interface State {
  date: string; now: number;
  /** The rest exists when Tikhon's board is open and the day has come. */
  day?: string; list?: Trial[];
  nextIn?: number; clock?: 'ok' | 'early' | 'back';
  chest?: 'closed' | 'open' | 'taken'; chestDay?: string; choice?: Item[];
  /** Trial guardian defeated: when to show results. */
  endAt?: number;
}
declare module '../../core/types.ts' {
  interface ModuleState { trials: State }
  interface ProfileParts { trials?: Part }
}

const WAIT = TRIALS.resetHours * 3600, DAY = 24 * 3600;
/** This many seconds after the win, to see it and pick up finds. */
const AFTER = 4;
const SLOTS: Slot[] = ['melee', 'ranged', 'armor'];

const blank = (): State => ({ date: '', now: 0 });
const part = (s: Sim): Part => (s.w.profile.parts.trials ??= { day: '', list: [], at: 0, played: 0, paid: [], chests: [], keys: [], run: null });
const played = (s: Sim): number => s.w.profile.playSeconds + s.w.time;
const keyOf = (day: string, index: number): string => `${day}:${index}`;
const paid = (p: Part, day: string, index: number): boolean => p.paid.includes(keyOf(day, index));

// ───────────── Three daily runs

/** Hero power by the strongest items, including bag and chest: can't take items off for an easy trial. */
function strength(s: Sim): number {
  const { bag, chest } = s.w.profile, all = [...bag, ...chest].filter((it) => !it.temporary);
  return SLOTS.reduce((sum, slot) => sum + all.reduce((v, it) => (it.slot === slot ? Math.max(v, it.power) : v), 1), 0) / SLOTS.length;
}
const openTo = (s: Sim): Difficulty => (s.campaign.unlocked('difficulty:dark') ? 'dark' : s.campaign.unlocked('difficulty:night') ? 'night' : 'dusk');

/** count conditions that combine. */
function conditionsOf(rng: RngState, count: number): string[] {
  const out: string[] = [];
  let pool = Object.values(data.conditions);
  while (out.length < count && pool.length) {
    const c = pick(rng, pool);
    out.push(c.id);
    pool = pool.filter((o) => o !== c && !c.forbids.includes(o.id) && !o.forbids.includes(c.id));
  }
  return out;
}

/** P and reward by current hero Power until the trial is started. The date decided the rest. */
function fit(s: Sim, t: Trial, day: string, index: number): void {
  const fixed = part(s).begun?.[keyOf(day, index)];
  t.tried = !!fixed;
  t.power = fixed?.power ?? Math.max(1, Math.floor(strength(s) + TRIALS.power[index] + 0.5));
  t.difficulty = fixed?.difficulty ?? trialRules(t.power, openTo(s));
  t.embers = Math.floor(incomePerRun(t.power) * INCOME.scrap);
}

function draw(s: Sim, day: string): Trial[] {
  const p = part(s), rng = makeRng(hashText(day), 'trials');
  let levels = Object.values(data.levels).filter((l) => l.number < s.w.profile.beacons.dusk).map((l) => l.id);
  const all = levels;
  return TRIALS.conditions.map((count, index) => {
    const level = pick(rng, levels), slot = pick(rng, ['melee', 'ranged'] as const);
    levels = levels.length > 1 ? levels.filter((id) => id !== level) : all;
    const t: Trial = { level, difficulty: 'dusk', power: 1, conditions: conditionsOf(rng, count), slot, family: pick(rng, Object.keys(data[slot])), embers: 0, done: paid(p, day, index) };
    fit(s, t, day, index);
    return t;
  });
}

// ───────────── Clock

/** How long to wait for a new date, s. Clock went back: count game time. */
function wait(s: Sim, p: Part): number {
  const { now } = s.w.mod.trials;
  return Math.max(0, WAIT - (now < p.at ? played(s) - p.played : (now - p.at) / 1000));
}

function tell(s: Sim): void {
  const m = s.w.mod.trials, p = s.w.profile.parts.trials;
  if (!p?.day) return;
  const [first] = p.chests, wants = wait(s, p), back = m.now < p.at && m.date !== p.day;
  m.day = p.day;
  m.list = p.list;
  m.nextIn = wants;
  m.clock = back ? 'back' : m.date > p.day && wants > 0 ? 'early' : 'ok';
  // Time's up but no midnight yet: we don't know the time zone, but it comes no later than a day after day start.
  if (!wants && m.date === p.day) m.nextIn = Math.max(0, p.at / 1000 + DAY - m.now / 1000);
  m.chest = first ? 'open' : p.keys.includes(p.day) ? 'taken' : 'closed';
  m.chestDay = first?.day ?? (m.chest === 'taken' ? p.day : '');
  m.choice = first?.choice ?? [];
}

/** Time from app: change the day if due. A date already seen returns with its reward marks. */
function tick(s: Sim): void {
  const m = s.w.mod.trials;
  if (m.date && s.campaign.unlocked('service:trials') && s.w.profile.beacons.dusk > 0) {
    const p = part(s);
    if (!p.day || (m.date !== p.day && wait(s, p) <= 0 && (m.date > p.day || m.now < p.at))) Object.assign(p, { day: m.date, at: m.now, played: played(s), list: draw(s, m.date) });
    else if (s.w.run.kind === 'camp') p.list.forEach((t, i) => { if (!t.done) fit(s, t, p.day, i); });
  }
  tell(s);
}

// ───────────── Rewards

function hand(s: Sim, item: Item): void {
  s.loot.give(item);
  s.emit('pickup', { kind: 'item', amount: 1, ref: '', item, ...(s.w.profile.wagon.includes(item) ? { wagon: true } : {}) });
}

/** Trial passed. Once per date, wherever called from. */
function reward(s: Sim): void {
  const p = part(s), { run } = p;
  if (!run || paid(p, run.day, run.index)) return;
  p.paid.push(keyOf(run.day, run.index));
  const { power, embers } = run.trial;
  // The day may have changed during the run: then the board already holds others.
  if (p.day === run.day) Object.assign(p.list[run.index], { power, embers, done: true });
  s.loot.embers(embers, 'trial');
  const { news } = s.w.mod.campaign;
  news.push(`reward:${embers}`);
  hand(s, s.loot.rollItem(power, 'elite', 'rare'));
  s.meta.count('runs', 1);
  s.meta.count('trials', 1);
  const today = TRIALS.power.filter((_, i) => paid(p, run.day, i)).length;
  s.meta.best('trials.day', today);
  if (today === TRIALS.power.length && !p.keys.includes(run.day)) {
    p.keys.push(run.day);
    news.push('key:trials');
    p.chests.push({ day: run.day, choice: SLOTS.slice(0, TRIALS.choice).map((slot) => s.loot.rollItem(power, 'boss', undefined, slot)) });
  }
  tell(s);
}

/** First entry fixes Power and rules. true: already entered today. */
function begin(p: Part, { day, index, trial: { power, difficulty } }: Pick<NonNullable<Part['run']>, 'day' | 'index' | 'trial'>): boolean {
  const begun = (p.begun ??= {}), key = keyOf(day, index), again = key in begun;
  if (!again) begun[key] = { power, difficulty };
  return again;
}

/** A trial from the board is running, not a world built past it. */
const live = (s: Sim): boolean => s.w.run.kind === 'trial' && s.w.profile.parts.trials?.run?.seed === s.w.run.seed;

/**
 * Daily trials. app sends date and time via the clock command. Day, list and rewards are in progress, the screen reads mod.trials.
 * A new day comes no earlier than 20 h after the last, so moving the clock forward only spends future dates.
 */
export const trials: Module<'trials'> = {
  name: 'trials',
  api: (s) => ({
    active: () => s.w.run.kind === 'trial',
    ended(run: Run, how) { const p = s.w.profile.parts.trials; if (!p) return; if (how === 'win' && p.run?.seed === run.seed) reward(s); p.run = null; },
  }),
  start(s) {
    s.w.mod.trials = blank();
    tell(s);
    if (!live(s)) return;
    const p = part(s), { day, index, trial: t, again } = p.run!;
    // A repeat after leaving or dying is empty too: else the first chests could be farmed any number of times.
    s.w.mod.loot.barren = !!again || paid(p, day, index);
    // But the day's first win counts toward runs, whatever entry it was.
    s.w.mod.loot.idle = paid(p, day, index);
    // Item Power as the hero's: the hard trial bonus and easy one's slack stay on foes.
    s.loot.lend(t.slot, t.family, Math.max(1, t.power - TRIALS.power[index]));
  },
  // After loading, the lists in world and progress are different objects.
  resume(s) {
    s.w.mod.trials ??= blank();
    const { run } = s.w.profile.parts.trials ?? {};
    // Trial from a record that didn't remember started ones yet.
    if (run) begin(part(s), run);
    // Record where the issued item had been taken off: it's in hand again.
    const { bag, worn } = s.w.profile, given = live(s) ? bag.find((it) => it.temporary && worn[it.slot] !== it.uid) : null;
    if (given) s.command({ type: 'equip', uid: given.uid });
    tell(s);
  },
  steps: {
    settle(s) {
      const { run, mod, time } = s.w;
      if (mod.trials.endAt && !run.over && time >= mod.trials.endAt) s.campaign.over('win');
    },
  },
  on: {
    kill(s, e) {
      const { run, mod, env } = s.w;
      if (e.reward <= 0 || (e.rank !== 'boss' && e.rank !== 'guard') || run.done || run.over || !live(s)) return;
      run.done = true;
      env.warmTarget = 1;
      mod.trials.endAt = s.w.time + AFTER;
      reward(s);
    },
    runOver(s, e) { if (!live(s)) return; if (e.result === 'win') reward(s); part(s).run = null; },
  },
  commands: {
    clock(s, c) { Object.assign(s.w.mod.trials, { date: c.date, now: c.now }); tick(s); },
    trialStart(s, c) {
      const { run, profile, mod } = s.w, p = part(s), t = p.list[c.index], scrap = profile.parts.loot?.scrap?.uids ?? [];
      if (run.kind !== 'camp' || !s.campaign.unlocked('service:trials') || !t || c.date !== p.day) return s.emit('denied', { what: 'trialStart' });
      if (profile.wagon.filter((it) => !scrap.includes(it.uid)).length > STORAGE.wagon) return s.emit('denied', { what: 'wagon' });
      if (mod.campaign.away) return;
      const seed = hashText(`${p.day}:${c.index}`);
      const again = begin(p, { day: p.day, index: c.index, trial: t });
      p.run = { day: p.day, index: c.index, seed, trial: { ...t }, ...(again ? { again } : {}) };
      t.tried = true;
      mod.campaign.away = true;
      s.emit('travel', { spec: { kind: 'trial', level: t.level, difficulty: t.difficulty, power: t.power, seed, conditions: [...t.conditions] } });
    },
    trialPick(s, c) {
      const p = part(s), item = p.chests[0]?.choice[c.index];
      if (!item || s.w.run.kind !== 'camp') return s.emit('denied', { what: 'trialPick' });
      p.chests.shift();
      hand(s, item);
      tell(s);
    },
  },
};
