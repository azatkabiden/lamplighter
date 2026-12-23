import type { Profile } from '../../core/types.ts';

/** Память обучения и реплик: profile.parts.story. sim её не читает, пишет только story. */
export interface StoryPart {
  /** Подсказки, которые больше не нужны, и сколько раз каждую показали. */
  done: string[]; shown: Record<string, number>;
  /** Реплики, которые говорят один раз. */
  said: string[];
  /** Важные реплики, которые прозвучали в мире, но ещё не договорены: ключи текстов. */
  owed: string[];
  /** Прочитанные записки. */
  read: string[];
  /** Последние реплики каждого жителя, новые в конце. */
  last: Record<string, string[]>;
  /** Вылазка кончилась неудачей, у костра об этом ещё не сказали. */
  sad: boolean;
}
declare module '../../core/types.ts' { interface ProfileParts { story?: StoryPart } }

const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []);
const record = <T>(v: unknown, ok: (x: unknown) => T | null): Record<string, T> =>
  Object.fromEntries(Object.entries(v && typeof v === 'object' ? v : {}).flatMap(([k, x]) => { const y = ok(x); return y === null ? [] : [[k, y]]; }));

/** Раздел прогресса, целый даже из старого или чужого сохранения. basics: чему бывалый игрок давно научился сам. */
export function partOf(p: Profile, basics: readonly string[]): StoryPart {
  const old = p.parts.story as Partial<StoryPart> | undefined;
  // Играли до появления обучения: не встречаем старого знакомого хором всех жителей.
  const veteran = !old && p.beacons.dusk > 0;
  return (p.parts.story = {
    done: veteran ? [...basics] : strings(old?.done), shown: record(old?.shown, (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null)),
    said: veteran ? p.unlocked.map((id) => `open.${id}`) : strings(old?.said), read: veteran ? [...p.notes] : strings(old?.read),
    owed: strings(old?.owed), last: record(old?.last, (v) => strings(v)), sad: old?.sad === true,
  });
}
export const add = (list: string[], id: string): void => { if (!list.includes(id)) list.push(id); };
