import type { PropBehaviour, Sim } from '../../../core/api.ts';
import type { PerkBehaviour } from '../../../core/hooks.ts';
import { status } from '../../../core/make.ts';
import { cos, hypot, sin, TAU } from '../../../core/math.ts';
import type { Actor, Prop } from '../../../core/types.ts';
import { data } from '../../../data/index.ts';
import { kindles } from '../common/fire.ts';

const N = data.worlds.pass.numbers;
/** Pennants flap OMEN s ahead. Wind around the hero over AREA m, cold once per CHILL s, a wall shelters no farther than LEE m. */
export const OMEN = 2.5, LEE = 3.5;
const AREA = 45, CHILL = 1;
/** Brazier warms WARM m, lit by holding HOLD s. */
export const WARM = 4;
const HOLD = 1, GLOW = 8;
/** Black ice: acceleration and stop, s. As in the Abyss condition "Black Ice". */
const SLIDE = 0.5;
/** Live on the pass and fear no cold. */
const LOCALS = new Set([...data.worlds.pass.foes, 'conductor', 'avalancher', 'owl']);
export const GUST = 'pass.gust', EMBER = 'pass.ember';

declare module '../../../core/types.ts' {
  interface ModuleState { pass?: { /** When to announce the next gust, starts after OMEN. */ next: number; until: number; face: number; chill: number; accel: number } }
}

/** Whether sheltered from what moves toward face: a wall or structure right behind. */
export const sheltered = (s: Sim, a: { x: number; z: number }, face: number): boolean => s.nav.ray(a.x, a.z, a.x - cos(face) * LEE, a.z - sin(face) * LEE, true) < 1;
const pause = (s: Sim): number => N.gustFrom + s.rnd('level') * (N.gustTo - N.gustFrom) - OMEN;
const vanes = (s: Sim, state: string): void => { for (const p of s.w.props) if (p.def === 'pass.vane' && p.state !== state) s.level.setProp(p, state); };
const hot = (s: Sim, a: Actor): boolean => s.w.props.some((p) => p.def === 'pass.brazier' && p.state === 'lit' && !p.dead && hypot(p.x - a.x, p.z - a.z) < WARM + a.r);

export function startStorm(s: Sim): void { s.w.mod.pass = { next: 0, until: 0, face: 0, chill: 0, accel: 0 }; s.w.mod.pass.next = pause(s); }

export function stepStorm(s: Sim): void {
  const m = s.w.mod.pass, now = s.w.time, me = s.hero.actor(), { env } = s.w;
  if (!m) return;
  // Ice under the hero: everyone slides.
  if (me.layer === 'ground' && !me.platform && s.nav.ground(me.x, me.z) === 'ice') { if (env.accel < SLIDE) { m.accel = env.accel; env.accel = SLIDE; } } else if (m.accel) { env.accel = m.accel; m.accel = 0; }
  if (now >= m.next) {
    // Beacon lit: blizzard settled. The roof boss spins its own.
    if (s.w.run.done || s.boss.active()?.rank === 'boss') { m.next = now + pause(s); return; }
    m.face = s.rnd('level') * TAU;
    m.until = now + OMEN + N.gustTime;
    m.chill = now + OMEN + CHILL;
    m.next = m.until + pause(s);
    s.addZone({ def: GUST, team: 'none', x: me.x, z: me.z, face: m.face, follow: me.id, shape: { r: AREA }, windX: cos(m.face) * N.wind, windZ: sin(m.face) * N.wind, from: now + OMEN, until: m.until });
    vanes(s, 'hot');
    for (const p of s.w.props) if (p.def === 'pass.vane') p.face = m.face;
    s.emit('cue', { id: 'pass.omen', actor: 0, x: me.x, z: me.z, value: OMEN });
    s.after(OMEN, 'pass.gust', {});
  }
  if (now >= m.until) { if (m.until) { m.until = 0; vanes(s, 'idle'); } return; }
  if (now < m.chill) return;
  m.chill = now + CHILL;
  for (const a of s.near(me.x, me.z, AREA)) if (!a.dead && a.layer !== 'under' && !LOCALS.has(a.def) && !hot(s, a) && !sheltered(s, a, m.face)) s.combat.status(a, chill, 0, 0);
}
const chill = status({ id: 'cold' });
/** Gust hit: sound and snow. */
export function blast(s: Sim): void { const me = s.hero.actor(); s.emit('cue', { id: 'pass.gust', actor: 0, x: me.x, z: me.z, value: N.gustTime }); }

function kindle(s: Sim, p: Prop): void {
  if (p.state !== 'idle') return;
  p.light = GLOW;
  s.level.setProp(p, 'lit');
  s.emit('cue', { id: 'pass.brazier', actor: 0, x: p.x, z: p.z, value: WARM });
}
/** Brazier burns till run end: removes cold from all nearby, the hero carries fire on the weapon. */
export const brazier: PropBehaviour = {
  usable: (_s, p) => p.state === 'idle', hold: HOLD, use: kindle,
  hit(s, p, hit) { if (kindles(hit)) kindle(s, p); },
  step(s, p) {
    if (p.state !== 'lit') return;
    const now = s.w.time, me = s.hero.actor();
    for (const a of s.near(p.x, p.z, WARM)) {
      // Only duration can remove one status: combat removes it itself and reports.
      for (const it of a.statuses) if (it.id === 'cold') it.until = now;
      if (a !== me || me.hp <= 0) continue;
      let k = me.perks.find((q) => q.id === EMBER);
      if (!k) { s.addPerk(me, EMBER); k = me.perks.find((q) => q.id === EMBER)!; s.emit('cue', { id: 'pass.ember', actor: me.id, x: me.x, z: me.z, value: N.brazierFire }); }
      k.data.until = now + N.brazierFire;
    }
  },
};
/** Weapon burns: hit and shot ignite. */
export const ember: PerkBehaviour = {
  step(s, me, p) { if (s.w.time >= (p.data.until ?? 0)) s.dropPerk(me, EMBER); },
  dealt(s, me, _p, hit, target) { if (!hit.secondary && (hit.blow.kind === 'melee' || hit.blow.kind === 'ranged') && target.hp > 0) s.combat.status(target, fire, me.id, hit.amount); },
};
const fire = status({ id: 'fire' });
