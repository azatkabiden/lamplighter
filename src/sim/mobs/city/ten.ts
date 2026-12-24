import type { Content } from '../../../core/api.ts';
import { blow } from '../../../core/make.ts';
import { hypot } from '../../../core/math.ts';
import { data } from '../../../data/index.ts';

const row = data.attacks['ten.strike'], { delay } = data.foes.ten.numbers;
/** Повторяет перекат, если герой не дальше стольких метров. После него бьёт, если достаёт: передышка после прошлого удара короче, но есть. */
const NEAR = 9;
/** На свету столько секунд не видит героя: уходит домой. */
const GIVE = 6;
const BREATH = 0.5;
/** Проход заняли свои: столько секунд ждёт, потом столько плывёт вбок, а в узком месте назад. */
const WAIT = { stand: 1.5, aside: 0.8 };

/** Тень: катится туда же, куда катился герой, и бьёт. На любом свету мира замирает: фонарь героя не в счёт. */
export const ten: Content = {
  mobs: {
    ten: {
      spawn(s, me) { me.data.turn = 8; s.addPerk(me, 'ten.light'); },
      think(s, me) {
        const h = s.hero.actor(), d = me.data, t = s.ai.target(me), mind = s.w.mod.ai.minds[me.id];
        if (!d.lit || (t && s.nav.sees(me, t))) d.seen = s.w.time;
        if (d.lit) {
          me.move.mode = 'stay';
          // Не голодна: иначе остальные вечно уступали бы ей дорогу к герою. Герой ушёл за решётку: не ждёт его вечно.
          if (mind) mind.struckAt = s.w.time;
          if (s.w.time - d.seen > GIVE) { me.ai.state = 'home'; me.ai.since = s.w.time; }
          return;
        }
        if (!h.data.roll) d.saw = 0;
        else if (!d.saw && h.drive?.mode === 'dash') {
          d.saw = 1;
          const { x, z, x0, z0, time } = h.drive;
          if (!me.action && t === h && me.ai.state === 'chase' && hypot(h.x - me.x, h.z - me.z) < NEAR) s.after(delay - h.drive.t, 'ten.roll', { owner: me.id, x: x - x0, z: z - z0, data: { time } });
        }
        const now = s.w.time;
        if (me.action) d.strikeAt = now + BREATH;
        if (me.action || me.drive || !d.movedAt || hypot(me.vx, me.vz) > 0.2) d.movedAt = now;
        else if (t && now - d.movedAt > WAIT.stand) { d.movedAt = now; d.asideUntil = now + WAIT.aside; d.side = d.side === 1 ? -1 : 1; }
        if (t && d.asideUntil > now) {
          const len = hypot(t.x - me.x, t.z - me.z) || 1, ux = (me.x - t.x) / len, uz = (me.z - t.z) / len, x = uz * d.side, z = -ux * d.side, open = s.nav.free(me.x + x * 0.5, me.z + z * 0.5, me.r);
          Object.assign(me.move, { mode: 'dir', x: open ? x : ux, z: open ? z : uz, stop: 0, speed: 0.6 });
        }
        if (!d.eager || me.action || me.drive || now < (d.strikeAt ?? 0)) return;
        d.eager = 0;
        if (t && hypot(t.x - me.x, t.z - me.z) <= row.warn!.r! + t.r && s.nav.sees(me, t)) { me.restUntil = Math.min(me.restUntil, s.w.time); s.ai.attack(me, row.id); }
      },
    },
  },
  perks: {
    'ten.light': {
      step(s, me) {
        const lit = s.level.lit(me.x, me.z) ? 1 : 0;
        if (lit && !me.data.lit) {
          s.ai.interrupt(me);
          s.emit('cue', { id: 'ten.fade', actor: me.id, x: me.x, z: me.z, value: 0 });
        }
        me.data.lit = lit;
        if (lit) me.restUntil = Math.max(me.restUntil, s.w.time + 0.3);
      },
    },
  },
  timers: {
    'ten.roll'(s, t) {
      const me = s.actor(t.owner);
      if (!me || me.dead || me.action || me.tempo === 0 || me.data.lit) return;
      s.nav.dash(me, me.x + t.x, me.z + t.z, t.data.time, true);
      me.data.eager = 1;
      s.emit('cue', { id: 'ten.roll', actor: me.id, x: me.x + t.x, z: me.z + t.z, value: t.data.time });
    },
  },
  attacks: { 'ten.strike': { windup: row.windup, tail: row.tail, seat: row.seat, warn: row.warn!, blow: blow({ tag: row.id, base: row.damage }) } },
};
