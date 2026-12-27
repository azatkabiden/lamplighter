import type { Module, Sim } from '../../core/api.ts';
import type { Drop, Run, RunSpec } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { ARTIFACT_GIFTS, LEVEL, STORAGE } from '../../data/rules.ts';
import { due, homeRun, levelOpen, levelRun, light, open, stage } from './rules.ts';

export { firstRun, homeRun } from './rules.ts';

/** Run results: numbers at the moment it ended. What's new is next to it in news. */
export interface Summary extends Pick<Run, 'level' | 'difficulty' | 'kills' | 'secrets' | 'xp' | 'embers' | 'found'> {
  result: 'win' | 'lost' | 'left';
  seconds: number;
  levelFrom: number; levelTo: number;
}
interface State {
  light: number; stage: number;
  /** Hero level at run start. */
  levelFrom: number;
  /** What was unlocked and gained during the run: 'person:zahar', 'lens:heat', 'artifact:top', 'achievement:dodger'. */
  news: string[];
  /** End of the stroll after the beacon, 0: the beacon isn't lit. */
  walkUntil: number;
  /** The beacon lights at this time: the boss finishes dying first. None or 0: nothing to wait for. */
  lightAt?: number;
  /** This level's beacon lights for the first time. */
  first?: boolean;
  /** Present once the run has ended. */
  summary: Summary | null;
  /** Already asked app to take us away: a second press sends no second travel. */
  away: boolean;
}
declare module '../../core/types.ts' {
  interface ModuleState { campaign: State }
  /** closed: how the last run ended, '' = still going. So conclude doesn't count it twice. */
  interface ProfileParts { campaign?: { closed: Run['over'] } }
}
/** The run ended without its world, see conclude. The world is already camp, run is the previous run. */
declare module '../../core/api.ts' {
  /** T88 spot: 'win' means "take", nothing to lose. Record and end of descent. */
  interface AbyssApi { ended?(run: Run, over: 'win' | 'left' | 'lost'): void }
  /** T89 spot: 'win' means the trial is passed, but the reward may not have arrived. loot already removed a granted item. */
  interface TrialsApi { ended?(run: Run, over: 'win' | 'left' | 'lost'): void }
}

const blank = (s: Sim): State => ({ light: 0, stage: 0, levelFrom: s.w.profile.level, news: [], walkUntil: 0, summary: null, away: false });
const seed = (s: Sim): number => Math.floor(s.rnd('level') * 4294967296);

/** Unlock everything due that's still missing. */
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

/** First boss win. The item goes to the hero at once, not on the ground: leaving the stroll doesn't lose it. */
function prize(s: Sim): void {
  const { run } = s.w;
  if (!data.levels[run.level].boss) return;
  const item = s.loot.rollItem(run.power, 'boss', run.difficulty === 'dusk' ? 'rare' : 'legendary');
  s.loot.give(item);
  s.emit('pickup', { kind: 'item', amount: 1, ref: '', item, ...(s.w.profile.wagon.includes(item) ? { wagon: true } : {}) });
}

/** Promised artifact, if its chest stayed closed. Only in camp and on results: the find goes to the hero at once there. */
function promised(s: Sim): void {
  const { profile: p } = s.w, me = s.hero.actor();
  for (const [level, ref] of Object.entries(ARTIFACT_GIFTS)) {
    if (p.beacons.dusk > data.levels[level].number && !p.artifacts.includes(ref)) s.loot.drop('artifact', me.x, me.z, { ref });
  }
}

/** No foes on the stroll: the remaining ones scatter without rewards. */
function calm(s: Sim): void {
  for (const a of [...s.w.actors]) {
    if (a.team !== 'foe' || a.dead) continue;
    a.reward = a.charge = 0;
    s.combat.kill(a, 0, 'beacon');
  }
  for (const list of [s.w.shots, s.w.zones]) for (const o of list) if (o.team === 'foe') o.dead = true;
}

/** Beacon lit: warmth spreads, the camera goes to it. */
function shine(s: Sim): void {
  const { run, env, mod, time } = s.w, me = s.hero.actor();
  mod.campaign.lightAt = 0;
  env.warmTarget = 1;
  // nothing touches the hero during this
  me.wardUntil = Math.max(me.wardUntil, time + LEVEL.beaconSafe);
  s.emit('lit', { level: run.level, first: !!mod.campaign.first });
}

/** The level is passed at once, and the beacon lights after wait seconds, once the boss at x, z has had its say. */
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
  // loot drops the beacon embers.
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
    // The trial counts itself: a same-day repeat doesn't count as a finished run.
    else if (run.kind === 'abyss') s.meta.count('runs', 1);
    run.done = true;
  }
  if (s.w.mod.campaign.lightAt) shine(s);
  // Salvage before counting losses and results: what the hero has is at stake.
  if (run.kind === 'abyss') s.loot.settleScrap();
  // Beacon already lit: whatever happens later, this is a win.
  run.over = run.done ? 'win' : result;
  s.w.profile.parts.campaign = { closed: run.over };
  s.emit('runOver', { result: run.over });
}

const summary = (run: Run, result: Summary['result'], seconds: number, levelFrom: number, levelTo: number): Summary => {
  const { level, difficulty, kills, secrets, xp, embers, found } = run;
  return { result, level, difficulty, kills, secrets, xp, embers, found: [...found], seconds, levelFrom, levelTo };
};

/**
 * app/save couldn't resume the run (Ended). app builds a new place and immediately calls conclude, before the first tick:
 *   const s = createSim(homeRun(profile, ended.run, seed), profile, o); conclude(s, ended);
 * A normal run is a voluntary return, the Abyss is "take". XP and picked-up items are already in progress,
 * what lay on the ground is handed out here. Results go to mod.campaign.summary of the camp.
 */
export function conclude(s: Sim, ended: { run: Run; over: 'win' | 'left' | 'lost'; drops: Drop[]; seconds: number }): void {
  const { over: how } = ended, { profile, mod } = s.w, closed = profile.parts.campaign?.closed, home = s.w.run.kind === 'camp';
  let { run } = ended;
  // Closed on the results screen: everything was counted back there.
  if (!closed) {
    run = { ...run, ...collect(s, ended.drops.splice(0), run) };
    if (how === 'win') s.loot.complete(run);
    if (run.kind === 'abyss') { s.meta.count('runs', 1); s.abyss.ended?.(run, how); }
    if (run.kind === 'trial') s.trials.ended?.(run, how);
    if (home) profile.parts.campaign = { closed: how };
  }
  if (home) mod.campaign.summary ??= summary(run, closed || how, ended.seconds, profile.level, profile.level);
}

/** Pick up what lay there. Not via s.loot.drop: the ember bonus is already in amount. */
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
  // This is the previous run's loot. A new place, and before the first beacon that's 1-1 again, starts counting from zero.
  s.w.run.embers = 0;
  s.w.run.found = [];
  return { embers, found };
}

/** Request to app, one per place. */
function leave(s: Sim, spec: () => RunSpec): void {
  const m = s.w.mod.campaign;
  if (m.away) return;
  m.away = true;
  s.emit('travel', { spec: spec() });
}

/**
 * Light, level order, unlocks, beacon, stroll and end of run.
 * goHome during a run ends it (runOver, results screen), on results it takes you away: travel to camp, before the first beacon to 1-1 again.
 * counters.runs: finished runs. No run (new game version): conclude.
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
  // The record may have been made before the section or a new unlock row appeared.
  resume(s) {
    const m = (s.w.mod.campaign ??= blank(s));
    // Game closed between the request and the departure.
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
    // Summons and the first half of a twin give no reward: the fight goes on.
    kill(s, e) { if (e.reward > 0 && (e.rank === 'boss' || e.rank === 'guard')) beacon(s, e.def === 'snuffer' ? LEVEL.farewell.snuffer : LEVEL.farewell[e.rank], e); },
    spawn(s, e) { if (s.w.run.done && s.w.run.kind === 'campaign' && s.actor(e.actor)?.team === 'foe') calm(s); },
    levelUp: sync,
    achievement(s, e) { s.w.mod.campaign.news.push(`achievement:${e.id}`); },
    pickup(s, e) { if (e.kind === 'artifact') s.w.mod.campaign.news.push(`artifact:${e.ref}`); },
    // Not in over(): other modules still add this tick's XP and foe count while events are dispatched.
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
      // level sets it until the resident is rescued. The beacon counts the rescue, not the talk.
      rescue: {
        usable: (_s, p) => p.state === 'idle',
        use(s, p) { s.level.setProp(p, 'free'); s.emit('say', { who: data.levels[s.w.run.level].rescue, id: 'rescue' }); },
      },
    },
  },
};
