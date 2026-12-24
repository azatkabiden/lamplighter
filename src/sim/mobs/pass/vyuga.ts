import type { Content, Sim } from '../../../core/api.ts';
import { blow, shape, status } from '../../../core/make.ts';
import { hypot } from '../../../core/math.ts';
import type { Actor, Zone } from '../../../core/types.ts';
import { FOREVER } from '../../../core/types.ts';
import { data } from '../../../data/index.ts';

const row = data.attacks['vyuga.field'], r = row.warn!.r!, { every, stacks } = row.numbers;
const frost = blow({ tag: row.id, kind: 'zone', element: row.element, base: row.damage, statuses: [status({ id: 'cold', stacks })] });
/** Раскрывает поле, когда до героя столько метров. Сбитое поле не вернётся столько секунд. Отстала на столько метров: гасит сама. Ближе STOP не подходит, а плывёт вокруг: иначе закрывает героя от своих. */
const OPEN = 6.5, LOST = 2.5, FAR = 13, STOP = 3.2;

const fieldOf = (s: Sim, me: Actor): Zone | null => (me.data.field ? s.zone(me.data.field) : null);
function calm(s: Sim, me: Actor): void {
  const z = fieldOf(s, me);
  me.data.field = 0;
  if (!z || z.dead) return;
  z.dead = true;
  me.data.openAt = s.w.time + LOST;
  s.emit('cue', { id: 'vyuga.calm', actor: 0, x: me.x, z: me.z, value: r });
}

/** Героя уже морозит поле постарше: холод один, сколько бы Вьюг ни слетелось. */
const covered = (s: Sim, z: Zone): boolean => { const h = s.hero.actor(); return s.w.zones.some((o) => o.def === row.id && !o.dead && o.id < z.id && hypot(o.x - h.x, o.z - h.z) <= r + h.r); };

/** Вьюга: раскрывает поле холода и медленно плывёт к герою. Оглушение и заморозка поле гасят. */
export const vyuga: Content = {
  mobs: {
    vyuga: {
      think(s, me) {
        const t = s.ai.target(me);
        if (me.action || !t || me.ai.state !== 'chase') return;
        const d = hypot(t.x - me.x, t.z - me.z);
        if (fieldOf(s, me)) {
          if (d > FAR) calm(s, me);
          const speed = data.foes.vyuga.numbers.drift, side = (me.data.side ??= me.id % 2 ? 1 : -1);
          // Упёрлась: плывёт в другую сторону.
          if (d <= STOP && me.move.stuck > 0.4) { me.data.side = -side; me.move.stuck = 0; }
          if (d > STOP) Object.assign(me.move, { mode: 'to', x: t.x, z: t.z, stop: STOP - 0.2, speed });
          else Object.assign(me.move, { mode: 'dir', x: ((me.z - t.z) / d) * side, z: ((t.x - me.x) / d) * side, stop: 0, speed });
        } else if (d <= OPEN && s.w.time >= (me.data.openAt ?? 0) && s.nav.sees(me, t)) s.ai.attack(me, row.id);
      },
      died: calm,
    },
  },
  attacks: {
    'vyuga.field': {
      windup: row.windup, tail: row.tail, seat: 'free', warn: row.warn!,
      touch(s, me, act) {
        calm(s, me);
        me.data.field = s.addZone({ def: row.id, owner: me.id, team: me.team, x: me.x, z: me.z, follow: me.id, shape: shape({ r }), every, nextTick: s.w.time, until: FOREVER, blow: frost, mul: act.power }).id;
      },
    },
  },
  zones: {
    'vyuga.field': {
      step(s, z) {
        const me = s.actor(z.owner);
        if (!me || me.dead) z.dead = true;
        else if (me.tempo === 0 || me.ai.state === 'home' || me.ai.state === 'scatter') calm(s, me);
        else if (covered(s, z)) z.nextTick = s.w.time + every;
      },
    },
  },
};
