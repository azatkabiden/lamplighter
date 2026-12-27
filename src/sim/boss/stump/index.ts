// Old Man Stump. Attack numbers are in data/bosses.ts, this is the fight flow.
import type { Content, Sim } from '../../../core/api.ts';
import { blow, status } from '../../../core/make.ts';
import { atan2, cos, hypot, sin, TAU } from '../../../core/math.ts';
import type { Actor } from '../../../core/types.ts';
import { data } from '../../../data/index.ts';
import { deg } from '../../../data/units.ts';
import { change, combo, ram, rammed, restock, settle, things, wake } from '../core/arena.ts';

const row = data.bosses.stump, roots = data.attacks['stump.roots'], fist = data.attacks['stump.fist'], cones = data.attacks['stump.cones'], roll = data.attacks['stump.roll'], circle = data.attacks['stump.ring'];
const hurt = blow({ tag: roots.id, base: roots.damage }), slam = blow({ tag: fist.id, base: fist.damage, heavy: true, area: true });
const cone = blow({ tag: cones.id, kind: 'ranged', base: cones.damage }), crush = blow({ tag: roll.id, base: roll.damage, heavy: true, push: 1.5 }), wave = blow({ tag: circle.id, base: circle.damage });
/** 4 per second, every half second. */
const burn = blow({ tag: 'stump.fire', kind: 'zone', element: 'fire', base: 2 });

/** Things not in the table. Seconds and meters. */
const T = {
  /** Beyond this the fist can't reach: pine cones instead. */
  arm: 8, walk: 3.2, coneR: 0.26, ray: 9,
  /** A wave of roots runs from the stump. */
  wave: 11, inner: 1.2,
  /** Shoot: how long it stands, while the old man is bound to his roots all that time. */
  sprout: 4, sproutR: 0.7,
  /** Form change: bark cracks, the hollow flares up. Longer than the usual 1.5 s. */
  change: 3.2,
  /** Give time to deal with the servants before rolling. */
  brood: 2,
  recall: 36, hide: 28, spots: 7.5, fire: 12, fireR: 2.4, trunkAt: 9.5, asleep: 1.2,
};
/** Combos by phase, cycled: learnable. */
const PLANS = [
  [['stump.roots'], ['stump.cones'], ['stump.roots', 'stump.fist']],
  [['stump.roll'], ['stump.cones', 'stump.roots'], ['stump.roll'], ['stump.fist']],
  [['stump.ring'], ['stump.fist'], ['stump.roll'], ['stump.cones', 'stump.roots']],
];

function begin(s: Sim, me: Actor, again: boolean): void {
  // Trunks whole and in place, no debris from the last fight.
  for (const p of things(s, 'stump.log')) p.dead = true;
  restock(s, me, 'trunk', { tag: 'trunk', arena: row.arena, count: row.numbers.trunks, at: T.trunkAt, prop: { solid: true, r: 0.9 } });
  wake(s, me, again);
}

const tricky = (s: Sim): boolean => s.difficulty.rules() !== 'dusk';
/** Night: the old man and doubles run to four spots. The real one has a glow in its hollow. */
function hide(s: Sim, me: Actor): void {
  for (const a of s.w.actors) if (a.def === 'stump.twin' && !a.dead) s.combat.kill(a, 0, 'stump.twin');
  const mine = Math.floor(s.rnd('boss') * 4);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU, at = s.nav.nearest(me.ai.homeX + cos(a) * T.spots, me.ai.homeZ + sin(a) * T.spots, me.r);
    s.emit('cue', { id: 'stump.hide', actor: me.id, x: at.x, z: at.z, value: 0 });
    if (i === mine) { s.place(me, at.x, at.z); continue; }
    const twin = s.ai.spawn('stump.twin', at.x, at.z, { master: me.id, face: me.face });
    twin.charge = 0;
    twin.data.phase = me.data.phase;
  }
  me.data.movedAt = s.w.time;
  me.data.hideAt = s.w.time + T.hide;
}

/** Ring windup: roots go from the stump in all directions except the gaps. The first gap is always near the hero. */
function opening(s: Sim, me: Actor): number[] {
  const { gaps, gap } = circle.numbers, side = s.rnd('boss') < 0.5 ? 1 : -1, first = side * deg(35 + 40 * s.rnd('boss'));
  return Array.from({ length: gaps }, (_, i) => [first + (i / gaps) * TAU, gap]).flat();
}

const fan = (face: number): number[] => Array.from({ length: cones.numbers.shots }, (_, i) => face + (i / (cones.numbers.shots - 1) - 0.5) * cones.numbers.spread);

function sprout(s: Sim, me: Actor): void {
  const t = s.ai.target(me), face = t ? atan2(t.z - me.z, t.x - me.x) : me.face, far = me.r + T.sproutR + 0.5;
  const at = s.nav.nearest(me.x + cos(face) * far, me.z + sin(face) * far, T.sproutR), a = s.ai.spawn('stump.sprout', at.x, at.z, { master: me.id, face });
  a.charge = 0;
  s.emit('cue', { id: 'stump.sprout', actor: a.id, x: at.x, z: at.z, value: 0 });
  a.data.until = me.restUntil = me.data.bound = s.w.time + T.sprout;
}

export const content: Content = {
  bosses: {
    stump: {
      phases: row.phases,
      start: begin,
      resume: (s, me) => begin(s, me, true),
      phase(s, me, n) {
        me.data.plan = me.data.bound = me.data.rings = 0;
        change(s, me, T.change);
        for (const a of s.w.actors) if (a.def === 'stump.sprout' && !a.dead) a.data.until = 0;
        if (n === 1) { me.restUntil += T.brood; s.boss.summon(me, 'rustle', row.numbers.summon); me.data.callAt = s.w.time + T.recall; }
        if (tricky(s)) hide(s, me);
      },
      think(s, me, phase) {
        const t = s.ai.target(me), now = s.w.time, d = me.data;
        if (!t || me.action) return;
        // Bound to roots while the shoot stands.
        if (d.bound > now) { me.move.mode = 'stay'; return; }
        Object.assign(me.move, { mode: 'to', x: t.x, z: t.z, stop: T.walk, speed: 1 });
        if (me.restUntil > now) return;
        if (phase === 1 && now >= d.callAt && !s.w.actors.some((a) => a.def === 'rustle' && a.master === me.id && !a.dead)) {
          s.boss.summon(me, 'rustle', row.numbers.summon);
          s.emit('cue', { id: 'stump.call', actor: me.id, x: me.x, z: me.z, value: 0 });
          d.callAt = now + T.recall;
        }
        if (tricky(s) && !d.comboAt && phase > 0 && now >= (d.hideAt ??= now + T.hide)) { hide(s, me); me.wardUntil = me.restUntil = now + 0.8; return; }
        const plans = PLANS[phase], plan = plans[(d.plan ?? 0) % plans.length], far = hypot(t.x - me.x, t.z - me.z) > T.arm;
        if (combo(s, me, plan.map((id) => (far && id === 'stump.fist' ? 'stump.cones' : id))) && !d.comboAt) d.plan = (d.plan ?? 0) + 1;
      },
    },
  },
  attacks: {
    'stump.roots': {
      windup: roots.windup, tail: roots.tail, seat: 'free',
      start(s, me, act) {
        const { lines, len, width, spread } = roots.numbers;
        for (let i = 0; i < lines; i++) {
          const hitAt = s.w.time + act.windup;
          s.addZone({ def: 'stump.root', owner: me.id, team: me.team, x: me.x, z: me.z, face: act.face + (i - (lines - 1) / 2) * spread, shape: { kind: 'line', len, w: width }, hitAt, until: hitAt + 0.8, blow: hurt, swing: act.swing });
        }
      },
    },
    'stump.fist': {
      windup: fist.windup, tail: fist.tail, seat: 'free', warn: fist.warn!, atTarget: true, ground: true, blow: slam,
      tailStep(s, me, act) {
        if (act.data.told) return;
        act.data.told = 1;
        s.emit('cue', { id: 'stump.fist', actor: me.id, x: act.x, z: act.z, value: 0 });
      },
    },
    'stump.cones': {
      windup: cones.windup, tail: cones.tail, seat: 'free',
      // Five thin rays: you can stand between them.
      start(s, me, act) {
        const hitAt = s.w.time + act.windup;
        for (const face of fan(act.face)) s.addZone({ def: 'warn', owner: me.id, team: me.team, x: me.x + cos(face) * me.r, z: me.z + sin(face) * me.r, face, shape: { kind: 'line', len: T.ray, w: T.coneR * 2 }, hitAt, until: hitAt + 0.1, swing: act.swing });
      },
      touch(s, me, act) {
        const { speed, range } = cones.numbers;
        for (const face of fan(act.face)) {
          s.ranged.fire({ def: 'stump.cone', owner: me.id, team: me.team, x: me.x + cos(face) * me.r, z: me.z + sin(face) * me.r, face, speed, maxDist: range, r: T.coneR, blow: cone, swing: act.swing });
        }
      },
    },
    'stump.roll': {
      windup: roll.windup, tail: roll.numbers.dash + roll.tail, seat: 'free', warn: roll.warn!,
      touch(s, me, act) { const len = roll.warn!.len!; s.nav.dash(me, me.x + cos(act.face) * len, me.z + sin(act.face) * len, roll.numbers.dash, true); },
      tailStep(s, me, act) {
        const how = ram(s, me, act, crush), p = how && rammed(s, me, 'trunk', how);
        if (!how) return;
        s.emit('cue', { id: p ? 'stump.crash' : 'stump.bump', actor: me.id, x: p?.x ?? me.x, z: p?.z ?? me.z, value: 0 });
        if (!p) return;
        p.dead = true;
        s.w.navVersion++;
        const dark = s.difficulty.rules() === 'dark', log = s.level.prop('stump.log', p.x, p.z, { face: p.face, r: p.r });
        s.level.setProp(log, dark ? 'burnt' : 'broken');
        if (dark) s.addZone({ def: 'fire', owner: me.id, team: me.team, x: p.x, z: p.z, shape: { r: T.fireR }, every: 0.5, blow: burn, until: s.w.time + T.fire });
        s.combat.status(me, status({ id: 'stun', time: roll.numbers.stun, scripted: true }), me.id, 0);
      },
    },
    'stump.ring': {
      windup: circle.windup, tail: circle.tail, seat: 'free',
      start(s, me, act) {
        const hitAt = s.w.time + act.windup;
        act.zone = s.addZone({ def: 'warn', owner: me.id, team: me.team, x: me.x, z: me.z, face: act.face, shape: { kind: 'ring', r: circle.numbers.radius, r0: T.inner, gaps: opening(s, me) }, hitAt, until: hitAt + 0.2, swing: act.swing }).id;
      },
      touch(s, me, act) {
        const { radius, width } = circle.numbers, gaps = [...(s.zone(act.zone)?.shape.gaps ?? [])];
        s.addZone({ def: 'stump.wave', owner: me.id, team: me.team, x: me.x, z: me.z, face: act.face, shape: { kind: 'ring', r: T.inner + width, r0: T.inner, gaps }, grow: T.wave, data: { from: gaps[0], to: gaps[2], gap: gaps[1] }, hits: [], blow: wave, swing: act.swing, until: s.w.time + (radius - T.inner - width) / T.wave });
      },
      cancel(_s, me) { me.data.rings = 0; },
      end(s, me) {
        const n = (me.data.rings = (me.data.rings ?? 0) + 1);
        if (n < circle.numbers.repeat) { s.ai.attack(me, 'stump.ring'); return; }
        me.data.rings = 0;
        sprout(s, me);
      },
    },
  },
  zones: {
    'stump.root': {
      // Roots stick up a moment longer but no longer hit.
      hit(s, z) { s.combat.strike(z.shape, z.x, z.z, z.face, z.blow!, { source: z.owner, team: z.team, x: z.x, z: z.z, via: z.id, swing: z.swing }); z.blow = null; },
    },
  },
  mobs: {
    // The grudge is gone: a kind stump sleeps in the same spot.
    stump: { died(s, me) { settle(s, me, T.asleep); } },
    'stump.twin': { spawn(_s, me) { Object.assign(me, { weight: 'heavy', r: row.r, hp: 1, maxHp: 1 }); } },
    'stump.sprout': {
      spawn(s, me) {
        const boss = s.actor(me.master);
        // The shoot itself can't be broken: it passes the hit to the old man.
        Object.assign(me, { weight: 'heavy', r: T.sproutR, hp: boss?.maxHp ?? 1, maxHp: boss?.maxHp ?? 1 });
        s.addPerk(me, 'stump.sprout');
      },
    },
  },
  perks: {
    'stump.sprout': {
      step(s, me) { if (!me.dead && s.w.time >= me.data.until) s.combat.kill(me, 0, 'stump.sprout'); },
      // A hit as a health fraction is counted from the old man's health and its cap.
      taking(s, me, _perk, hit) {
        const boss = s.actor(me.master);
        if (hit.blow.scale !== 'percent') return;
        hit.cancelled = true;
        if (boss) s.combat.hit(boss, hit.blow, { source: hit.source, team: 'hero', x: me.x, z: me.z });
      },
      taken(s, me, _perk, hit) {
        const boss = s.actor(me.master), amount = hit.amount;
        me.hp = me.maxHp;
        if (!boss || boss.dead || amount <= 0) return;
        s.combat.hit(boss, blow({ tag: 'stump.sprout', kind: hit.blow.kind, scale: 'raw', base: amount * row.numbers.sprout }), { source: hit.source, team: 'hero', x: me.x, z: me.z });
      },
    },
  },
};
