import { DT } from '../core/types.ts';

/** Сколько шагов догонять за кадр: после долгой паузы игра не перематывается. */
const MAX_STEPS = 5;

export interface Loop { paused: boolean; /** 0,8…1: настройка «замедление боя». */ speed: number; frame(now: number): void; /** Кадр пропущен: время идёт, мир нет. */ idle(now: number): void }

/** Ровные шаги по 1/60 с. draw получает долю шага 0…1, чтобы сгладить движение между прошлым и нынешним. */
export function makeLoop(step: () => void, draw: (alpha: number, dt: number) => void): Loop {
  let last = -1, rest = 0;
  const loop: Loop = {
    paused: false, speed: 1,
    idle(now) { last = now; },
    frame(now) {
      const dt = last < 0 ? 0 : Math.max(0, (now - last) / 1000);
      last = now;
      if (!loop.paused) {
        rest = Math.min(rest + dt * loop.speed, MAX_STEPS * DT);
        // Крошечный запас: 60 кадров по 1/60 дают ровно 60 шагов.
        while (rest >= DT - 1e-9) { rest = Math.max(0, rest - DT); step(); }
      }
      draw(rest / DT, dt);
    },
  };
  return loop;
}
