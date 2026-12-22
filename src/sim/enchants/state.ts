import type { Sim } from '../../core/api.ts';

/** Недопитое зелье: доля здоровья за глоток, сколько глотков осталось, когда следующий. */
export interface Drink { id: string; share: number; left: number; every: number; next: number }
/** Перековка оплачена, ждёт выбора: из двух новых чар или оставить старую. */
export interface Recut { uid: string; place: number; options: [string, string] }

declare module '../../core/types.ts' {
  interface ModuleState { enchants: { drink: Drink | null; /** Множитель урона идущей вспышки: крючок flash мог поменять base. */ power: number } }
  interface ProfileParts { enchants?: { recut: Recut | null } }
}

export const blank = (): Sim['w']['mod']['enchants'] => ({ drink: null, power: 1 });
/** В сохранениях, сделанных до этого модуля, раздела нет. */
export const stateOf = (s: Sim): Sim['w']['mod']['enchants'] => (s.w.mod.enchants ??= blank());
/** Раздел прогресса: остался ли неоконченный выбор. */
export const partOf = (s: Sim): { recut: Recut | null } => (s.w.profile.parts.enchants ??= { recut: null });
