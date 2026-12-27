// Ice Owl. Attack numbers are in data/bosses.ts, this is the fight flow: dive, feathers, braziers, blizzard and ice mirrors.
import type { Content, Sim } from '../../../core/api.ts';
import { blow, shape, status } from '../../../core/make.ts';
import { atan2, cos, hypot, sin, TAU } from '../../../core/math.ts';
import type { Action, Actor, Prop, Vec } from '../../../core/types.ts';
import { FOREVER } from '../../../core/types.ts';
import { data } from '../../../data/index.ts';
import { change, combo, ram, restock, settle, things, wake } from '../core/arena.ts';

const row = data.bosses.owl, N = row.numbers, dive = data.attacks['owl.dive'], feathers = data.attacks['owl.feathers'], wing = data.attacks['owl.wing'], cross = data.attacks['owl.cross'];
const stoop = blow({ tag: dive.id, base: dive.damage, heavy: true }), slash = blow({ tag: cross.id, base: cross.damage, heavy: true });
const quill = blow({ tag: feathers.id, kind: 'ranged', element: 'cold', base: feathers.damage }), burst = blow({ tag: feathers.id, kind: 'hazard', element: 'cold', base: feathers.damage, area: true });
const gust = blow({ tag: wing.id, base: wing.damage, push: 2.5 });
const LEN = dive.warn!.len!, WIDE = dive.warn!.w!, BRAZIER = 'owl.brazier', MIRROR = 'owl.mirror';

/** Things not in the table. Seconds and meters. */
const T = {
  change: 3.2, home: 0.9,
  /** The form change moment when wings put out the braziers and the blizzard hits. */
  peak: 1.9,
  /** Waddles on the ground. Beyond arm the wing can't reach: feathers instead. */
  walk: 0.55, stop: 2.6, rim: row.arena / 2 - 0.8, arm: 5.6,
  /** Doesn't stomp farther than this, but flies in low, at most top m/s: its own speed is 4, and a Swift one got 6.7 from this approach. */
  fly: 5, flit: 1.45, top: 5.85,
  /** Catches its breath longer than usual after a combo: a moment to hit. Seconds by phase. */
  puff: [2.2, 2.6, 2.6],
  brazierAt: 9.6, brazierR: 0.7,
  /** Blizzard: visibility is sight around you and by fire; each frost seconds away from fire adds a cold charge. */
  sight: 10, frost: 1.7,
  /** Puts out braziers again if any burns this long. Takes off north of the hero: fully visible, and the hero isn't under it. */
  snuff: 16, rise: 0.7, hover: 6,
  featherR: 0.24, ray: 9,
  /** Feathers in a blizzard stick around the hero: this much closer and farther. */
  near: 2.2, far: 2.6,
  /** Before each cross dive it flies to a new side: range, time, turn. */
  side: 9.5, glide: 0.4, turn: TAU / 3, past: 4.5, gap: 0.35,
  /** While stuck in the ice, hits on it are this many times stronger: reward for three dodges. */
  stuck: 1.5,
  /** The warm circle lives this long after the Owl's last tick: if it vanishes, the circle goes too. */
  warm: 20,
  mirrors: 3, mirrorAt: 12, mirrorR: 0.8, asleep: 1.5,
};
/** Combos by phase, cycled: learnable. */
const PLANS = [
  [['owl.dive'], ['owl.wing'], ['owl.feathers'], ['owl.wing', 'owl.dive']],
  [['owl.feathers'], ['owl.dive'], ['owl.wing', 'owl.feathers']],
  [['owl.cross'], ['owl.feathers'], ['owl.cross'], ['owl.wing', 'owl.feathers']],
];

const tricky = (s: Sim): boolean => s.difficulty.has('night');
const cue = (s: Sim, me: Actor, id: string, x = me.x, z = me.z, value = 0): void => s.emit('cue', { id, actor: me.id, x, z, value });
const from = (me: Actor) => ({ source: me.id, team: me.team, x: me.x, z: me.z });
const kill = (list: readonly { dead: boolean }[]): void => { for (const o of list) o.dead = true; };
const owned = (s: Sim, def: string) => s.w.zones.filter((z) => z.def === def && !z.dead);

// ───────────── Braziers

/** Fire is lit. In a blizzard it has a lit circle where you don't freeze. */
function kindle(s: Sim, p: Prop): void {
  if (p.state === 'lit') return;
  const storm = !!s.boss.active()?.data.storm, time = storm && s.difficulty.has('dark') ? N.brazierDark : FOREVER, warm = Math.min(time, T.warm);
  p.light = N.light;
  s.level.setProp(p, 'lit', time);
  if (!storm) return;
  p.data.warmth = s.addZone({ def: 'owl.warmth', owner: 0, team: 'hero', x: p.x, z: p.z, shape: { r: N.light }, light: true, until: s.w.time + warm }).id;
}
function snuff(s: Sim, p: Prop): void {
  if (p.state !== 'lit') return;
  const z = s.zone(p.data.warmth);
  if (z) z.dead = true;
  p.light = p.data.warmth = 0;
  s.level.setProp(p, 'idle');
}
function storm(s: Sim, me: Actor, on: boolean): void {
  me.data.storm = on ? 1 : 0;
  me.data.frostAt = s.w.time + T.frost * 2;
  s.w.env.sight = on ? T.sight : FOREVER;
  s.w.env.weather = on ? 'blizzard' : '';
}
/** Cold builds up on whoever isn't by a fire. By the fire it thaws. */
function freeze(s: Sim, me: Actor): void {
  if (!me.data.storm || me.dead) return;
  for (const p of s.w.props) if (p.def === BRAZIER && p.state === 'lit' && p.until === FOREVER) { const z = s.zone(p.data.warmth); if (z) z.until = s.w.time + T.warm; }
  if (s.w.time < me.data.frostAt) return;
  const h = s.hero.actor(), warm = s.level.lit(h.x, h.z);
  me.data.frostAt = s.w.time + (warm ? 0.3 : T.frost);
  if (!warm) s.combat.status(h, status({ id: 'cold' }), me.id, 0);
  else if (s.combat.has(h, 'cold')) s.combat.cleanse(h);
}

function begin(s: Sim, me: Actor, again: boolean): void {
  restock(s, me, BRAZIER, { tag: BRAZIER, arena: row.arena, count: N.braziers, at: T.brazierAt, prop: { solid: true, r: T.brazierR } });
  kill(owned(s, 'owl.warmth'));
  storm(s, me, false);
  for (const p of things(s, BRAZIER)) { p.state = 'idle'; kindle(s, p); }
  mirrors(s, me);
  wake(s, me, again);
}

// ───────────── Flight

function lift(s: Sim, me: Actor, layer: 'air' | 'ground'): void {
  if (me.layer === layer) return;
  me.layer = layer;
  s.emit('layer', { actor: me.id, layer });
}
/** A free arena spot in direction a from the point, the farther the better. */
function perch(s: Sim, me: Actor, t: Vec, a: number, far: number): Vec & { d: number } {
  const reach = row.arena / 2 - me.r - 0.4;
  for (let d = far; d > 3; d -= 0.5) {
    const x = t.x + cos(a) * d, z = t.z + sin(a) * d;
    if (hypot(x - me.ai.homeX, z - me.ai.homeZ) < reach && s.nav.free(x, z, me.r)) return { x, z, d };
  }
  return { ...s.nav.nearest(t.x, t.z, me.r), d: 0 };
}
/** Where to hover: best north of the hero, sideways if there's a wall. */
function hover(s: Sim, me: Actor, t: Vec): Vec {
  const all = [0, 0.5, -0.5, 1, -1, 1.5, -1.5].map((k) => perch(s, me, t, -TAU / 4 + k, T.hover));
  return all.find((p) => p.d >= T.hover - 1) ?? all.sort((a, b) => b.d - a.d)[0];
}

/** How far it flies to the circle edge. Doesn't fly into passages at the edge: it can't be lured out of there. */
function rim(me: Actor, at: Vec, face: number, len: number): number {
  const x = at.x - me.ai.homeX, z = at.z - me.ai.homeZ, b = x * cos(face) + z * sin(face), c = x * x + z * z - T.rim * T.rim;
  return c > 0 ? len : Math.min(len, -b + Math.sqrt(b * b - c));
}
/** The dive strip is drawn exactly up to what the Owl will hit. */
function aim(s: Sim, me: Actor, act: Action, at: Vec, want: number): void {
  const len = rim(me, at, act.face, want);
  const free = s.nav.ray(at.x, at.z, at.x + cos(act.face) * len, at.z + sin(act.face) * len, true), zone = s.zone(act.zone);
  act.data.len = Math.max(3, free * len);
  if (zone) { zone.x = at.x; zone.z = at.z; zone.face = act.face; zone.shape = { ...zone.shape, len: act.data.len }; }
  act.data.fixed = 1;
  lie(s, me, act);
}
/** Night: a reflection flies out of the ice mirror. Same strip, but it doesn't hurt. */
function lie(s: Sim, me: Actor, act: Action): void {
  const all = things(s, MIRROR).filter((p) => p.state === 'idle'), t = s.ai.target(me);
  if (!all.length || !t) return;
  const p = all[Math.floor(s.rnd('boss') * all.length)], face = atan2(t.z - p.z, t.x - p.x), free = s.nav.ray(p.x, p.z, p.x + cos(face) * LEN, p.z + sin(face) * LEN, true), hitAt = s.w.time + act.windup, line = { kind: 'line', len: Math.max(3, free * LEN), w: WIDE } as const;
  p.data.shownAt = s.w.time;
  s.addZone({ def: 'warn', owner: me.id, team: me.team, x: p.x, z: p.z, face, shape: line, hitAt, until: hitAt + 0.1, swing: act.swing, data: { decoy: 1 } });
  s.addZone({ def: 'owl.phantom', owner: me.id, team: me.team, x: p.x, z: p.z, face, shape: line, until: hitAt + dive.numbers.dash, data: { bornAt: s.w.time, goAt: hitAt } });
}
function mirrors(s: Sim, me: Actor): void {
  kill(things(s, MIRROR));
  if (!tricky(s)) return;
  for (let i = 0; i < T.mirrors; i++) {
    const a = ((i + 1) / T.mirrors) * TAU, p = perch(s, me, { x: me.ai.homeX, z: me.ai.homeZ }, a, T.mirrorAt);
    s.level.prop(MIRROR, p.x, p.z, { r: T.mirrorR, face: a + TAU / 2 });
  }
  cue(s, me, 'owl.mirrors');
}
/** Flight right over the ice: passes through the hero, stops at a wall. */
function swoop(s: Sim, me: Actor, act: Action, time: number): void {
  s.nav.dash(me, me.x + cos(act.face) * act.data.len, me.z + sin(act.face) * act.data.len, time, true);
}

const fan = (face: number): number[] => Array.from({ length: feathers.numbers.shots }, (_, i) => face + (i / (feathers.numbers.shots - 1) - 0.5) * feathers.numbers.spread);

export const content: Content = {
  bosses: {
    owl: {
      phases: row.phases,
      start: begin,
      resume: (s, me) => begin(s, me, true),
      phase(s, me, n) {
        me.data.plan = me.data.cross = me.data.busy = me.data.stuckUntil = 0;
        kill(owned(s, 'owl.phantom')); kill(owned(s, 'owl.quill'));
        change(s, me, T.change);
        s.nav.leap(me, me.ai.homeX, me.ai.homeZ, T.home);
        me.data.snuffAt = s.w.time + T.change + T.snuff;
        s.after(T.peak, 'owl.turn', { owner: me.id, data: { n } });
      },
      think(s, me, phase) {
        const t = s.ai.target(me), now = s.w.time, d = me.data;
        if (!t) return;
        if (me.action) { d.busy = 1; return; }
        if (d.busy && !d.comboAt) { d.busy = 0; me.restUntil += T.puff[phase]; }
        const hx = t.x - me.ai.homeX, hz = t.z - me.ai.homeZ, k = Math.min(1, (T.rim - me.r) / (hypot(hx, hz) || 1));
        Object.assign(me.move, { mode: 'to', x: me.ai.homeX + hx * k, z: me.ai.homeZ + hz * k, stop: k < 1 ? 0.3 : T.stop, speed: hypot(t.x - me.x, t.z - me.z) > T.fly ? Math.min(T.flit, T.top / (me.speed * Math.max(1, 1 + me.mods.move))) : T.walk });
        if (me.restUntil > now) return;
        const lit = things(s, BRAZIER).filter((p) => p.state === 'lit');
        // The fire gets to warm: put out no sooner than snuff since last time and since lighting.
        if (d.storm && !d.comboAt && now >= d.snuffAt && lit.some((p) => now - p.since > T.snuff / 2) && s.ai.attack(me, 'owl.snuff')) { d.snuffAt = now + T.snuff; return; }
        const plans = PLANS[phase], plan = plans[(d.plan ?? 0) % plans.length], far = hypot(t.x - me.x, t.z - me.z) > T.arm;
        if (combo(s, me, plan.map((id) => (far && id === 'owl.wing' ? 'owl.feathers' : id))) && !d.comboAt) d.plan = (d.plan ?? 0) + 1;
      },
    },
  },
  attacks: {
    'owl.dive': {
      windup: dive.windup, tail: dive.numbers.dash + dive.tail, seat: 'free', warn: dive.warn!,
      start(s, me, act) { aim(s, me, act, me, LEN); },
      touch(s, me, act) { swoop(s, me, act, dive.numbers.dash); },
      tailStep(s, me, act) { if (ram(s, me, act, stoop)) cue(s, me, 'owl.bump'); },
    },
    'owl.feathers': {
      windup: feathers.windup, tail: feathers.tail, seat: 'free',
      // Seven thin rays: you can stand between them.
      start(s, me, act) {
        const hitAt = s.w.time + act.windup;
        for (const face of fan(act.face)) s.addZone({ def: 'warn', owner: me.id, team: me.team, x: me.x + cos(face) * me.r, z: me.z + sin(face) * me.r, face, shape: { kind: 'line', len: T.ray, w: T.featherR * 2 }, hitAt, until: hitAt + 0.1, swing: act.swing });
      },
      touch(s, me, act) {
        const { speed, range } = feathers.numbers, away = hypot(act.x - me.x, act.z - me.z) - me.r, stick = s.boss.phase(me) > 0;
        fan(act.face).forEach((face, i) => {
          // Middle feathers fly through, outer ones stick by the hero: dodge all of them.
          const maxDist = stick ? Math.min(range, Math.max(2.5, away + (i % 2 ? T.far : -T.near))) : range;
          s.ranged.fire({ def: 'owl.feather', owner: me.id, team: me.team, x: me.x + cos(face) * me.r, z: me.z + sin(face) * me.r, face, speed, maxDist, r: T.featherR, blow: quill, swing: act.swing, data: { stick: stick ? 1 : 0 } });
        });
      },
    },
    'owl.wing': { windup: wing.windup, tail: wing.tail, seat: 'free', warn: wing.warn!, blow: gust },
    // Three cross dives. It flies to a new side before each, the last is shorter: that's where it gets stuck.
    'owl.cross': {
      windup: cross.windup, tail: cross.numbers.dash + T.gap, seat: 'free', warn: cross.warn!,
      start(s, me, act) {
        const d = me.data, n = d.cross ?? 0, t = s.ai.target(me) ?? me, way = atan2(me.z - t.z, me.x - t.x);
        if (!n) d.crossWay = way; else d.crossWay += T.turn;
        const spots = [0, 0.35, -0.35, 0.7, -0.7].map((k) => perch(s, me, t, d.crossWay + k, T.side)), at = spots.find((p) => p.d > 6) ?? spots.sort((a, b) => b.d - a.d)[0];
        me.face = act.face = atan2(t.z - at.z, t.x - at.x);
        act.data.n = n;
        aim(s, me, act, at, n === cross.numbers.repeat - 1 ? hypot(t.x - at.x, t.z - at.z) + T.past : LEN);
        s.nav.leap(me, at.x, at.z, T.glide);
      },
      touch(s, me, act) { swoop(s, me, act, cross.numbers.dash); },
      tailStep(s, me, act) {
        const how = ram(s, me, act, slash);
        if (act.data.n < cross.numbers.repeat - 1 || act.data.stuck || !(how || act.t >= act.windup + cross.numbers.dash)) return;
        act.data.stuck = 1;
        me.data.cross = 0;
        cue(s, me, 'owl.stuck');
        me.data.stuckUntil = s.w.time + cross.numbers.stun;
        s.combat.status(me, status({ id: 'stun', time: cross.numbers.stun, scripted: true }), me.id, 0);
      },
      cancel(_s, me) { me.data.cross = 0; },
      end(s, me, act) {
        if (act.data.stuck) return;
        me.data.cross = act.data.n + 1;
        s.ai.attack(me, 'owl.cross');
      },
    },
    // Rises above the arena and blows out the braziers with three flaps.
    'owl.snuff': {
      windup: 1.7, tail: 1, seat: 'free',
      start(s, me, act) {
        const at = hover(s, me, s.ai.target(me) ?? me);
        lift(s, me, 'air');
        s.nav.leap(me, at.x, at.z, T.rise);
        act.data.fixed = 1;
      },
      windupStep(s, me, act) { const t = s.ai.target(me); if (t && !me.drive) me.face = act.face = atan2(t.z - me.z, t.x - me.x); },
      touch(s, me) { for (const p of things(s, BRAZIER)) snuff(s, p); cue(s, me, 'owl.snuff'); },
      tailStep(s, me, act) { if (act.t > act.windup + 0.6) lift(s, me, 'ground'); },
      cancel(s, me) { lift(s, me, 'ground'); },
      end(s, me) { lift(s, me, 'ground'); },
    },
  },
  timers: {
    'owl.turn'(s, t) {
      const me = s.actor(t.owner);
      if (!me || me.dead) return;
      if (t.data.n === 1) { storm(s, me, true); for (const p of things(s, BRAZIER)) snuff(s, p); cue(s, me, 'owl.storm'); return; }
      // The sky cleared: fires are no longer needed, but burn again.
      storm(s, me, false);
      kill(owned(s, 'owl.warmth'));
      for (const p of things(s, BRAZIER)) { p.until = FOREVER; kindle(s, p); }
      mirrors(s, me);
      cue(s, me, 'owl.clear');
    },
  },
  shots: {
    'owl.feather': {
      end(s, shot, why) {
        const owner = s.actor(shot.owner);
        if (!shot.data.stick || (why !== 'range' && why !== 'wall') || !owner || owner.dead) return;
        const { blast, radius } = feathers.numbers;
        // By a fire the feather melts and doesn't explode.
        if (owned(s, 'owl.warmth').some((z) => hypot(z.x - shot.x, z.z - shot.z) <= z.shape.r)) { cue(s, owner, 'owl.melt', shot.x, shot.z); return; }
        s.addZone({ def: 'owl.quill', owner: shot.owner, team: shot.team, x: shot.x, z: shot.z, face: atan2(shot.vz, shot.vx), shape: { r: radius }, hitAt: s.w.time + blast, until: s.w.time + blast + 0.1, blow: burst });
      },
    },
  },
  zones: {
    'owl.warmth': {}, 'owl.phantom': {},
    'owl.quill': {
      hit(s, z) { s.combat.strike(shape(z.shape), z.x, z.z, 0, z.blow!, { source: z.owner, team: z.team, x: z.x, z: z.z, via: z.id }); z.blow = null; s.emit('cue', { id: 'owl.burst', actor: 0, x: z.x, z: z.z, value: 0 }); },
    },
  },
  props: {
    [BRAZIER]: {
      hold: N.hold,
      usable: (_s, p) => p.state === 'idle',
      use: kindle,
      hit(s, p, { blow: b }) { if (b.kind === 'flash' || b.element === 'fire' || b.statuses.some((it) => it.id === 'fire')) kindle(s, p); },
      expire: snuff,
    },
    // A broken mirror shows nobody until the next phase.
    [MIRROR]: { hit(s, p, hit) { if (p.state === 'idle' && s.actor(hit.source)?.team === 'hero') s.level.setProp(p, 'open'); } },
  },
  perks: {
    'owl.storm': {
      step: (s, me) => freeze(s, me),
      mods(s, me, _perk, m) { if (me.data.stuckUntil > s.w.time) m.taken -= T.stuck - 1; },
    },
  },
  mobs: {
    owl: {
      spawn(s, me) { s.addPerk(me, 'owl.storm'); },
      // Stars are back: blizzard down, braziers burning, a kind owl sleeps in the middle of the roof.
      died(s, me) {
        storm(s, me, false);
        kill(owned(s, 'owl.warmth')); kill(things(s, MIRROR));
        for (const p of things(s, BRAZIER)) { p.until = FOREVER; kindle(s, p); }
        settle(s, me, T.asleep);
      },
    },
  },
};
