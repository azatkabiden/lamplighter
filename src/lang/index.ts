import { speak, type Lang, type Words } from '../core/text.ts';

export const LANGS: readonly { id: Lang; label: string }[] = [{ id: 'en', label: 'English' }, { id: 'ru', label: 'Русский' }];
const load: Record<Exclude<Lang, 'en'>, () => Promise<{ words: Words }>> = { ru: () => import('./ru.ts') };

interface Store { get(section: string): unknown; set(section: string, value: unknown): void }
const known = (v: unknown): v is Lang => LANGS.some((l) => l.id === v);

/** The player's choice; settings written before languages existed belong to a Russian game; a new player gets the system language. */
export function choose(store: Pick<Store, 'get'> | null, system: readonly string[]): Lang {
  const own = (store?.get('game') as { lang?: unknown } | undefined)?.lang;
  if (known(own)) return own;
  if (store && ['auto', 'picture', 'sound', 'game', 'ease', 'controls'].some((s) => store.get(s) !== undefined)) return 'ru';
  return system[0]?.toLowerCase().startsWith('ru') ? 'ru' : 'en';
}

export async function use(lang: Lang): Promise<void> {
  speak(lang, lang === 'en' ? {} : (await load[lang]()).words);
  if (typeof document === 'undefined') return;
  document.documentElement.lang = lang;
}
export function remember(store: Store, lang: Lang): void { store.set('game', { ...(store.get('game') as object | undefined), lang }); }
