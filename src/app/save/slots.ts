import type { SimOptions } from '../../sim/sim.ts';
import { toHostError } from '../host.ts';
import type { Host, HostCode } from '../host.ts';
import { makeWriter } from './autosave.ts';
import type { Writer } from './autosave.ts';
import { unseal } from './format.ts';
import type { Card, Head } from './format.ts';
import { makeSend } from './send.ts';
import { cardOf, resume } from './world.ts';
import type { Body, Loaded } from './world.ts';

export type SlotNumber = 1 | 2 | 3;
export const SLOTS: readonly SlotNumber[] = [1, 2, 3];
const COPIES = 3;

export type Found =
  | { state: 'empty' }
  /** recovered: файл новее был испорчен или пропал, взята прежняя копия. */
  | { state: 'ok'; head: Head; body: string; recovered: boolean }
  /** future: записано более новой игрой, не трогать. broken: целых копий нет. error: диск не читается. */
  | { state: 'future' } | { state: 'broken' } | { state: 'error'; code: HostCode };

/** Самая свежая целая копия. */
export async function find(host: Host, key: string): Promise<Found> {
  let error: HostCode | null = null;
  const texts = await Promise.all(Array.from({ length: COPIES + 1 }, (_, n) => host.load(key, n).catch((e: unknown) => { error ??= toHostError(e).code; return null; })));
  const files = texts.map((t) => (t === null ? null : unseal(t)));
  let best = -1, seq = -1;
  files.forEach((f, n) => {
    const at = !f || f.state === 'broken' ? -1 : f.state === 'ok' ? f.head.seq : f.seq;
    if (at > seq) { best = n; seq = at; }
  });
  const f = files[best];
  if (f?.state === 'future') return { state: 'future' };
  // Самый свежий файл нечитаем сейчас, но, может быть, цел: старую копию молча не подсовываем.
  if (error && (!f || texts[0] === null)) return { state: 'error', code: error };
  if (f?.state === 'ok') return { state: 'ok', head: f.head, body: f.body, recovered: best > 0 && files[0]?.state !== 'ok' };
  return { state: texts.some((t) => t !== null) ? 'broken' : 'empty' };
}

export type SlotInfo =
  | { slot: SlotNumber; state: 'ok'; card: Card; savedAt: number; recovered: boolean }
  | { slot: SlotNumber; state: 'empty' | 'broken' | 'future' | 'error' };

export type Opening =
  | { state: 'ok'; loaded: Loaded; recovered: boolean; writer: Writer }
  /** busy: место открыто в другом окне. */
  | { state: 'busy' | 'empty' | 'broken' | 'future' | 'error' };

export interface Saves {
  /** Для экрана сохранений. */
  list(): Promise<SlotInfo[]>;
  /** Продолжить. Место занято этим окном, пока не позвать writer.close(). */
  open(slot: SlotNumber, o?: SimOptions): Promise<Opening>;
  /** Новая игра. Место должно быть пустым: занятое сначала удаляют. Писать начинает writer.use(sim). */
  create(slot: SlotNumber): Promise<{ state: 'ok'; writer: Writer } | { state: 'busy' | 'taken' | 'error' }>;
  /** false: место открыто в другом окне. */
  remove(slot: SlotNumber): Promise<boolean>;
}

const keyOf = (slot: SlotNumber): string => `slot${slot}`;
/** Столько ждём прошлую страницу: перезагрузка отпускает место не сразу. */
const LOCK_WAIT = 2000;

/** Одно место, одно окно: иначе вкладки затирали бы прогресс друг друга. null — занято. Нет Web Locks (оболочка Mac) — окно и так одно. */
async function lock(key: string): Promise<(() => void) | null> {
  const locks = (globalThis.navigator as Navigator | undefined)?.locks;
  if (!locks) return () => {};
  return new Promise((done) => {
    locks.request(`fonar-${key}`, { signal: AbortSignal.timeout(LOCK_WAIT) }, () => new Promise<void>((free) => done(free))).catch(() => done(null));
  });
}

export function makeSaves(host: Host): Saves {
  const send = makeSend(host);
  return {
    list: () => Promise.all(SLOTS.map(async (slot): Promise<SlotInfo> => {
      const f = await find(host, keyOf(slot));
      if (f.state !== 'ok') return { slot, state: f.state };
      try { return { slot, state: 'ok', card: f.head.card ?? cardOf((JSON.parse(f.body) as Body).w), savedAt: f.head.time, recovered: f.recovered }; } catch { return { slot, state: 'broken' }; }
    })),

    async open(slot, o) {
      const free = await lock(keyOf(slot));
      if (!free) return { state: 'busy' };
      const f = await find(host, keyOf(slot));
      if (f.state !== 'ok') { free(); return { state: f.state }; }
      const writer = makeWriter(host, keyOf(slot), f.head, free, send);
      try {
        return { state: 'ok', loaded: resume(JSON.parse(f.body) as Body, { ...o, listeners: [writer.hear, ...(o?.listeners ?? [])] }), recovered: f.recovered, writer };
      } catch { free(); return { state: 'broken' }; }
    },

    async create(slot) {
      const free = await lock(keyOf(slot));
      if (!free) return { state: 'busy' };
      const f = await find(host, keyOf(slot));
      if (f.state !== 'empty') { free(); return { state: f.state === 'error' ? 'error' : 'taken' }; }
      return { state: 'ok', writer: makeWriter(host, keyOf(slot), null, free, send) };
    },

    async remove(slot) {
      const free = await lock(keyOf(slot));
      if (!free) return false;
      try { await host.remove(keyOf(slot)); } finally { free(); }
      return true;
    },
  };
}
