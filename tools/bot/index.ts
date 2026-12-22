import type { Sim } from '../../src/core/api.ts';
import type { Input } from '../../src/core/commands.ts';
import type { GameEvent } from '../../src/core/events.ts';
import { BUTTONS } from '../../src/core/types.ts';
import type { Bindings } from '../../src/app/input/keys.ts';
import { makeBot } from './bot.ts';
import { makeHooligan } from './hooligan.ts';
import type { Op, Turn } from './words.ts';

/** Просьба к оболочке нажать настоящую клавишу или кнопку мыши. */
export type Press = { op: 'press'; code: string; down: boolean } | { op: 'mouse'; x: number; y: number; button: 0 | 1 | 2 | null; down: boolean };

/** Бот из строки --bot: 'medium:12345'. Дальше на каждый шаг мира один turn с событиями прошлого шага. */
export function readBot(text: string): { turn(s: Sim, events: readonly GameEvent[]): Turn } {
  const [kind, seed = '1'] = text.split(':'), goal = { diff: 'dark', until: 15 };
  if (!/^\d+$/.test(seed)) throw new Error(`Зерно бота не число: ${text}`);
  return kind === 'hooligan' ? makeHooligan(Number(seed), goal) : makeBot(kind, Number(seed), goal);
}

/** Ходы бота как нажатия: только перемены с прошлого шага. toPage переводит точку земли в точку страницы. */
export function makeHands(keys: Bindings, toPage: (x: number, z: number) => { x: number; y: number }) {
  const down = new Set<string>();
  let at = { x: -1, y: -1 };
  const send = (code: string, on: boolean): Press => (code.startsWith('Mouse') ? { op: 'mouse', ...at, button: Number(code.slice(5)) as 0 | 1 | 2, down: on } : { op: 'press', code, down: on });
  return (i: Input): Press[] => {
    const out: Press[] = [], want = new Set<string>(), aim = toPage(i.aimX, i.aimZ), to = { x: Math.round(aim.x), y: Math.round(aim.y) };
    if (to.x !== at.x || to.y !== at.y) { at = to; out.push({ op: 'mouse', ...at, button: null, down: false }); }
    if (i.moveZ < 0) want.add(keys.up);
    if (i.moveZ > 0) want.add(keys.down);
    if (i.moveX < 0) want.add(keys.left);
    if (i.moveX > 0) want.add(keys.right);
    for (const b of BUTTONS) if (i.held[b] || i.pressed.includes(b)) want.add(keys[b]);
    // Уже зажатую кнопку для нового нажатия сначала отпускают.
    for (const b of i.pressed) if (down.has(keys[b])) { out.push(send(keys[b], false)); down.delete(keys[b]); }
    for (const code of down) if (!want.has(code)) { out.push(send(code, false)); down.delete(code); }
    for (const code of want) if (!down.has(code)) { out.push(send(code, true)); down.add(code); }
    return out;
  };
}
export type { Op, Turn };
