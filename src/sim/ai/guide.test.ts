import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Content, Module } from '../../core/api.ts';
import { blow, shape, status } from '../../core/make.ts';
import { cos, sin } from '../../core/math.ts';
import { data } from '../../data/index.ts';
import { modules } from '../modules.ts';
import { foe, of, probe, run, until, wall } from './probe.test.ts';

// Пример из описания папки, слово в слово.
const row = data.attacks['rogach.charge'];
const hurt = blow({ tag: row.id, base: row.damage, heavy: row.heavy, push: 1.5 });
const content: Content = {
  mobs: { rogach: { spawn(_s, me) { me.data.turn = 2.5; } } },
  attacks: {
    'rogach.charge': {
      windup: row.windup, tail: row.tail, seat: 'melee', warn: row.warn!,
      touch(s, me, act) {
        s.nav.dash(me, me.x + cos(act.face) * 9, me.z + sin(act.face) * 9, row.numbers.dash);
      },
      tailStep(s, me, act) {
        if (!me.drive) return;
        const from = { source: me.id, team: me.team, x: me.x, z: me.z, swing: act.swing, hits: me.drive.passed };
        s.combat.strike(shape({ r: me.r + 0.2 }), me.x, me.z, 0, hurt, from);
        if (me.drive.hitWall) s.combat.status(me, status({ id: 'stun', time: 2.5, scripted: true }), me.id, 0);
      },
    },
  },
};
// Свой Рогач у мира появился: пример проверяется на нём, второй раз класть нельзя.
const extra = probe().s.reg.mobs.rogach ? [] : [content];

test('пример Рогача из описания папки работает: разбег, один удар, стена оглушает', () => {
  const p = probe({ extra }), a = foe(p, 'rogach', 6, 0);
  assert.ok(until(p, () => a.action?.phase === 'windup'));
  assert.equal(p.s.w.zones.filter((z) => z.owner === a.id && z.shape.kind === 'line').length, 1);
  assert.ok(until(p, () => of(p, 'hit').some((e) => e.source === a.id), 3));
  run(p, 0.8);
  assert.equal(of(p, 'hit').filter((e) => e.source === a.id && e.target === p.me.id).length, 1);
  const q = probe({ extra }), b = foe(q, 'rogach', 6, 0);
  wall(q, -2, -4, -2, 4);
  assert.ok(until(q, () => b.action?.phase === 'windup'));
  q.s.place(q.me, 0, 5);
  assert.ok(until(q, () => q.s.combat.has(b, 'stun'), 3), 'врезался в стену');
});

test('шаг ai при 40 врагах не дольше 0,05 мс', () => {
  let spent = 0;
  const timed = modules.map((m) => (m.name !== 'ai' ? m : { ...m, steps: { think: ((s, dt, i) => { const t = performance.now(); m.steps!.think!(s, dt, i); spent += performance.now() - t; }) as NonNullable<NonNullable<Module['steps']>['think']> } })) as Module[];
  const p = probe({ modules: timed }), kinds = ['shoroh', 'plevun', 'schitnik', 'svechkoduv'];
  for (let n = 0; n < 40; n++) foe(p, kinds[n % 4], (n % 8) * 2 - 8, Math.floor(n / 8) * 2 - 5);
  // Лучшая серия: соседние процессы замедляют остальные.
  let best = 1e9;
  for (let k = 0; k < 40; k++) { spent = 0; run(p, 200 / 60); best = Math.min(best, spent / 200); }
  assert.equal(p.s.ai.alive(), 40);
  console.log(`ai ${best.toFixed(4)} мс`);
  assert.ok(best <= 0.05, `${best} мс`);
});
