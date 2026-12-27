import type { Content, Sim } from '../../../core/api.ts';
import { blow, shape } from '../../../core/make.ts';
import { atan2, cos, hypot, sin, TAU, turn } from '../../../core/math.ts';
import type { Actor, Zone } from '../../../core/types.ts';
import { DT } from '../../../core/types.ts';
import { data } from '../../../data/index.ts';

const row = data.attacks['stonemason.slam'], slam = blow({ tag: row.id, base: row.damage, heavy: row.heavy, area: true, push: 1.5 });
const lob = data.attacks['stonemason.throw'], swing = data.attacks['stonemason.sweep'];
const call = data.attacks['overseer.whistle'], cart = blow({ tag: call.id, base: call.damage, heavy: call.heavy, push: 2 }), W = data.worlds.mines.numbers;
/** The crack runs from the hit this many seconds. */
const CRACK = 0.15;
/** Rails no longer than this each way from the hero, m. */
const TRACK = 14;

/** Where to lay rails: along real ones if near the hero, else across the guardian's view through the hero's spot. */
function track(s: Sim, me: Actor, x: number, z: number): { x: number; z: number; face: number; len: number } {
  const rail = s.map.grounds.find((g) => {
    if (g.kind !== 'rail') return false;
    const dx = x - g.x, dz = z - g.z, c = cos(g.face), n = sin(g.face);
    return Math.abs(dx * c + dz * n) <= g.hw + 2 && Math.abs(dz * c - dx * n) <= g.hd + 2;
  });
  let face = atan2(z - me.z, x - me.x) + TAU / 4;
  if (rail) {
    face = rail.hw >= rail.hd ? rail.face : rail.face + TAU / 4;
    const along = (x - rail.x) * cos(face) + (z - rail.z) * sin(face);
    x = rail.x + cos(face) * along; z = rail.z + sin(face) * along;
  }
  // Comes from the side where the wall is farther: visible longer.
  const room = (a: number): number => TRACK * s.nav.ray(x, z, x + cos(a) * TRACK, z + sin(a) * TRACK, true), ahead = room(face), back = room(face + TAU / 2);
  if (back < ahead) face += TAU / 2;
  const from = Math.max(ahead, back);
  return { x: x - cos(face) * from, z: z - sin(face) * from, face: turn(0, face), len: ahead + back };
}

/** The cart hits others for a health fraction, like any mine cart; the hero for attack damage. */
function bump(s: Sim, z: Zone, a: Actor): void {
  if (a.team !== 'foe' || a.dead || z.hits!.includes(a.id)) return;
  z.hits!.push(a.id);
  const share = a.rank === 'guard' || a.rank === 'boss' ? W.cartBig : a.rank === 'elite' ? W.cartElite : W.cartFoe;
  s.combat.hit(a, blow({ tag: 'cart', kind: 'hazard', scale: 'percent', base: share, push: 2 }), { source: 0, team: 'none', x: z.x, z: z.z });
}

/** Stonemason and Overseer: sledge into the floor, a crack runs forward. The Stonemason throws a block from afar, sweeps the sledge up close. The Overseer also whistles a cart. */
export const stonemason: Content = {
  mobs: { stonemason: { spawn(_s, me) { me.data.turn = 2.4; } }, overseer: { spawn(_s, me) { me.data.turn = 2.6; } } },
  attacks: {
    'stonemason.slam': {
      windup: row.windup, tail: row.tail, seat: row.seat, warn: row.warn!, blow: slam,
      start(s, me, act) {
        const { crack, crackWidth } = row.numbers, len = crack * s.nav.ray(me.x, me.z, me.x + cos(act.face) * crack, me.z + sin(act.face) * crack, true), hitAt = s.w.time + act.windup + CRACK;
        s.addZone({ def: 'warn', owner: me.id, team: me.team, x: me.x, z: me.z, face: act.face, shape: { kind: 'line', len, w: crackWidth }, hitAt, until: hitAt + 0.3, swing: act.swing, blow: slam, mul: act.power });
      },
      tailStep(s, me, act) {
        if (act.data.cracked || act.t < act.windup + CRACK) return;
        act.data.cracked = 1;
        s.emit('cue', { id: 'stonemason.crack', actor: 0, x: me.x + cos(act.face) * row.numbers.crack * 0.8, z: me.z + sin(act.face) * row.numbers.crack * 0.8, value: act.face });
      },
    },
    /** The block flies the second half of the windup and lands in the circle on the hit moment. */
    'stonemason.throw': { windup: lob.windup, tail: lob.tail, seat: lob.seat, warn: lob.warn!, atTarget: true, blow: blow({ tag: lob.id, kind: 'ranged', base: lob.damage, area: true, push: 1 }) },
    'stonemason.sweep': { windup: swing.windup, tail: swing.tail, seat: swing.seat, warn: swing.warn!, blow: blow({ tag: swing.id, base: swing.damage, area: true, push: swing.numbers.push }) },
    'overseer.whistle': {
      windup: call.windup, tail: call.tail, seat: 'free',
      start(s, me, act) {
        const t = track(s, me, act.x, act.z), { width, speed } = call.numbers, hitAt = s.w.time + act.windup, gone = hitAt + t.len / speed;
        const lay = (def: string, more: object): Zone => s.addZone({ def, owner: me.id, team: me.team, x: t.x, z: t.z, face: t.face, shape: { kind: 'line', len: t.len, w: width }, swing: act.swing, ...more });
        // Rails show until the cart passes, and the strip fills up to its arrival.
        act.data.rails = lay('overseer.rails', { until: gone, swing: 0 }).id;
        lay('warn', { hitAt, until: hitAt + 0.3 });
        Object.assign(act.data, { x: t.x, z: t.z, face: t.face, len: t.len });
      },
      cancel(s, _me, act) { const z = s.zone(act.data.rails); if (z) z.dead = true; },
      touch(s, me, act) {
        const { width, speed } = call.numbers, { face } = act.data, r = width / 2, x = act.data.x + cos(face) * r, z = act.data.z + sin(face) * r, time = Math.max(0.1, (act.data.len - width) / speed - DT);
        s.addZone({ def: 'overseer.cart', owner: me.id, team: me.team, x, z, face, shape: shape({ r }), vx: cos(face) * speed, vz: sin(face) * speed, hits: [], blow: cart, mul: act.power, until: s.w.time + time });
        s.emit('cue', { id: 'overseer.cart', actor: 0, x, z, value: time });
      },
    },
  },
  zones: {
    'overseer.cart': {
      step(s, z) { for (const a of [...s.near(z.x, z.z, z.shape.r)]) if (hypot(a.x - z.x, a.z - z.z) <= z.shape.r + a.r) bump(s, z, a); },
      end(s, z) { s.emit('cue', { id: 'overseer.crash', actor: 0, x: z.x, z: z.z, value: 0 }); },
    },
    'overseer.rails': {},
  },
};
