// Look lookup by name: 'name@place@key' → 'name@place' → 'name' → longest 'prefix.*' → '*'. Missing ones are drawn by a placeholder, one warning in the dev console.
import { common } from './common.ts';
import { BOSS_OF, content, WORLD_OF } from './content.ts';
import type { Sim } from '../../core/api.ts';
import { data } from '../../data/index.ts';
import type { Looks, MobLook, Place, PlaceLook, ShotLook, ThingLook, ViewContent } from './types.ts';

type Section = { [K in keyof ViewContent]-?: NonNullable<ViewContent[K]> extends Looks<infer T> ? (K extends 'places' | 'fx' | 'sounds' ? never : K) : never }[keyof ViewContent];
type LookOf<K extends Section> = NonNullable<ViewContent[K]> extends Looks<infer T> ? T : never;
/** Lower is more important. */
const ALL: readonly ViewContent[] = [common, ...content];
const told = new Set<string>(), found = new Map<string, unknown>();

export function warn(text: string): void {
  if (told.has(text)) return;
  told.add(text);
  // The number in import.meta.env exists only under Vite; silent in Node.
  if ((import.meta as { env?: { DEV?: boolean } }).env?.DEV) console.info(`kind: ${text}`);
}
function seek(section: Section, names: readonly string[]): unknown {
  for (const n of names) for (let i = ALL.length - 1; i >= 0; i--) { const v = (ALL[i][section] as Looks<unknown> | undefined)?.[n]; if (v !== undefined) return v; }
  return undefined;
}
let level = '';
/** Level now on screen (in the Abyss the floor's former world): its 'name@place@key' entries take priority. Called by openStage. */
export const aim = (key: string): void => { level = key; };
/** Key refinement ('place' or 'place@key') fits this place and level. */
const fits = (key: string, place: Place): boolean => { const [, at, own] = key.split('@'); return (at === undefined || at === place) && (own === undefined || own === level); };
/** Section entry or undefined. Second time without searching. */
export function find<K extends Section>(section: K, name: string, place: Place): LookOf<K> | undefined {
  const key = `${section}|${name}|${place}|${level}`;
  if (found.has(key)) return found.get(key) as LookOf<K>;
  const names = [`${name}@${place}@${level}`, `${name}@${place}`, name];
  for (let i = name.lastIndexOf('.'); i > 0; i = name.lastIndexOf('.', i - 1)) names.push(`${name.slice(0, i)}.*@${place}`, `${name.slice(0, i)}.*`);
  // own dotted name in the general form is weaker than a star from a folder, so exact names are searched first
  names.push(`*@${place}`, '*');
  const v = seek(section, names);
  found.set(key, v);
  return v as LookOf<K> | undefined;
}
/** Same, but absence shows: one warning. */
export function need<K extends Section>(section: K, name: string, place: Place): LookOf<K> | undefined { const v = find(section, name, place); if (v === undefined) warn(`no ${section}.${name}`); return v; }

type Spot = keyof NonNullable<ViewContent['places']>;
const spot = (key: Spot): PlaceLook | undefined => { for (let i = ALL.length - 1; i >= 0; i--) { const p = ALL[i].places?.[key]; if (p) return p; } return undefined; };
/** Place look. A 'place@key' entry lies on top of the normal one: key is the level ('forest@1-3'), in the Abyss the floor's former world ('abyss@swamp'). The more entry's scatter adds to the normal one. */
export function placeOf(place: Place, key = ''): PlaceLook {
  const base = spot(place) ?? common.places!.forest!, own = key ? spot(`${place}@${key}`) : undefined;
  return own ? { ...base, ...own, ground: { ...base.ground, ...own.ground }, scatter: [...(own.scatter ?? base.scatter ?? []), ...(own.more ?? [])] } : base;
}
export const books = ALL.flatMap((c) => c.fx ?? []);
export const sounds: Readonly<Record<string, string>> = Object.assign({}, ...ALL.map((c) => c.sounds ?? {})) as Record<string, string>;

/** Everything an artifact shows: item in hand and what it places on the ground. */
export function artifactModels(id: string, place: Place): string[] {
  const out = new Set<string>(), own = `artifact.${id}`, put = (n: string | readonly string[] | undefined): void => { for (const m of typeof n === 'string' ? [n] : n ?? []) out.add(m); };
  put(find('held', id, place));
  for (const c of ALL) for (const sec of ['props', 'walls', 'zones', 'mobs'] as const) for (const [key, l] of Object.entries((c[sec] ?? {}) as Looks<ThingLook>)) if (key === own || key.startsWith(`${own}.`)) { put(l.model); for (const p of l.parts ?? []) put(p.model); put(l.uses); }
  return [...out];
}

/** Models that may appear on a level: shared folders, own world, own boss. The city tower and the Abyss go through all worlds. */
export function levelModels(s: Sim, place: Place): string[] {
  const { run, profile } = s.w, def = data.levels[run.level], all = place === 'abyss' || run.level === '5-3', out = new Set<string>(), camp = place === 'camp', worn = new Set(profile.artifactSlots);
  const tags = new Set(s.map.spots.filter((q) => q.kind === 'decor' || q.kind === 'npc').map((q) => q.tags.find((t) => !t.includes('=')) ?? ''));
  if (def?.rescue) tags.add(def.rescue);
  tags.add('start');
  if (def) tags.add(`arena.${def.boss || def.guard}`);
  const put = (n: string | readonly string[] | undefined): void => { for (const m of typeof n === 'string' ? [n] : n ?? []) out.add(m); };
  // Worn artifacts are taken whole. Of the rest only one not yet owned can drop on a level: its ground look.
  const here = (key: string, drop = false): string | null => { const i = key.indexOf('@'), name = i < 0 ? key : key.slice(0, i), art = name.startsWith('artifact.') && !name.endsWith('*') ? name.split('.')[1] : ''; return !fits(key, place) ? null : name.startsWith('camp.') !== camp && (camp || name.startsWith('camp.')) ? null : art && !(drop && !camp ? !profile.artifacts.includes(art) : worn.has(art)) ? null : name; };
  for (const c of ALL) {
    const world = WORLD_OF.get(c), boss = BOSS_OF.get(c);
    if (!all && ((world && world !== place) || (boss && boss !== def?.boss))) continue;
    for (const sec of ['props', 'walls', 'platforms', 'zones', 'decor', 'people', 'drops'] as const) for (const [key, l] of Object.entries((c[sec] ?? {}) as Looks<ThingLook>)) {
      if (sec === 'decor' || sec === 'people' ? (!tags.has(key.split('@')[0]) && !key.startsWith('*')) || (key.split('@').length > 2 && !fits(key, place)) : here(key, sec === 'drops') === null) continue;
      put(l.model); for (const p of l.parts ?? []) put(p.model); put(l.uses);
    }
    if (camp) continue;
    for (const [key, l] of Object.entries((c.mobs ?? {}) as Looks<MobLook>)) if (here(key) !== null) { put(l.model); put(l.elite); for (const p of l.parts ?? []) put(p.model); put(l.uses); }
    for (const [key, l] of Object.entries((c.shots ?? {}) as Looks<ShotLook>)) if (here(key) !== null) { put(l.model); put(l.uses); }
  }
  return [...out];
}
