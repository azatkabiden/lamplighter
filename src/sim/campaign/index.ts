import type { Module, Sim } from '../../core/api.ts';
import type { Run } from '../../core/types.ts';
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
  /** Есть, когда вылазка кончилась. */
  summary: Summary | null;
}
declare module '../../core/types.ts' {
  interface ModuleState { campaign: State }
}

const blank = (s: Sim): State => ({ light: 0, stage: 0, levelFrom: s.w.profile.level, news: [], walkUntil: 0, summary: null });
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

function beacon(s: Sim): void {
  const { run, profile, env, mod, time } = s.w;
  if (run.kind !== 'campaign' || run.done || run.over) return;
  const first = data.levels[run.level]?.number === profile.beacons[run.difficulty];
  run.done = true;
  env.warmTarget = 1;
  mod.campaign.walkUntil = time + LEVEL.beaconWalk;
  if (first) profile.beacons[run.difficulty]++;
  s.meta.count('runs', 1);
  // Угольки маяка, а за первую победу над боссом вещь и линзу кладёт loot.
  s.emit('beacon', { level: run.level, difficulty: run.difficulty, first });
  sync(s);
  calm(s);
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
  // Маяк уже горит: что бы ни случилось потом, это победа.
  run.over = run.done ? 'win' : result;
  s.emit('runOver', { result: run.over });
}

/**
 * Свет, порядок уровней, открытия, маяк, прогулка и конец вылазки.
 * goHome в вылазке кончает её (runOver, экран итогов), на итогах увозит: travel в лагерь, до первого маяка снова в 1-1.
 * counters.runs — завершённые вылазки.
 */
export const campaign: Module<'campaign'> = {
  name: 'campaign',
  api: (s) => ({
    beacon: () => beacon(s),
    over: (result) => over(s, result),
    unlocked: (id) => s.w.profile.unlocked.includes(id),
  }),
  start(s) {
    const { run, env } = s.w;
    s.w.mod.campaign = blank(s);
    sync(s);
    if (run.kind !== 'camp') return;
    env.warm = env.warmTarget = 1;
    promised(s);
  },
  // Запись могла быть сделана до появления раздела или новой строки открытий.
  resume(s) { s.w.mod.campaign ??= blank(s); sync(s); },
  steps: { settle(s) { const { run, mod, time } = s.w; if (run.done && !run.over && run.kind === 'campaign' && time >= mod.campaign.walkUntil) over(s, 'win'); } },
  on: {
    // У призванных и первой половины двойника награды нет: бой ещё идёт.
    kill(s, e) { if (e.reward > 0 && (e.rank === 'boss' || e.rank === 'guard')) beacon(s); },
    spawn(s, e) { if (s.w.run.done && s.w.run.kind === 'campaign' && s.actor(e.actor)?.team === 'foe') calm(s); },
    levelUp: sync,
    achievement(s, e) { s.w.mod.campaign.news.push(`achievement:${e.id}`); },
    pickup(s, e) { if (e.kind === 'artifact') s.w.mod.campaign.news.push(`artifact:${e.ref}`); },
    // Не в over(): опыт и счёт врагов этого же шага другие модули дописывают, пока раздаются события.
    runOver(s, e) {
      const { run, profile, mod, time } = s.w, { level, difficulty, kills, secrets, xp, embers, found } = run;
      mod.campaign.summary = {
        result: e.result, level, difficulty, kills, secrets, xp, embers, found: [...found],
        seconds: time - run.startedAt, levelFrom: mod.campaign.levelFrom, levelTo: profile.level,
      };
      if (run.kind === 'campaign') promised(s);
    },
  },
  commands: {
    goHome(s) {
      const { run, profile } = s.w;
      if (run.kind === 'camp') s.emit('denied', { what: 'goHome' });
      else if (!run.over) over(s, 'left');
      else s.emit('travel', { spec: homeRun(profile, run, seed(s)) });
    },
    travel(s, c) {
      const { run, profile } = s.w;
      if (run.kind !== 'camp' || !levelOpen(profile, c.level, c.difficulty)) s.emit('denied', { what: 'travel' });
      else if (profile.wagon.length > STORAGE.wagon) s.emit('denied', { what: 'wagon' });
      else s.emit('travel', { spec: levelRun(c.level, c.difficulty, seed(s)) });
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
