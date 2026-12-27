import type { Content } from '../../../core/api.ts';
import { blow, status } from '../../../core/make.ts';
import { cos, sin } from '../../../core/math.ts';
import type { Actor } from '../../../core/types.ts';
import { data } from '../../../data/index.ts';
import { sweep } from '../../../core/lane.ts';

const row = data.attacks['antlerback.charge'], hurt = blow({ tag: row.id, base: row.damage, heavy: row.heavy, push: 1.5 });
const gore = data.attacks['antlerback.gore'], stomp = data.attacks['antlerback.stomp'], quake = blow({ tag: stomp.id, base: stomp.damage, area: true, push: 1 });
const roar = data.attacks['bruin.roar'];
/** How long it sits stunned after ramming a wall: the guardian has its own number. */
const stunOf = (me: Actor): number => (data.guards[me.def] ?? data.foes[me.def] ?? data.foes.antlerback).numbers.wallStun ?? data.foes.antlerback.numbers.wallStun;

/** Strip no narrower than the body: Old Bruin is wider than Antlerback. */
const width = (me: Actor): number => Math.max(row.warn!.w!, me.r * 2 + 0.1);

/** Antlerback and Old Bruin: straight charge from start to end of the strip, a wall stuns. */
export const antlerback: Content = {
  mobs: {
    antlerback: { spawn(_s, me) { me.data.turn = 2.5; } },
    bruin: { spawn(_s, me) { me.data.turn = 2.5; } },
  },
  attacks: {
    'antlerback.charge': {
      windup: row.windup, tail: row.tail, seat: row.seat, warn: row.warn!,
      // Runs len and also reaches with its chest: the strip is longer by the body radius.
      start(s, me, act) { const { shape } = s.zone(act.zone)!; shape.w = width(me); shape.len = row.warn!.len! + me.r; },
      touch(s, me, act) {
        const len = row.warn!.len!;
        // Through bodies: otherwise it scoops the hero and carries them to the strip end. Walls still hold.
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
        s.emit('cue', { id: 'antlerback.crash', actor: me.id, x: me.x + cos(act.face) * me.r, z: me.z + sin(act.face) * me.r, value: time });
      },
    },
    /** Up close sweeps antlers in a wide arc and knocks back. */
    'antlerback.gore': { windup: gore.windup, tail: gore.tail, seat: gore.seat, warn: gore.warn!, blow: blow({ tag: gore.id, base: gore.damage, push: gore.numbers.push }) },
    /** Rears and stomps: a circle under itself, then rocks fly from the hooves in three lanes. Between lanes is clear. */
    'antlerback.stomp': {
      windup: stomp.windup, tail: stomp.tail, seat: stomp.seat, warn: stomp.warn!, blow: quake,
      start(s, me, act) {
        const { stones, spread, skip, len, width, delay } = stomp.numbers, hitAt = s.w.time + act.windup + delay;
        for (let i = 0; i < stones; i++) {
          const face = act.face + (i - (stones - 1) / 2) * spread;
          s.addZone({ def: 'warn', owner: me.id, team: me.team, x: me.x + cos(face) * skip, z: me.z + sin(face) * skip, face, shape: { kind: 'line', len, w: width }, hitAt, until: hitAt + 0.3, swing: act.swing, blow: quake, mul: act.power });
        }
      },
    },
    /** Roar calls Rustles. No more than three alive near him: otherwise the crowd blocks getting to him. */
    'bruin.roar': {
      windup: roar.windup, tail: roar.tail, seat: 'free',
      touch(s, me) { s.boss.summon(me, 'rustle', roar.numbers.summon - s.w.actors.filter((a) => a.master === me.id && !a.dead).length); },
    },
  },
};
