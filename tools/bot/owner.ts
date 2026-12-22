import type { Found } from './guard.ts';
import type { Plan } from './scene.ts';
import { writePlan } from './scene.ts';
import { tickets } from '../tickets.ts';

/** Чей это, скорее всего, код, если стек не подсказал. */
const USUAL: Record<Found['kind'], string> = { nan: 'T11', outside: 'T14', stuck: 'T17', endless: 'T15', items: 'T18', embers: 'T18', crash: 'T01', save: 'T20' };

/** Тикет находки: по самому точному пути из стека, общие папки последними. */
export function ownerOf(f: Found): string {
  const all = Object.entries(tickets).flatMap(([id, paths]) => paths.map((path) => ({ id, path }))).filter(({ path }) => path.startsWith('src/') && path !== 'src/sim').sort((a, b) => b.path.length - a.path.length);
  for (const line of f.stack.split('\n')) {
    const hit = all.find(({ path }) => line.includes(`/${path}/`) || line.includes(`/${path}:`));
    if (hit) return hit.id;
  }
  return USUAL[f.kind];
}
/** Одна команда: та же игра до шага, где сторож нашёл ошибку, и остановка перед ним. */
export const repeat = (plan: Plan, f: Found): string => `node tools/bot/replay.ts ${writePlan(plan)} --stop ${f.step}`;
