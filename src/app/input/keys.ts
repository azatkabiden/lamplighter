import type { Button } from '../../core/types.ts';
import { BUTTONS } from '../../core/types.ts';

export const WALK = ['up', 'left', 'down', 'right'] as const;
export const MENU = ['bag', 'map', 'pause'] as const;
export type MenuAction = (typeof MENU)[number];
export type Action = (typeof WALK)[number] | Button | MenuAction;
export const ACTIONS: readonly Action[] = [...WALK, ...BUTTONS, ...MENU];

/** Действие → event.code клавиши или 'Mouse<кнопка>'. */
export type Bindings = Record<Action, string>;
export const DEFAULTS: Readonly<Bindings> = {
  up: 'KeyW', left: 'KeyA', down: 'KeyS', right: 'KeyD',
  melee: 'Mouse0', ranged: 'Mouse2', dodge: 'Space', flash: 'KeyQ', potion: 'KeyR', use: 'KeyE', art1: 'Digit1', art2: 'Digit2', art3: 'Digit3',
  bag: 'Tab', map: 'KeyM', pause: 'Escape',
};

/** Белый список. Нет Cmd (его забирает система), CapsLock (Mac не сообщает об отпускании) и F-клавиш (нужны браузеру, системе и замеру). */
const CODES = /^(Key[A-Z]|Digit\d|Numpad(\d|Add|Subtract|Multiply|Divide|Decimal|Enter|Equal|Comma)|Arrow(Up|Down|Left|Right)|Mouse[0-4]|(Shift|Control|Alt)(Left|Right)|Space|Tab|Escape|Enter|Backspace|Insert|Delete|Home|End|PageUp|PageDown|Backquote|Minus|Equal|BracketLeft|BracketRight|Backslash|Semicolon|Quote|Comma|Period|Slash|Intl(Backslash|Ro|Yen))$/;
export const bindable = (code: string): boolean => CODES.test(code);

/** Клавиши, на которых висит больше одного действия. Это предупреждение, а не запрет: сработают все. */
export function doubles(keys: Bindings): { code: string; actions: Action[] }[] {
  const by = new Map<string, Action[]>();
  for (const a of ACTIONS) by.set(keys[a], [...(by.get(keys[a]) ?? []), a]);
  return [...by].filter(([, actions]) => actions.length > 1).map(([code, actions]) => ({ code, actions }));
}

/** Настройки управления. Всё остальное в файле настроек ввод не касается. */
export interface Controls {
  keys: Bindings;
  /** hold: держать кнопку. press: нажал — включил, нажал ещё раз — выключил. */
  mode: 'hold' | 'press';
  /** Доводка удара. */
  assist: boolean;
}
export const controls = (): Controls => ({ keys: { ...DEFAULTS }, mode: 'hold', assist: true });

/** Из сохранённого берётся только годное, остальное по умолчанию. */
export function readControls(raw: unknown): Controls {
  const out = controls(), from = (raw ?? {}) as Partial<Record<keyof Controls, unknown>>;
  const keys = (from.keys ?? {}) as Partial<Record<Action, unknown>>;
  for (const a of ACTIONS) { const code = keys[a]; if (typeof code === 'string' && bindable(code)) out.keys[a] = code; }
  if (from.mode === 'press') out.mode = 'press';
  if (from.assist === false) out.assist = false;
  return out;
}

/** Ctrl+клик на Mac заменяет правую кнопку. Если Ctrl назначен на действие, клик остаётся левым. */
export function mouseCode(button: number, ctrl: boolean, keys: Bindings): string {
  const taken = ACTIONS.some((a) => keys[a].startsWith('Control'));
  return `Mouse${button === 0 && ctrl && !taken ? 2 : button}`;
}
