/** One line or note: up to three rows in a row. */
export interface Talk {
  id: string; who: string; kind: 'say' | 'note'; lines: string[];
  /** Important first. */
  weight: number;
  /** After this many seconds of waiting there is no point saying it. */
  ttl: number;
  /** Allowed in combat too: a boss's word while the boss is still standing. */
  loud?: boolean;
  /** Start no sooner than this many seconds of quiet after combat. */
  calm?: number;
  /** Word about failure: text key, to avoid repeating. */
  key?: string;
}
export interface Shown { talk: Talk; at: number }
interface Entry { talk: Talk; at: number; until: number; order: number; /** Times interrupted: each time less is enough, otherwise the same thing sounds three times. */ cut: number }

const GAP = 0.5, LIMIT = 6;
/** Read this much of a row: not repeated after combat. */
const ENOUGH = 0.6;
/** How long a row hangs: time to notice and read aloud. */
export const readTime = (text: string): number => Math.max(2.4, 1.4 + text.length * 0.055);

/** Queue: one at a time, important first, stale dropped, silent in combat. Time passes only with the world. */
export function makeQueue(onEnd: (t: Talk) => void) {
  let list: Entry[] = [], now: Entry | null = null, left = 0, clock = 0, gap = 0, order = 0;

  function line(): void { left = readTime(now!.talk.lines[now!.at]); }
  function finish(): void { const t = now!.talk; now = null; gap = GAP; onEnd(t); }
  function next(): void { if (++now!.at < now!.talk.lines.length) line(); else finish(); }
  /** Combat interrupted: the unread part returns. */
  function hush(): void {
    const e = now!;
    if (left < readTime(e.talk.lines[e.at]) * (1 - ENOUGH / ++e.cut) && ++e.at >= e.talk.lines.length) { finish(); return; }
    now = null;
    list.push(e);
  }

  return {
    /** What is on screen. */
    get now(): Shown | null { return now; },
    get size(): number { return list.length; },
    /** false: already sounding or waiting. */
    add(talk: Talk): boolean {
      if (!talk.lines.length || now?.talk.id === talk.id || list.some((e) => e.talk.id === talk.id)) return false;
      list.push({ talk, at: 0, until: clock + talk.ttl, order: order++, cut: 0 });
      if (list.length > LIMIT) list.splice(list.indexOf(list.reduce((a, b) => (b.talk.weight < a.talk.weight || (b.talk.weight === a.talk.weight && b.order > a.order) ? b : a))), 1);
      return list.some((e) => e.talk.id === talk.id);
    },
    /** "Unlocked" is showing on top: wait. */
    hold(seconds: number): void { gap = Math.max(gap, seconds); },
    skip(): void { if (now) next(); },
    /** Said otherwise: nothing left to wait for. */
    drop(told: (t: Talk) => boolean): void { list = list.filter((e) => !told(e.talk)); if (now && told(now.talk)) now = null; },
    /** Hero is down: the boss's word is out of place now, the rest returns. */
    hush(): void { list = list.filter((e) => !e.talk.loud); if (now?.talk.loud) now = null; if (now) hush(); },
    clear(): void { list = []; now = null; gap = 0; },
    /** calm: seconds without combat. */
    step(dt: number, fight: boolean, calm = Infinity): void {
      clock += dt;
      gap -= dt;
      list = list.filter((e) => e.until > clock);
      const loud = list.some((e) => e.talk.loud);
      if (now && !now.talk.loud && (fight || loud)) hush();
      if (now) { left -= dt; if (left <= 0) next(); return; }
      if (gap > 0 && !loud) return;
      const ready = list.filter((e) => e.talk.loud || (!fight && calm >= (e.talk.calm ?? 0)));
      if (!ready.length) return;
      now = ready.reduce((a, b) => (b.talk.weight > a.talk.weight || (b.talk.weight === a.talk.weight && b.order < a.order) ? b : a));
      list.splice(list.indexOf(now), 1);
      line();
    },
  };
}
export type Queue = ReturnType<typeof makeQueue>;
