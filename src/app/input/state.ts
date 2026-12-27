import type { Input } from '../../core/commands.ts';
import { buttons } from '../../core/make.ts';
import { BUTTONS, DT } from '../../core/types.ts';
import type { Button } from '../../core/types.ts';
import { controls, readControls, WALK } from './keys.ts';
import type { Controls } from './keys.ts';

/** What one press turns on in press mode. The longest E action lasts 1 s, after that it releases itself. */
const LATCH: Partial<Record<Button, number>> = { melee: Infinity, ranged: Infinity, use: Math.round(1.1 / DT) };

/** While Cmd is held, macOS does not report releases of other keys, so pressing and releasing Cmd drop everything. */
const isCmd = (code: string): boolean => code === 'MetaLeft' || code === 'MetaRight';

/** Press rules without a page: what is held, what was pressed, where to go. */
export function makeState() {
  let set: Controls = controls();
  const down = new Set<string>(), tapped = new Set<string>(), latch = new Map<Button, number>();
  let pressed: Button[] = [];
  const walks = (code: string): boolean => WALK.some((a) => set.keys[a] === code);

  function press(b: Button): void {
    if (set.mode === 'press' && LATCH[b]) {
      if (latch.delete(b)) return;
      if (b !== 'use') { latch.delete('melee'); latch.delete('ranged'); }
      latch.set(b, LATCH[b]);
    }
    pressed.push(b);
  }
  function release(): void { down.clear(); tapped.clear(); latch.clear(); pressed = []; }

  return {
    get controls(): Controls { return set; },
    set controls(c: Controls) { set = readControls(c); release(); },
    down(code: string, repeat = false): void {
      if (isCmd(code)) return release();
      if (down.has(code)) return;
      // Repeat of an unknown key: held since the window lost focus. Walking allowed, striking not.
      if (repeat && !walks(code)) return;
      down.add(code);
      tapped.add(code);
      if (!repeat) for (const b of BUTTONS) if (set.keys[b] === code) press(b);
    },
    up(code: string): void { if (isCmd(code)) release(); else down.delete(code); },
    release,
    /** Input for one tick. A press is delivered once, a tap shorter than a tick is not lost. */
    read(aim: { x: number; z: number }): Input {
      const on = (code: string): number => Number(down.has(code) || tapped.has(code));
      const x = on(set.keys.right) - on(set.keys.left), z = on(set.keys.down) - on(set.keys.up), len = Math.hypot(x, z) || 1;
      const held = buttons(false);
      for (const b of BUTTONS) held[b] = set.mode === 'press' && LATCH[b] ? latch.has(b) : down.has(set.keys[b]);
      for (const [b, left] of latch) if (left <= 1) latch.delete(b); else latch.set(b, left - 1);
      const input: Input = { moveX: x / len, moveZ: z / len, aimX: aim.x, aimZ: aim.z, held, pressed, commands: [], assist: set.assist };
      pressed = [];
      tapped.clear();
      return input;
    },
  };
}
export type State = ReturnType<typeof makeState>;
