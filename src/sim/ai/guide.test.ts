import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Content, Module } from '../../core/api.ts';
import { blow, shape, status } from '../../core/make.ts';
import { cos, sin } from '../../core/math.ts';
import { data } from '../../data/index.ts';
import { modules } from '../modules.ts';
import { foe, only, of, probe, run, until, wall } from './probe.test.ts';

// Example from the folder description, word for word.
const row = data.attacks['antlerback.charge'];
const hurt = blow({ tag: row.id, base: row.damage, heavy: row.heavy, push: 1.5 });
const content: Content = {
  mobs: { antlerback: { spawn(_s, me) { me.data.turn = 2.5; } } },
  attacks: {
    'antlerback.charge': {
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
// The world got its own Antlerback: the example is checked on it, cannot add it twice.
const extra = probe().s.reg.mobs.antlerback ? [] : [content];

test('Antlerback example from the folder guide works: run-up, one strike, wall stuns', () => {
  const p = probe({ extra }), a = foe(p, 'antlerback', 6, 0);
  assert.ok(until(p, () => a.action?.phase === 'windup'));
  assert.equal(p.s.w.zones.filter((z) => z.owner === a.id && z.shape.kind === 'line').length, 1);
  assert.ok(until(p, () => of(p, 'hit').some((e) => e.source === a.id), 3));
  run(p, 0.8);
  assert.equal(of(p, 'hit').filter((e) => e.source === a.id && e.target === p.me.id).length, 1);
  const q = probe({ extra }), b = foe(q, 'antlerback', 6, 0);
  wall(q, -2, -4, -2, 4);
  assert.ok(until(q, () => b.action?.phase === 'windup'));
  q.s.place(q.me, 0, 5);
  assert.ok(until(q, () => q.s.combat.has(b, 'stun'), 3), 'ran into the wall');
});

test('combo: second strike right after the first, one rest, the second never starts on its own', () => {
  const [one, two] = ['icepick.lunge', 'icepick.second'].map((id) => data.attacks[id]);
  const lunge = (row: typeof one) => ({ windup: row.windup, tail: row.tail, seat: 'melee' as const, warn: row.warn!, blow: blow({ tag: row.id, base: row.damage }) });
  const pair: Content = { mobs: { icepick: {} }, attacks: { [one.id]: { ...lunge(one), end(s, me) { s.ai.attack(me, two.id); } }, [two.id]: lunge(two) } };
  const p = probe({ extra: probe().s.reg.mobs.icepick ? [] : [pair] });
  const a = only(p, foe(p, 'icepick', 4, 0));
  run(p, 20);
  const seen = p.log.filter((l) => l.e.type === 'windup' && l.e.actor === a.id).map((l) => ({ t: l.t, id: (l.e as { id: string }).id }));
  assert.ok(seen.length >= 8);
  for (const [i, it] of seen.entries()) {
    assert.equal(it.id, i % 2 ? two.id : one.id);
    const gap = i ? it.t - seen[i - 1].t : 0;
    if (i % 2) assert.ok(gap < one.windup + one.tail + 0.1, `second after ${gap}`);
    else if (i) assert.ok(gap > two.windup + two.tail + 0.75, `rest: ${gap}`);
  }
});

/** CPU time in this thread, ms: waiting in line behind neighbor processes is not included. */
const busy = (): number => { const t = process.threadCpuUsage(); return (t.user + t.system) / 1000; };

test('ai tick with 40 foes takes no more than 0.05 ms', () => {
  let spent = 0;
  const timed = modules.map((m) => (m.name !== 'ai' ? m : { ...m, steps: { think: ((s, dt, i) => { const t = busy(); m.steps!.think!(s, dt, i); spent += busy() - t; }) as NonNullable<NonNullable<Module['steps']>['think']> } })) as Module[];
  const p = probe({ modules: timed }), kinds = ['rustle', 'spitter', 'shieldbearer', 'candlesnuff'];
  for (let n = 0; n < 40; n++) foe(p, kinds[n % 4], (n % 8) * 2 - 8, Math.floor(n / 8) * 2 - 5);
  // Best series: neighbor processes slow the others.
  let best = 1e9;
  for (let k = 0; k < 40; k++) { spent = 0; run(p, 200 / 60); best = Math.min(best, spent / 200); }
  assert.equal(p.s.ai.alive(), 40);
  console.log(`ai ${best.toFixed(4)} ms`);
  assert.ok(best <= 0.05, `${best} ms`);
});
