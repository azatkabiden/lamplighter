// Проверка хвата частями в соседних процессах: общий прогон для тестов героя и оружия.
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { kinds, type Problem, type Report } from './check-grip.ts';
import { ROOT } from './store.ts';

/** Процессов сразу. Больше шести машине с соседями тяжело. */
const LANES = 6;
export const text = (p: readonly Problem[]): string => kinds({ frames: 0, problems: [...p], worst: {}, where: {} }).join('\n');
/** Каждый набор это доводы grip.ts. Отчёты в том же порядке. */
export async function gripRuns(sets: readonly (readonly string[])[]): Promise<Report[]> {
  const out: Report[] = []; let next = 0;
  await Promise.all(Array.from({ length: Math.min(LANES, sets.length) }, async () => { while (next < sets.length) { const k = next++; out[k] = JSON.parse((await promisify(execFile)(process.execPath, ['tools/bake/grip.ts', ...sets[k], 'json'], { cwd: ROOT, maxBuffer: 1 << 28 })).stdout) as Report; } }));
  return out;
}
export const joined = (all: readonly Report[]): Report => ({ frames: all.reduce((a, r) => a + r.frames, 0), problems: all.flatMap((r) => r.problems), worst: Object.fromEntries(all.flatMap((r) => Object.entries(r.worst)).sort((x, y) => x[1] - y[1])), where: {} });
export const isCloth = (p: Problem): boolean => /ткань|кайма|плащ|накидк|шарф|cloak|hood/.test(p.what);

/** Известный остаток: [сцена, что, сколько кадров, глубина]. Поднимать нельзя, только снижать. */
export type Known = readonly (readonly [RegExp, RegExp, number, number])[];
/** Что осталось сверх известного. */
export function beyond(problems: readonly Problem[], known: Known): Problem[] {
  const left = new Set(problems), over: Problem[] = [];
  for (const [scene, what, count, deep] of known) { const own = [...left].filter((p) => scene.test(p.scene) && what.test(p.what)); own.forEach((p) => left.delete(p)); over.push(...(own.length > count ? own : own.filter((p) => p.size > deep))); }
  return [...left, ...over];
}
/** Жест сразу после переката: тело ещё в приседе, фонарь висит на крюке меньше полсекунды и лежит на ноге. При взлёте руки один кадр он задевает предплечье. */
export const AFTER_ROLL: Known = [[/^(throw|place|boost) поверх переката/, /^фонарь на крюке наискось: в среднем/, 3, 18], [/^boost поверх переката/, /^фонарь сквозь fore\.L/, 1, 0.03]];

/** Известный остаток ткани в твёрдой выборке молота. Снаружи игровой камерой его не видно: docs/evidence/T03.md. */
export const CLOTH: readonly (readonly [RegExp, number, number])[] = [
  // край накидки лежит на предплечье и плече, которые из-под него выходят
  [/^ткань в fore\.R \(накидка\)/, 1345, 0.095], [/^ткань в (arm\.[LR]|fore\.L) \(накидка\)/, 530, 0.104], [/^arm\.[LR] сквозь накидку/, 650, 0.05], [/^(chest|spine) сквозь накидку/, 835, 0.047],
  // перекат, падение: ткань сложена между телом и землёй, углы подола у самой земли
  [/^ткань в (spine|chest|thigh\.[LR]) \(накидка\)/, 200, 0.174], [/^cloak[34] в земле/, 158, 0.271], [/^ткань в \S+ \(cloak[234]\)/, 10, 0.136],
  // шарф и кайма: третий удар, рука на поясе и перекат
  [/^кайма накидки сквозь шарф/, 76, 0.046], [/^ткань в fore\.L \(шарф\)/, 125, 0.095], [/^ткань в \S+ \(шарф\)/, 54, 0.098],
];
