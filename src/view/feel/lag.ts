// Остановка кадра. sim идёт своим шагом и ничего о ней не знает: картинка смотрит на снимки прошлых шагов, а потом догоняет настоящее.
import type { GameEvent } from '../../core/events.ts';
import { DT, type World, type WorldView } from '../../core/types.ts';

/** Догоняет за столько секунд. Скорость в замедлении. Больше LIMIT отставать нельзя: дальше обычные удары картинку не держат. */
export const BACK = 0.08, SLOW = 0.3, LIMIT = 0.1;
type Snap = { time: number; w: WorldView; events: GameEvent[] };

/** Копия того, что меняется от шага к шагу и видно на экране. */
function copy(w: World): WorldView {
  return {
    ...w, env: { ...w.env }, hero: { ...w.hero, held: { ...w.hero.held } },
    actors: w.actors.map((a) => ({ ...a, ai: { ...a.ai }, data: { ...a.data }, drive: a.drive && { ...a.drive }, action: a.action && { ...a.action, data: { ...a.action.data } }, statuses: a.statuses.map((q) => ({ ...q })) })),
    shots: w.shots.map((s) => ({ ...s, data: { ...s.data } })), zones: w.zones.map((z) => ({ ...z, shape: { ...z.shape }, data: { ...z.data } })),
    props: w.props.map((p) => ({ ...p, data: { ...p.data } })), platforms: w.platforms.map((p) => ({ ...p })), drops: w.drops.map((d) => ({ ...d })), walls: w.walls.slice(),
  };
}

/** play получает события тогда, когда до них дошла картинка, и может попросить stop. */
export function makeLag(w: World, play: (e: GameEvent) => void) {
  const shown = { ...w } as { -readonly [K in keyof WorldView]: WorldView[K] }, past: Snap[] = [];
  let fresh: GameEvent[] = [], at = w.time, live = w.time, seen = w.time, hold = 0, slow = 0, back = 0;
  const look = (from: WorldView): void => { Object.assign(shown, from); };

  return {
    /** Мир, каким его видно сейчас. Объект всегда один и тот же. */
    shown: shown as WorldView,
    /** На сколько секунд картинка отстала. */
    get behind(): number { return past.length ? live - at : 0; },
    /** Остановиться на time, потом slow в замедлении. Не складывается: берётся большее. */
    stop(time: number, still = 0): void {
      if (time <= 0 && still <= 0) return;
      // запас отставания общий: частые удары не уводят картинку в прошлое
      if (time < 0.1) time = Math.min(time, Math.max(0, LIMIT - (past.length ? live - at : 0)));
      hold = Math.max(hold, time); slow = Math.max(slow, still); back = BACK;
    },
    /** Событие мира, внутри шага. */
    on(e: GameEvent): void { if (past.length) { fresh.push(e); return; } look(w); play(e); },
    /** Шаг мира закончен. */
    step(): void {
      live = w.time;
      if (!past.length) { if (hold <= 0 && slow <= 0) return; at = w.time; }
      past.push({ time: w.time, w: copy(w), events: fresh });
      fresh = [];
    },
    /** Кадр: сколько прошло настоящего времени и доля шага. k: доля шага картинки, dt: её время. */
    frame(dt: number, alpha: number): { k: number; dt: number } {
      const now = w.time - (1 - alpha) * DT, was = at, gone = now - seen;
      live = seen = now;
      if (!past.length) { hold = slow = 0; at = now; look(w); return { k: alpha, dt }; }
      let left = dt;
      const spend = (v: number): number => { const d = Math.min(v, left); left -= d; return d; };
      hold -= spend(hold);
      if (slow > 0) { const d = spend(slow); slow -= d; at = Math.min(now, at + d * SLOW); }
      if (left > 0) { at += Math.max(0, now - at) * (back > left ? left / back : 1); back -= left; }
      while (past.length > 1 && at > past[0].time + 1e-9) {
        past.shift();
        look(past[0].w);
        const held = hold;
        for (const e of past[0].events) play(e);
        past[0].events = [];
        // новый удар держит картинку на своём шаге
        if (hold > held) { at = past[0].time; break; }
      }
      look(past[0].w);
      const k = Math.min(1, Math.max(0, 1 - (past[0].time - at) / DT));
      const speed = gone > 0 ? Math.min(4, Math.max(0, at - was) / gone) : at > was ? 1 : 0;
      if (hold <= 0 && slow <= 0 && past.length === 1 && at >= now - 1e-9) { past.length = 0; back = 0; }
      return { k, dt: dt * speed };
    },
  };
}
