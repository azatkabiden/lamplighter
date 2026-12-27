// Toad King. Attack numbers are in data/bosses.ts, this is the fight flow and everything its island does.
import type { Content, Sim } from '../../../core/api.ts';
import { blow, shape, status } from '../../../core/make.ts';
import { atan2, cos, hypot, sin, TAU, turn } from '../../../core/math.ts';
import type { Action, Actor, Prop, Vec } from '../../../core/types.ts';
import { data } from '../../../data/index.ts';
import { change, combo, prowl, settle, things, wake } from '../core/arena.ts';

const row = data.bosses.toad, N = row.numbers, tongue = data.attacks['toad.tongue'], jump = data.attacks['toad.jump'], spit = data.attacks['toad.spit'], inhale = data.attacks['toad.inhale'], swamp = data.worlds.swamp.numbers;
const lick = blow({ tag: tongue.id, base: tongue.damage }), land = blow({ tag: jump.id, base: jump.damage, heavy: true, area: true }), wave = blow({ tag: 'toad.wave', base: jump.numbers.wave });
const slime = blow({ tag: 'toad.puddle', kind: 'zone', element: 'poison', base: spit.numbers.puddle / 2 }), air = blow({ tag: 'toad.glob', base: 0 });
const blast = blow({ tag: 'toad.gas', kind: 'hazard', element: 'fire', base: swamp.gasDamage, area: true, hitsAir: true });
const gulp = blow({ tag: 'toad.mouth', kind: 'hazard', scale: 'percent', base: N.mouth, hitsAir: true });

/** Things not in the table. Seconds and meters. */
const T = {
  /** Crouches, then flies the rest of the windup. */
  crouch: 0.32, change: 3.2, home: 0.9,
  /** Lands not on the hero but beside: jumps back up close, falls short from afar. A step or two from the shadow edge. */
  short: 4,
  /** Lands where there's room to step this many meters, searching toward the island center with this step. */
  room: 0.6, seek: 0.5,
  /** Sluggish: puffs longer than usual after a combo. Seconds by phase. */
  puff: [1.5, 1.6, 1.4],
  /** Keeps this distance: creeps up from afar, backs around the hero up close. */
  near: 5.5, crawl: 0.45,
  flight: 0.4, aside: 3.1,
  inner: 1.4, ring: 0.8, waveFar: 14,
  /** Give time to deal with the brood before jumping. */
  brood: 2,
  recall: 26, call: 2.5, eat: 0.32,
  gas: 5.5, gasMost: 3, gasR: 0.6, fuse: 0.7, chain: 0.2, drift: 3.2,
  /** The mouth shows from the front: a flash in the back doesn't count. */
  open: TAU / 6, choke: 1.8,
  /** The decoy is no closer or farther than this from the real shadow. */
  decoy: [5.5, 8],
  flood: 1.5, floodSpeed: 0.55, ebb: 0.4, asleep: 1.6,
};
/** Combos by phase, cycled: learnable. */
const PLANS = [
  [['toad.tongue'], ['toad.jump'], ['toad.tongue', 'toad.spit']],
  [['toad.tongue'], ['toad.jump'], ['toad.spit', 'toad.tongue'], ['toad.jump'], ['toad.spit']],
  [['toad.inhale'], Array<string>(jump.numbers.repeat).fill('toad.jump'), ['toad.tongue'], ['toad.inhale'], ['toad.spit', 'toad.tongue']],
];

const tricky = (s: Sim): boolean => s.difficulty.rules() !== 'dusk';
const cue = (s: Sim, me: Actor, id: string, x = me.x, z = me.z, value = 0): void => s.emit('cue', { id, actor: me.id, x, z, value });
const brood = (s: Sim, me: Actor): Actor[] => s.w.actors.filter((a) => a.master === me.id && a.def === 'tadpole' && !a.dead);
const from = (me: Actor) => ({ source: me.id, team: me.team, x: me.x, z: me.z });
/** Where the mouth is: in front of the body. */
const mouth = (me: Actor): Vec => ({ x: me.x + cos(me.face) * me.r, z: me.z + sin(me.face) * me.r });

function begin(s: Sim, me: Actor, again: boolean): void {
  for (const p of things(s, 'toad.gas')) p.dead = true;
  if (s.w.env.waterTarget > 0) s.level.water(0, T.ebb);
  wake(s, me, again);
}
function call(s: Sim, me: Actor): void {
  s.boss.summon(me, 'tadpole', N.summon);
  cue(s, me, 'toad.call');
  me.data.eatAt = s.w.time + N.eatAfter;
}
/** A bubble surfaces at the island edge, away from others. */
function bubble(s: Sim, me: Actor): void {
  const a = s.rnd('boss') * TAU, r = (row.arena / 2) * (0.66 + 0.2 * s.rnd('boss')) * (s.w.env.waterTarget > 0 ? 0.85 : 1), at = s.nav.nearest(me.ai.homeX + cos(a) * r, me.ai.homeZ + sin(a) * r, T.gasR);
  if (things(s, 'toad.gas').some((p) => hypot(p.x - at.x, p.z - at.z) < 4)) return;
  s.level.prop('toad.gas', at.x, at.z, { r: T.gasR, face: a });
  cue(s, me, 'toad.bubble', at.x, at.z);
}
/** Where to land: not in the gap between beacon and water where it can't get out, and not on the hero. */
function perch(s: Sim, me: Actor, x: number, z: number): Vec {
  const t = s.hero.actor(), at = s.nav.nearest(x, z, me.r), dx = me.ai.homeX - at.x, dz = me.ai.homeZ - at.z, len = hypot(dx, dz);
  for (let d = 0; d <= len; d += T.seek) {
    const px = at.x + (dx / (len || 1)) * d, pz = at.z + (dz / (len || 1)) * d;
    if (d && hypot(px - t.x, pz - t.z) < me.r + t.r + T.room) continue;
    if (s.nav.free(px, pz, me.r) && [0, 1, 2, 3].filter((i) => s.nav.free(px + cos((i / 4) * TAU) * T.room, pz + sin((i / 4) * TAU) * T.room, me.r)).length > 1) return { x: px, z: pz };
  }
  return at;
}
/** Jumped: the shadow is already where it will land. */
function hop(s: Sim, me: Actor, act: Action): void {
  act.data.flew = 1;
  s.nav.leap(me, act.x, act.z, act.windup - act.t);
  const zone = s.zone(act.zone), to = me.drive;
  if (to && zone) { act.x = zone.x = to.x; act.z = zone.z = to.z; }
}

export const content: Content = {
  bosses: {
    toad: {
      phases: row.phases,
      start: begin,
      resume: (s, me) => begin(s, me, true),
      phase(s, me, n) {
        me.data.plan = me.data.eatAt = me.data.mouth = 0;
        change(s, me, T.change);
        // On a new phase jumps to the middle: visible from all sides, and water won't catch it.
        s.nav.leap(me, me.ai.homeX, me.ai.homeZ, T.home);
        if (n === 1) { call(s, me); me.restUntil += T.brood; me.data.gasAt = s.w.time + T.change; }
        if (n === 2 && s.difficulty.rules() === 'dark') { s.level.water(T.flood, T.floodSpeed); cue(s, me, 'toad.flood'); }
      },
      think(s, me, phase) {
        const t = s.ai.target(me), now = s.w.time, d = me.data;
        if (!t) return;
        if (phase > 0 && now >= (d.gasAt ?? 0)) { d.gasAt = now + T.gas; if (things(s, 'toad.gas').length < T.gasMost) bubble(s, me); }
        if (me.action) { d.busy = 1; return; }
        if (d.busy && !d.comboAt) { d.busy = 0; me.restUntil += T.puff[phase]; }
        prowl(s, me, t, T.near, T.crawl);
        if (phase === 1 && !d.comboAt) {
          const left = brood(s, me).length;
          if (d.eatAt && !left) { d.eatAt = 0; d.callAt = now + T.recall; }
          // Time's up: it eats whoever wasn't finished off. Won't wait for a breather.
          if (d.eatAt && now >= d.eatAt && s.ai.attack(me, 'toad.gulp')) { d.eatAt = 0; d.callAt = now + T.recall; return; }
          if (!d.eatAt && now >= (d.callAt ?? 0) && me.restUntil <= now) { call(s, me); me.restUntil = now + T.call; return; }
        }
        if (me.restUntil > now) return;
        const plans = PLANS[phase], plan = plans[(d.plan ?? 0) % plans.length], far = hypot(t.x - me.x, t.z - me.z) > tongue.warn!.len! - 0.5;
        if (combo(s, me, plan.map((id) => (far && id === 'toad.tongue' ? 'toad.spit' : id))) && !d.comboAt) d.plan = (d.plan ?? 0) + 1;
      },
    },
  },
  attacks: {
    'toad.tongue': {
      windup: tongue.windup, tail: tongue.tail, seat: 'free', warn: tongue.warn!,
      touch(s, me, act) {
        const { len, w } = tongue.warn!, x = cos(act.face), z = sin(act.face), free = s.nav.ray(me.x, me.z, me.x + x * len!, me.z + z * len!, true), hits: number[] = [];
        // Can't reach behind a rock. The view needs to know how far the tip got.
        act.data.far = free * len!;
        s.combat.strike(shape({ kind: 'line', len: act.data.far, w: w! }), me.x, me.z, act.face, lick, { ...from(me), swing: act.swing, hits });
        const a = hits.map((id) => s.actor(id)).find((it) => it && !it.dead);
        if (!a) return;
        const near = Math.min(hypot(a.x - me.x, a.z - me.z), tongue.numbers.pull);
        act.data.far = hypot(a.x - me.x, a.z - me.z);
        act.data.caught = 1;
        s.nav.pull(a, me.x + x * near, me.z + z * near, 0.3);
        cue(s, me, 'toad.catch', a.x, a.z);
      },
    },
    'toad.jump': {
      windup: jump.windup, tail: jump.tail, seat: 'free', warn: jump.warn!, atTarget: true,
      start(s, me, act) {
        const zone = s.zone(act.zone), far = hypot(act.x - me.x, act.z - me.z) - T.short, at = perch(s, me, me.x + cos(act.face) * far, me.z + sin(act.face) * far);
        act.x = at.x; act.z = at.z;
        if (zone) { zone.x = at.x; zone.z = at.z; }
        if (!tricky(s)) return;
        // The second shadow weighs nothing. The Toad itself gives away the real one: it flies there.
        const a = s.rnd('boss') * TAU, off = T.decoy[0] + (T.decoy[1] - T.decoy[0]) * s.rnd('boss'), hitAt = s.w.time + act.windup, to = s.nav.nearest(at.x + cos(a) * off, at.z + sin(a) * off, me.r);
        s.addZone({ def: 'warn', owner: me.id, team: me.team, x: to.x, z: to.z, shape: jump.warn!, hitAt, until: hitAt + 0.1, swing: act.swing, data: { decoy: 1 } });
      },
      windupStep(s, me, act) { if (!act.data.flew && act.t >= T.crouch) hop(s, me, act); },
      touch(s, me, act) {
        // The wave won't touch whoever got crushed.
        const hits: number[] = [];
        s.combat.strike(shape(jump.warn!), me.x, me.z, 0, land, { ...from(me), swing: act.swing, hits });
        // Stomped next to a bubble: it pops in its face.
        for (const p of things(s, 'toad.gas')) if (hypot(p.x - me.x, p.z - me.z) < jump.warn!.r!) light(s, p, T.fuse);
        // In a triple jump only the last one sends a wave.
        if (s.boss.phase(me) === 0 || (s.boss.phase(me) === 2 && me.data.link)) return;
        const { waveSpeed } = jump.numbers;
        s.addZone({ def: 'toad.wave', owner: me.id, team: me.team, x: me.x, z: me.z, shape: { kind: 'ring', r: T.inner + T.ring, r0: T.inner }, grow: waveSpeed, hits, blow: wave, swing: act.swing, until: s.w.time + (T.waveFar - T.inner) / waveSpeed });
      },
    },
    'toad.spit': {
      windup: spit.windup, tail: spit.tail, seat: 'free',
      start(s, me, act) {
        const { puddles, radius } = spit.numbers, hitAt = s.w.time + act.windup + T.flight, x = -sin(act.face), z = cos(act.face);
        for (let i = 0; i < puddles; i++) {
          // Middle one at the hero, outer ones to the sides and a bit farther: escape toward it or back.
          const k = i - (puddles - 1) / 2, at = { x: act.x + x * k * T.aside + cos(act.face) * Math.abs(k) * 1.2, z: act.z + z * k * T.aside + sin(act.face) * Math.abs(k) * 1.2 };
          act.data[`x${i}`] = at.x; act.data[`z${i}`] = at.z;
          s.addZone({ def: 'warn', owner: me.id, team: me.team, x: at.x, z: at.z, shape: { r: radius }, hitAt, until: hitAt + 0.1 });
        }
      },
      touch(s, me, act) {
        for (let i = 0; i < spit.numbers.puddles; i++) {
          const x = act.data[`x${i}`], z = act.data[`z${i}`], at = mouth(me);
          s.ranged.fire({ def: 'toad.glob', owner: me.id, team: me.team, x: at.x, z: at.z, face: act.face, speed: 1, total: T.flight, tx: x, tz: z, blow: air });
          s.after(T.flight, 'toad.puddle', { owner: me.id, x, z });
        }
      },
      cancel(s, me) { for (const z of s.w.zones) if (z.owner === me.id && z.def === 'warn') z.dead = true; },
    },
    // Inhale: pulls toward itself, mouth open. A bomb or flash into it deals 6%.
    'toad.inhale': {
      windup: inhale.windup, tail: inhale.tail, seat: 'free',
      start(s, me, act) {
        const { pull, radius } = inhale.numbers;
        act.zone = s.addZone({ def: 'toad.wind', owner: me.id, team: me.team, x: me.x, z: me.z, shape: { r: radius }, pull, swing: act.swing, until: s.w.time + act.windup + 0.1 }).id;
        me.data.mouth = 1;
      },
      windupStep(s, me, act, dt) {
        const t = s.ai.target(me), at = mouth(me);
        if (t) me.face = act.face += Math.max(-1.1 * dt, Math.min(1.1 * dt, turn(me.face, atan2(t.z - me.z, t.x - me.x))));
        // Gas flies into the mouth too. Pop it right at its face.
        for (const p of things(s, 'toad.gas')) {
          const x = at.x - p.x, z = at.z - p.z, far = hypot(x, z);
          if (far < 0.5) { if (p.state !== 'idle') continue; p.dead = true; cue(s, me, 'toad.burp', at.x, at.z); continue; }
          p.x += (x / far) * T.drift * dt; p.z += (z / far) * T.drift * dt;
          const zone = s.zone(p.data.zone);
          if (zone) { zone.x = p.x; zone.z = p.z; }
        }
      },
      touch(_s, me) { me.data.mouth = 0; },
      cancel(_s, me) { me.data.mouth = 0; },
    },
    // Own brood: one at a time, by tongue.
    'toad.gulp': {
      windup: 0.9, tail: 0.5, seat: 'free',
      start(s, me, act) { act.total = act.windup + (brood(s, me).length + 1) * T.eat + 0.3; },
      touch() {},
      tailStep(s, me, act) {
        const d = act.data, n = Math.floor((act.t - act.windup) / T.eat);
        if (n < (d.next ?? 0)) return;
        d.next = n + 1;
        const eaten = s.actor(d.prey);
        if (eaten && !eaten.dead) {
          eaten.charge = 0;
          s.combat.kill(eaten, 0, 'toad.eat');
          s.combat.heal(me, me.maxHp * N.eatHeal, 'other');
          cue(s, me, 'toad.eat');
        }
        const next = brood(s, me).sort((a, b) => hypot(a.x - me.x, a.z - me.z) - hypot(b.x - me.x, b.z - me.z))[0];
        d.prey = next?.id ?? 0;
        if (!next) return;
        d.preyX = next.x; d.preyZ = next.z; d.preyAt = s.w.time;
        me.face = act.face = atan2(next.z - me.z, next.x - me.x);
        const at = mouth(me);
        s.nav.pull(next, at.x, at.z, T.eat * 0.8);
      },
    },
  },
  timers: {
    'toad.puddle'(s, t) {
      s.addZone({ def: 'toad.puddle', owner: t.owner, team: 'foe', x: t.x, z: t.z, shape: { r: spit.numbers.radius }, every: 0.5, nextTick: s.w.time + 0.3, blow: slime, until: s.w.time + spit.numbers.time });
      s.emit('cue', { id: 'toad.splash', actor: t.owner, x: t.x, z: t.z, value: 0 });
    },
  },
  shots: { 'toad.glob': {} },
  zones: { 'toad.wave': {}, 'toad.wind': {}, 'toad.puddle': {} },
  props: {
    'toad.gas': {
      // As everywhere in the swamp: fire, spark and flash ignite, a plain hit doesn't.
      hit(s, p, { blow: b }) { if (b.kind === 'flash' || b.element === 'fire' || b.element === 'shock' || b.statuses.some((it) => it.id === 'fire')) light(s, p, b === blast ? T.chain : T.fuse); },
      expire(s, p) {
        if (p.state !== 'hot') return;
        const boss = s.boss.active(), r = swamp.gasRadius;
        s.level.setProp(p, 'open', 0.5);
        p.dead = true;
        s.combat.strike(shape({ r }), p.x, p.z, 0, blast, { source: 0, team: 'none', x: p.x, z: p.z });
        if (!boss || boss.def !== 'toad' || boss.layer === 'air' || boss.wardUntil > s.w.time || hypot(boss.x - p.x, boss.z - p.z) >= r + boss.r) return;
        cue(s, boss, 'toad.stun');
        s.combat.status(boss, status({ id: 'stun', time: N.gasStun, scripted: true }), 0, 0);
      },
    },
  },
  perks: {
    'toad.mouth': {
      taken(s, me, _perk, hit) {
        if (!me.data.mouth || (hit.blow.kind !== 'flash' && hit.blow.tag !== 'bomb') || !s.ready('toad.mouth') || Math.abs(turn(me.face, atan2(hit.z - me.z, hit.x - me.x))) > T.open) return;
        s.cooldown('toad.mouth', N.mouthCooldown);
        cue(s, me, 'toad.choke');
        s.combat.hit(me, gulp, { source: hit.source, team: 'hero', x: me.x, z: me.z });
        if (me.dead) return;
        // Choked: inhale broken, a moment to hit.
        s.ai.interrupt(me);
        me.data.comboAt = me.data.link = 0;
        me.data.chokeAt = s.w.time;
        me.restUntil = s.w.time + T.choke;
      },
    },
  },
  mobs: {
    toad: {
      spawn(s, me) { s.addPerk(me, 'toad.mouth'); },
      // Let go of the swamp: the water recedes, a kind toad sits on the island.
      died(s, me) { for (const p of things(s, 'toad.gas')) p.dead = true; if (s.w.env.waterTarget > 0) s.level.water(0, T.ebb); settle(s, me, T.asleep); },
    },
  },
};

function light(s: Sim, p: Prop, fuse: number): void {
  if (p.state !== 'idle') return;
  s.level.setProp(p, 'hot', fuse);
  // The blast circle shows while the bubble shivers, and moves with it.
  p.data.zone = s.addZone({ def: 'warn', owner: 0, team: 'none', x: p.x, z: p.z, shape: { r: swamp.gasRadius }, hitAt: p.until, until: p.until + 0.1 }).id;
}
