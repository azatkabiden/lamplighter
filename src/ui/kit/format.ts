/** Numbers, dates and keys in the player's language. Spaces inside a number and before a word are non-breaking. */
import { forms, language, plural, t, type Forms } from '../../core/text.ts';

const NBSP = '\u00a0', MINUS = '−', RU = language() === 'ru', GROUP = RU ? NBSP : ',', POINT = RU ? ',' : '.';
const THOUSAND = t('K'), MILLION = t('M'), BILLION = t('B');
const after = (word: string): RegExp => new RegExp(`^${word}(.+)$`), RIGHT = after(t('Right ')), NUM = after(t('Num ')), MOUSE = after(t('Mouse '));

/** 12,400 · 1.3 · −7, in Russian 12 400 · 1,3. digits: most decimals. */
export function num(v: number, digits = 0): string {
  if (!Number.isFinite(v)) return '—';
  const [whole, part = ''] = Math.abs(v).toFixed(digits).split('.');
  const tail = part.replace(/0+$/, ''), text = whole.replace(/\B(?=(\d{3})+$)/g, GROUP) + (tail && POINT + tail);
  return v < 0 && text !== '0' ? MINUS + text : text;
}
/** For tight places: 9,999, 12.4K, 1.3M. Rounds down: don't credit embers that aren't there. */
export function short(v: number): string {
  const a = Math.abs(v), cut = (n: number): string => { const step = a / n < 100 ? 10 : 1; return num((Math.floor((a / n) * step) / step) * Math.sign(v), 1); };
  if (a < 10_000) return num(v);
  if (a < 1e6) return cut(1e3) + THOUSAND;
  return a < 1e9 ? cut(1e6) + MILLION : cut(1e9) + BILLION;
}
export const signed = (v: number, digits = 0): string => { const text = num(v, digits); return v > 0 && text !== '0' ? `+${text}` : text; };
/** Share to percent: 0.15 → 15%. */
export const percent = (v: number, digits = 1): string => `${num(v * 100, digits)}%`;

export { plural };
export type { Forms };
export const count = (n: number, forms: Forms): string => `${num(n)}${NBSP}${plural(n, forms)}`;
export const WORDS = {
  ember: forms('ember', 'embers'), item: forms('item', 'items'), attempt: forms('attempt', 'attempts'),
  level: forms('level', 'levels'), point: forms('point', 'points'), second: forms('second', 'seconds'), secret: forms('secret', 'secrets'),
  floor: forms('floor', 'floors'), condition: forms('condition', 'conditions'), charge: forms('charge', 'charges'),
} satisfies Record<string, Forms>;

/** 9:05, 1:02:03. */
export function clock(seconds: number): string {
  const all = Math.max(0, Math.floor(seconds)), two = (n: number): string => String(n).padStart(2, '0'), h = Math.floor(all / 3600), m = Math.floor(all / 60) % 60;
  return h ? `${h}:${two(m)}:${two(all % 60)}` : `${m}:${two(all % 60)}`;
}

/** Key label for tight places: "Right Shift" doesn't fit under a slot. */
export const shortKey = (label: string): string => label
  .replace(RIGHT, t('R $1')).replace(NUM, t('N $1')).replace('Backspace', 'Bksp').replace(MOUSE, t('M$1')).replace('Enter', t('Enter', 'key'));

const MONTHS = t('January February March April May June July August September October November December').split(' ');
/** May 12; month counts from 1. */
export const dayOf = (month: number, day: number): string => (!MONTHS[month - 1] || !day ? '' : RU ? `${day}${NBSP}${MONTHS[month - 1]}` : `${MONTHS[month - 1]}${NBSP}${day}`);
