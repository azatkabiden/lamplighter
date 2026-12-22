import type { Sim } from '../../src/core/api.ts';

/** Нарочные ошибки: на них проверяется сторож. Имя совпадает с видом находки. */
type Fault = (s: Sim, first: boolean) => void;
/** Мир, с которого началась порча: его загруженная копия пойдёт иначе. */
const marked = new WeakSet<Sim>();

export const faults: Record<string, Fault> = {
  nan: (s, first) => { if (first) s.hero.actor().kx = NaN; },
  outside: (s) => { const me = s.hero.actor(); me.x = s.map.bounds.x1 + 5; },
  stuck: (s) => { const me = s.hero.actor(); me.x = me.safeX; me.z = me.safeZ; me.drive = null; },
  endless: (s) => { for (const a of s.w.actors) if (a.team === 'foe') a.hp = a.maxHp = 1e9; const me = s.hero.actor(); me.hp = me.maxHp; },
  items: (s, first) => { if (first) s.w.profile.bag.push({ ...s.w.profile.bag[0], uid: 'i9999' }); },
  embers: (s, first) => { if (first) s.w.profile.embers += 100; },
  crash: (_s, first) => { if (first) throw new Error('нарочная ошибка'); },
  save: (s, first) => { if (first) marked.add(s); if (marked.has(s)) s.hero.actor().hp -= 0.001; },
};

export function sabotage(fault: string): (s: Sim, step: number) => void {
  if (!fault) return () => {};
  const [kind, at] = fault.split(':'), from = Number(at), run = faults[kind];
  if (!run || !(from >= 0)) throw new Error(`Нет порчи ${fault}, есть: ${Object.keys(faults).join(', ')}, а после двоеточия шаг`);
  return (s, step) => { if (step >= from) run(s, step === from); };
}
