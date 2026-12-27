import type { MeleeApi, Module, Sim } from '../../core/api.ts';
import type { Input } from '../../core/commands.ts';
import { blow, inside, shape, status, takePress } from '../../core/make.ts';
import { atan2, clamp, hypot } from '../../core/math.ts';
import type { Action, Actor, Blow, Id, Prop, Shape } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { COMBAT, HERO } from '../../data/rules.ts';
import type { MeleeFamily } from '../../data/types.ts';
import { families } from './families.ts';

declare module '../../core/types.ts' {
  interface ModuleState {
    /** drawn: melee weapon already in hand. hits: foes hit by the current series. rest: the pause in restUntil that melee set (ranged sets its own there). */
    melee: { drawn: boolean; hits: number; rest: number };
  }
}

/** Time adds up from fractions: 30 ticks of 1/60 are slightly under half a second. */
const EPS = 1e-9;

// Built from data once: not world state.
const blows = new Map<string, Blow[]>();
function blowsOf(f: MeleeFamily): Blow[] {
  let list = blows.get(f.id);
  if (!list) {
    const { now, smolder, time } = f.numbers;
    list = f.hits.map((h, step) => {
      const last = step === f.hits.length - 1;
      return blow({
        tag: f.id, scale: 'melee', base: h.damage, area: true, step, last, heavy: f.id === 'hammer' && last,
        // A status counts from what landed at once, the table gives a share of full damage.
        statuses: smolder ? [status({ id: 'smolder', power: smolder / now, time })] : [],
      });
    });
    blows.set(f.id, list);
  }
  return list;
}

/** Area grows as the square of length. */
function shapeOf(me: Actor, f: MeleeFamily, step: number, area: number): Shape {
  const h = f.hits[step], r = h.reach * Math.sqrt((1 + me.mods.area) * area) * (1 + me.mods.reach);
  return shape({ kind: h.shape, r, arc: h.arc });
}

const familyOf = (act: Action | null): MeleeFamily | null => (act && data.melee[act.id]) || null;

// ───────────── Walls

/** Whether any part of the body is visible from the hero: middle or sides. A low wall also blocks the hit. */
function open(s: Sim, me: Actor, x: number, z: number, r: number): boolean {
  const dx = x - me.x, dz = z - me.z, d = hypot(dx, dz);
  if (s.nav.ray(me.x, me.z, x, z, true) === 1) return true;
  const k = d > 0 ? (0.8 * r) / d : 0;
  return [k, -k].some((n) => s.nav.ray(me.x, me.z, x - dz * n, z + dx * n, true) === 1);
}

/** An object is measured by its near edge. The wall it stands in (stash door) doesn't block from the hero's side. */
function bare(s: Sim, me: Actor, p: Prop): boolean {
  const dx = me.x - p.x, dz = me.z - p.z, d = hypot(dx, dz);
  if (d <= p.r) return true;
  const edge = p.r / d, out = 0.05 / d;
  return s.nav.ray(me.x, me.z, p.x + dx * edge, p.z + dz * edge, true) === 1 || s.nav.ray(p.x + dx * out, p.z + dz * out, me.x, me.z, true) === 1;
}

/** Who and what a wall shields from a hit. */
function covered(s: Sim, me: Actor, wide: Shape, face: number): Id[] {
  const list: Id[] = [], within = (o: { x: number; z: number; r: number }): boolean => inside(wide, me.x, me.z, face, o.x, o.z, o.r);
  for (const a of s.near(me.x, me.z, wide.r)) if (a.team !== me.team && within(a) && !open(s, me, a.x, a.z, a.r)) list.push(a.id);
  for (const p of s.w.props) if (s.reg.props[p.def]?.hit && within(p) && !bare(s, me, p)) list.push(p.id);
  return list;
}

// ───────────── Aim assist

/** Whether a hit can be steered onto a foe: visible, on the ground, not behind a wall, in a narrow sector around the aim. */
function fits(s: Sim, me: Actor, a: Actor, reach: number, aim: number): boolean {
  if (a.dead || a.team !== 'foe' || a.layer !== 'ground' || (a.hidden && a.revealUntil <= s.w.time)) return false;
  return inside(shape({ kind: 'sector', r: reach * HERO.aimReach, arc: HERO.aimArc }), me.x, me.z, aim, a.x, a.z, a.r) && open(s, me, a.x, a.z, a.r);
}

/** Foe whose body the cursor is on, else the nearest to the hero. */
function mark(s: Sim, me: Actor, reach: number, aim: number): Actor | null {
  const { aimX, aimZ } = s.w.hero;
  let best: Actor | null = null, on = false, dist = 0;
  for (const a of s.near(me.x, me.z, reach * HERO.aimReach)) {
    if (!fits(s, me, a, reach, aim)) continue;
    const d = hypot(a.x - me.x, a.z - me.z) - a.r, under = hypot(a.x - aimX, a.z - aimZ) <= a.r;
    if (!best || (under !== on ? under : d < dist || (d === dist && a.id < best.id))) { best = a; dist = d; on = under; }
  }
  return best;
}

/** All windup the hit follows the chosen foe, but no farther than the assist sector from the aim. */
function follow(s: Sim, me: Actor, act: Action): void {
  const a = act.data.mark ? s.actor(act.data.mark) : null;
  if (!a || !fits(s, me, a, act.data.reach, act.data.aim)) return;
  act.x = a.x;
  act.z = a.z;
  if (hypot(a.x - me.x, a.z - me.z) > 0.01) me.face = act.face = atan2(a.z - me.z, a.x - me.x);
}

// ───────────── Hit

/** over: seconds by which the last hit ended before this tick. Without them tempo would depend on how the hit falls on ticks. */
function begin(s: Sim, me: Actor, f: MeleeFamily, over: number, assist: boolean): void {
  const h = s.w.hero, st = s.w.mod.melee;
  if (h.comboUntil < s.w.time) h.combo = 0;
  const step = h.combo % f.hits.length, { time } = f.hits[step], dx = h.aimX - me.x, dz = h.aimZ - me.z;
  if (step === 0) st.hits = 0;
  const aim = hypot(dx, dz) > 0.1 ? atan2(dz, dx) : me.face;
  const act: Action = {
    id: f.id, step, phase: 'windup', t: 0, windup: time * f.touch, total: time, speed: 1 + me.mods.attackSpeed, held: 0, area: 1, power: 1, swing: s.newId(),
    face: aim, x: h.aimX, z: h.aimZ, zone: 0, data: { aim, reach: shapeOf(me, f, step, 1).r },
  };
  me.action = act;
  me.face = aim;
  if (assist) {
    act.data.mark = mark(s, me, act.data.reach, aim)?.id ?? 0;
    follow(s, me, act);
  }
  s.fire(me, 'swingStart', act);
  // Shared cap: a trait could also speed up the hit.
  act.speed = clamp(act.speed, 0.1, 1 + COMBAT.caps.attackSpeed);
  if (st.drawn) act.t = over * act.speed;
  else {
    const late = Math.max(0, HERO.swapTouch * act.speed - act.windup);
    act.windup += late;
    act.total += late;
    st.drawn = true;
  }
  s.emit('swing', { actor: me.id, id: act.id, step, windup: act.windup / act.speed, total: act.total / act.speed, face: act.face });
}

function parry(s: Sim, me: Actor, wide: Shape, face: number): void {
  // Copy: projectile behavior can spawn new ones.
  for (const shot of [...s.w.shots]) {
    if (shot.dead || !shot.parry || shot.team === me.team || !inside(wide, me.x, me.z, face, shot.x, shot.z, shot.r) || !open(s, me, shot.x, shot.z, shot.r)) continue;
    shot.dead = true;
    s.reg.shots[shot.def]?.end?.(s, shot, 'parried');
    const owner = s.actor(shot.owner);
    if (owner) s.fire(owner, 'shotEnd', shot);
    s.emit('shotEnd', { shot: shot.id, def: shot.def, why: 'parried', x: shot.x, z: shot.z });
  }
}

/** Touch: swingTouch → hit (dealing, taking, dealt, taken, kill per target) → stock → event → swingDone. */
function touch(s: Sim, me: Actor, act: Action, f: MeleeFamily): void {
  act.phase = 'tail';
  s.fire(me, 'swingTouch', act);
  const wide = shapeOf(me, f, act.step, act.area);
  act.data.reach = wide.r;
  parry(s, me, wide, act.face);
  const targets = s.combat.strike(wide, me.x, me.z, act.face, blowsOf(f)[act.step], { source: me.id, team: me.team, x: me.x, z: me.z, swing: act.swing, mul: act.power * (f.numbers.now ?? 1), hits: covered(s, me, wide, act.face) });
  act.data.targets = targets;
  s.w.mod.melee.hits += targets;
  const ammo = data.ranged[s.hero.weapon('ranged')?.family ?? '']?.ammoPerSwing ?? 0;
  if (targets > 0 && ammo > 0) s.ranged.addAmmo(ammo);
  s.emit('touch', { actor: me.id, id: act.id, step: act.step, targets });
  s.fire(me, 'swingDone', act);
}

/** The hit happened: reached the end itself or the tail was cut. The series awaits continuation. */
function finish(s: Sim, me: Actor, act: Action, f: MeleeFamily): void {
  const h = s.w.hero, steps = act.step + 1;
  me.action = null;
  h.combo = steps % f.hits.length;
  h.comboUntil = s.w.time + HERO.comboReset;
  s.fire(me, 'swingEnd', act);
  if (steps === f.hits.length) s.fire(me, 'comboEnd', { id: f.id, steps, hits: s.w.mod.melee.hits });
}

function step(s: Sim, dt: number, input: Input): void {
  const h = s.w.hero, me = s.hero.actor(), act = me.action, f = familyOf(act), now = s.w.time;
  if (me.hp <= 0 || me.tempo === 0 || h.downUntil > now) return;
  if (act && data.ranged[act.id]) s.w.mod.melee.drawn = false;
  let over = 0;
  if (act && f) {
    act.t += dt * act.speed * me.tempo;
    if (act.phase !== 'tail') {
      follow(s, me, act);
      if (h.held.melee) { act.held += dt * me.tempo; s.fire(me, 'swingHold', act); }
      if (act.t >= act.windup - EPS) touch(s, me, act, f);
    }
    // A hook could kill the hero or remove the hit.
    if (me.action !== act || act.phase !== 'tail' || act.t < act.total - EPS || me.hp <= 0) return;
    over = Math.max(0, act.t - act.total) / act.speed;
    finish(s, me, act, f);
  }
  const item = s.hero.weapon('melee'), rolling = me.drive !== null && me.drive.t < me.drive.time;
  if (item && !me.action && !rolling && me.restUntil <= now && (takePress(h, 'melee', now) || h.held.melee)) begin(s, me, data.melee[item.family], over, input.assist);
}

function rest(s: Sim, me: Actor, until: number): void {
  if (until > me.restUntil) me.restUntil = s.w.mod.melee.rest = until;
}

const api = (s: Sim): MeleeApi => ({
  busy: () => familyOf(s.hero.actor().action) !== null,
  cancel(why) {
    const h = s.w.hero, st = s.w.mod.melee, me = s.hero.actor(), act = me.action, f = familyOf(act), tail = act?.phase === 'tail', now = s.w.time;
    // A roll cuts the tail, but can be shorter: into a wall it ends at once. So the pause is at least a whole roll.
    const rolled = now + HERO.dodge.time;
    // Flash is instant and doesn't disturb a started windup.
    if (act && f && (tail || why !== 'flash')) {
      // Only roll and flash cut the tail, so a new weapon waits for it to end.
      const end = now + (act.total - act.t) / act.speed;
      if (tail && why === 'swap') rest(s, me, end);
      if (tail && why === 'dodge') rest(s, me, Math.min(rolled, end));
      if (tail && me.hp > 0) finish(s, me, act, f);
      else me.action = null;
    } else if (!act && st.rest > now && me.restUntil === st.rest) {
      // The old weapon's tail is cut like one's own.
      if (why === 'flash') me.restUntil = now;
      if (why === 'dodge') me.restUntil = st.rest = Math.min(st.rest, rolled);
    }
    if (why === 'swap') st.drawn = false;
    if (why !== 'flash') h.combo = h.comboUntil = 0;
  },
});

/** Hero melee: series, windup, touch, tail. */
export const melee: Module<'melee'> = {
  name: 'melee', api,
  start(s) { s.w.mod.melee = { drawn: true, hits: 0, rest: 0 }; },
  steps: { act: step },
  on: {
    shot(s, e) { if (e.owner === s.w.hero.id && data.ranged[e.def]) s.w.mod.melee.drawn = false; },
  },
  content: families,
};
