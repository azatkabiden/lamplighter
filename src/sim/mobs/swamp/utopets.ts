import type { Content, Sim } from '../../../core/api.ts';
import { blow, shape } from '../../../core/make.ts';
import { atan2, cos, hypot, sin, TAU } from '../../../core/math.ts';
import type { Actor } from '../../../core/types.ts';
import { data } from '../../../data/index.ts';

const row = data.attacks['utopets.grab'], wave = data.attacks['utopets.wave'], ring = data.attacks['omutnik.hands'];
const grab = blow({ tag: row.id, base: row.damage }), slap = blow({ tag: ring.id, base: ring.damage, heavy: ring.heavy, push: 1 });

/** Рука разжалась: пойманного больше не тянет. */
function release(s: Sim, me: Actor): void {
  const prey = s.actor(me.data.prey ?? 0);
  me.data.prey = 0;
  if (!prey) return;
  if (prey.drive?.mode === 'pull') prey.drive = null;
  s.emit('cue', { id: 'utopets.release', actor: me.id, x: prey.x, z: prey.z, value: 0 });
}

/** Утопец и Омутник: рука держит пойманного секунду и подтягивает к себе. Перекат, оглушение и гибель хозяина её разжимают. */
export const utopets: Content = {
  mobs: {
    utopets: { spawn(s, me) { s.addPerk(me, 'utopets.hand'); } },
    omutnik: { spawn(s, me) { me.data.turn = 3; s.addPerk(me, 'utopets.hand'); } },
  },
  perks: {
    'utopets.hand': {
      dealt(s, me, _p, hit) {
        const prey = s.actor(hit.target), act = me.action;
        if (hit.blow.tag !== row.id || !prey || prey.hp <= 0 || act?.id !== row.id) return;
        const dx = prey.x - me.x, dz = prey.z - me.z, d = hypot(dx, dz) || 1, near = Math.min(d, me.r + prey.r + 0.5);
        s.nav.pull(prey, me.x + (dx / d) * near, me.z + (dz / d) * near, row.numbers.hold);
        me.data.prey = prey.id;
        act.total = act.windup + row.numbers.hold + row.tail;
        s.emit('cue', { id: 'utopets.hold', actor: me.id, x: prey.x, z: prey.z, value: row.numbers.hold });
      },
      step(s, me) {
        if (!me.data.prey) return;
        const prey = s.actor(me.data.prey), held = prey?.drive?.mode === 'pull' && prey.drive.t < prey.drive.time;
        if (!held || me.action?.id !== row.id || me.tempo === 0) release(s, me);
      },
      died(s, me) { if (me.data.prey) release(s, me); },
    },
  },
  attacks: {
    'utopets.grab': { windup: row.windup, tail: row.tail, seat: row.seat, warn: row.warn!, blow: grab },
    /** Обеими руками гонит воду перед собой. */
    'utopets.wave': { windup: wave.windup, tail: wave.tail, seat: wave.seat, warn: wave.warn!, blow: blow({ tag: wave.id, base: wave.damage, area: true, push: wave.numbers.push }) },
    /** Четыре руки крестом: одна бьёт туда, где стоит герой, между ними чисто. */
    'omutnik.hands': {
      windup: ring.windup, tail: ring.tail, seat: 'free',
      start(s, me, act) {
        const { hands, len, width } = ring.numbers, hitAt = s.w.time + act.windup, turn = atan2(act.z - me.z, act.x - me.x);
        for (let i = 0; i < hands; i++) {
          const face = turn + (i / hands) * TAU;
          s.addZone({ def: 'warn', owner: me.id, team: me.team, x: me.x, z: me.z, face, shape: { kind: 'line', len, w: width }, hitAt, until: hitAt + 0.3, swing: act.swing, blow: slap, mul: act.power });
          s.emit('cue', { id: 'omutnik.hand', actor: me.id, x: me.x + cos(face) * len, z: me.z + sin(face) * len, value: act.windup });
        }
      },
      touch() {},
    },
  },
};

const bell = data.attacks['zvonar.bell'], toll = blow({ tag: bell.id, base: bell.damage, area: true, push: 1 });
/** Толщина кольца звука, м. */
const THICK = 0.7;

/** Звонарь: щит Щитника и колокол, три кольца расходятся одно за другим. Кольцо проходят перекатом. */
export const zvonar: Content = {
  mobs: { zvonar: { spawn(s, me) { me.data.turn = 2.2; s.addPerk(me, 'schitnik.guard'); } } },
  timers: {
    'zvonar.wave'(s, t) {
      const { speed, radius } = bell.numbers, me = s.actor(t.owner), at = t;
      if (!me || me.dead) return;
      s.addZone({ def: 'zvonar.wave', owner: me.id, team: me.team, x: at.x, z: at.z, shape: shape({ kind: 'ring', r: me.r + THICK, r0: me.r }), grow: speed, hits: [], blow: toll, mul: t.data.mul, until: s.w.time + (radius - me.r - THICK) / speed });
      s.emit('cue', { id: 'zvonar.toll', actor: me.id, x: at.x, z: at.z, value: t.data.n });
    },
  },
  attacks: {
    'zvonar.bell': {
      windup: bell.windup, tail: bell.tail, seat: 'free',
      // Докуда дойдут кольца, видно с начала замаха.
      start(s, me, act) {
        const hitAt = s.w.time + act.windup;
        act.zone = s.addZone({ def: 'warn', owner: me.id, team: me.team, x: me.x, z: me.z, shape: shape({ kind: 'ring', r: bell.numbers.radius, r0: me.r }), hitAt, until: hitAt + 0.5, swing: act.swing }).id;
      },
      touch(s, me, act) {
        const { waves, gap } = bell.numbers;
        for (let n = 0; n < waves; n++) s.after(n * gap, 'zvonar.wave', { owner: me.id, x: me.x, z: me.z, data: { n, mul: act.power } });
        // Звонит, пока не выйдут все кольца.
        act.total = act.windup + (waves - 1) * gap + bell.tail;
      },
    },
  },
};
