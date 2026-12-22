/** Числа и окончания по-русски. Пробелы внутри числа и перед словом неразрывные. */
const NBSP = '\u00a0', MINUS = '−';

/** 12 400 · 1,3 · −7. digits: сколько знаков после запятой самое большее. */
export function num(v: number, digits = 0): string {
  if (!Number.isFinite(v)) return '—';
  const [whole, part = ''] = Math.abs(v).toFixed(digits).split('.');
  const tail = part.replace(/0+$/, ''), text = whole.replace(/\B(?=(\d{3})+$)/g, NBSP) + (tail && `,${tail}`);
  return v < 0 && text !== '0' ? MINUS + text : text;
}
/** Для тесных мест: 9 999, 12,4 тыс., 1,3 млн. Вниз: чужих угольков не приписываем. */
export function short(v: number): string {
  const a = Math.abs(v), cut = (n: number): string => { const step = a / n < 100 ? 10 : 1; return num((Math.floor((a / n) * step) / step) * Math.sign(v), 1); };
  if (a < 10_000) return num(v);
  if (a < 1e6) return `${cut(1e3)}${NBSP}тыс.`;
  return a < 1e9 ? `${cut(1e6)}${NBSP}млн` : `${cut(1e9)}${NBSP}млрд`;
}
export const signed = (v: number, digits = 0): string => { const t = num(v, digits); return v > 0 && t !== '0' ? `+${t}` : t; };
/** Доля в проценты: 0,15 → 15%. */
export const percent = (v: number, digits = 1): string => `${num(v * 100, digits)}%`;

/** Одна, две, пять. У дробей всегда вторая форма: 1,3 уголька. */
export type Forms = readonly [one: string, few: string, many: string];
export function plural(n: number, [one, few, many]: Forms): string {
  const a = Math.abs(n);
  if (a % 1) return few;
  const tens = a % 100, last = a % 10;
  if (tens > 10 && tens < 15) return many;
  return last === 1 ? one : last > 1 && last < 5 ? few : many;
}
export const count = (n: number, forms: Forms): string => `${num(n)}${NBSP}${plural(n, forms)}`;
export const WORDS = {
  ember: ['уголёк', 'уголька', 'угольков'], item: ['вещь', 'вещи', 'вещей'], attempt: ['попытка', 'попытки', 'попыток'], foe: ['Угасший', 'Угасших', 'Угасших'],
  level: ['уровень', 'уровня', 'уровней'], point: ['очко', 'очка', 'очков'], second: ['секунда', 'секунды', 'секунд'], secret: ['секрет', 'секрета', 'секретов'],
  floor: ['этаж', 'этажа', 'этажей'], condition: ['условие', 'условия', 'условий'],
  charge: ['заряд', 'заряда', 'зарядов'],
} satisfies Record<string, Forms>;

/** 9:05, 1:02:03. */
export function clock(seconds: number): string {
  const t = Math.max(0, Math.floor(seconds)), two = (n: number): string => String(n).padStart(2, '0'), h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60;
  return h ? `${h}:${two(m)}:${two(t % 60)}` : `${m}:${two(t % 60)}`;
}

/** Подпись клавиши для тесных мест: «Правый Shift» не лезет под гнездо. */
export const shortKey = (label: string): string => label
  .replace(/^Правый (.+)$/, '$1 пр').replace(/^Цифр\. (.+)$/, 'Ц $1').replace('Backspace', 'Bksp').replace(/^Мышь (\d)$/, 'М$1').replace('Enter', 'Ввод');
