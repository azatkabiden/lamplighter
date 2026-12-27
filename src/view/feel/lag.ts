// Frame freeze. sim runs at its own pace and knows nothing about it: the picture looks at snapshots of past ticks, then catches up to the present.
import type { GameEvent } from '../../core/events.ts';
import { DT, type World, type WorldView } from '../../core/types.ts';

/** Catches up over this many seconds. Speed during slow motion. Can't lag more than LIMIT: beyond that ordinary hits don't hold the picture. */
export const BACK = 0.08, SLOW = 0.3, LIMIT = 0.1;
type Snap = { time: number; w: WorldView; events: GameEvent[] };

/** Copy of what changes tick to tick and is visible on screen. */
function copy(w: World): WorldView {
  return {
    ...w, env: { ...w.env }, hero: { ...w.hero, held: { ...w.hero.held } },
    actors: w.actors.map((a) => ({ ...a, ai: { ...a.ai }, data: { ...a.data }, drive: a.drive && { ...a.drive }, action: a.action && { ...a.action, data: { ...a.action.data } }, statuses: a.statuses.map((q) => ({ ...q })) })),
    shots: w.shots.map((s) => ({ ...s, data: { ...s.data } })), zones: w.zones.map((z) => ({ ...z, shape: { ...z.shape }, data: { ...z.data } })),
    props: w.props.map((p) => ({ ...p, data: { ...p.data } })), platforms: w.platforms.map((p) => ({ ...p })), drops: w.drops.map((d) => ({ ...d })), walls: w.walls.slice(),
  };
}

/** play gets events when the picture reaches them, and may request a stop. */
export function makeLag(w: World, play: (e: GameEvent) => void) {
  const shown = { ...w } as { -readonly [K in keyof WorldView]: WorldView[K] }, past: Snap[] = [];
  let fresh: GameEvent[] = [], at = w.time, live = w.time, seen = w.time, hold = 0, slow = 0, back = 0;
  const look = (from: WorldView): void => { Object.assign(shown, from); };

  return {
    /** The world as currently seen. Always the same object. */
    shown: shown as WorldView,
    /** How many seconds the picture is behind. */
    get behind(): number { return past.length ? live - at : 0; },
    /** Freeze for time, then slow in slow motion. Doesn't stack: the larger wins. */
    stop(time: number, still = 0): void {
      if (time <= 0 && still <= 0) return;
      // the lag budget is shared: frequent hits don't drag the picture into the past
      if (time < 0.1) time = Math.min(time, Math.max(0, LIMIT - (past.length ? live - at : 0)));
      hold = Math.max(hold, time); slow = Math.max(slow, still); back = BACK;
    },
    /** World event, inside a tick. */
    on(e: GameEvent): void { if (past.length) { fresh.push(e); return; } look(w); play(e); },
    /** World tick finished. */
    step(): void {
      live = w.time;
      if (!past.length) { if (hold <= 0 && slow <= 0) return; at = w.time; }
      past.push({ time: w.time, w: copy(w), events: fresh });
      fresh = [];
    },
    /** Frame: real time elapsed and tick fraction. k: picture's tick fraction, dt: its time. */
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
        // a new hit holds the picture on its own tick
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
