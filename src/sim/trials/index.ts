import type { Module, Sim } from '../../core/api.ts';
import { hashText, makeRng, pick, type RngState } from '../../core/rng.ts';
import type { Difficulty, Item, Run, Slot } from '../../core/types.ts';
import { INCOME, incomePerRun, trialRules } from '../../data/formulas.ts';
import { data } from '../../data/index.ts';
import { STORAGE, TRIALS } from '../../data/rules.ts';

interface Trial {
  level: string; difficulty: Difficulty; power: number; conditions: string[];
  /** Вещь на время. */
  slot: 'melee' | 'ranged'; family: string;
  embers: number;
  /** Награда за эту дату уже выдана. */
  done: boolean;
  /** Сегодня его уже начинали: до победы только награда дня, без находок и опыта. */
  tried?: boolean;
}
interface Chest { day: string; choice: Item[] }
interface Part {
  day: string; list: Trial[];
  /** Когда приняли этот день: по часам, мс, и по времени игры, с. */
  at: number; played: number;
  /** Что награждено: 'дата:номер'. Отсюда ничего не убирают, поэтому перевод часов второй награды не даёт. */
  paid: string[];
  /** Что начинали, по тому же ключу: Сила и правила закреплены первым входом. Старые записи раздела не знают. */
  begun?: Record<string, Pick<Trial, 'power' | 'difficulty'>>;
  /** Открытые сундуки по порядку: первый ждёт выбора. За один день он бывает один. */
  chests: Chest[]; keys: string[];
  /** Идущее испытание. */
  run: { day: string; index: number; seed: number; trial: Trial; /** Повторный заход. */ again?: boolean } | null;
}
interface State {
  date: string; now: number;
  /** Остальное есть, когда доска Тихона открыта и день уже наступил. */
  day?: string; list?: Trial[];
  nextIn?: number; clock?: 'ok' | 'early' | 'back';
  chest?: 'closed' | 'open' | 'taken'; chestDay?: string; choice?: Item[];
  /** Страж испытания повержен: когда показать итоги. */
  endAt?: number;
}
declare module '../../core/types.ts' {
  interface ModuleState { trials: State }
  interface ProfileParts { trials?: Part }
}

const WAIT = TRIALS.resetHours * 3600, DAY = 24 * 3600;
/** Столько секунд после победы, чтобы увидеть её и подобрать находки. */
const AFTER = 4;
const SLOTS: Slot[] = ['melee', 'ranged', 'armor'];

const blank = (): State => ({ date: '', now: 0 });
const part = (s: Sim): Part => (s.w.profile.parts.trials ??= { day: '', list: [], at: 0, played: 0, paid: [], chests: [], keys: [], run: null });
const played = (s: Sim): number => s.w.profile.playSeconds + s.w.time;
const keyOf = (day: string, index: number): string => `${day}:${index}`;
const paid = (p: Part, day: string, index: number): boolean => p.paid.includes(keyOf(day, index));

// ───────────── Три вылазки дня

/** Сила героя по самым сильным вещам, включая сумку и сундук: снять вещи ради лёгкого испытания нельзя. */
function strength(s: Sim): number {
  const { bag, chest } = s.w.profile, all = [...bag, ...chest].filter((it) => !it.temporary);
  return SLOTS.reduce((sum, slot) => sum + all.reduce((v, it) => (it.slot === slot ? Math.max(v, it.power) : v), 1), 0) / SLOTS.length;
}
const openTo = (s: Sim): Difficulty => (s.campaign.unlocked('difficulty:dark') ? 'dark' : s.campaign.unlocked('difficulty:night') ? 'night' : 'dusk');

/** count условий, которые сочетаются. */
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

/** Р и награда по нынешней Силе героя, пока испытание не начинали. Остальное решила дата. */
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

// ───────────── Часы

/** Сколько ещё ждать новой даты, с. Часы ушли назад: считаем время игры. */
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
  // Срок вышел, а полночь ещё нет: часового пояса мы не знаем, но позже суток от начала дня она не наступит.
  if (!wants && m.date === p.day) m.nextIn = Math.max(0, p.at / 1000 + DAY - m.now / 1000);
  m.chest = first ? 'open' : p.keys.includes(p.day) ? 'taken' : 'closed';
  m.chestDay = first?.day ?? (m.chest === 'taken' ? p.day : '');
  m.choice = first?.choice ?? [];
}

/** Время от app: сменить день, если пора. Дата, которая уже была, вернётся со своими отметками о наградах. */
function tick(s: Sim): void {
  const m = s.w.mod.trials;
  if (m.date && s.campaign.unlocked('service:trials') && s.w.profile.beacons.dusk > 0) {
    const p = part(s);
    if (!p.day || (m.date !== p.day && wait(s, p) <= 0 && (m.date > p.day || m.now < p.at))) Object.assign(p, { day: m.date, at: m.now, played: played(s), list: draw(s, m.date) });
    else if (s.w.run.kind === 'camp') p.list.forEach((t, i) => { if (!t.done) fit(s, t, p.day, i); });
  }
  tell(s);
}

// ───────────── Награды

function hand(s: Sim, item: Item): void {
  s.loot.give(item);
  s.emit('pickup', { kind: 'item', amount: 1, ref: '', item, ...(s.w.profile.wagon.includes(item) ? { wagon: true } : {}) });
}

/** Испытание пройдено. Один раз за дату, откуда бы ни позвали. */
function reward(s: Sim): void {
  const p = part(s), { run } = p;
  if (!run || paid(p, run.day, run.index)) return;
  p.paid.push(keyOf(run.day, run.index));
  const { power, embers } = run.trial;
  // За время вылазки день мог смениться: тогда на доске уже другие.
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

/** Первый вход закрепляет Силу и правила. true: сегодня сюда уже входили. */
function begin(p: Part, { day, index, trial: { power, difficulty } }: Pick<NonNullable<Part['run']>, 'day' | 'index' | 'trial'>): boolean {
  const begun = (p.begun ??= {}), key = keyOf(day, index), again = key in begun;
  if (!again) begun[key] = { power, difficulty };
  return again;
}

/** Идёт испытание с доски, а не мир, собранный мимо неё. */
const live = (s: Sim): boolean => s.w.run.kind === 'trial' && s.w.profile.parts.trials?.run?.seed === s.w.run.seed;

/**
 * Испытания дня. Дату и часы шлёт app командой clock. День, список и награды лежат в прогрессе, экран читает mod.trials.
 * Новый день наступает не раньше 20 ч после прошлого, поэтому перевод часов вперёд только тратит будущие даты.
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
    // Повтор после ухода или гибели тоже пуст: иначе первые сундуки собирали бы сколько угодно раз.
    s.w.mod.loot.barren = !!again || paid(p, day, index);
    // А вот в счёт вылазок идёт первая победа дня, с какого бы захода она ни была.
    s.w.mod.loot.idle = paid(p, day, index);
    // Сила вещи как у героя: добавка трудного испытания и поблажка лёгкого остаются на врагах.
    s.loot.lend(t.slot, t.family, Math.max(1, t.power - TRIALS.power[index]));
  },
  // После загрузки списки в мире и в прогрессе это уже разные объекты.
  resume(s) {
    s.w.mod.trials ??= blank();
    const { run } = s.w.profile.parts.trials ?? {};
    // Испытание из записи, где начатое ещё не помнили.
    if (run) begin(part(s), run);
    // Запись, где выданное успели снять: оно снова в руках.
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
