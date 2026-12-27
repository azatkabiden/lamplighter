import type { Sim } from '../../src/core/api.ts';
import { hypot } from '../../src/core/math.ts';
import { chance, int } from '../../src/core/rng.ts';
import type { RngState } from '../../src/core/rng.ts';
import type { Id, Vec } from '../../src/core/types.ts';
import { tileOf } from './eyes.ts';
import type { Eyes } from './eyes.ts';
import type { Act } from './fight.ts';
import type { Skill } from './skill.ts';
import { STAY } from './words.ts';

interface Goal { key: string; id: Id; kind: 'use' | 'hit' | 'drop' | 'foe' | 'edge' | 'look' | 'ride'; x: number; z: number; r: number }
/** Common level props: how much they pull, m of path. The rest with an E prompt — on the way. */
const PULL: Record<string, number> = { rest: 25, rescue: 12, 'forest.lift': 12, watchfire: 14, chest: 12, 'swamp.rescue': 12, 'mines.rescue': 12, 'swamp.bell': 8, 'mines.switch': 14, 'swamp.raft': 12, 'mines.cage': 12, 'pass.rescue': 12, 'pass.gondola': 12, 'pass.mirror': 14, 'pass.brazier': 8, 'city.portal.forest': 16, 'city.portal.swamp': 16, 'city.portal.mines': 16, 'city.portal.pass': 16, 'city.tram-light': 14, 'city.tram': 12, 'city.window': 6 };
/** Without them you can't go on or a townsperson isn't saved: always taken, the rest by curiosity. */
const MUST = new Set(['rest', 'rescue', 'forest.lift', 'swamp.rescue', 'mines.rescue', 'pass.rescue', 'watchfire', 'city.tram-light']);
/** Abyss descent: first nearby finds, then further down. */
const DOWN = -15;
/** Reclaimed raft: only when nowhere else on this shore. Rode: does without it this many seconds. */
const AGAIN = { pull: -1000, rest: 120 };

const SINGER = 'mines.singer.';

/** Fewer than this many cells around — a pocket, not a place. */
const BOXED = 100;

/** How short of the target is acceptable. For a prop — its size and arm. */
const NEAR: Partial<Record<Goal['kind'], number>> = { foe: 2.5, edge: 0.4, look: 0.4, ride: 0.4, drop: 1.2 };

/** Walkthrough: finds, props, foes, edge of the known. Memory shared for the run. */
export function makeWalk(s: Sim, eyes: Eyes, skill: Skill, rng: RngState, memory: { skip: Map<string, number>; fails: Map<string, number>; ask: Map<string, boolean> }) {
  const { road, things, foes } = eyes, { skip, fails, ask } = memory;
  /** Prop state when headed to it: changed — done. */
  let mark = '';
  let goal: Goal | null = null, way: Vec[] = [], until = 0, bestLeft = 1e9, bestAt = 0, farAt = 1e9, roam = { dir: STAY, until: 0 };

  /** Path to goal after flood. false — no longer reachable. */
  function lay(g: Goal): boolean {
    const c = road.cell(g.x, g.z, NEAR[g.kind] ?? g.r + 1.2);
    way = c < 0 ? [] : road.path(c, s.hero.actor());
    return c >= 0;
  }
  /** A far goal is kept while the path shrinks: two distant ones would interrupt each other endlessly otherwise. A find is picked up on the way. */
  function keep(): boolean {
    const g = goal!;
    if (g.id || (g.kind === 'edge' && !road.dim(g.x, g.z)) || !road.flood(s.hero.actor())) return false;
    const c = road.cell(g.x, g.z, NEAR[g.kind]!), left = c < 0 ? 1e9 : road.far(c), near = choose(true, g.kind === 'edge' ? left : 1e9);
    if (near) { goal = near; return true; }
    if (left > farAt - 0.5) return false;
    farAt = left;
    return lay(g);
  }

  const tuned = (id: Id, def: string): boolean => { const m = s.w.mod.mines?.songs[s.prop(id)?.data.room ?? 0]; return !!m && m.melody[m.at] === Number(def.slice(SINGER.length)); };
  /** Bell, lever and signal can be pulled endlessly: once is enough. */
  function used(): boolean {
    const p = goal?.kind === 'use' ? s.prop(goal.id) : null;
    if (!p || p.state === mark || p.def.startsWith(SINGER)) return false;
    ask.set(goal!.key, false);
    return true;
  }
  const wants = (key: string): boolean => { let v = ask.get(key); if (v === undefined) ask.set(key, v = chance(rng, skill.curious)); return v; };
  const banned = (key: string): boolean => (skip.get(key) ?? 0) > s.w.time;

  /** close — only items and foes and only closer than limit: edge of known already picked. */
  function choose(close = false, limit = 1e9): Goal | null {
    const me = s.hero.actor();
    if (!road.flood(me)) return null;
    let best: Goal | null = null, low = limit;
    const offer = (g: Goal, near: number, pull: number): void => {
      if (banned(g.key)) return;
      const n = road.length(g.x, g.z, near);
      if (n >= 0 && n - pull < low) { low = n - pull; best = g; }
    };
    for (const t of things.values()) {
      const key = `${t.kind}${t.id}`;
      // While a fight goes somewhere, the descent is closed: first find stragglers.
      if (t.def === 'descent' && s.w.mod.level.rooms.some((r) => r.state === 'fight')) continue;
      if (t.kind === 'use' && t.def !== 'descent' && !MUST.has(t.def) && !t.def.startsWith(SINGER) && !wants(key)) continue;
      if (t.kind === 'hit' && t.r <= 0) continue;
      // Singing crystals: next note of the shown melody.
      if (t.def.startsWith(SINGER) && !tuned(t.id, t.def)) continue;
      offer({ key, id: t.id, kind: t.kind, x: t.x, z: t.z, r: t.r }, t.kind === 'drop' ? 1.2 : t.kind === 'ride' ? 0.6 : t.r + 1.2, t.kind === 'drop' ? 14 : t.def === 'descent' ? DOWN : t.kind === 'ride' && s.platform(t.id)?.data.done ? AGAIN.pull : (PULL[t.def] ?? 4));
    }
    if (s.w.run.done) return best;
    for (const m of foes.values()) offer({ key: `foe${m.id}`, id: m.id, kind: 'foe', x: m.x, z: m.z, r: m.r }, 2.5, 6);
    let n = 0;
    if (!close) for (const c of road.edge()) {
      // Edge goes near to far, no point beyond.
      if (road.far(c) >= low || n > 400) break;
      if (road.far(c) < 1.5) continue;
      n++;
      const at = road.at(c), key = `edge${Math.floor(at.x / 2)},${Math.floor(at.z / 2)}`;
      if (!banned(key)) { low = road.far(c); best = { key, id: 0, kind: 'edge', x: at.x, z: at.z, r: 0 }; break; }
    }
    // All known but no end: visit places looked at longest ago. A foe may have moved off.
    if (!best && !close) {
      let old = 6;
      for (const c of road.reached()) {
        const at = road.at(c), tile = tileOf(at.x, at.z), age = s.w.time - (eyes.looked.get(tile) ?? -60) - road.far(c) * 0.5;
        if (age > old && !banned(`look${tile}`)) { old = age; best = { key: `look${tile}`, id: 0, kind: 'look', x: at.x, z: at.z, r: 0 }; }
      }
    }
    // Picked the same platform again: waits since the earlier minute, or it'd sit in a standing car forever.
    if (best) { mark = s.prop((best as Goal).id)?.state ?? ''; lay(best); const c = road.cell((best as Goal).x, (best as Goal).z, 0.4); farAt = c < 0 ? 1e9 : road.far(c); if ((best as Goal).kind !== 'ride' || (best as Goal).key !== goal?.key) { bestLeft = 1e9; bestAt = s.w.time; } }
    return best;
  }

  function quit(): void {
    // No other road: returns to descent, cage and raft however many times it broke off.
    if (goal) { const n = (fails.get(goal.key) ?? 0) + 1, only = goal.kind === 'ride' || things.get(goal.id)?.def === 'descent'; fails.set(goal.key, n); skip.set(goal.key, s.w.time + (only ? 5 : n > 2 ? 600 : 10 * n)); }
    goal = null;
    roam = { dir: int(rng, 0, 8), until: s.w.time + 0.5 };
  }

  return {
    goal: (): string => goal?.key ?? '',
    /** null — nowhere else to go. */
    act(): Act | null {
      const me = s.hero.actor(), now = s.w.time, out: Act = { dir: STAY, aim: { x: me.x, z: me.z }, held: [], pressed: [] };
      const deck = me.platform ? s.platform(me.platform) : null;
      if (deck?.moving && deck.data.done) skip.set(`ride${deck.id}`, now + AGAIN.rest);
      if (now < roam.until) { out.dir = roam.dir; return out; }
      if (goal && (used() || (goal.id && goal.kind !== 'foe' && !things.has(goal.id)))) goal = null;
      if (goal?.kind === 'foe' && !foes.has(goal.id)) goal = null;
      if (!goal || (now > until && !s.w.hero.useLeft)) { if (!goal || !keep()) goal = choose(); until = now + (goal?.kind === 'edge' ? 1.5 : goal?.kind === 'look' ? 6 : 3); }
      if (!goal) {
        // Locked by the grid in a pocket it squeezed into: push in all directions.
        if (road.reached().length < BOXED) roam = { dir: int(rng, 0, 8), until: now + 1 };
        return null;
      }
      const d = hypot(goal.x - me.x, goal.z - me.z) - goal.r - me.r;
      out.aim = { x: goal.x, z: goal.z };
      if (goal.kind === 'use' && s.w.hero.useProp === goal.id) {
        out.held = ['use'];
        if (!s.w.hero.held.use) out.pressed = ['use'];
        if (now - bestAt > 6) quit();
        return out;
      }
      if (goal.kind === 'hit' && d < 0.9) { out.held = ['melee']; if (now - bestAt > 8) quit(); return out; }
      // On raft and cage wait for departure.
      if (goal.kind === 'ride' && me.platform === goal.id && d < 0.6) { if (now - bestAt > 6) quit(); return out; }
      if (!goal.id && (d < 0.3 || (goal.kind === 'look' && eyes.visible(goal.x, goal.z) && d < 5))) {
        skip.set(goal.key, now + 5);
        // A cell middle may be visible from nowhere: was here, so seen.
        if (goal.kind === 'look') eyes.looked.set(tileOf(goal.x, goal.z), now);
        goal = null;
        return out;
      }
      while (way.length > 1 && (hypot(way[0].x - me.x, way[0].z - me.z) < 0.3 || road.open(me.x, me.z, way[1].x, way[1].z))) way.shift();
      const to = way.length ? way[0] : goal;
      let left = hypot(to.x - me.x, to.z - me.z);
      for (let i = 1; i < way.length; i++) left += hypot(way[i].x - way[i - 1].x, way[i].z - way[i - 1].z);
      if (left < bestLeft - 0.3) { bestLeft = left; bestAt = now; }
      if (now - bestAt > 2.5) { quit(); return out; }
      const last = way.length <= 1 && left < 0.3;
      out.dir = last ? road.steer(me.x, me.z, goal.x - me.x, goal.z - me.z, 0.2) : road.steer(me.x, me.z, to.x - me.x, to.z - me.z, Math.min(0.5, left));
      return out;
    },
    reset(): void { goal = null; },
  };
}
export type Walk = ReturnType<typeof makeWalk>;
