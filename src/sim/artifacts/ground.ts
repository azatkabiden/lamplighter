import type { Content, Sim, ZoneSpec } from '../../core/api.ts';
import { blow, status } from '../../core/make.ts';
import { cos, hypot, sin } from '../../core/math.ts';
import type { Actor, Prop, Vec, Zone } from '../../core/types.ts';
import { FOREVER } from '../../core/types.ts';
import { N } from './numbers.ts';
import { away, raftAt, toss } from './place.ts';
import { boost, cue } from './state.ts';
import type { Use } from './state.ts';

/** Placed on the ground: Decoy Top, Tar Keg, Warm Stone, Glow Jar, Little Seed, Molehill. */

/** Artifact zone. A thrown one activates on landing; data.x0, z0 is where it flies from. */
function lay(s: Sim, me: Actor, at: Vec, flight: number, time: number, o: Partial<ZoneSpec> & { def: string; shape: ZoneSpec['shape'] }): Zone {
  const from = s.w.time + flight;
  return s.addZone({ owner: me.id, team: me.team, x: at.x, z: at.z, from, until: from + time, ...o, data: { x0: me.x, z0: me.z, raft: raftAt(s, at.x, at.z), ...o.data } });
}

// ───────────── Decoy Top

const top: Use = (s, me, aim) => {
  const n = N.top, at = toss(s, me, aim, n.reach, n.r), a = s.ai.spawn('artifact.top', at.x, at.z, { team: me.team, master: me.id });
  a.r = n.r;
  a.charge = 0;
  a.wardUntil = a.data.until = s.w.time + n.time;
  a.data.from = s.w.time;
  s.ai.lure(a, n.radius, n.every * 2);
  s.after(n.every, 'artifact.top', { owner: a.id });
};
/** Calls again and again: latecomers get distracted too. */
function spin(s: Sim, a: Actor): void {
  const left = a.data.until - s.w.time;
  if (left > 1e-6) {
    s.ai.lure(a, N.top.radius, Math.min(left, N.top.every * 2));
    s.after(Math.min(left, N.top.every), 'artifact.top', { owner: a.id });
    return;
  }
  // Not a death: no reward, no kill count.
  a.dead = true;
  cue(s, 'top.end', a.id, a);
}

// ───────────── Tar: the zone slows, the object catches fire

const sticky = status({ id: 'slow', power: N.tar.slow, time: N.tar.every + 0.1 });
const burn = blow({ tag: 'artifact.tar', kind: 'zone', element: 'fire', scale: 'hero', base: N.tar.damage * N.tar.every, area: true });

const tar: Use = (s, me, aim) => {
  const n = N.tar, at = toss(s, me, aim, n.reach, 0.3);
  const z = lay(s, me, at, N.flight, n.time, { def: 'artifact.tar', shape: { r: n.radius }, every: n.every });
  const p = s.level.prop('artifact.tar', at.x, at.z, { r: n.radius, data: { zone: z.id, raft: z.data.raft } });
  z.data.prop = p.id;
};
function ignite(s: Sim, z: Zone): void {
  if (z.dead || z.blow || z.from > s.w.time) return;
  const me = s.actor(z.owner);
  z.def = 'artifact.tar.fire';
  z.blow = burn;
  z.mul = me ? boost(me) : 1;
  // Power is taken at ignition: swapping gear doesn't change a burning puddle.
  const baked = me && s.combat.bake?.(burn, me);
  z.grown = baked ? baked.grown : 0;
  z.add = baked ? baked.add : 0;
  z.from = s.w.time;
  z.until = s.w.time + N.tar.burn;
  z.nextTick = s.w.time + z.every;
  cue(s, 'tar.fire', 0, z, z.id);
}
function stick(s: Sim, z: Zone, a: Actor): void {
  if (a.team === z.team || a.team === 'none' || a.layer !== 'ground') return;
  s.combat.status(a, sticky, z.owner, 0);
  if (s.combat.has(a, 'fire')) ignite(s, z);
}
function dry(s: Sim, z: Zone): void { const p = s.prop(z.data.prop); if (p) p.dead = true; }

// ───────────── Stone and Glow Jar

const stone: Use = (s, me) => {
  const n = N.stone;
  lay(s, me, me, 0, n.time, { def: 'artifact.warm-stone', shape: { r: n.radius }, every: n.every, nextTick: s.w.time + n.every });
};
const glow: Use = (s, me, aim) => {
  const n = N.glow;
  lay(s, me, toss(s, me, aim, n.reach), N.flight, n.time, { def: 'artifact.glow-jar', shape: { r: n.radius }, every: n.every });
};
/** Latecomers glow until the circle ends. */
function shine(s: Sim, z: Zone, a: Actor): void {
  const left = z.until - s.w.time;
  if (a.team === z.team || a.team === 'none' || left <= 0 || a.statuses.some((st) => st.id === 'light' && st.until >= z.until - 1e-6)) return;
  s.combat.status(a, status({ id: 'light', time: left }), z.owner, 0);
}

// ───────────── Seed

const THICK = N.seed.thickness / 2;
/** Whether a body fits beside the bush where it gets pushed. (nx, nz) is across the wall. */
function spare(s: Sim, a: Actor, x: number, z: number, nx: number, nz: number): boolean {
  const off = (a.x - x) * nx + (a.z - z) * nz, far = a.r + THICK + 0.05;
  const ok = (side: number): boolean => s.nav.free(a.x + nx * (side * far - off), a.z + nz * (side * far - off), a.r);
  return (off < -0.05 || ok(1)) && (off > 0.05 || ok(-1));
}
const rides = (s: Sim, x1: number, z1: number, x2: number, z2: number): boolean =>
  s.w.platforms.some((p) => p.moving && !p.dead && away(p.x, p.z, x1, z1, x2, z2) < hypot(p.hw, p.hd) + THICK);

type Line = Vec & { x2: number; z2: number };
/** Grows from the middle both ways while there's room: leaves walls, edges and pinned bodies alone. */
function sprout(s: Sim, me: Actor): Line | null {
  const n = N.seed, to = { x: cos(me.face), z: sin(me.face) }, at = toss(s, me, { x: me.x + to.x * n.distance, z: me.z + to.z * n.distance }, n.distance, THICK);
  const grows = (d: number): boolean => {
    const x = at.x - to.z * d, z = at.z + to.x * d;
    return s.nav.free(x, z, THICK) && s.near(x, z, THICK + 0.3).every((a) => a.layer === 'under' || spare(s, a, x, z, to.x, to.z));
  };
  if (hypot(at.x - me.x, at.z - me.z) < me.r + THICK + 0.05 || !grows(0)) return null;
  const reach = (side: number): number => { let d = 0; while (d + 0.25 <= n.length / 2 + 1e-9 && grows(side * (d + 0.25))) d += 0.25; return side * d; };
  const a = reach(-1), b = reach(1), line = { x: at.x - to.z * a, z: at.z + to.x * a, x2: at.x - to.z * b, z2: at.z + to.x * b };
  return rides(s, line.x, line.z, line.x2, line.z2) ? null : line;
}
const seed: Use = (s, me) => {
  const st = s.w.mod.artifacts, old = s.w.walls.find((w) => w.id === st.seed && !w.dead);
  // The old bush gives way to the new, so it mustn't block it.
  if (old) old.dead = true;
  const line = sprout(s, me);
  if (old) old.dead = false;
  if (!line) return false;
  if (old) s.level.dropWall(old.id);
  st.seed = s.level.wall({ def: 'artifact.seed', ...line, r: THICK, owner: me.id, until: s.w.time + N.seed.time }).id;
};
/** A passing raft breaks the bush: otherwise it would crush people against it. */
export function stepSeed(s: Sim): void {
  const st = s.w.mod.artifacts;
  if (!st.seed) return;
  const w = s.w.walls.find((it) => it.id === st.seed);
  if (!w || w.dead) st.seed = 0;
  else if (rides(s, w.x, w.z, w.x2, w.z2)) s.level.dropWall(w.id);
}

// ───────────── Molehill

const HOLE = 'artifact.burrow';
const burrow: Use = (s, me, aim) => {
  const n = N.burrow, far = toss(s, me, aim, n.reach, me.r, n.least), d = hypot(far.x - me.x, far.z - me.z);
  if (d < n.least - 0.25) return false;
  for (const p of s.w.props) if (p.def === HOLE) p.dead = true;
  const near = toss(s, me, far, n.near, me.r);
  const dig = (at: Vec, end: number): Prop => s.level.prop(HOLE, at.x, at.z, { r: n.r, data: { end, raft: raftAt(s, at.x, at.z) } });
  const a = dig(near, 0), b = dig(far, 1);
  a.data.other = b.id;
  b.data.other = a.id;
  // Grew underfoot: step off it first.
  a.data.inside = hypot(near.x - me.x, near.z - me.z) < n.r ? 1 : 0;
  b.data.inside = 0;
  for (const p of [a, b]) s.level.setProp(p, 'open', n.time);
};
/** The burrow doesn't bypass locked gates: nothing to do outside a closed fight, and you can't get back in. */
const barred = (s: Sim, a: Prop, b: Prop): boolean => s.w.walls.some((w) => {
  if (w.dead || w.until < FOREVER) return false;
  for (let i = 0; i <= 50; i++) if (away(a.x + ((b.x - a.x) * i) / 50, a.z + ((b.z - a.z) * i) / 50, w.x, w.z, w.x2, w.z2) < w.r + 0.1) return true;
  return false;
});
/** Can't get off a closed moving raft, and the burrow doesn't help. A burrow may be left on the shore it floats over. */
const aboard = (s: Sim, me: Actor, a: Prop, b: Prop): boolean => {
  const on = [me.platform, a.data.raft, b.data.raft];
  return on.some((id) => id !== on[0]) && on.some((id) => { const p = id ? s.platform(id) : null; return !!p && p.closed && p.moving; });
};
/** A free spot at the exit if it's blocked: closer to the first burrow, so it doesn't lead past a wall. None: null, the hero stays put. */
function exit(s: Sim, me: Actor, from: Prop, p: Prop): Vec | null {
  const len = hypot(from.x - p.x, from.z - p.z), last = Math.min(N.burrow.aside, len - from.r - 0.2);
  for (let d = 0; d === 0 || d <= last; d += 0.1) {
    const x = p.x + ((from.x - p.x) * d) / (len || 1), z = p.z + ((from.z - p.z) * d) / (len || 1);
    if (s.nav.free(x, z, me.r)) return { x, z };
  }
  return null;
}
/** After movement: step on one, exit the other. Back only after stepping off. */
export function stepBurrows(s: Sim): void {
  const me = s.hero.actor(), over = (p: Prop): boolean => hypot(p.x - me.x, p.z - me.z) < p.r + 0.1;
  for (const p of s.w.props) {
    if (p.dead || p.def !== HOLE) continue;
    const was = p.data.inside;
    p.data.inside = over(p) ? 1 : 0;
    if (was || !p.data.inside || me.hp <= 0 || me.layer !== 'ground') continue;
    const other = s.prop(p.data.other);
    if (!other || other.dead) continue;
    const at = barred(s, p, other) || aboard(s, me, p, other) ? null : exit(s, me, p, other);
    if (!at) { s.emit('denied', { what: 'burrow' }); continue; }
    cue(s, 'burrow.in', me.id, p);
    s.place(me, at.x, at.z);
    p.data.inside = 0;
    other.data.inside = 1;
    cue(s, 'burrow.out', me.id, at);
    return;
  }
}

export const grounds: Content = {
  artifacts: { top: { use: top }, tar: { use: tar }, 'warm-stone': { use: stone }, 'glow-jar': { use: glow }, seed: { use: seed }, burrow: { use: burrow } },
  timers: { 'artifact.top'(s, t) { const a = s.actor(t.owner); if (a && !a.dead) spin(s, a); } },
  zones: {
    'artifact.tar': { tick: stick, end: dry },
    'artifact.tar.fire': { tick: stick, end: dry },
    'artifact.warm-stone': { tick(s, z, a) { if (a.id === s.w.hero.id) s.combat.heal(a, a.maxHp * N.stone.heal * z.every, 'zone'); } },
    'artifact.glow-jar': { step(_s, z) { z.light = true; }, tick: shine },
  },
  props: {
    'artifact.tar': {
      hit(s, p, hit) {
        const z = s.zone(p.data.zone);
        if (z && (hit.blow.element === 'fire' || hit.blow.statuses.some((st) => st.id === 'fire'))) ignite(s, z);
      },
    },
    [HOLE]: { expire(_s, p) { p.dead = true; } },
  },
};
