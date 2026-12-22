// Подписи клавиш. Браузер на Linux знает раскладку сам, WebKit не знает, поэтому она угадывается по нажатиям.
const table = (rows: [string, string][]): Record<string, string> => Object.fromEntries(rows.flatMap(([codes, chars]) => codes.split(' ').map((c, i) => [c, [...chars][i]])));
const LETTERS = [...'QWERTYUIOP'].map((c) => `Key${c}`).join(' ') + ' BracketLeft BracketRight';
const MIDDLE = [...'ASDFGHJKL'].map((c) => `Key${c}`).join(' ') + ' Semicolon Quote';
const LOWER = [...'ZXCVBNM'].map((c) => `Key${c}`).join(' ') + ' Comma Period Slash';
const LATIN = table([[LETTERS, 'QWERTYUIOP[]'], [MIDDLE, "ASDFGHJKL;'"], [LOWER, 'ZXCVBNM,./'], ['Backquote Minus Equal Backslash', '`-=\\']]);
const RUSSIAN = table([[LETTERS, 'ЙЦУКЕНГШЩЗХЪ'], [MIDDLE, 'ФЫВАПРОЛДЖЭ'], [LOWER, 'ЯЧСМИТЬБЮ.'], ['Backquote Minus Equal Backslash', 'Ё-=\\']]);

const NAMES: Record<string, string> = {
  Mouse0: 'ЛКМ', Mouse1: 'СКМ', Mouse2: 'ПКМ', Space: 'Пробел', Escape: 'Esc', Enter: 'Enter', Backspace: 'Backspace', Tab: 'Tab',
  ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→',
  NumpadAdd: 'Цифр. +', NumpadSubtract: 'Цифр. −', NumpadMultiply: 'Цифр. ×', NumpadDivide: 'Цифр. /', NumpadDecimal: 'Цифр. .', NumpadEnter: 'Цифр. Enter',
};

export function makeLabels(onChange: () => void = () => {}) {
  let base = LATIN;
  const own = new Map<string, string>();
  const letter = (code: string): string => own.get(code) ?? base[code] ?? '';
  return {
    label(code: string): string {
      const side = /^(Shift|Control|Alt)(Left|Right)$/.exec(code);
      if (side) return `${side[2] === 'Right' ? 'Правый ' : ''}${side[1] === 'Control' ? 'Ctrl' : side[1]}`;
      return NAMES[code] ?? (letter(code) || code.replace(/^Digit/, '').replace(/^Numpad/, 'Цифр. ').replace(/^Mouse(\d+)$/, (_, n) => `Мышь ${Number(n) + 1}`));
    },
    /** Нажатие без Shift, Alt, Ctrl и Cmd: key говорит, что напечатано на клавише сейчас. */
    learn(code: string, key: string): void {
      if (!(code in LATIN) || [...key].length !== 1) return;
      const char = key.toUpperCase();
      if (letter(code) === char) return;
      // Одна буква выдаёт раскладку целиком, но знаки препинания у обеих почти общие.
      const whole = code.startsWith('Key') ? [LATIN, RUSSIAN].find((t) => t[code] === char) : undefined;
      if (whole && whole !== base) { base = whole; own.clear(); } else own.set(code, char);
      onChange();
    },
    /** Карта раскладки Chromium: точна для латинских раскладок, где буквы стоят иначе. */
    adopt(map: Iterable<[string, string]>): void {
      base = LATIN;
      own.clear();
      for (const [code, key] of map) if (code in LATIN && LATIN[code] !== key.toUpperCase()) own.set(code, key.toUpperCase());
      onChange();
    },
  };
}
export type Labels = ReturnType<typeof makeLabels>;
