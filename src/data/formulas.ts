import type { Rarity } from '../core/types.ts';
import { pow } from '../core/math.ts';

/** Формулы BALANCE. */
export const growth = (power: number): number => pow(2, power / 20);
export const RARITY: Record<Rarity, number> = { common: 1, rare: 1.06, legendary: 1.1 };

export const expectedLevel = (power: number): number => Math.min(60, 1 + (24 * (power - 1)) / 44);
const charmShare = (power: number): number => Math.max(0, Math.min(1, (expectedLevel(power) - 1) / 54));
export const charmFactor = (power: number): number => 1 + 0.45 * charmShare(power);
export const foeHealth = (power: number): number => growth(power) * charmFactor(power);
export const foeDamage = (power: number): number => growth(power) * (1 + 0.35 * charmShare(power));

export const xpToNext = (level: number): number => 100 * pow(1.16, level - 1);
export const WEIGHT = { small: 1, normal: 3, heavy: 6, elite: 15, guard: 40, boss: 80 };
/** Заряд вспышки за убитого. */
export const CHARGE = { small: 3, normal: 6, heavy: 10, elite: 25 };
