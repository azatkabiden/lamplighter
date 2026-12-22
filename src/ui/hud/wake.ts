import { classCell } from '../kit/index.ts';

/** Столько секунд часть экрана боя плотная после перемены, потом тает до «заметности панелей». */
export const AWAKE = 2.5;

export interface Wake {
  /** Здесь что-то изменилось. */
  poke(): void;
  /** Каждый кадр. hold: требует внимания прямо сейчас, не гаснет. going: ещё идёт, «меньше интерфейса» не прячет. */
  tick(dt: number, hold?: boolean, going?: boolean): void;
}
/** Часть, которая просыпается сама по себе. Повтор только продлевает срок, поэтому частый урон не мигает. Плавность за opacity в стилях. */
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
