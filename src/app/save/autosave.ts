import type { Sim } from '../../core/api.ts';
import type { GameEvent } from '../../core/events.ts';
import { HostError, toHostError } from '../host.ts';
import type { Host, HostCode } from '../host.ts';
import { seal } from './format.ts';
import type { Head } from './format.ts';
import type { Send } from './send.ts';
import { SAVE_VERSION } from '../../sim/sim.ts';
import { left } from './handover.ts';
import { capture, cardOf, checkNumbers } from './world.ts';

const EVERY = 30_000, RETRY = 10_000;
/** Events more often than once a second go in one write. */
const GAP = 1000;
/** Shell silent longer: count it a failure. A late write is harmless, its number is lower. */
const SILENT = 10_000;
/** On exit the Mac shell waits 3 s, then closes by itself. */
const QUIT = 2500;
/** host will not send more characters than this with keepalive. */
const LAST_CHARS = 20_000;

/** For the "no space" and "write failed" messages. savedAt: clock of the last successful write, 0 — none yet. */
export interface SaveState { failed: HostCode | null; savedAt: number }

export interface Writer {
  readonly state: SaveState;
  onState(on: (s: SaveState) => void): void;
  /** World listener: pass to createSim({ listeners }). Already attached when a place opens. */
  hear(e: GameEvent): void;
  /** The UI changed the world by command: artifact slot, lock, charm, lens. app calls after every s.command, many commands have no events. */
  touch(): void;
  /** Whose world to write. A new place, run or camp is written at once. */
  use(s: Sim): void;
  /** Every frame after ticks, on pause too. now is frame time, ms. */
  frame(now: number): void;
  /** "Save and quit", before-quit on Mac: write everything out, no longer than 2.5 s. false — failed, ask the player. */
  flush(): Promise<boolean>;
  /** The page is closing, no waiting. */
  last(): void;
  /** The place is no longer written and is free for other windows. */
  close(): Promise<void>;
}

/** Instantly: a try and a beacon must not be lost even for a second. */
const AT_ONCE = new Set<GameEvent['type']>(['heroDown', 'beacon', 'runOver', 'bossStart', 'bossEnd']);
const SOON = new Set<GameEvent['type']>(['rest', 'revive', 'levelUp', 'unlock', 'achievement', 'equipped', 'secret', 'phase']);
function urgency(e: GameEvent): 0 | 1 | 2 {
  if (AT_ONCE.has(e.type)) return 2;
  if (SOON.has(e.type)) return 1;
  // An item lies in the world from its drop, buying and salvaging change embers. Embers from foes wait for the common write.
  if (e.type === 'drop' || e.type === 'pickup') return e.kind === 'embers' || e.kind === 'spark' ? 0 : 1;
  if (e.type === 'embers') return e.why === 'drop' ? 0 : 1;
  return 0;
}

export function makeWriter(host: Host, key: string, from: Head | null, free: () => void, put: Send = (k, text) => host.save(k, text)): Writer {
  let sim: Sim | null = null, seq = from?.seq ?? 0;
  /** 0 — waits for the common write, 1 — soon, 2 — now. */
  let want: 0 | 1 | 2 = 0, dirty = false, lastTick = -1;
  let now = 0, wroteAt = -Infinity, failedAt = -Infinity;
  let job: Generator<void, void> | null = null, flying: Promise<boolean> | null = null;
  const state: SaveState = { failed: null, savedAt: from?.time ?? 0 }, watchers: ((s: SaveState) => void)[] = [];

  function snap(short = false): { head: Head; body: string } {
    const s = sim!;
    const got = { head: { seq: ++seq, time: Date.now(), packed: short, world: SAVE_VERSION, card: cardOf(s.w) }, body: capture(s, short) };
    want = 0; dirty = false; lastTick = s.w.tick; wroteAt = now;
    return got;
  }
  function done(failed: HostCode | null): boolean {
    const changed = failed !== state.failed;
    state.failed = failed;
    if (failed) { failedAt = now; dirty = true; } else state.savedAt = Date.now();
    if (changed) for (const w of watchers) w(state);
    return !failed;
  }
  /** Snapshot the world, verify, checksum, hand to the shell: each in its own frame. */
  function* work(): Generator<void, void> {
    const it = snap();
    yield;
    // On the live world: NaN does not go away by itself, it will not vanish within a frame.
    checkNumbers(sim!.w, '');
    yield;
    const text = seal(it.head, it.body);
    yield;
    void send(text);
  }
  function whole(short = false): string {
    const it = snap(short);
    checkNumbers(sim!.w, '');
    return seal(it.head, it.body);
  }
  function send(text: string): Promise<boolean> {
    let timer: ReturnType<typeof setTimeout>;
    const silent = new Promise<never>((_, no) => { timer = setTimeout(() => no(new HostError('io')), SILENT); });
    const run: Promise<boolean> = Promise.race([put(key, text), silent])
      .then(() => null, (e: unknown) => toHostError(e).code)
      .then((failed) => {
        clearTimeout(timer);
        // On exit a new write was sent without waiting for this one: judge the state by the new one.
        if (flying !== run) return !failed;
        flying = null;
        return done(failed);
      });
    return (flying = run);
  }

  /** The tab is hidden before closing, and Safari may not deliver the last write without keepalive. Do not finish the teardown: the player may return. */
  const page = globalThis.document as Document | undefined;
  function hidden(): void {
    if (page!.visibilityState !== 'hidden' || !sim || (!dirty && sim.w.tick === lastTick)) return;
    job = null;
    try { void send(whole()); } catch (e) { console.error(e); done('io'); }
  }
  page?.addEventListener('visibilitychange', hidden);

  const writer: Writer = {
    state,
    onState(on) { watchers.push(on); },
    hear(e) {
      const u = urgency(e);
      if (u > want) want = u;
      if (u) dirty = true;
    },
    touch() { if (want < 1) want = 1; dirty = true; },
    use(s) {
      s.w.profile.createdAt ||= Date.now();
      if (s !== sim) job = null;
      sim = s; want = 2; dirty = true;
    },
    frame(t) {
      now = t;
      if (!sim || flying) return;
      // NaN in the world: the last save is intact, report the failure and retry later.
      try {
        if (!job) {
          if (state.failed && now - failedAt < RETRY) return;
          const age = now - wroteAt, changed = dirty || sim.w.tick !== lastTick;
          if (want === 2 || (want === 1 && age >= GAP) || (changed && (age >= EVERY || state.failed))) job = work();
        }
        if (job?.next().done) job = null;
      } catch (e) { job = null; console.error(e); done('io'); }
    },
    async flush() {
      job = null;
      if (!sim) return true;
      let timer: ReturnType<typeof setTimeout> | undefined;
      try {
        sim.command({ type: 'scrapCommit' });
        // Do not wait for the previous write: it may be stuck, and the number decides order.
        return await Promise.race([send(whole()), new Promise<boolean>((no) => { timer = setTimeout(() => no(false), QUIT); })]);
      } catch (e) { console.error(e); return done('io'); } finally { clearTimeout(timer); }
    },
    last() {
      if (!sim) return;
      try {
        sim.command({ type: 'scrapCommit' });
        const text = whole(true);
        if (text.length >= LAST_CHARS) console.info(`The last save is large: ${text.length} characters`);
        left(key, seq);
        void host.save(key, text, true).catch(() => {});
      } catch (e) { console.error(e); }
    },
    async close() {
      page?.removeEventListener('visibilitychange', hidden);
      sim = null; job = null;
      while (flying) await flying;
      free();
    },
  };
  return writer;
}
