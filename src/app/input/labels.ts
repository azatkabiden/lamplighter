// Key labels. A browser on Linux knows the layout itself, WebKit does not, so it is guessed from presses.
import { t } from '../../core/text.ts';

const table = (rows: [string, string][]): Record<string, string> => Object.fromEntries(rows.flatMap(([codes, chars]) => codes.split(' ').map((c, i) => [c, [...chars][i]])));
const LETTERS = [...'QWERTYUIOP'].map((c) => `Key${c}`).join(' ') + ' BracketLeft BracketRight';
const MIDDLE = [...'ASDFGHJKL'].map((c) => `Key${c}`).join(' ') + ' Semicolon Quote';
const LOWER = [...'ZXCVBNM'].map((c) => `Key${c}`).join(' ') + ' Comma Period Slash';
const LATIN = table([[LETTERS, 'QWERTYUIOP[]'], [MIDDLE, "ASDFGHJKL;'"], [LOWER, 'ZXCVBNM,./'], ['Backquote Minus Equal Backslash', '`-=\\']]);
const RUSSIAN = table([[LETTERS, 'ЙЦУКЕНГШЩЗХЪ'], [MIDDLE, 'ФЫВАПРОЛДЖЭ'], [LOWER, 'ЯЧСМИТЬБЮ.'], ['Backquote Minus Equal Backslash', 'Ё-=\\']]);

const NAMES: Record<string, string> = {
  Mouse0: t('LMB'), Mouse1: t('MMB'), Mouse2: t('RMB'), Space: t('Space'), Escape: 'Esc', Enter: 'Enter', Backspace: 'Backspace', Tab: 'Tab',
  ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→',
  ...Object.fromEntries(Object.entries({ Add: '+', Subtract: '−', Multiply: '×', Divide: '/', Decimal: '.', Enter: 'Enter' }).map(([k, sign]) => [`Numpad${k}`, t('Num ') + sign])),
};

export function makeLabels(onChange: () => void = () => {}) {
  let base = LATIN;
  const own = new Map<string, string>();
  const letter = (code: string): string => own.get(code) ?? base[code] ?? '';
  return {
    label(code: string): string {
      const side = /^(Shift|Control|Alt)(Left|Right)$/.exec(code);
      if (side) return `${side[2] === 'Right' ? t('Right ') : ''}${side[1] === 'Control' ? 'Ctrl' : side[1]}`;
      return NAMES[code] ?? (letter(code) || code.replace(/^Digit/, '').replace(/^Numpad/, t('Num ')).replace(/^Mouse(\d+)$/, (_, n) => t('Mouse ') + String(Number(n) + 1)));
    },
    /** A press without Shift, Alt, Ctrl or Cmd: key tells what is printed on the key now. */
    learn(code: string, key: string): void {
      if (!(code in LATIN) || [...key].length !== 1) return;
      const char = key.toUpperCase();
      if (letter(code) === char) return;
      // One letter gives away the whole layout, but punctuation is nearly shared by both.
      const whole = code.startsWith('Key') ? [LATIN, RUSSIAN].find((k) => k[code] === char) : undefined;
      if (whole && whole !== base) { base = whole; own.clear(); } else own.set(code, char);
      onChange();
    },
    /** Chromium layout map: exact for Latin layouts where letters sit differently. */
    adopt(map: Iterable<[string, string]>): void {
      base = LATIN;
      own.clear();
      for (const [code, key] of map) if (code in LATIN && LATIN[code] !== key.toUpperCase()) own.set(code, key.toUpperCase());
      onChange();
    },
  };
}
export type Labels = ReturnType<typeof makeLabels>;
