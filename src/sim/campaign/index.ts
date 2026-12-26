import type { Module, Sim } from '../../core/api.ts';
import type { Drop, Run, RunSpec } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { ARTIFACT_GIFTS, LEVEL, STORAGE } from '../../data/rules.ts';
import { due, homeRun, levelOpen, levelRun, light, open, stage } from './rules.ts';

export { firstRun, homeRun } from './rules.ts';

/** Итоги вылазки: числа на миг её конца. Что нового, лежит рядом в news. */
export interface Summary extends Pick<Run, 'level' | 'difficulty' | 'kills' | 'secrets' | 'xp' | 'embers' | 'found'> {
  result: 'win' | 'lost' | 'left';
  seconds: number;
  levelFrom: number; levelTo: number;
}
interface State {
  light: number; stage: number;
  /** Уровень героя в начале вылазки. */
  levelFrom: number;
  /** Что открылось и получено за вылазку: 'person:zahar', 'lens:heat', 'artifact:top', 'achievement:dodger'. */
  news: string[];
  /** Конец прогулки после маяка, 0 — маяк не горит. */
  walkUntil: number;
  /** Маяк загорится в это время: сначала босс доигрывает гибель. Нет или 0 — ждать нечего. */
  lightAt?: number;
  /** Маяк этого уровня горит впервые. */
  first?: boolean;
  /** Есть, когда вылазка кончилась. */
  summary: Summary | null;
  /** Уже просили app увезти: второе нажатие не шлёт второй travel. */
  away: boolean;
}
declare module '../../core/types.ts' {
  interface ModuleState { campaign: State }
  /** closed: чем кончилась последняя вылазка, '' — ещё идёт. Чтобы conclude не засчитал её второй раз. */
  interface ProfileParts { campaign?: { closed: Run['over'] } }
}
/** Вылазка кончилась без своего мира, см. conclude. Мир уже лагерь, run — прежняя вылазка. */
declare module '../../core/api.ts' {
  /** Место T88: 'win' значит «забрать», терять ничего не нужно. Рекорд и конец спуска. */
  interface AbyssApi { ended?(run: Run, over: 'win' | 'left' | 'lost'): void }
  /** Место T89: 'win' — испытание пройдено, но награда могла не успеть. Выданную вещь уже убрал loot. */
  interface TrialsApi { ended?(run: Run, over: 'win' | 'left' | 'lost'): void }
}

const blank = (s: Sim): State => ({ light: 0, stage: 0, levelFrom: s.w.profile.level, news: [], walkUntil: 0, summary: null, away: false });
const seed = (s: Sim): number => Math.floor(s.rnd('level') * 4294967296);

/** Открыть всё положенное, чего ещё нет. */
function sync(s: Sim): void {
  const { profile: p, mod } = s.w, m = mod.campaign;
  m.light = light(p);
  m.stage = stage(p);
  for (const id of due(p)) {
    if (p.unlocked.includes(id)) continue;
    open(p, id);
    m.news.push(id);
    s.emit('unlock', { id });
  }
}

/** Первая победа над боссом. Вещь сразу у героя, а не на земле: уход с прогулки её не теряет. */
function prize(s: Sim): void {
  const { run } = s.w;
  if (!data.levels[run.level].boss) return;
  const item = s.loot.rollItem(run.power, 'boss', run.difficulty === 'dusk' ? 'rare' : 'legendary');
  s.loot.give(item);
  s.emit('pickup', { kind: 'item', amount: 1, ref: '', item, ...(s.w.profile.wagon.includes(item) ? { wagon: true } : {}) });
}

/** Обещанный артефакт, если его сундук остался закрытым. Только в лагере и на итогах: там находка сразу у героя. */
function promised(s: Sim): void {
  const { profile: p } = s.w, me = s.hero.actor();
  for (const [level, ref] of Object.entries(ARTIFACT_GIFTS)) {
    if (p.beacons.dusk > data.levels[level].number && !p.artifacts.includes(ref)) s.loot.drop('artifact', me.x, me.z, { ref });
  }
}

/** На прогулке врагов нет: оставшиеся рассыпаются без наград. */
function calm(s: Sim): void {
  for (const a of [...s.w.actors]) {
    if (a.team !== 'foe' || a.dead) continue;
    a.reward = a.charge = 0;
    s.combat.kill(a, 0, 'beacon');
  }
  for (const list of [s.w.shots, s.w.zones]) for (const o of list) if (o.team === 'foe') o.dead = true;
}

/** Маяк загорелся: тепло пошло, камера уходит к нему. */
function shine(s: Sim): void {
  const { run, env, mod, time } = s.w, me = s.hero.actor();
  mod.campaign.lightAt = 0;
  env.warmTarget = 1;
  // героя в это время ничто не тронет
  me.wardUntil = Math.max(me.wardUntil, time + LEVEL.beaconSafe);
  s.emit('lit', { level: run.level, first: !!mod.campaign.first });
}

/** Уровень пройден сразу, а маяк загорится через wait секунд, когда босс на x, z договорит своё. */
function beacon(s: Sim, wait = 0, { x, z }: { x: number; z: number } = s.hero.actor()): void {
  const { run, profile, mod, time } = s.w;
  if (run.kind !== 'campaign' || run.done || run.over) return;
  const first = data.levels[run.level]?.number === profile.beacons[run.difficulty];
  run.done = true;
  mod.campaign.walkUntil = time + wait + LEVEL.beaconWalk;
  mod.campaign.lightAt = time + wait;
  mod.campaign.first = first;
  if (first) profile.beacons[run.difficulty]++;
  s.meta.count('runs', 1);
  // Угольки маяка кладёт loot.
  s.emit('beacon', { level: run.level, difficulty: run.difficulty, first, wait, x, z });
  sync(s);
  if (first) prize(s);
  calm(s);
  const me = s.hero.actor();
  me.wardUntil = Math.max(me.wardUntil, time + wait + LEVEL.beaconSafe);
  if (!wait) shine(s);
}

function over(s: Sim, result: Summary['result']): void {
  const { run } = s.w;
  if (run.over || run.kind === 'camp') return;
  if (result === 'win' && !run.done) {
    if (run.kind === 'campaign') beacon(s);
    // Испытание считает само: повтор в тот же день завершённой вылазкой не считается.
    else if (run.kind === 'abyss') s.meta.count('runs', 1);
    run.done = true;
  }
  if (s.w.mod.campaign.lightAt) shine(s);
  // Разбор до счёта потерь и до итогов: на кону то, что есть у героя.
  if (run.kind === 'abyss') s.loot.settleScrap();
  // Маяк уже горит: что бы ни случилось потом, это победа.
  run.over = run.done ? 'win' : result;
  s.w.profile.parts.campaign = { closed: run.over };
  s.emit('runOver', { result: run.over });
}

const summary = (run: Run, result: Summary['result'], seconds: number, levelFrom: number, levelTo: number): Summary => {
  const { level, difficulty, kills, secrets, xp, embers, found } = run;
  return { result, level, difficulty, kills, secrets, xp, embers, found: [...found], seconds, levelFrom, levelTo };
};

/**
 * app/save не смог продолжить вылазку (Ended). app строит новое место и сразу зовёт conclude, до первого шага:
 *   const s = createSim(homeRun(profile, ended.run, seed), profile, o); conclude(s, ended);
 * Обычная вылазка — добровольный возврат, Бездна — «забрать». Опыт и подобранное уже в прогрессе,
 * лежавшее на земле отдаётся здесь. Итоги в mod.campaign.summary лагеря.
 */
export function conclude(s: Sim, ended: { run: Run; over: 'win' | 'left' | 'lost'; drops: Drop[]; seconds: number }): void {
  const { over: how } = ended, { profile, mod } = s.w, closed = profile.parts.campaign?.closed, home = s.w.run.kind === 'camp';
  let { run } = ended;
  // Закрыли на экране итогов: всё засчитано ещё там.
  if (!closed) {
    run = { ...run, ...collect(s, ended.drops.splice(0), run) };
    if (how === 'win') s.loot.complete(run);
    if (run.kind === 'abyss') { s.meta.count('runs', 1); s.abyss.ended?.(run, how); }
    if (run.kind === 'trial') s.trials.ended?.(run, how);
    if (home) profile.parts.campaign = { closed: how };
  }
  if (home) mod.campaign.summary ??= summary(run, closed || how, ended.seconds, profile.level, profile.level);
}

/** Поднять лежавшее. Не через s.loot.drop: прибавка к уголькам в amount уже есть. */
function collect(s: Sim, drops: Drop[], run: Run): Pick<Run, 'embers' | 'found'> {
  const { profile, mod } = s.w, found = [...run.found];
  let { embers } = run;
  for (const d of drops) {
    if (d.dead) continue;
    if (d.kind === 'item' && d.item && !found.includes(d.item.uid)) { s.loot.give(d.item); found.push(d.item.uid); }
    if (d.kind === 'embers') { s.loot.embers(d.amount, 'drop'); embers += d.amount; }
    if (d.kind === 'artifact' && !profile.artifacts.includes(d.ref)) { s.artifacts.own(d.ref); mod.campaign.news.push(`artifact:${d.ref}`); }
    if (d.kind === 'note' && !profile.notes.includes(d.ref)) profile.notes.push(d.ref);
  }
  // Это добыча прежней вылазки. Новое место, а до первого маяка это снова 1-1, начинает счёт с нуля.
  s.w.run.embers = 0;
  s.w.run.found = [];
  return { embers, found };
}

/** Просьба к app, одна на место. */
function leave(s: Sim, spec: () => RunSpec): void {
  const m = s.w.mod.campaign;
  if (m.away) return;
  m.away = true;
  s.emit('travel', { spec: spec() });
}

/**
 * Свет, порядок уровней, открытия, маяк, прогулка и конец вылазки.
 * goHome в вылазке кончает её (runOver, экран итогов), на итогах увозит: travel в лагерь, до первого маяка снова в 1-1.
 * counters.runs — завершённые вылазки. Нет вылазки (новая версия игры): conclude.
 */
export const campaign: Module<'campaign'> = {
  name: 'campaign',
  api: (s) => ({
    beacon: () => beacon(s),
    over: (result) => over(s, result),
    unlocked: (id) => s.w.profile.unlocked.includes(id),
  }),
  start(s) {
    const { run, env, profile } = s.w;
    s.w.mod.campaign = blank(s);
    sync(s);
    if (run.kind !== 'camp') { profile.parts.campaign = { closed: '' }; return; }
    env.warm = env.warmTarget = 1;
    promised(s);
  },
  // Запись могла быть сделана до появления раздела или новой строки открытий.
  resume(s) {
    const m = (s.w.mod.campaign ??= blank(s));
    // Игру закрыли между просьбой и отъездом.
    m.away = false;
    sync(s);
  },
  steps: { settle(s) {
    const { run, mod, time } = s.w, { lightAt } = mod.campaign;
    if (!run.done || run.over || run.kind !== 'campaign') return;
    if (lightAt && time >= lightAt) shine(s);
    if (time >= mod.campaign.walkUntil) over(s, 'win');
  } },
  on: {
    // У призванных и первой половины двойника награды нет: бой ещё идёт.
    kill(s, e) { if (e.reward > 0 && (e.rank === 'boss' || e.rank === 'guard')) beacon(s, e.def === 'snuffer' ? LEVEL.farewell.snuffer : LEVEL.farewell[e.rank], e); },
    spawn(s, e) { if (s.w.run.done && s.w.run.kind === 'campaign' && s.actor(e.actor)?.team === 'foe') calm(s); },
    levelUp: sync,
    achievement(s, e) { s.w.mod.campaign.news.push(`achievement:${e.id}`); },
    pickup(s, e) { if (e.kind === 'artifact') s.w.mod.campaign.news.push(`artifact:${e.ref}`); },
    // Не в over(): опыт и счёт врагов этого же шага другие модули дописывают, пока раздаются события.
    runOver(s, e) {
      const { run, profile, mod, time } = s.w;
      mod.campaign.summary = summary(run, e.result, time - run.startedAt, mod.campaign.levelFrom, profile.level);
      if (run.kind === 'campaign') promised(s);
    },
  },
  commands: {
    goHome(s) {
      const { run, profile } = s.w;
      if (run.kind === 'camp') s.emit('denied', { what: 'goHome' });
      else if (!run.over) over(s, 'left');
      else leave(s, () => homeRun(profile, run, seed(s)));
    },
    travel(s, c) {
      const { run, profile } = s.w, scrap = profile.parts.loot?.scrap?.uids ?? [];
      if (run.kind !== 'camp' || !levelOpen(profile, c.level, c.difficulty)) s.emit('denied', { what: 'travel' });
      else if (profile.wagon.filter((it) => !scrap.includes(it.uid)).length > STORAGE.wagon) s.emit('denied', { what: 'wagon' });
      else leave(s, () => levelRun(c.level, c.difficulty, seed(s)));
    },
  },
  content: {
    props: {
      // Ставит level, пока житель не спасён. Засчитывает спасение маяк, а не разговор.
      rescue: {
        usable: (_s, p) => p.state === 'idle',
        use(s, p) { s.level.setProp(p, 'free'); s.emit('say', { who: data.levels[s.w.run.level].rescue, id: 'rescue' }); },
      },
    },
  },
};
