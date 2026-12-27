// What a hit weighs: picture freeze, camera kick and shake. Rules from "Combat feel" in docs/GAME.md.
import type { GameEvent } from '../../core/events.ts';
import type { Id } from '../../core/types.ts';

export interface Punch {
  /** Picture freezes, s; then runs in slow motion, s. */
  stop: number; slow: number;
  /** Camera kick along the hit, m. Shake 0…1 (1 is 0.12 m), only from heavy ones. */
  kick: number; shake: number;
  x: number; z: number;
}
/** Light hit by weapon weight, s. Anything else that hits directly: like a sword. */
export const LIGHT: Readonly<Record<string, number>> = {
  daggers: 0.03, gloves: 0.03, sword: 0.035, spear: 0.035, censer: 0.04, scythe: 0.045, axe: 0.05, hammer: 0.055,
  bow: 0.03, disc: 0.03, sling: 0.045,
  // bursts and beams hit faster than the picture can catch up
  crossbow: 0, wand: 0,
};
export const HEAVY = 0.07, ELITE = 0.12, BOSS = { stop: 0.12, slow: 0.18 } as const;

/** The ground shudders from the boss itself, even when missing the hero: the attack at contact or a sim signal. */
const QUAKE: Readonly<Record<string, number>> = {
  'stump.roots': 0.4, 'stump.fist': 0.6, 'stump.roll': 0.35, 'stump.ring': 0.6, 'stump.crash': 0.9, 'stump.bump': 0.5,
  'toad.jump': 0.75, 'toad.stun': 0.9, 'toad.choke': 0.7,
  'drill.dig': 0.3, 'drill.surface': 0.8, 'drill.rush': 0.6, 'drill.rock': 0.2, 'drill.crash': 1, 'drill.bump': 0.5,
};

const punch = (stop: number, kick: number, shake: number, x = 0, z = 0, slow = 0): Punch => ({ stop, slow, kick, shake, x, z });

/** null: the event leaves the picture alone. */
export function punchOf(e: GameEvent, hero: Id): Punch | null {
  if (e.type === 'hit') {
    if (e.kind === 'status' || e.kind === 'zone' || e.secondary || e.amount + e.absorbed <= 0) return null;
    if (e.target === hero) return e.heavy ? punch(HEAVY, 0.05, 0.55, e.dirX, e.dirZ) : punch(0.04, 0.045, 0, e.dirX, e.dirZ);
    if (e.source !== hero || (e.kind !== 'melee' && e.kind !== 'ranged')) return null;
    if (e.heavy) return punch(HEAVY, 0.05, 0.45, e.dirX, e.dirZ);
    const stop = LIGHT[e.tag] ?? 0.035;
    if (e.crit) return punch(Math.min(HEAVY, stop + 0.02), 0.045, 0, e.dirX, e.dirZ);
    return stop ? punch(e.last ? Math.min(HEAVY, stop + 0.01) : stop, stop * 0.7, 0, e.dirX, e.dirZ) : null;
  }
  if (e.type === 'kill') {
    if (e.rank === 'boss') return punch(BOSS.stop, 0, 1, 0, 0, BOSS.slow);
    if (e.rank !== 'plain') return punch(ELITE, 0, 0.6);
    return e.source === hero && e.kind === 'melee' ? punch(e.weight === 'heavy' ? HEAVY : 0.05, 0, e.weight === 'heavy' ? 0.4 : 0) : null;
  }
  if (e.type === 'shield' && e.broken) return e.target === hero ? punch(0.05, 0, 0) : punch(HEAVY, 0, 0.3);
  if (e.type === 'touch' || e.type === 'cue') return QUAKE[e.id] ? punch(0, 0, QUAKE[e.id]) : null;
  if (e.type === 'phase') return punch(0, 0, 0.8);
  if (e.type === 'bossStart') return punch(0, 0, 1);
  return null;
}
