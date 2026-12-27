import { classCell } from '../kit/index.ts';

/** A part of the combat screen stays solid this many seconds after a change, then fades to "panel visibility". */
export const AWAKE = 2.5;

export interface Wake {
  /** Something changed here. */
  poke(): void;
  /** Every frame. hold: needs attention right now, doesn't fade. going: still running, "less interface" doesn't hide it. */
  tick(dt: number, hold?: boolean, going?: boolean): void;
}
/** A part that wakes by itself. A repeat only extends the time, so frequent damage doesn't blink. Smoothness is opacity in styles. */
export function makeWake(node: HTMLElement): Wake {
  const awake = classCell(node, 'awake'), busy = classCell(node, 'busy');
  let left = 0;
  node.classList.add('part');
  return {
    poke() { left = AWAKE; },
    tick(dt, hold = false, going = false) {
      if (hold) left = AWAKE; else if (left > 0) left -= dt;
      awake(left > 0);
      busy(going);
    },
  };
}
