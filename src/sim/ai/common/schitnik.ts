import type { Content, Sim } from '../../../core/api.ts';
import { blow } from '../../../core/make.ts';
import { sweep } from '../../../core/lane.ts';
import { atan2, cos, sin, turn } from '../../../core/math.ts';
import type { Actor } from '../../../core/types.ts';
import { data } from '../../../data/index.ts';

const row = data.attacks['schitnik.push'], rush = data.attacks['schitnik.rush'], { guard, arc, hold } = data.foes.schitnik.numbers;
const ram = blow({ tag: rush.id, base: rush.damage, push: rush.numbers.push });
/** Сколько секунд щит опущен, когда его сбили. */
export const OPEN = 3;

const drop = (s: Sim, me: Actor): void => { me.data.open = s.w.time + OPEN; me.data.held = 0; s.emit('cue', { id: 'schitnik.open', actor: me.id, x: me.x, z: me.z, value: OPEN }); };

/** Щит держит удары спереди. Поворачивается медленно, поэтому его можно обежать. А принял на щит долю hold своего здоровья: рука устала, щит опустился. */
export const schitnik: Content = {
  mobs: { schitnik: { spawn(s, me) { me.data.turn = 2.2; s.addPerk(me, 'schitnik.guard'); } } },
  attacks: {
    'schitnik.push': { windup: row.windup, tail: row.tail, seat: row.seat, warn: row.warn!, blow: blow({ tag: row.id, base: row.damage, push: row.numbers.push }) },
    /** Рывок за щитом: опасна вся полоса, пока бежит. */
    'schitnik.rush': {
      windup: rush.windup, tail: rush.tail, seat: rush.seat, warn: rush.warn!,
      start(s, me, act) { s.zone(act.zone)!.shape.len = rush.warn!.len! + me.r; },
      touch(s, me, act) {
        const len = rush.warn!.len!;
        s.nav.dash(me, me.x + cos(act.face) * len, me.z + sin(act.face) * len, rush.numbers.dash, true);
        sweep(s, me, act, ram);
      },
      tailStep(s, me, act) { if (me.drive) sweep(s, me, act, ram); },
    },
  },
  perks: {
    'schitnik.guard': {
      taking(s, me, _perk, hit) {
        const kind = hit.blow.kind;
        if (kind === 'status' || kind === 'zone' || me.tempo === 0 || (me.data.open ?? 0) > s.w.time) return;
        if (Math.abs(turn(me.face, atan2(hit.z - me.z, hit.x - me.x))) > arc / 2) return;
        // Сбивающий удар проходит целиком.
        if (hit.blow.heavy) { drop(s, me); return; }
        hit.mul *= 1 - guard;
        me.data.guarded = s.w.tick;
        s.emit('blocked', { source: hit.source, target: me.id, why: 'shield', x: me.x, z: me.z });
      },
      // Звонаря это не касается: у стража щит держится, пока его не собьют.
      taken(s, me, _perk, hit) {
        if (me.rank === 'guard' || me.data.guarded !== s.w.tick || (me.data.open ?? 0) > s.w.time) return;
        me.data.held = (me.data.held ?? 0) + (hit.amount + hit.absorbed) / (1 - guard);
        if (me.data.held >= me.maxHp * hold) drop(s, me);
      },
    },
  },
};
