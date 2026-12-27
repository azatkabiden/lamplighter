import type { Sim } from '../../core/api.ts';

/** Unfinished potion: health fraction per sip, sips left, when the next. */
export interface Drink { id: string; share: number; left: number; every: number; next: number }
/** Recut paid, awaiting choice: one of two new charms or keep the old. */
export interface Recut { uid: string; place: number; options: [string, string] }

declare module '../../core/types.ts' {
  interface ModuleState { enchants: { drink: Drink | null; /** Damage multiplier of the current flash: the flash hook may have changed base. */ power: number } }
  interface ProfileParts { enchants?: { recut: Recut | null } }
}

export const blank = (): Sim['w']['mod']['enchants'] => ({ drink: null, power: 1 });
/** Saves made before this module lack the section. */
export const stateOf = (s: Sim): Sim['w']['mod']['enchants'] => (s.w.mod.enchants ??= blank());
/** Progress section: whether an unfinished choice remained. */
export const partOf = (s: Sim): { recut: Recut | null } => (s.w.profile.parts.enchants ??= { recut: null });
