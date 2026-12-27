// Grip check in parts in neighbor processes: shared run for hero and weapon tests.
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { kinds, type Problem, type Report } from './check-grip.ts';
import { ROOT } from './store.ts';

/** Processes at once. More than six is heavy on a shared machine. */
const LANES = 6;
export const text = (p: readonly Problem[]): string => kinds({ frames: 0, problems: [...p], worst: {}, where: {} }).join('\n');
/** Each set is grip.ts arguments. Reports in the same order. */
export async function gripRuns(sets: readonly (readonly string[])[]): Promise<Report[]> {
  const out: Report[] = []; let next = 0;
  await Promise.all(Array.from({ length: Math.min(LANES, sets.length) }, async () => { while (next < sets.length) { const k = next++; out[k] = JSON.parse((await promisify(execFile)(process.execPath, ['tools/bake/grip.ts', ...sets[k], 'json'], { cwd: ROOT, maxBuffer: 1 << 28 })).stdout) as Report; } }));
  return out;
}
export const joined = (all: readonly Report[]): Report => ({ frames: all.reduce((a, r) => a + r.frames, 0), problems: all.flatMap((r) => r.problems), worst: Object.fromEntries(all.flatMap((r) => Object.entries(r.worst)).sort((x, y) => x[1] - y[1])), where: {} });
export const isCloth = (p: Problem): boolean => /fabric|trim|cloak|[Cc]ape|scarf|hood/.test(p.what);

/** Known remainder: [scene, what, frames, depth]. Don't raise, only lower. */
export type Known = readonly (readonly [RegExp, RegExp, number, number])[];
/** What's left beyond the known. */
export function beyond(problems: readonly Problem[], known: Known): Problem[] {
  const left = new Set(problems), over: Problem[] = [];
  for (const [scene, what, count, deep] of known) { const own = [...left].filter((p) => scene.test(p.scene) && what.test(p.what)); own.forEach((p) => left.delete(p)); over.push(...(own.length > count ? own : own.filter((p) => p.size > deep))); }
  return [...left, ...over];
}
/** Gesture right after a roll: body still crouched, lantern on the hook less than half a second and resting on the leg. When the arm rises it touches the forearm for one frame. */
export const AFTER_ROLL: Known = [[/^(throw|place|boost) over a roll/, /^lantern on the hook is askew: on average/, 3, 18], [/^boost over a roll/, /^lantern through fore\.L/, 1, 0.03]];

/** Known cloth remainder in the hammer hard sample. Not visible from outside with the game camera. */
export const CLOTH: readonly (readonly [RegExp, number, number])[] = [
  // cape edge lies on forearm and shoulder coming out from under it
  [/^fabric in fore\.R \(cape\)/, 1345, 0.095], [/^fabric in (arm\.[LR]|fore\.L) \(cape\)/, 530, 0.104], [/^arm\.[LR] through the cape/, 650, 0.05], [/^(chest|spine) through the cape/, 835, 0.047],
  // roll, fall: cloth folded between body and ground, hem corners at the ground
  [/^fabric in (spine|chest|thigh\.[LR]) \(cape\)/, 200, 0.174], [/^cloak[34] in the ground/, 158, 0.271], [/^fabric in \S+ \(cloak[234]\)/, 10, 0.136],
  // scarf and hem: third hit, hand on belt and roll
  [/^cape trim through the scarf/, 76, 0.046], [/^fabric in fore\.L \(scarf\)/, 125, 0.095], [/^fabric in \S+ \(scarf\)/, 54, 0.098],
];
