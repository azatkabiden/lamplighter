import type { Input } from '../core/commands.ts';
import { buttons } from '../core/make.ts';
import type { Button } from '../core/types.ts';

const KEYS: Record<string, Button> = { Space: 'dodge', KeyQ: 'flash', KeyR: 'potion', KeyE: 'use', Digit1: 'art1', Digit2: 'art2', Digit3: 'art3' };
const MOUSE: Record<number, Button> = { 0: 'melee', 2: 'ranged' };

/** Заглушка T22. aim переводит точку экрана в точку на земле. */
export function makeInput(aim: (x: number, y: number) => { x: number; z: number }) {
  const down = new Set<string>(), held = buttons(false);
  const mouse = { x: innerWidth / 2, y: innerHeight / 2 };
  let pressed: Button[] = [];
  const set = (b: Button | undefined, on: boolean): void => {
    if (!b) return;
    if (on && !held[b]) pressed.push(b);
    held[b] = on;
  };
  const release = (): void => { down.clear(); for (const b of Object.keys(held) as Button[]) held[b] = false; };
  addEventListener('keydown', (e) => { if (e.metaKey || e.ctrlKey) return; down.add(e.code); set(KEYS[e.code], true); if (e.code in KEYS || e.code === 'Tab') e.preventDefault(); });
  addEventListener('keyup', (e) => { down.delete(e.code); set(KEYS[e.code], false); });
  addEventListener('mousemove', (e) => { mouse.x = e.clientX; mouse.y = e.clientY; });
  addEventListener('mousedown', (e) => set(MOUSE[e.button], true));
  addEventListener('mouseup', (e) => set(MOUSE[e.button], false));
  addEventListener('contextmenu', (e) => e.preventDefault());
  addEventListener('blur', release);
  const axis = (plus: string, minus: string): number => Number(down.has(plus)) - Number(down.has(minus));
  return {
    /** Ввод на один шаг. Нажатия отдаются один раз. */
    read(): Input {
      const x = axis('KeyD', 'KeyA'), z = axis('KeyS', 'KeyW'), len = Math.hypot(x, z) || 1, at = aim(mouse.x, mouse.y);
      const input: Input = { moveX: x / len, moveZ: z / len, aimX: at.x, aimZ: at.z, held: { ...held }, pressed, commands: [], assist: true };
      pressed = [];
      return input;
    },
  };
}
