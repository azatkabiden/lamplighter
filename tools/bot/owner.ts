import type { Found } from './guard.ts';
import type { Plan } from './scene.ts';
import { writePlan } from './scene.ts';
import { tickets } from '../tickets.ts';

/** Whose code it likely is if the stack doesn't tell. */
const USUAL: Record<Found['kind'], string> = {
  nan: 'T11', outside: 'T14', stuck: 'T17', endless: 'T15', late: 'T17', items: 'T18', embers: 'T18', xp: 'T18', reward: 'T18', rules: 'T18', heal: 'T11', cooldown: 'T19', ammo: 'T13', damage: 'T11', speed: 'T15',
  tries: 'T10', room: 'T17', idle: 'T15', leak: 'T01', resume: 'T20', save: 'T20', crash: 'T01', hang: 'T01', record: 'T37',
};

/** Finding's ticket: by the most precise path from the stack, shared folders last. */
export function ownerOf(f: Found): string {
  const all = Object.entries(tickets).flatMap(([id, paths]) => paths.map((path) => ({ id, path }))).filter(({ path }) => path.startsWith('src/') && path !== 'src/sim').sort((a, b) => b.path.length - a.path.length);
  for (const line of f.stack.split('\n')) {
    const hit = all.find(({ path }) => line.includes(`/${path}/`) || line.includes(`/${path}:`));
    if (hit) return hit.id;
  }
  return USUAL[f.kind];
}
/** One command: the same game up to the tick where the watchdog found the error, stopping before it. */
export const repeat = (plan: Plan, f: Found): string => `node tools/bot/replay.ts ${writePlan(plan)} --stop ${f.step}`;
