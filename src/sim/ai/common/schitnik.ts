import type { Content } from '../../../core/api.ts';
import { blow } from '../../../core/make.ts';
import { atan2, turn } from '../../../core/math.ts';
import { data } from '../../../data/index.ts';

const row = data.attacks['schitnik.push'], { guard, arc } = data.foes.schitnik.numbers;
/** Сколько секунд щит опущен после тяжёлого удара. */
export const OPEN = 3;

/** Щит держит удары спереди. Поворачивается медленно, поэтому его можно обежать. */
export const schitnik: Content = {
  mobs: { schitnik: { spawn(s, me) { me.data.turn = 2.2; s.addPerk(me, 'schitnik.guard'); } } },
  attacks: {
    'schitnik.push': { windup: row.windup, tail: row.tail, seat: row.seat, warn: row.warn!, blow: blow({ tag: row.id, base: row.damage, push: row.numbers.push }) },
  },
  perks: {
    'schitnik.guard': {
      taking(s, me, _perk, hit) {
        const kind = hit.blow.kind;
        if (kind === 'status' || kind === 'zone' || me.tempo === 0 || (me.data.open ?? 0) > s.w.time) return;
        if (Math.abs(turn(me.face, atan2(hit.z - me.z, hit.x - me.x))) > arc / 2) return;
        // Сбивающий удар проходит целиком.
        if (hit.blow.heavy) { me.data.open = s.w.time + OPEN; s.emit('cue', { id: 'schitnik.open', actor: me.id, x: me.x, z: me.z, value: OPEN }); return; }
        hit.mul *= 1 - guard;
        me.data.guarded = s.w.tick;
        s.emit('blocked', { source: hit.source, target: me.id, why: 'shield', x: me.x, z: me.z });
      },
    },
  },
};
