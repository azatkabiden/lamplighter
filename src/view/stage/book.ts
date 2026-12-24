// Поиск вида по имени: 'имя@место' → 'имя' → самое длинное 'начало.*' → '*'. Кого нет, рисует заготовка, в консоли разработки одно предупреждение.
import { common } from './common.ts';
import { BOSS_OF, content, WORLD_OF } from './content.ts';
import type { Sim } from '../../core/api.ts';
import { data } from '../../data/index.ts';
import type { Looks, MobLook, Place, ShotLook, ThingLook, ViewContent } from './types.ts';

type Section = { [K in keyof ViewContent]-?: NonNullable<ViewContent[K]> extends Looks<infer T> ? (K extends 'places' | 'fx' | 'sounds' ? never : K) : never }[keyof ViewContent];
type LookOf<K extends Section> = NonNullable<ViewContent[K]> extends Looks<infer T> ? T : never;
/** Чем ниже, тем главнее. */
const ALL: readonly ViewContent[] = [common, ...content];
const told = new Set<string>(), found = new Map<string, unknown>();

export function warn(text: string): void {
  if (told.has(text)) return;
  told.add(text);
  // Номер в import.meta.env есть только под Vite; в Node молчим.
  if ((import.meta as { env?: { DEV?: boolean } }).env?.DEV) console.info(`вид: ${text}`);
}
function seek(section: Section, names: readonly string[]): unknown {
  for (const n of names) for (let i = ALL.length - 1; i >= 0; i--) { const v = (ALL[i][section] as Looks<unknown> | undefined)?.[n]; if (v !== undefined) return v; }
  return undefined;
}
/** Запись раздела или undefined. Второй раз без поиска. */
export function find<K extends Section>(section: K, name: string, place: Place): LookOf<K> | undefined {
  const key = `${section}|${name}|${place}`;
  if (found.has(key)) return found.get(key) as LookOf<K>;
  const names = [`${name}@${place}`, name];
  for (let i = name.lastIndexOf('.'); i > 0; i = name.lastIndexOf('.', i - 1)) names.push(`${name.slice(0, i)}.*@${place}`, `${name.slice(0, i)}.*`);
  // своё имя с точкой в общем виде слабее звёздочки из папки, поэтому точные имена ищутся раньше
  names.push(`*@${place}`, '*');
  const v = seek(section, names);
  found.set(key, v);
  return v as LookOf<K> | undefined;
}
/** То же, но пропажа видна: предупреждение один раз. */
export function need<K extends Section>(section: K, name: string, place: Place): LookOf<K> | undefined { const v = find(section, name, place); if (v === undefined) warn(`нет ${section}.${name}`); return v; }

export const placeOf = (place: Place): NonNullable<NonNullable<ViewContent['places']>[Place]> => { for (let i = ALL.length - 1; i >= 0; i--) { const p = ALL[i].places?.[place]; if (p) return p; } return common.places!.forest!; };
export const books = ALL.flatMap((c) => c.fx ?? []);
export const sounds: Readonly<Record<string, string>> = Object.assign({}, ...ALL.map((c) => c.sounds ?? {})) as Record<string, string>;

/** Всё, что артефакт показывает: вещь в руке и то, что он ставит на землю. */
export function artifactModels(id: string, place: Place): string[] {
  const out = new Set<string>(), own = `artifact.${id}`, put = (n: string | readonly string[] | undefined): void => { for (const m of typeof n === 'string' ? [n] : n ?? []) out.add(m); };
  put(find('held', id, place));
  for (const c of ALL) for (const sec of ['props', 'walls', 'zones', 'mobs'] as const) for (const [key, l] of Object.entries((c[sec] ?? {}) as Looks<ThingLook>)) if (key === own || key.startsWith(`${own}.`)) { put(l.model); for (const p of l.parts ?? []) put(p.model); put(l.uses); }
  return [...out];
}

/** Модели, которые могут встретиться на уровне: общие папки, свой мир, свой босс. Башня города и Бездна проходят по всем мирам. */
export function levelModels(s: Sim, place: Place): string[] {
  const { run, profile } = s.w, def = data.levels[run.level], all = place === 'abyss' || run.level === '5-3', out = new Set<string>(), camp = place === 'camp', worn = new Set(profile.artifactSlots);
  const tags = new Set(s.map.spots.filter((q) => q.kind === 'decor' || q.kind === 'npc').map((q) => q.tags.find((t) => !t.includes('=')) ?? ''));
  if (def?.rescue) tags.add(def.rescue);
  tags.add('start');
  const put = (n: string | readonly string[] | undefined): void => { for (const m of typeof n === 'string' ? [n] : n ?? []) out.add(m); };
  // Надетые артефакты берутся целиком. Из остальных на уровне может выпасть только тот, которого ещё нет: его вид на земле.
  const here = (key: string, drop = false): string | null => { const i = key.indexOf('@'), name = i < 0 ? key : key.slice(0, i), art = name.startsWith('artifact.') && !name.endsWith('*') ? name.split('.')[1] : ''; return i >= 0 && key.slice(i + 1) !== place ? null : name.startsWith('camp.') !== camp && (camp || name.startsWith('camp.')) ? null : art && !(drop && !camp ? !profile.artifacts.includes(art) : worn.has(art)) ? null : name; };
  for (const c of ALL) {
    const world = WORLD_OF.get(c), boss = BOSS_OF.get(c);
    if (!all && ((world && world !== place) || (boss && boss !== def?.boss))) continue;
    for (const sec of ['props', 'walls', 'platforms', 'zones', 'decor', 'people', 'drops'] as const) for (const [key, l] of Object.entries((c[sec] ?? {}) as Looks<ThingLook>)) {
      if (sec === 'decor' || sec === 'people' ? !tags.has(key.split('@')[0]) && !key.startsWith('*') : here(key, sec === 'drops') === null) continue;
      put(l.model); for (const p of l.parts ?? []) put(p.model); put(l.uses);
    }
    if (camp) continue;
    for (const [key, l] of Object.entries((c.mobs ?? {}) as Looks<MobLook>)) if (here(key) !== null) { put(l.model); put(l.elite); for (const p of l.parts ?? []) put(p.model); put(l.uses); }
    for (const [key, l] of Object.entries((c.shots ?? {}) as Looks<ShotLook>)) if (here(key) !== null) { put(l.model); put(l.uses); }
  }
  return [...out];
}
