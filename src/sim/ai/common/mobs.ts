import type { AttackBehaviour, MobBehaviour } from '../../../core/api.ts';
import { blow } from '../../../core/make.ts';
import { hypot } from '../../../core/math.ts';
import { data } from '../../../data/index.ts';

const spit = blow({ tag: 'plevun.spit', kind: 'ranged', base: data.foes.plevun.damage });

export const mobs: Record<string, MobBehaviour> = {
  shoroh: {
    think(s, me) {
      const t = s.ai.target(me);
      if (!t || me.action) { me.move.mode = 'stay'; return; }
      const d = hypot(t.x - me.x, t.z - me.z);
      Object.assign(me.move, { mode: 'to', x: t.x, z: t.z, stop: 1, speed: 1 });
      if (d < 1.6 + t.r) s.ai.attack(me, 'shoroh.bite');
    },
  },
  plevun: {
    think(s, me) {
      const t = s.ai.target(me);
      if (!t || me.action) { me.move.mode = 'stay'; return; }
      const dx = t.x - me.x, dz = t.z - me.z, d = hypot(dx, dz), { near, far } = data.foes.plevun.numbers;
      if (d < near) Object.assign(me.move, { mode: 'dir', x: -dx / d, z: -dz / d });
      else Object.assign(me.move, { mode: d > far ? 'to' : 'stay', x: t.x, z: t.z, stop: far - 1 });
      if (d <= far && s.nav.sees(me, t)) s.ai.attack(me, 'plevun.spit');
    },
  },
};

export const attacks: Record<string, AttackBehaviour> = {
  'shoroh.bite': { windup: 0.4, tail: 0.3, seat: 'melee', warn: { kind: 'sector', r: 1.9, arc: 1.4 }, blow: blow({ tag: 'shoroh.bite', base: data.foes.shoroh.damage }) },
  'plevun.spit': {
    windup: 0.6, tail: 0.4, seat: 'ranged',
    touch(s, me, act) { s.ranged.fire({ def: 'spit', owner: me.id, team: me.team, x: me.x, z: me.z, face: act.face, speed: 9, maxDist: 14, parry: true, blow: spit }); },
  },
};
