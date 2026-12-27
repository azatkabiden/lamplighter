// Player-visible text. The code holds English; every other language is a dictionary "English → translation" in src/lang.
// The language is chosen once, before the game modules load (src/app/main.ts), so t() is safe in module constants. Changing it reloads the page.

export type Lang = 'en' | 'ru';
export type Words = Readonly<Record<string, string>>;
interface Boot { lang: Lang; words: Words; missed?: (key: string) => void }
const boot = (): Boot | undefined => (globalThis as { fonarText?: Boot }).fonarText;

export const language = (): Lang => boot()?.lang ?? 'en';
export function speak(lang: Lang, words: Words = {}): void { (globalThis as { fonarText?: Boot }).fonarText = { lang, words }; }

const fill = (text: string, values: readonly unknown[]): string => (values.length ? text.replace(/\{(\d)\}/g, (whole, i) => (Number(i) in values ? String(values[Number(i)]) : whole)) : text);

/** t('Sword') or t`Power ${n}`: the dictionary key of the second is "Power {0}". `about` tells apart equal English words: t('Open', 'state') has the key "Open#state". */
export function t(text: string, about?: string): string;
export function t(text: TemplateStringsArray, ...values: unknown[]): string;
export function t(text: string | TemplateStringsArray, ...rest: unknown[]): string {
  const plain = typeof text === 'string', b = boot();
  const english = plain ? text : text.reduce((all, part, i) => `${all}{${i - 1}}${part}`);
  if (b && b.lang !== 'en') {
    const key = plain && rest[0] ? `${english}#${rest[0] as string}` : english, own = b.words[key];
    if (own !== undefined) return plain ? own : fill(own, rest);
    b.missed?.(key);
  }
  return plain ? english : fill(english, rest);
}

/** Word forms for a number: English has two, Russian three. forms('ember', 'embers') has the key "ember|embers". */
export type Forms = readonly string[];
export const forms = (one: string, many: string): Forms => t(`${one}|${many}`).split('|');
export function plural(n: number, words: Forms): string {
  const a = Math.abs(n);
  if (words.length < 3) return a === 1 ? words[0] : words[1];
  if (a % 1) return words[1];
  const tens = a % 100, last = a % 10;
  if (tens > 10 && tens < 15) return words[2];
  return last === 1 ? words[0] : last > 1 && last < 5 ? words[1] : words[2];
}
