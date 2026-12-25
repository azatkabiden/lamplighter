import type { Content } from '../../../core/api.ts';
import { blow, status } from '../../../core/make.ts';
import { cos, sin } from '../../../core/math.ts';
import type { Actor } from '../../../core/types.ts';
import { data } from '../../../data/index.ts';
import { sweep } from '../../../core/lane.ts';

const row = data.attacks['rogach.charge'], hurt = blow({ tag: row.id, base: row.damage, heavy: row.heavy, push: 1.5 });
const gore = data.attacks['rogach.gore'], stomp = data.attacks['rogach.stomp'], quake = blow({ tag: stomp.id, base: stomp.damage, area: true, push: 1 });
const roar = data.attacks['kosolap.roar'];
/** Сколько сидит оглушённым, врезавшись в стену: у стража своё число. */
const stunOf = (me: Actor): number => (data.guards[me.def] ?? data.foes[me.def] ?? data.foes.rogach).numbers.wallStun ?? data.foes.rogach.numbers.wallStun;

/** Полоса не уже тела: Косолап шире Рогача. */
const width = (me: Actor): number => Math.max(row.warn!.w!, me.r * 2 + 0.1);

/** Рогач и Косолап: рывок по прямой с начала до конца полосы, стена оглушает. */
export const rogach: Content = {
  mobs: {
    rogach: { spawn(_s, me) { me.data.turn = 2.5; } },
    kosolap: { spawn(_s, me) { me.data.turn = 2.5; } },
  },
  attacks: {
    'rogach.charge': {
      windup: row.windup, tail: row.tail, seat: row.seat, warn: row.warn!,
      // Бежит на len, а достаёт ещё и грудью: полоса длиннее на радиус тела.
      start(s, me, act) { const { shape } = s.zone(act.zone)!; shape.w = width(me); shape.len = row.warn!.len! + me.r; },
      touch(s, me, act) {
        const len = row.warn!.len!;
        // Сквозь тела: иначе сгребает героя и везёт перед собой до конца полосы. Стены держат по-прежнему.
        s.nav.dash(me, me.x + cos(act.face) * len, me.z + sin(act.face) * len, row.numbers.dash, true);
        sweep(s, me, act, hurt);
      },
      tailStep(s, me, act) {
        if (!me.drive || act.data.crash) return;
        sweep(s, me, act, hurt);
        if (!me.drive.hitWall) return;
        act.data.crash = 1;
        const time = stunOf(me);
        s.combat.status(me, status({ id: 'stun', time, scripted: true }), me.id, 0);
        s.emit('cue', { id: 'rogach.crash', actor: me.id, x: me.x + cos(act.face) * me.r, z: me.z + sin(act.face) * me.r, value: time });
      },
    },
    /** Вблизи метёт рогами широкой дугой и отбрасывает. */
    'rogach.gore': { windup: gore.windup, tail: gore.tail, seat: gore.seat, warn: gore.warn!, blow: blow({ tag: gore.id, base: gore.damage, push: gore.numbers.push }) },
    /** Встаёт на дыбы и бьёт копытами: круг под собой, а следом из-под копыт летят камни тремя дорожками. Между дорожками чисто. */
    'rogach.stomp': {
      windup: stomp.windup, tail: stomp.tail, seat: stomp.seat, warn: stomp.warn!, blow: quake,
      start(s, me, act) {
        const { stones, spread, skip, len, width, delay } = stomp.numbers, hitAt = s.w.time + act.windup + delay;
        for (let i = 0; i < stones; i++) {
          const face = act.face + (i - (stones - 1) / 2) * spread;
          s.addZone({ def: 'warn', owner: me.id, team: me.team, x: me.x + cos(face) * skip, z: me.z + sin(face) * skip, face, shape: { kind: 'line', len, w: width }, hitAt, until: hitAt + 0.3, swing: act.swing, blow: quake, mul: act.power });
        }
      },
    },
    /** Рёв зовёт Шорохов. Живых рядом с ним не больше трёх: иначе за толпой до него самого не добраться. */
    'kosolap.roar': {
      windup: roar.windup, tail: roar.tail, seat: 'free',
      touch(s, me) { s.boss.summon(me, 'shoroh', roar.numbers.summon - s.w.actors.filter((a) => a.master === me.id && !a.dead).length); },
    },
  },
};
