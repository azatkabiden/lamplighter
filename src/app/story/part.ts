import type { Profile } from '../../core/types.ts';

/** Memory of tutorial and lines: profile.parts.story. sim does not read it, only story writes. */
export interface StoryPart {
  /** Hints no longer needed, and how many times each was shown. */
  done: string[]; shown: Record<string, number>;
  /** Lines that are said once. */
  said: string[];
  /** Important lines that sounded in the world but are not finished: text keys. */
  owed: string[];
  /** Notes read. */
  read: string[];
  /** Last lines of each villager, new ones at the end. */
  last: Record<string, string[]>;
  /** The run ended in failure, not yet mentioned at the fire. */
  sad: boolean;
}
declare module '../../core/types.ts' { interface ProfileParts { story?: StoryPart } }

const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []);
const record = <T>(v: unknown, ok: (x: unknown) => T | null): Record<string, T> =>
  Object.fromEntries(Object.entries(v && typeof v === 'object' ? v : {}).flatMap(([k, x]) => { const y = ok(x); return y === null ? [] : [[k, y]]; }));

/** Progress section, whole even from an old or foreign save. basics: what a seasoned player learned alone long ago. */
export function partOf(p: Profile, basics: readonly string[]): StoryPart {
  const old = p.parts.story as Partial<StoryPart> | undefined;
  // Played before the tutorial existed: do not greet an old acquaintance with all villagers in chorus.
  const veteran = !old && p.beacons.dusk > 0;
  return (p.parts.story = {
    done: veteran ? [...basics] : strings(old?.done), shown: record(old?.shown, (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null)),
    said: veteran ? p.unlocked.map((id) => `open.${id}`) : strings(old?.said), read: veteran ? [...p.notes] : strings(old?.read),
    owed: strings(old?.owed), last: record(old?.last, (v) => strings(v)), sad: old?.sad === true,
  });
}
export const add = (list: string[], id: string): void => { if (!list.includes(id)) list.push(id); };
