import type { Module, Sim } from '../../core/api.ts';
import { cos, sin, TAU } from '../../core/math.ts';
import { data } from '../../data/index.ts';
import { foeHealth } from '../../data/formulas.ts';
import type { Actor } from '../../core/types.ts';
import { FOREVER } from '../../core/types.ts';

function bounds(s: Sim, a: Actor): void {
  const at = s.reg.bosses[a.def].phases, n = a.data.phase;
  // Последнюю фазу босс может ограничить сам в phase().
  a.hpFloor = n < at.length ? at[n] * a.maxHp : 0;
  a.hpCap = n > 0 ? at[n - 1] * a.maxHp : FOREVER;
}

function step(s: Sim, dt: number): void {
  const a = s.boss.active();
  if (!a || a.dead) return;
  const b = s.reg.bosses[a.def];
  if (a.data.phase < b.phases.length && a.hp <= a.hpFloor) {
    a.data.phase++;
    a.safeUntil = a.restUntil = s.w.time + 1.5;
    s.ai.interrupt(a);
    bounds(s, a);
    for (const shot of s.w.shots) shot.dead = true;
    s.emit('phase', { actor: a.id, phase: a.data.phase });
    b.phase?.(s, a, a.data.phase);
  }
  if (a.tempo === 0 || a.safeUntil > s.w.time || (a.drive && a.drive.t < a.drive.time)) return;
  b.think(s, a, a.data.phase, dt);
}

/** Заглушка T16: фазы с порогами, призыв. */
export const boss: Module<'boss'> = {
  name: 'boss',
  api: (s) => ({
    start(def, x, z) {
      const a = s.ai.spawn(def, x, z, { rank: 'boss' });
      const row = data.bosses[def];
      Object.assign(a, { weight: 'heavy', r: row?.r ?? 1.5, speed: 4, hp: (row?.hp ?? 3400) * foeHealth(a.power) });
      a.maxHp = a.hp;
      a.ai.state = 'boss';
      a.data.phase = 0;
      bounds(s, a);
      s.reg.bosses[def].start?.(s, a, false);
      s.emit('bossStart', { actor: a.id, def, again: false });
      return a;
    },
    phase: (a) => a.data.phase ?? 0,
    active: () => s.w.actors.find((a) => a.rank === 'boss' && !a.dead) ?? null,
    summon(a, def, count) {
      const room = 6 - s.w.actors.filter((o) => o.master === a.id && !o.dead).length;
      const n = Math.max(0, Math.min(count, room));
      for (let i = 0; i < n; i++) {
        const at = s.nav.nearest(a.x + cos((i / n) * TAU) * 4, a.z + sin((i / n) * TAU) * 4, 0.6);
        s.ai.spawn(def, at.x, at.z, { master: a.id }).ai.state = 'chase';
      }
      return n;
    },
  }),
  steps: { think: step },
  on: { kill(s, e) { if (e.rank === 'boss') s.emit('bossEnd', { actor: e.target, def: e.def }); } },
};
