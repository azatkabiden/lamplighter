/** Пробный босс в три фазы и пробная своя атака стража, самих проб здесь нет. Имя .test.ts: только тестам можно брать из соседних модулей. */
import type { Content } from '../../../core/api.ts';
import { blow, shape } from '../../../core/make.ts';
import { cos, sin } from '../../../core/math.ts';
import { combo, crash, ring, things } from './arena.ts';

const hit = blow({ tag: 'try.fist', base: 14 }), slam = blow({ tag: 'try.roll', base: 28, heavy: true }), bolt = blow({ tag: 'try.bolt', kind: 'ranged', base: 14 });

export const trial: Content = {
  bosses: {
    try: {
      phases: [0.65, 0.3],
      start(s, me, again) { me.data.again = again ? 1 : 0; ring(s, me, 'trunk', 4, 7, { solid: true, r: 1 }); },
      resume(s, me) { for (const p of things(s, 'trunk')) p.dead = true; ring(s, me, 'trunk', 4, 7, { solid: true, r: 1 }); },
      phase(s, me, n) { if (n === 1) s.boss.summon(me, 'shoroh', 9); },
      think(s, me, phase) {
        const t = s.ai.target(me)!;
        if (me.action) return;
        Object.assign(me.move, { mode: 'to', x: t.x, z: t.z, stop: 2.5, speed: 1 });
        combo(s, me, phase === 0 ? ['try.fist', 'try.bolt', 'try.fist'] : ['try.roll']);
      },
    },
  },
  attacks: {
    'try.fist': { windup: 0.6, tail: 0.3, seat: 'free', warn: { r: 4 }, blow: hit },
    'try.bolt': { windup: 0.6, tail: 0.3, seat: 'free', touch(s, me, act) { s.ranged.fire({ def: 'try', owner: me.id, team: me.team, x: me.x, z: me.z, face: act.face, speed: 8, maxDist: 20, blow: bolt }); } },
    'try.roll': {
      windup: 1, tail: 1, seat: 'free', warn: { kind: 'line', len: 14, w: 3 },
      touch(s, me, act) { s.nav.dash(me, me.x + cos(act.face) * 14, me.z + sin(act.face) * 14, 0.8); },
      tailStep(s, me, act) {
        if (!me.drive) return;
        s.combat.strike(shape({ r: me.r + 0.2 }), me.x, me.z, 0, slam, { source: me.id, team: me.team, x: me.x, z: me.z, swing: act.swing, hits: me.drive.passed });
        const p = crash(s, me, 'trunk', 4);
        if (p) { p.dead = true; s.w.navVersion++; }
      },
    },
    'kosolap.roar': { windup: 1, tail: 0.4, seat: 'free', touch(s, me) { s.boss.summon(me, 'shoroh', 3); } },
    'hor.beat': { windup: 0.9, tail: 0.6, seat: 'free', warn: { r: 2.5 }, blow: hit },
  },
  props: { trunk: {} },
};
