import type { Content, Sim } from '../../core/api.ts';
import { blow } from '../../core/make.ts';
import { cos, sin, TAU } from '../../core/math.ts';
import type { Actor, Prop } from '../../core/types.ts';

const swing = blow({ tag: 'snuffer.swing', base: 14 });
const bolt = blow({ tag: 'snuffer.bolt', kind: 'ranged', base: 14 });
const fist = blow({ tag: 'snuffer.fist', base: 28, heavy: true, area: true });

const lamp = (s: Sim, p: Prop, on: boolean): void => { p.light = on ? 5 : 0; s.level.setProp(p, on ? 'lit' : 'dark', on && s.w.env.dark ? 15 : undefined); };

function relight(s: Sim, me: Actor): void {
  s.w.env.dark = false;
  for (const p of s.w.props) { if (p.def === 'lamp') lamp(s, p, true); else if (p.def === 'offer') p.dead = true; }
  me.data.snuffAt = s.w.time + 12;
}

/** Набросок Гасильщика: серия, перекат, лампы, −40% в темноте, призыв Теней, чужая атака, мирный конец. Образец для T79. */
export const snuffer: Content = {
  bosses: {
    snuffer: {
      phases: [0.7, 0.35],
      start(s, me) {
        s.addPerk(me, 'snuffer.dark');
        for (let i = 0; i < 8; i++) lamp(s, s.level.prop('lamp', me.x + cos((i / 8) * TAU) * 9, me.z + sin((i / 8) * TAU) * 9), false);
        relight(s, me);
      },
      resume: relight,
      phase(s, me, n) {
        if (n === 1) {
          s.w.env.dark = true;
          for (const p of s.w.props) if (p.def === 'lamp') lamp(s, p, false);
          s.boss.summon(me, 'shoroh', 2);
        }
        if (n === 2) me.hpFloor = me.maxHp * 0.05;
      },
      think(s, me, phase) {
        const t = s.ai.target(me);
        if (phase === 2 && me.hp <= me.hpFloor) {
          me.move.mode = 'stay';
          if (!me.data.peace) { me.data.peace = 1; s.level.prop('offer', me.x, me.z, { r: 1.5 }); s.emit('say', { who: 'snuffer', id: 'snuffer.end' }); }
          return;
        }
        if (s.w.time >= me.data.snuffAt) {
          me.data.snuffAt = s.w.time + 12;
          const p = s.w.props.find((it) => it.def === 'lamp' && it.light > 0);
          if (p) lamp(s, p, false);
        }
        if (!t || me.action) return;
        Object.assign(me.move, { mode: 'to', x: t.x, z: t.z, stop: 2 });
        if (me.restUntil > s.w.time) return;
        const n = (me.data.order = (me.data.order ?? 0) + 1) % 4;
        if (n === 3) { s.nav.dash(me, 2 * me.x - t.x, 2 * me.z - t.z, 0.38, true); me.safeUntil = s.w.time + 0.25; }
        else s.ai.attack(me, n === 2 ? (phase === 2 ? 'snuffer.fist' : 'snuffer.bolt') : 'snuffer.combo');
      },
    },
  },
  attacks: {
    // Серия из трёх: end сразу начинает следующий удар, очередь и передышка не мешают.
    'snuffer.combo': {
      windup: 0.5, tail: 0.15, seat: 'free', warn: { kind: 'sector', r: 3, arc: 2 }, blow: swing,
      end(s, me, act) { me.action = null; const step = act.step + 1; if (step < 3 && s.ai.attack(me, 'snuffer.combo')) me.action!.step = step; },
    },
    'snuffer.bolt': { windup: 0.6, tail: 0.4, seat: 'free', touch(s, me, act) { s.ranged.fire({ def: 'dark-bolt', owner: me.id, team: me.team, x: me.x, z: me.z, face: act.face, speed: 12, maxDist: 20, blow: bolt }); } },
    'snuffer.fist': { windup: 0.9, tail: 0.6, seat: 'free', warn: { r: 4 }, atTarget: true, blow: fist },
  },
  perks: { 'snuffer.dark': { taking(s, me, _perk, hit) { if (s.w.env.dark && !s.level.lit(me.x, me.z)) hit.mul *= 0.6; } } },
  props: {
    lamp: {
      hold: 1,
      usable: (_s, p) => p.light === 0,
      use: (s, p) => lamp(s, p, true),
      hit(s, p, hit) { if (hit.blow.kind === 'flash') lamp(s, p, true); },
      expire: (s, p) => lamp(s, p, false),
    },
    offer: { use(s, p) { p.dead = true; const a = s.boss.active(); if (a) s.combat.kill(a, s.w.hero.id, 'offer'); } },
  },
};
