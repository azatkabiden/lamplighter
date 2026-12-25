import type { Content } from '../../../core/api.ts';
import { blow } from '../../../core/make.ts';
import { cos, hypot, sin } from '../../../core/math.ts';
import { data } from '../../../data/index.ts';

const row = data.attacks['kustar.lunge'], spin = data.attacks['kustar.spin'], { reach } = data.foes.kustar.numbers;
/** Ближе этого спящий куст дрожит и приоткрывает глаза, раз в столько секунд. */
export const RUSTLE = { near: 7.5, every: 1.3 };
/** Соседи подняли тревогу: сидит в засаде ещё столько секунд, потом выходит сам. */
export const PATIENCE = 8;

/** Прикидывается кустом: ждёт на месте, выдаёт себя дрожью листьев и глазами, выпрыгивает на 4 м и приземляется ровно в удар. */
export const kustar: Content = {
  mobs: { kustar: { spawn(s, me) { me.ai.state = 'sleep'; me.data.notice = reach; s.addPerk(me, 'kustar.ambush'); } } },
  perks: {
    'kustar.ambush': {
      step(s, me, p) {
        // Вернулся домой: снова куст, а не бродит.
        if (me.ai.state === 'idle') { me.ai.state = 'sleep'; me.move.mode = 'stay'; }
        if (me.ai.state !== 'sleep') { p.data.called = 0; return; }
        const mind = s.w.mod.ai.minds[me.id];
        if (mind?.alertAt && !p.data.called) { p.data.called = 1; mind.alertAt = s.w.time + PATIENCE; }
        if ((p.data.at ?? 0) > s.w.time) return;
        const h = s.hero.actor();
        if (hypot(h.x - me.x, h.z - me.z) > RUSTLE.near) return;
        p.data.at = s.w.time + RUSTLE.every;
        s.emit('cue', { id: 'kustar.rustle', actor: me.id, x: me.x, z: me.z, value: 0.7 });
      },
    },
  },
  attacks: {
    'kustar.spin': { windup: spin.windup, tail: spin.tail, seat: spin.seat, warn: spin.warn!, blow: blow({ tag: spin.id, base: spin.damage, push: 1 }) },
    'kustar.lunge': {
      windup: row.windup, tail: row.tail, seat: row.seat, warn: row.warn!, blow: blow({ tag: row.id, base: row.damage, push: 0.8 }),
      windupStep(s, me, act) {
        const t = s.ai.target(me);
        if (act.data.leap || act.windup - act.t > row.numbers.dash) return;
        act.data.leap = 1;
        // Не дальше цели, если она ещё на линии. Ушла вбок: пролетает всю полосу и открывает спину.
        const c = cos(act.face), n = sin(act.face), dx = t ? t.x - me.x : 0, dz = t ? t.z - me.z : 0, ahead = dx * c + dz * n;
        const inWay = t && ahead > 0 && Math.abs(dz * c - dx * n) < row.warn!.w! / 2 + t.r, d = Math.min(row.warn!.len!, inWay ? ahead - me.r - t.r : 99);
        if (d > 0.1) s.nav.dash(me, me.x + c * d, me.z + n * d, row.numbers.dash);
      },
    },
  },
};
