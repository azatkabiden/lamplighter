import type { Button } from '../../core/types.ts';
import { BUTTONS } from '../../core/types.ts';

export const WALK = ['up', 'left', 'down', 'right'] as const;
export const MENU = ['bag', 'map', 'pause'] as const;
export type MenuAction = (typeof MENU)[number];
export type Action = (typeof WALK)[number] | Button | MenuAction;
export const ACTIONS: readonly Action[] = [...WALK, ...BUTTONS, ...MENU];

/** Action → key event.code or 'Mouse<button>'. */
export type Bindings = Record<Action, string>;
export const DEFAULTS: Readonly<Bindings> = {
  up: 'KeyW', left: 'KeyA', down: 'KeyS', right: 'KeyD',
  melee: 'Mouse0', ranged: 'Mouse2', dodge: 'Space', flash: 'KeyQ', potion: 'KeyR', use: 'KeyE', art1: 'Digit1', art2: 'Digit2', art3: 'Digit3',
  bag: 'Tab', map: 'KeyM', pause: 'Escape',
};

/** Whitelist. No Cmd (the system takes it), CapsLock (Mac does not report release) or F keys (needed by the browser, system and meter). */
const CODES = /^(Key[A-Z]|Digit\d|Numpad(\d|Add|Subtract|Multiply|Divide|Decimal|Enter|Equal|Comma)|Arrow(Up|Down|Left|Right)|Mouse[0-4]|(Shift|Control|Alt)(Left|Right)|Space|Tab|Escape|Enter|Backspace|Insert|Delete|Home|End|PageUp|PageDown|Backquote|Minus|Equal|BracketLeft|BracketRight|Backslash|Semicolon|Quote|Comma|Period|Slash|Intl(Backslash|Ro|Yen))$/;
export const bindable = (code: string): boolean => CODES.test(code);

/** Keys with more than one action. A warning, not a ban: all will fire. */
export function doubles(keys: Bindings): { code: string; actions: Action[] }[] {
  const by = new Map<string, Action[]>();
  for (const a of ACTIONS) by.set(keys[a], [...(by.get(keys[a]) ?? []), a]);
  return [...by].filter(([, actions]) => actions.length > 1).map(([code, actions]) => ({ code, actions }));
}

/** Control settings. Input touches nothing else in the settings file. */
export interface Controls {
  keys: Bindings;
  /** hold: keep the button held. press: press to turn on, press again to turn off. */
  mode: 'hold' | 'press';
  /** Strike aim assist. */
  assist: boolean;
}
export const controls = (): Controls => ({ keys: { ...DEFAULTS }, mode: 'hold', assist: true });

/** Only what is valid is taken from the save, the rest is default. */
export function readControls(raw: unknown): Controls {
  const out = controls(), from = (raw ?? {}) as Partial<Record<keyof Controls, unknown>>;
  const keys = (from.keys ?? {}) as Partial<Record<Action, unknown>>;
  for (const a of ACTIONS) { const code = keys[a]; if (typeof code === 'string' && bindable(code)) out.keys[a] = code; }
  if (from.mode === 'press') out.mode = 'press';
  if (from.assist === false) out.assist = false;
  return out;
}

/** Ctrl+click on Mac replaces the right button. If Ctrl is bound to an action, the click stays left. */
export function mouseCode(button: number, ctrl: boolean, keys: Bindings): string {
  const taken = ACTIONS.some((a) => keys[a].startsWith('Control'));
  return `Mouse${button === 0 && ctrl && !taken ? 2 : button}`;
}
