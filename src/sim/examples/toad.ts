import type { Content } from '../../core/api.ts';
import { blow, shape, status } from '../../core/make.ts';
import { hypot, sin, cos, TAU } from '../../core/math.ts';

const tongue = blow({ tag: 'toad.tongue', base: 14 });
const land = blow({ tag: 'toad.jump', base: 28, heavy: true, area: true });
const wave = blow({ tag: 'toad.wave', base: 14 });
const puddle = blow({ tag: 'toad.puddle', kind: 'zone', element: 'poison', base: 2, statuses: [status({ id: 'poison' })] });
const gas = blow({ tag: 'gas', kind: 'hazard', element: 'fire', base: 14, area: true, hitsAir: true });
const mouth = blow({ tag: 'toad.mouth', kind: 'hazard', scale: 'percent', base: 0.06, hitsAir: true });

/** Набросок Царь-Жабы: язык тянет, прыжок по воздуху, лужи, глотание головастиков, волна, газ, вдох, вода. Образец для T64. */
export const toad: Content = {
  bosses: {
    toad: {
      phases: [0.65, 0.3],
      phase(s, me, n) {
        if (n === 1) { s.boss.summon(me, 'shoroh', 3); me.data.eatAt = s.w.time + 6; }
        if (n === 2 && s.w.run.difficulty === 'dark') s.level.water(1, 0.2);
      },
      think(s, me, phase) {
        const t = s.ai.target(me);
        if (!t || me.action) return;
        if (phase === 1 && me.data.eatAt && s.w.time >= me.data.eatAt) {
          me.data.eatAt = 0;
          for (const a of s.w.actors) if (a.master === me.id && !a.dead) { s.combat.kill(a, 0, 'toad.eat'); s.combat.heal(me, me.maxHp * 0.03, 'other'); }
        }
        if (me.restUntil > s.w.time) return;
        const n = (me.data.order = (me.data.order ?? 0) + 1) % 3;
        if (phase === 2 && n === 0) s.ai.attack(me, 'toad.inhale');
        else if (n === 1) s.ai.attack(me, 'toad.tongue');
        else if (n === 2) s.ai.attack(me, 'toad.spit');
        else s.ai.attack(me, 'toad.jump');
      },
    },
  },
  attacks: {
    'toad.tongue': {
      windup: 0.7, tail: 0.5, seat: 'free', warn: { kind: 'line', len: 10, w: 1.2 },
      touch(s, me, act) {
        const hits: number[] = [];
        s.combat.strike(shape({ kind: 'line', len: 10, w: 1.2 }), me.x, me.z, act.face, tongue, { source: me.id, team: me.team, x: me.x, z: me.z, hits });
        for (const id of hits) { const a = s.actor(id); if (a) s.nav.pull(a, me.x + cos(act.face) * 3, me.z + sin(act.face) * 3, 0.3); }
      },
    },
    'toad.jump': {
      windup: 1, tail: 0.6, seat: 'free', warn: { r: 5 }, atTarget: true,
      start(s, me, act) { s.nav.leap(me, act.x, act.z, act.windup); },
      touch(s, me) {
        const from = { source: me.id, team: me.team, x: me.x, z: me.z };
        s.combat.strike(shape({ r: 5 }), me.x, me.z, 0, land, from);
        if (s.boss.phase(me) > 0) s.addZone({ def: 'wave', owner: me.id, team: me.team, x: me.x, z: me.z, shape: { kind: 'ring', r: 1.5, r0: 1 }, grow: 8, hits: [], blow: wave, until: s.w.time + 1.5 });
      },
    },
    'toad.spit': {
      windup: 0.8, tail: 0.4, seat: 'free',
      touch(s, me, act) {
        for (let i = 0; i < 3; i++) {
          s.addZone({ def: 'poison', owner: me.id, team: me.team, x: act.x + cos((i / 3) * TAU) * 1.5, z: act.z + sin((i / 3) * TAU) * 1.5, shape: { r: 1.5 }, every: 0.5, blow: puddle, until: s.w.time + 6 });
        }
      },
    },
    // Вдох: тянет к себе, пасть открыта. Бомба или вспышка в неё бьёт на 6%.
    'toad.inhale': {
      windup: 3, tail: 0.5, seat: 'free',
      start(s, me, act) { act.data.wind = s.addZone({ def: 'inhale', owner: me.id, team: me.team, x: me.x, z: me.z, shape: { r: 30 }, pull: 3, swing: act.swing, until: s.w.time + 3 }).id; me.data.mouth = 1; },
      touch(_s, me) { me.data.mouth = 0; },
      cancel(s, me, act) { me.data.mouth = 0; const wind = s.zone(act.data.wind); if (wind) wind.dead = true; },
    },
  },
  perks: {
    'toad.mouth': {
      taken(s, me, _perk, hit) {
        if (!me.data.mouth || (hit.blow.kind !== 'flash' && hit.blow.tag !== 'bomb') || !s.ready('toad.mouth')) return;
        s.cooldown('toad.mouth', 12);
        s.combat.hit(me, mouth, { source: hit.source, team: 'hero', x: me.x, z: me.z });
      },
    },
  },
  mobs: { toad: { spawn(s, me) { s.addPerk(me, 'toad.mouth'); } } },
  props: {
    // Пузырь газа: взрывается от огня и вспышки, ранит всех, соседние вспыхивают следом, рядом с пастью оглушает.
    gas: {
      hit(s, p, hit) { if (hit.blow.element === 'fire' || hit.blow.kind === 'flash') s.level.setProp(p, 'lit', 0.15); },
      expire(s, p) {
        p.dead = true;
        s.combat.strike(shape({ r: 3 }), p.x, p.z, 0, gas, { source: 0, team: 'none', x: p.x, z: p.z });
        const boss = s.boss.active();
        if (boss && hypot(boss.x - p.x, boss.z - p.z) < 3 + boss.r) s.combat.status(boss, status({ id: 'stun', time: 4, scripted: true }), 0, 0);
      },
    },
  },
};
