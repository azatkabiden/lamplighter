import type { Sim } from '../../src/core/api.ts';
import { hypot } from '../../src/core/math.ts';

/** Нарочные ошибки: на них проверяется сторож. Имя совпадает с видом находки. */
type Fault = (s: Sim, first: boolean) => void;
/** Мир, с которого началась порча: его загруженная копия пойдёт иначе. */
const marked = new WeakSet<Sim>();

export const faults: Record<string, Fault> = {
  nan: (s, first) => { if (first) s.hero.actor().kx = NaN; },
  outside: (s) => { const me = s.hero.actor(); me.x = s.map.bounds.x1 + 5; },
  stuck: (s) => { const me = s.hero.actor(); me.x = me.safeX; me.z = me.safeZ; me.drive = null; },
  endless: (s) => { for (const a of s.w.actors) a.wardUntil = s.w.time + 1; },
  items: (s, first) => { if (first) s.w.profile.bag.push({ ...s.w.profile.bag[0], uid: 'i9999' }); },
  embers: (s, first) => { if (first) s.w.profile.embers += 100; },
  crash: (_s, first) => { if (first) throw new Error('нарочная ошибка'); },
  hang: (_s, first) => { while (first); },
  save: (s, first) => { if (first) marked.add(s); if (marked.has(s)) s.hero.actor().hp -= 0.001; },
};

/** Не ошибки, а случаи, до которых обычная игра не доходит: сторож молчит, пока sim с ними справляется. */
export const cases: Record<string, Fault> = {
  /** Между врагом в замахе и героем вырастает стена: удар обязан в неё упереться. */
  wall: (s) => {
    const me = s.hero.actor(), hits = (id: string): boolean => { const a = s.reg.attacks[id]; return !!a?.blow && !a.touch && !a.ground && !a.atTarget; };
    for (const a of s.w.actors) {
      const dx = me.x - a.x, dz = me.z - a.z, d = hypot(dx, dz);
      if (a.team !== 'foe' || a.action?.phase !== 'windup' || !hits(a.action.id) || a.action.data.walled || d < 1.4 || d > 5) continue;
      a.action.data.walled = 1;
      const x = (me.x + a.x) / 2, z = (me.z + a.z) / 2, kx = (-dz / d) * 2, kz = (dx / d) * 2;
      s.level.wall({ def: 'case.wall', x: x - kx, z: z - kz, x2: x + kx, z2: z + kz, r: 0.15, owner: a.id, until: s.w.time + 2 });
    }
  },
};

export function sabotage(fault: string): (s: Sim, step: number) => void {
  if (!fault) return () => {};
  const [kind, at] = fault.split(':'), from = Number(at), run = faults[kind] ?? cases[kind];
  if (!run || !(from >= 0)) throw new Error(`Нет порчи ${fault}, есть: ${[...Object.keys(faults), ...Object.keys(cases)].join(', ')}, а после двоеточия шаг`);
  return (s, step) => { if (step >= from) run(s, step === from); };
}
