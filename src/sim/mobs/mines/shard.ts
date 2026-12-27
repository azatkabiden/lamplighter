import type { Content, Sim } from '../../../core/api.ts';
import { blow } from '../../../core/make.ts';
import { atan2, cos, hypot, sin, TAU } from '../../../core/math.ts';
import type { Actor } from '../../../core/types.ts';
import { data } from '../../../data/index.ts';
import { foeHealth } from '../../../data/formulas.ts';
import { FOES } from '../../../data/rules.ts';

const row = data.attacks['shard.lunge'], { shards, shardHp } = data.foes.shard.numbers;
const fan = data.attacks['shard.fan'], sliver = blow({ tag: fan.id, kind: 'ranged', base: fan.damage });
/** Shard tilts from straight: middle first. */
const RAYS = [0, 1, -1].map((k) => k * fan.numbers.spread);
const beat = data.attacks['choir.beat'], ring = blow({ tag: beat.id, base: beat.damage, heavy: beat.heavy, area: true });

/** A dead one splits: small ones of the same rock scatter sideways, they don't split further and give no rewards. */
function split(s: Sim, me: Actor): void {
  if (me.data.shard) return;
  // Small ones from a summon are summons too: both the boss cap and cleanup after it see them.
  const master = me.master || me.id, room = me.master ? FOES.summoned - s.w.actors.filter((a) => a.master === master && a !== me && !a.dead).length : shards, count = Math.max(0, Math.min(shards, room));
  for (let i = 0; i < count; i++) {
    const turn = me.face + (i / shards + 0.25) * TAU, at = s.nav.nearest(me.x + cos(turn) * 0.8, me.z + sin(turn) * 0.8, 0.3);
    const a = s.ai.spawn('shard', me.x, me.z, { master, group: me.ai.group, power: me.power, face: turn });
    Object.assign(a, { weight: 'small', r: 0.3, hp: shardHp * foeHealth(me.power) });
    a.maxHp = a.hp;
    a.data.shard = 1;
    a.ai.state = 'chase';
    a.restUntil = s.w.time + 0.7;
    s.nav.dash(a, at.x + cos(turn) * 0.8, at.z + sin(turn) * 0.8, 0.3, true);
  }
  s.emit('cue', { id: 'shard.split', actor: 0, x: me.x, z: me.z, value: count });
}

/** Each song hit sounds its own note. */
const NOTES = ['choir.low', 'choir.mid', 'choir.high'];
/** All Choir bodies: the striker starts, others follow by number. */
function choir(s: Sim, me: Actor): Actor[] {
  const main = me.body || me.id;
  return [me, ...s.w.actors.filter((a) => a !== me && !a.dead && (a.id === main || a.body === main))];
}

/** Shard and The Choir. The Choir sings as three: the first hits where it stands, the second and third jump to the hero half a second apart. */
export const shard: Content = {
  mobs: {
    shard: {
      died: split,
      // The small one has nothing to throw: it's a shard itself. Boss summons don't throw: the boss hits from afar.
      can: (_s, me, id) => id !== fan.id || !(me.data.shard || me.master),
    },
    choir: {
      spawn(_s, me) { me.data.turn = 5; },
      // They sing in turns and combos: while another winds up, this one is silent.
      think(s, me) { if (!me.action && choir(s, me).some((b) => b !== me && b.action?.phase === 'windup')) me.restUntil = Math.max(me.restUntil, s.w.time + 0.05); },
    },
  },
  attacks: {
    'shard.lunge': {
      windup: row.windup, tail: row.tail, seat: row.seat, warn: row.warn!, blow: blow({ tag: row.id, base: row.damage, push: 0.5 }),
      windupStep(s, me, act) {
        const t = s.ai.target(me);
        if (act.data.leap || act.windup - act.t > row.numbers.dash) return;
        act.data.leap = 1;
        const c = cos(act.face), n = sin(act.face), dx = t ? t.x - me.x : 0, dz = t ? t.z - me.z : 0, ahead = dx * c + dz * n;
        const inWay = t && ahead > 0 && Math.abs(dz * c - dx * n) < row.warn!.w! / 2 + t.r, d = Math.min(row.warn!.len!, inWay ? ahead - me.r - t.r : 99);
        if (d > 0.1) s.nav.dash(me, me.x + c * d, me.z + n * d, row.numbers.dash);
      },
    },
    /** Three shards in a fan. Strips lie from windup start and move with it, you can stand between outer and middle. */
    'shard.fan': {
      windup: fan.windup, tail: fan.tail, seat: fan.seat, warn: { kind: 'line', len: fan.numbers.range, w: fan.numbers.width },
      start(s, me, act) {
        const hitAt = s.w.time + act.windup;
        for (const turn of RAYS.slice(1)) s.addZone({ def: 'warn', owner: me.id, team: me.team, x: me.x, z: me.z, face: act.face + turn, shape: { kind: 'line', len: fan.numbers.range, w: fan.numbers.width }, hitAt, until: hitAt + 0.1, swing: act.swing });
      },
      touch(s, me, act) {
        for (const turn of RAYS) s.ranged.fire({ def: 'shard.sliver', owner: me.id, team: me.team, x: me.x, z: me.z, face: act.face + turn, speed: fan.numbers.speed, maxDist: Math.min(fan.numbers.range, s.w.env.shootRange), parry: true, swing: act.swing, mul: act.power, blow: sliver });
      },
    },
    'choir.beat': {
      windup: beat.windup, tail: beat.tail, seat: 'free', warn: beat.warn!, blow: ring,
      start(s, me, act) {
        const { gap, hits } = beat.numbers, all = choir(s, me);
        act.total = act.windup + (hits - 1) * gap + beat.tail;
        s.emit('cue', { id: NOTES[0], actor: 0, x: me.x, z: me.z, value: 0 });
        for (let n = 1; n < hits; n++) {
          const b = all[n % all.length];
          if (b !== me) b.restUntil = Math.max(b.restUntil, s.w.time + act.total);
          s.after(n * gap, 'choir.note', { owner: b.id, target: me.id, data: { n, swing: act.swing, windup: act.windup, mul: act.power } });
        }
      },
    },
  },
  shots: { 'shard.sliver': {} },
  timers: {
    'choir.note'(s, t) {
      const lead = s.actor(t.target), b = s.actor(t.owner), prey = lead && s.ai.target(lead);
      // Lead singer interrupted: song over.
      if (!lead || !b || !prey || lead.action?.swing !== t.data.swing) return;
      const turn = atan2(b.z - prey.z, b.x - prey.x), far = Math.min(1.3, hypot(b.x - prey.x, b.z - prey.z)), at = s.nav.nearest(prey.x + cos(turn) * far, prey.z + sin(turn) * far, b.r);
      const hitAt = s.w.time + t.data.windup;
      s.addZone({ def: 'warn', owner: b.id, team: b.team, x: at.x, z: at.z, shape: beat.warn!, hitAt, until: hitAt + 0.3, swing: t.data.swing, blow: ring, mul: t.data.mul });
      s.after(t.data.windup - 0.25, 'choir.jump', { owner: b.id, target: lead.id, x: at.x, z: at.z, data: t.data });
      s.emit('cue', { id: NOTES[t.data.n % NOTES.length], actor: 0, x: b.x, z: b.z, value: 0 });
      // A cue movement hits at forty percent of its length.
      if (b !== lead) s.emit('cue', { id: 'choir.beat', actor: b.id, x: at.x, z: at.z, value: t.data.windup / 0.4 });
    },
    'choir.jump'(s, t) {
      const b = s.actor(t.owner);
      if (!b || s.actor(t.target)?.action?.swing !== t.data.swing) return;
      // Behind a wall the charge would stop and the circle at the hero would hit with no body: so it jumps there.
      if (s.nav.ray(b.x, b.z, t.x, t.z, true) < 1) s.nav.leap(b, t.x, t.z, 0.25); else s.nav.dash(b, t.x, t.z, 0.25, true);
    },
  },
};
