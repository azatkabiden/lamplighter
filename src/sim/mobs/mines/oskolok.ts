import type { Content, Sim } from '../../../core/api.ts';
import { blow } from '../../../core/make.ts';
import { atan2, cos, hypot, sin, TAU } from '../../../core/math.ts';
import type { Actor } from '../../../core/types.ts';
import { data } from '../../../data/index.ts';
import { foeHealth } from '../../../data/formulas.ts';
import { FOES } from '../../../data/rules.ts';

const row = data.attacks['oskolok.lunge'], { shards, shardHp } = data.foes.oskolok.numbers;
const fan = data.attacks['oskolok.fan'], shard = blow({ tag: fan.id, kind: 'ranged', base: fan.damage });
/** Наклоны осколков от прямой: средний первым. */
const RAYS = [0, 1, -1].map((k) => k * fan.numbers.spread);
const beat = data.attacks['hor.beat'], ring = blow({ tag: beat.id, base: beat.damage, heavy: beat.heavy, area: true });

/** Погибший раскалывается: малые той же породы разлетаются в стороны, дальше они не делятся и наград не дают. */
function split(s: Sim, me: Actor): void {
  if (me.data.shard) return;
  // Малые от призванного тоже призванные: их видят и предел босса, и уборка после него.
  const master = me.master || me.id, room = me.master ? FOES.summoned - s.w.actors.filter((a) => a.master === master && a !== me && !a.dead).length : shards, count = Math.max(0, Math.min(shards, room));
  for (let i = 0; i < count; i++) {
    const turn = me.face + (i / shards + 0.25) * TAU, at = s.nav.nearest(me.x + cos(turn) * 0.8, me.z + sin(turn) * 0.8, 0.3);
    const a = s.ai.spawn('oskolok', me.x, me.z, { master, group: me.ai.group, power: me.power, face: turn });
    Object.assign(a, { weight: 'small', r: 0.3, hp: shardHp * foeHealth(me.power) });
    a.maxHp = a.hp;
    a.data.shard = 1;
    a.ai.state = 'chase';
    a.restUntil = s.w.time + 0.7;
    s.nav.dash(a, at.x + cos(turn) * 0.8, at.z + sin(turn) * 0.8, 0.3, true);
  }
  s.emit('cue', { id: 'oskolok.split', actor: 0, x: me.x, z: me.z, value: count });
}

/** Каждый удар песни слышен своей нотой. */
const NOTES = ['hor.low', 'hor.mid', 'hor.high'];
/** Все тела Хора: начинает тот, кто бьёт, за ним остальные по номерам. */
function choir(s: Sim, me: Actor): Actor[] {
  const main = me.body || me.id;
  return [me, ...s.w.actors.filter((a) => a !== me && !a.dead && (a.id === main || a.body === main))];
}

/** Осколок и Хор. Хор поёт втроём: первый бьёт где стоит, второй и третий прыгают к герою через полсекунды один за другим. */
export const oskolok: Content = {
  mobs: {
    oskolok: {
      died: split,
      // Малому кидать нечего: он сам осколок. Призванные боссом не кидают: издали бьёт он сам.
      can: (_s, me, id) => id !== fan.id || !(me.data.shard || me.master),
    },
    hor: {
      spawn(_s, me) { me.data.turn = 5; },
      // Поют по очереди и в связках: пока замахивается другой, этот молчит.
      think(s, me) { if (!me.action && choir(s, me).some((b) => b !== me && b.action?.phase === 'windup')) me.restUntil = Math.max(me.restUntil, s.w.time + 0.05); },
    },
  },
  attacks: {
    'oskolok.lunge': {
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
    /** Три осколка веером. Полосы лежат с начала замаха и едут с ним, между крайними и средней можно встать. */
    'oskolok.fan': {
      windup: fan.windup, tail: fan.tail, seat: fan.seat, warn: { kind: 'line', len: fan.numbers.range, w: fan.numbers.width },
      start(s, me, act) {
        const hitAt = s.w.time + act.windup;
        for (const turn of RAYS.slice(1)) s.addZone({ def: 'warn', owner: me.id, team: me.team, x: me.x, z: me.z, face: act.face + turn, shape: { kind: 'line', len: fan.numbers.range, w: fan.numbers.width }, hitAt, until: hitAt + 0.1, swing: act.swing });
      },
      touch(s, me, act) {
        for (const turn of RAYS) s.ranged.fire({ def: 'oskolok.shard', owner: me.id, team: me.team, x: me.x, z: me.z, face: act.face + turn, speed: fan.numbers.speed, maxDist: Math.min(fan.numbers.range, s.w.env.shootRange), parry: true, swing: act.swing, mul: act.power, blow: shard });
      },
    },
    'hor.beat': {
      windup: beat.windup, tail: beat.tail, seat: 'free', warn: beat.warn!, blow: ring,
      start(s, me, act) {
        const { gap, hits } = beat.numbers, all = choir(s, me);
        act.total = act.windup + (hits - 1) * gap + beat.tail;
        s.emit('cue', { id: NOTES[0], actor: 0, x: me.x, z: me.z, value: 0 });
        for (let n = 1; n < hits; n++) {
          const b = all[n % all.length];
          if (b !== me) b.restUntil = Math.max(b.restUntil, s.w.time + act.total);
          s.after(n * gap, 'hor.note', { owner: b.id, target: me.id, data: { n, swing: act.swing, windup: act.windup, mul: act.power } });
        }
      },
    },
  },
  shots: { 'oskolok.shard': {} },
  timers: {
    'hor.note'(s, t) {
      const lead = s.actor(t.target), b = s.actor(t.owner), prey = lead && s.ai.target(lead);
      // Запевалу сбили: песня кончилась.
      if (!lead || !b || !prey || lead.action?.swing !== t.data.swing) return;
      const turn = atan2(b.z - prey.z, b.x - prey.x), far = Math.min(1.3, hypot(b.x - prey.x, b.z - prey.z)), at = s.nav.nearest(prey.x + cos(turn) * far, prey.z + sin(turn) * far, b.r);
      const hitAt = s.w.time + t.data.windup;
      s.addZone({ def: 'warn', owner: b.id, team: b.team, x: at.x, z: at.z, shape: beat.warn!, hitAt, until: hitAt + 0.3, swing: t.data.swing, blow: ring, mul: t.data.mul });
      s.after(t.data.windup - 0.25, 'hor.jump', { owner: b.id, target: lead.id, x: at.x, z: at.z, data: t.data });
      s.emit('cue', { id: NOTES[t.data.n % NOTES.length], actor: 0, x: b.x, z: b.z, value: 0 });
      // Движение по сигналу бьёт на сорока процентах своей длины.
      if (b !== lead) s.emit('cue', { id: 'hor.beat', actor: b.id, x: at.x, z: at.z, value: t.data.windup / 0.4 });
    },
    'hor.jump'(s, t) {
      const b = s.actor(t.owner);
      if (!b || s.actor(t.target)?.action?.swing !== t.data.swing) return;
      // За стеной рывок упёрся бы, и круг у героя ударил бы без тела: туда перепрыгивает.
      if (s.nav.ray(b.x, b.z, t.x, t.z, true) < 1) s.nav.leap(b, t.x, t.z, 0.25); else s.nav.dash(b, t.x, t.z, 0.25, true);
    },
  },
};
