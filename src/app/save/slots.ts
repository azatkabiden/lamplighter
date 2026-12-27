import type { GameEvent } from '../../core/events.ts';
import type { SimOptions } from '../../sim/sim.ts';
import type { Host, HostCode } from '../host.ts';
import { makeWriter } from './autosave.ts';
import type { Writer } from './autosave.ts';
import { toHostError } from '../host.ts';
import { COPIES, find, seqOf } from './find.ts';
import type { Found, Whole } from './find.ts';
import type { Card, Head } from './format.ts';
import { lock, settled } from './handover.ts';
import { makeSend } from './send.ts';
import { cardOf, resume } from './world.ts';
import type { Body, Loaded } from './world.ts';

export { find };

export type SlotNumber = 1 | 2 | 3;
export const SLOTS: readonly SlotNumber[] = [1, 2, 3];
export type SlotInfo =
  | { slot: SlotNumber; state: 'ok'; card: Card; savedAt: number; recovered: boolean }
  /** copy: may offer "Take copy", open(slot, o, true). null: no intact copy. */
  | { slot: SlotNumber; state: 'error'; code: HostCode; copy: { card: Card; savedAt: number } | null }
  | { slot: SlotNumber; state: 'empty' | 'broken' | 'future' };

export type Opening =
  /** copy: the fresh file did not open, the game runs from a copy, this must be said. lost: seconds of play missing in it, null: unknown. */
  | { state: 'ok'; loaded: Loaded; recovered: boolean; copy: { savedAt: number; lost: number | null } | null; writer: Writer }
  /** busy: the slot is open in another window. */
  | { state: 'busy' | 'empty' | 'broken' | 'future' | 'error' };

export interface Saves {
  /** For the saves screen. */
  list(): Promise<SlotInfo[]>;
  /** Continue. The slot is held by this window until writer.close() is called. fromCopy: the player chose a copy instead of an unreadable file. */
  open(slot: SlotNumber, o?: SimOptions, fromCopy?: boolean): Promise<Opening>;
  /** New game. The slot must be empty: a taken one is deleted first. writer.use(sim) starts writing. */
  create(slot: SlotNumber): Promise<{ state: 'ok'; writer: Writer } | { state: 'busy' | 'taken' | 'error' }>;
  remove(slot: SlotNumber): Promise<{ state: 'ok' | 'busy' } | { state: 'error'; code: HostCode }>;
}

const keyOf = (slot: SlotNumber): string => `slot${slot}`;
/** A file with a valid checksum the world did not rise from goes here: the game writes on and would push it out. */
const badOf = (slot: SlotNumber): string => `${keyOf(slot)}-bad`;
/** An unreadable file might be newer than the copy and be read one day: new numbers are surely larger than it. */
const SKIP = 1_000_000;

const summary = (head: Head, body: string): { card: Card; savedAt: number } => ({ card: head.card ?? cardOf((JSON.parse(body) as Body).w), savedAt: head.time });
/** How much play the copy lacks. Known only when both files have a card. */
function lostIn(fresh: Whole | undefined, copy: Whole): number | null {
  const a = fresh?.head.card?.seconds, b = copy.head.card?.seconds;
  return typeof a === 'number' && typeof b === 'number' && a >= b ? a - b : null;
}

export function makeSaves(host: Host): Saves {
  const send = makeSend(host);
  /** Numbers of deleted games: their late write must not turn out fresher than the new one. */
  const gone = new Map<SlotNumber, number>();
  /** Take the slot and read it after the previous window. null — taken. */
  async function take(slot: SlotNumber): Promise<{ free: () => void; f: Found; seq: number } | null> {
    const key = keyOf(slot), held = await lock(key);
    if (!held) return null;
    const [f, seq] = await settled(key, held.waited, () => find(host, key), seqOf);
    return { free: held.free, f, seq };
  }
  /** Set bad files aside, freshest on top. An already set aside one is not written twice. */
  async function keep(slot: SlotNumber, unfit: Whole[]): Promise<void> {
    const key = badOf(slot), there = unfit.length ? await Promise.all(Array.from({ length: COPIES + 1 }, (_, n) => host.load(key, n).catch(() => null))) : [];
    for (const it of [...unfit].reverse()) if (!there.includes(it.text)) await host.save(key, it.text);
  }
  return {
    list: () => Promise.all(SLOTS.map(async (slot): Promise<SlotInfo> => {
      const f = await find(host, keyOf(slot));
      try {
        if (f.state === 'error') return { slot, state: 'error', code: f.code, copy: f.copy && summary(f.copy.head, f.copy.body) };
        if (f.state === 'ok') {
          // The card does not add up: the world will do the same, show the copy the game will run from.
          for (const [n, it] of [f, ...f.older].entries()) try { return { slot, state: 'ok', ...summary(it.head, it.body), recovered: f.recovered || n > 0 }; } catch { /* next */ }
          return { slot, state: 'broken' };
        }
        return { slot, state: f.state };
      } catch { return { slot, state: 'broken' }; }
    })),

    async open(slot, o, fromCopy = false) {
      const got = await take(slot);
      if (!got) return { state: 'busy' };
      const { f, free } = got, copy = f.state === 'error' && fromCopy ? f.copy : null, use = f.state === 'ok' ? f : copy;
      if (!use) { free(); return { state: f.state as Exclude<Found['state'], 'ok'> }; }
      const unfit: Whole[] = [];
      let writer: Writer | null = null;
      // The world needs a listener before it is clear the world is valid and may be written.
      const hear = (e: GameEvent): void => writer?.hear(e);
      for (const it of [use, ...use.older]) {
        let loaded: Loaded;
        try { loaded = resume(JSON.parse(it.body) as Body, { ...o, listeners: [hear, ...(o?.listeners ?? [])] }); } catch (e) {
          if ((e as Error).message === 'future') { free(); return { state: 'future' }; }
          unfit.push(it);
          continue;
        }
        // Could not set aside: playing on is not allowed, the next writes would push out the only file with that time.
        try { await keep(slot, unfit); } catch { free(); return { state: 'error' }; }
        const recovered = !!copy || unfit.length > 0 || (f.state === 'ok' && f.recovered);
        writer = makeWriter(host, keyOf(slot), { ...it.head, seq: Math.max(got.seq, it.head.seq) + (copy ? SKIP : 0) }, free, send);
        return { state: 'ok', loaded, recovered, copy: recovered ? { savedAt: it.head.time, lost: !copy && f.state === 'ok' && !f.recovered ? lostIn(unfit[0], it) : null } : null, writer };
      }
      free();
      return { state: 'broken' };
    },

    async create(slot) {
      const got = await take(slot);
      if (!got) return { state: 'busy' };
      const { f, free } = got;
      if (f.state !== 'empty') { free(); return { state: f.state === 'error' ? 'error' : 'taken' }; }
      return { state: 'ok', writer: makeWriter(host, keyOf(slot), { seq: Math.max(got.seq, gone.get(slot) ?? 0), time: 0, packed: false, card: null }, free, send) };
    },

    async remove(slot) {
      // Wait for the previous window's last write: otherwise it would bring back a deleted game.
      const got = await take(slot);
      if (!got) return { state: 'busy' };
      // Set aside file first: if it was not erased, the save itself is still there.
      try { await host.remove(badOf(slot)); await host.remove(keyOf(slot)); if (Number.isFinite(got.seq)) gone.set(slot, got.seq); return { state: 'ok' }; } catch (e) { return { state: 'error', code: toHostError(e).code }; } finally { got.free(); }
    },
  };
}
