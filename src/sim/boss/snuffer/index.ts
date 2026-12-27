// The Snuffer, aka Ignat. Attack numbers are in data/bosses.ts, this is the fight flow: pole, lamps, darkness and memory of past bosses. Ending without a hit: finale.ts.
import type { Content, Sim } from '../../../core/api.ts';
import { blow, shape, status } from '../../../core/make.ts';
import { atan2, cos, hypot, sin, TAU, turn } from '../../../core/math.ts';
import type { Action, Actor, Prop } from '../../../core/types.ts';
import { data } from '../../../data/index.ts';
import { change, combo, prowl, ram, things, wake } from '../core/arena.ts';
import { ask, offer, OFFER, part } from './finale.ts';
import { hall, kindles, LAMP, lamp, light, lit, night, snuff } from './lamps.ts';

const row = data.bosses.snuffer, N = row.numbers, swing = data.attacks['snuffer.combo'], bolt = data.attacks['snuffer.bolt'], cap = data.attacks['snuffer.snuff'];
const roots = data.attacks['snuffer.roots'], jump = data.attacks['snuffer.jump'], burrow = data.attacks['snuffer.burrow'], dive = data.attacks['snuffer.dive'];
const slash = blow({ tag: swing.id, base: swing.damage, push: 1.3 }), orb = blow({ tag: bolt.id, kind: 'ranged', base: bolt.damage * 0.7 }), hurt = blow({ tag: roots.id, base: roots.damage });
const land = blow({ tag: jump.id, base: jump.damage, heavy: true, area: true }), burst = blow({ tag: burrow.id, base: burrow.damage, heavy: true, area: true }), stoop = blow({ tag: dive.id, base: dive.damage, heavy: true });
/** The second and third swings are weaker: one mistake shouldn't cost the whole series. */
const more = blow({ tag: swing.id, base: swing.damage * 0.5, push: 1.3 });
/** Ignat's own Shadow: weaker than him, but can't be interrupted. */
const late = blow({ tag: 'snuffer.echo', kind: 'hazard', base: swing.damage * 0.6 });
const LEN = dive.warn!.len!, WIDE = dive.warn!.w!;

/** Things not in the table. Seconds and meters. */
const T = {
  change: 3.2, home: 0.9,
  /** The form change moment when the hall darkens or brightens. */
  peak: 1.7,
  near: [6, 4, 5], back: 0.6,
  /** Catches his breath after a combo. Seconds by phase. */
  puff: [2.2, 2.2, 1.6],
  /** After a series and roll the old man is spent: stands leaning on the pole. Best moment to hit. */
  tired: 3.6, open: 1.7,
  /** A lamp lit beside him: light hits his eyes. And while he's in light, hits are stronger. */
  blind: 2.4, bright: 1.5, glow: 6,
  /** The first and third swings step toward the hero, but not point-blank. */
  step: 1.3, stepTime: 0.22, gap: 2, twist: 0.5,
  roll: { crouch: 0.25, time: 0.42, far: 5, safe: 0.34 },
  orbR: 0.32, ray: 9, fan: TAU / 18,
  /** Walks briskly to a lamp, back to the hero. Doesn't walk longer than give. */
  stride: 1.35, reach: 2.4, give: 6,
  recall: 34, brood: 9,
  /** Ignat's Shadow repeats the swing after this long. */
  echo: 0.95,
  crouch: 0.32, dig: 0.3, far: 1.6,
};
const SERIES = Array<string>(swing.numbers.hits).fill('snuffer.combo');
/** Combos by phase, cycled: learnable. */
const PLANS = [
  [['snuffer.bolt'], SERIES, ['snuffer.bolt', 'snuffer.roll']],
  [['snuffer.bolt'], ['snuffer.roll', ...SERIES], ['snuffer.bolt', 'snuffer.roll']],
  // Stump, Toad, Drill, Owl: one attack each, in the order the hero met them.
  [['snuffer.roots', 'snuffer.bolt'], ['snuffer.jump', ...SERIES], ['snuffer.burrow', 'snuffer.bolt'], ['snuffer.dive', ...SERIES]],
];

const cue = (s: Sim, me: Actor, id: string, x = me.x, z = me.z, value = 0): void => s.emit('cue', { id, actor: me.id, x, z, value });
const from = (me: Actor) => ({ source: me.id, team: me.team, x: me.x, z: me.z });
const shades = (s: Sim, me: Actor): Actor[] => s.w.actors.filter((a) => a.master === me.id && a.def === 'shade' && !a.dead);
const depth = (s: Sim, me: Actor, layer: 'under' | 'ground'): void => { if (me.layer !== layer) { me.layer = layer; s.emit('layer', { actor: me.id, layer }); } };

function begin(s: Sim, me: Actor, again: boolean): void {
  for (const p of things(s, OFFER)) p.dead = true;
  s.w.env.dark = false;
  hall(s, me);
  me.data.snuffAt = s.w.time + cap.numbers.every;
  wake(s, me, again);
}

/** Time to snuff: goes to a lamp and caps it. true: busy with this. */
function errand(s: Sim, me: Actor): boolean {
  const d = me.data, now = s.w.time, all = lit(s);
  if (now < d.snuffAt || d.comboAt || !all.length) return false;
  const p = s.prop(d.lamp ?? 0)?.state === 'lit' ? s.prop(d.lamp)! : all.sort((a, b) => hypot(a.x - me.x, a.z - me.z) - hypot(b.x - me.x, b.z - me.z))[0];
  if (d.lamp !== p.id) { d.lamp = p.id; d.goAt = now; }
  if (hypot(p.x - me.x, p.z - me.z) > T.reach && now - d.goAt < T.give) { Object.assign(me.move, { mode: 'to', x: p.x, z: p.z, stop: T.reach - 0.4, speed: T.stride }); return true; }
  d.snuffAt = now + (s.ai.attack(me, 'snuffer.snuff', p) ? cap.numbers.every : 3);
  return true;
}

function pant(s: Sim, me: Actor): void {
  me.data.worn = 0;
  me.data.tiredUntil = me.restUntil = s.w.time + T.tired;
  cue(s, me, 'snuffer.tired', me.x, me.z, T.tired);
}
/** In light: by a lit lamp or covered in sparks from a flash. */
const seen = (s: Sim, me: Actor): boolean => me.data.glowUntil > s.w.time || s.level.lit(me.x, me.z);
/** Hero lit a lamp. The Snuffer nearby is blinded: windup broken, stands shielding himself with a hand. */
function flare(s: Sim, p: Prop): void {
  const me = s.boss.active();
  light(s, p);
  if (!me || !s.w.env.dark || me.wardUntil > s.w.time || hypot(p.x - me.x, p.z - me.z) > N.light + me.r) return;
  me.data.glowUntil = s.w.time + T.glow;
  cue(s, me, 'snuffer.blind');
  s.combat.status(me, status({ id: 'stun', time: T.blind, scripted: true }), s.w.hero.id, 0);
}

/** Step toward the hero at swing start: the drawing is right where it will hit. */
function step(s: Sim, me: Actor, act: Action): void {
  const t = s.ai.target(me), zone = s.zone(act.zone);
  if (!t) return;
  // Past the first swing he aims at a half turn: a step behind his side saves from the whole series.
  const want = atan2(t.z - me.z, t.x - me.x), most = act.data.n ? T.twist : TAU;
  me.face = act.face = me.data.aim = act.data.n ? me.data.aim + Math.max(-most, Math.min(most, turn(me.data.aim, want))) : want;
  const far = Math.max(0, Math.min(act.data.n === 1 ? 0 : T.step, hypot(t.x - me.x, t.z - me.z) - T.gap)), free = s.nav.ray(me.x, me.z, me.x + cos(act.face) * (far + me.r), me.z + sin(act.face) * (far + me.r), true), go = Math.max(0, free * (far + me.r) - me.r);
  act.data.x = me.x + cos(act.face) * go; act.data.z = me.z + sin(act.face) * go;
  if (go > 0.1) s.nav.dash(me, act.data.x, act.data.z, T.stepTime);
  if (zone) { zone.x = act.data.x; zone.z = act.data.z; zone.face = act.face; }
}
const fan = (s: Sim, me: Actor, act: Action): number[] => (s.boss.phase(me) === 1 ? [-1, 0, 1] : [0]).map((k) => act.face + k * T.fan);
/** Jumped: the shadow is already where he'll land. */
function hop(s: Sim, me: Actor, act: Action): void {
  act.data.flew = 1;
  s.nav.leap(me, act.x, act.z, act.windup - act.t);
  const zone = s.zone(act.zone), to = me.drive;
  if (to && zone) { act.x = zone.x = to.x; act.z = zone.z = to.z; }
}

export const content: Content = {
  bosses: {
    snuffer: {
      phases: row.phases,
      start: begin,
      resume: (s, me) => begin(s, me, true),
      phase(s, me, n) {
        me.data.plan = me.data.swing = me.data.busy = me.data.lamp = me.data.worn = me.data.tiredUntil = 0;
        change(s, me, T.change);
        s.nav.leap(me, me.ai.homeX, me.ai.homeZ, T.home);
        s.after(T.peak, 'snuffer.turn', { owner: me.id, data: { n } });
        // Doesn't give up the last drops of health: waits to see what the hero does. The Abyss Shadow waits for nothing.
        if (n === 2 && !s.abyss.memory()) me.hpFloor = me.maxHp * N.offer;
      },
      think(s, me, phase) {
        const t = s.ai.target(me), now = s.w.time, d = me.data;
        if (phase === 2 && me.hpFloor > 0 && me.hp <= me.hpFloor && me.layer === 'ground') { ask(s, me); return; }
        if (!t) return;
        if (me.action) { d.busy = 1; return; }
        if (d.busy && !d.comboAt) { d.busy = 0; if (d.worn) pant(s, me); else me.restUntil += T.puff[phase]; }
        if (d.tiredUntil > now) { me.move.mode = 'stay'; return; }
        prowl(s, me, t, T.near[phase], 1, T.back);
        if (phase === 1 && now >= (d.callAt ?? 0) && !shades(s, me).length) { d.callAt = now + T.recall; s.boss.summon(me, 'shade', N.summon); cue(s, me, 'snuffer.call'); }
        if (phase < 2 && errand(s, me)) return;
        if (me.restUntil > now) return;
        const plans = PLANS[phase], plan = plans[(d.plan ?? 0) % plans.length];
        if (combo(s, me, plan) && !d.comboAt) d.plan = (d.plan ?? 0) + 1;
      },
    },
  },
  attacks: {
    // A series of three, like the hero's: swings chain as a combo, you can step aside between them.
    'snuffer.combo': {
      windup: swing.windup, tail: swing.tail, seat: 'free', warn: swing.warn!,
      start(s, me, act) { act.data.n = me.data.swing ?? 0; step(s, me, act); },
      touch(s, me, act) {
        // Hits where drawn, even if the hero didn't let him step in.
        const at = s.zone(act.zone) ?? me;
        s.combat.strike(shape(swing.warn!), at.x, at.z, act.face, act.data.n ? more : slash, { ...from(me), swing: act.swing });
        if (!s.difficulty.has('dark')) return;
        const hitAt = s.w.time + T.echo;
        s.addZone({ def: 'snuffer.echo', owner: me.id, team: me.team, x: at.x, z: at.z, face: act.face, shape: swing.warn!, hitAt, until: hitAt + 0.35, blow: late, data: { n: act.data.n, bornAt: s.w.time } });
      },
      cancel(_s, me) { me.data.swing = 0; },
      end(_s, me, act) { me.data.swing = (act.data.n + 1) % swing.numbers.hits; if (!me.data.swing) me.data.worn = 1; },
    },
    'snuffer.bolt': {
      windup: bolt.windup, tail: bolt.tail, seat: 'free',
      start(s, me, act) {
        const hitAt = s.w.time + act.windup;
        for (const face of fan(s, me, act)) s.addZone({ def: 'warn', owner: me.id, team: me.team, x: me.x + cos(face) * me.r, z: me.z + sin(face) * me.r, face, shape: { kind: 'line', len: T.ray, w: T.orbR * 2 }, hitAt, until: hitAt + 0.1, swing: act.swing });
      },
      touch(s, me, act) {
        const { speed, range } = bolt.numbers;
        for (const face of fan(s, me, act)) s.ranged.fire({ def: 'snuffer.bolt', owner: me.id, team: me.team, x: me.x + cos(face) * me.r, z: me.z + sin(face) * me.r, face, speed, maxDist: range, r: T.orbR, blow: orb, swing: act.swing });
      },
    },
    // Roll, also like the hero's: doesn't hurt, but gets out from under a hit past the hero's side.
    'snuffer.roll': {
      windup: T.roll.crouch, tail: T.roll.time, seat: 'free',
      touch(s, me, act) {
        const t = s.ai.target(me) ?? me, side = s.rnd('boss') < 0.5 ? 1 : -1, way = atan2(t.z - me.z, t.x - me.x), all = [1.1, -1.1, 1.9, -1.9].map((k) => { const a = way + k * side; return { a, free: s.nav.ray(me.x, me.z, me.x + cos(a) * T.roll.far, me.z + sin(a) * T.roll.far, true) }; }), { a } = all.find((q) => q.free > 0.9) ?? all.sort((p, q) => q.free - p.free)[0];
        me.face = act.face = a;
        me.safeUntil = s.w.time + T.roll.safe;
        s.nav.dash(me, me.x + cos(a) * T.roll.far, me.z + sin(a) * T.roll.far, T.roll.time, true);
        me.data.worn = 1;
        cue(s, me, 'snuffer.roll');
      },
    },
    'snuffer.snuff': {
      windup: cap.windup, tail: cap.tail, seat: 'free',
      touch(s, me) {
        const p = s.prop(me.data.lamp ?? 0);
        me.data.lamp = 0;
        // Night: darkness from the pole jumps to a second lamp.
        const more = night(s) ? lit(s).filter((q) => q !== p).sort((a, b) => hypot(a.x - me.x, a.z - me.z) - hypot(b.x - me.x, b.z - me.z))[0] : null;
        for (const q of [p, more]) if (q?.state === 'lit') { snuff(s, q); cue(s, me, 'snuffer.snuff', q.x, q.z); }
      },
    },

    // ───────────── Memory: Stump, Toad, Drill, Owl
    'snuffer.roots': {
      windup: roots.windup, tail: roots.tail, seat: 'free',
      start(s, me, act) {
        const { lines, len, width, spread } = roots.numbers, hitAt = s.w.time + act.windup;
        for (let i = 0; i < lines; i++) s.addZone({ def: 'snuffer.root', owner: me.id, team: me.team, x: me.x, z: me.z, face: act.face + (i - (lines - 1) / 2) * spread, shape: { kind: 'line', len, w: width }, hitAt, until: hitAt + 0.8, blow: hurt, swing: act.swing });
      },
    },
    'snuffer.jump': {
      windup: jump.windup, tail: jump.tail, seat: 'free', warn: jump.warn!, atTarget: true,
      windupStep(s, me, act) { if (!act.data.flew && act.t >= T.crouch) hop(s, me, act); },
      touch(s, me, act) { s.combat.strike(shape(jump.warn!), me.x, me.z, 0, land, { ...from(me), swing: act.swing }); },
    },
    'snuffer.burrow': {
      windup: burrow.windup, tail: burrow.tail, seat: 'free', warn: burrow.warn!, atTarget: true, ground: true,
      windupStep(s, me, act) {
        if (act.data.dug || act.t < T.dig) return;
        act.data.dug = 1;
        depth(s, me, 'under');
        // Pops up at the circle edge, not inside the hero.
        const at = s.nav.nearest(act.x - cos(act.face) * T.far, act.z - sin(act.face) * T.far, me.r);
        s.place(me, at.x, at.z);
      },
      touch(s, me, act) {
        depth(s, me, 'ground');
        s.combat.strike(shape(burrow.warn!), act.x, act.z, 0, burst, { ...from(me), swing: act.swing });
      },
      cancel(s, me) { depth(s, me, 'ground'); },
    },
    'snuffer.dive': {
      windup: dive.windup, tail: dive.numbers.dash + dive.tail, seat: 'free', warn: dive.warn!,
      // The strip is drawn exactly up to what it will hit.
      start(s, me, act) {
        const free = s.nav.ray(me.x, me.z, me.x + cos(act.face) * LEN, me.z + sin(act.face) * LEN, true), zone = s.zone(act.zone);
        act.data.len = Math.max(3, free * LEN);
        if (zone) zone.shape = { ...zone.shape, len: act.data.len };
      },
      touch(s, me, act) { s.nav.dash(me, me.x + cos(act.face) * act.data.len, me.z + sin(act.face) * act.data.len, dive.numbers.dash, true); },
      tailStep(s, me, act) { if (ram(s, me, act, stoop)) cue(s, me, 'snuffer.bump'); },
    },
  },
  timers: {
    'snuffer.turn'(s, t) {
      const me = s.actor(t.owner);
      if (!me || me.dead) return;
      if (t.data.n === 1) {
        for (const p of lit(s)) snuff(s, p);
        s.w.env.dark = true;
        me.data.callAt = me.data.changeAt + T.change + T.brood;
        me.data.snuffAt = s.w.time + T.change + cap.numbers.every;
        cue(s, me, 'snuffer.dark');
        return;
      }
      // He drew the darkness into himself: in it are all the hero already beat. Lamps smolder.
      for (const a of shades(s, me)) s.combat.kill(a, 0, 'snuffer.turn');
      s.w.env.dark = false;
      for (const p of things(s, LAMP)) { p.light = 0; s.level.setProp(p, 'half'); }
      cue(s, me, 'snuffer.recall');
    },
    ...part.timers,
  },
  shots: { 'snuffer.bolt': {} },
  zones: {
    'snuffer.echo': {},
    'snuffer.root': {
      // Roots stick up a moment longer but no longer hit.
      hit(s, z) { s.combat.strike(z.shape, z.x, z.z, z.face, z.blow!, { source: z.owner, team: z.team, x: z.x, z: z.z, via: z.id, swing: z.swing }); z.blow = null; },
    },
  },
  props: { [LAMP]: { ...lamp, use: flare, hit(s, p, hit) { if (p.state === 'idle' && kindles(hit)) flare(s, p); else lamp.hit!(s, p, hit); } }, [OFFER]: offer },
  // In the dark he's barely visible and barely hurt: fight by the lamps.
  // Spent, he's open in any dark, and a flash sticks to him as light.
  perks: {
    'snuffer.dark': {
      taking(s, me, _perk, hit) {
        if (hit.blow.scale === 'percent') return;
        if (me.data.tiredUntil > s.w.time) { hit.mul *= T.open; return; }
        if (!s.w.env.dark) return;
        if (hit.blow.kind === 'flash') me.data.glowUntil = s.w.time + T.glow;
        hit.mul *= seen(s, me) ? T.bright : 1 - N.darkGuard;
      },
    },
  },
  mobs: { snuffer: { spawn(s, me) { s.addPerk(me, 'snuffer.dark'); }, died: part.died } },
};
