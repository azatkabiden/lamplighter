import type { GameEvent } from '../../core/events.ts';
import { SAVE_VERSION } from '../../sim/sim.ts';
import type { SimOptions } from '../../sim/sim.ts';
import { toHostError } from '../host.ts';
import type { Host, HostCode } from '../host.ts';
import { makeWriter } from './autosave.ts';
import type { Writer } from './autosave.ts';
import { unseal } from './format.ts';
import type { Card, Head } from './format.ts';
import { lock, settled } from './handover.ts';
import { makeSend } from './send.ts';
import { cardOf, resume } from './world.ts';
import type { Body, Loaded } from './world.ts';

export type SlotNumber = 1 | 2 | 3;
export const SLOTS: readonly SlotNumber[] = [1, 2, 3];
const COPIES = 3;

/** Файл с верной суммой. text: как он лежит на диске. */
export interface Whole { head: Head; body: string; text: string }

export type Found =
  | { state: 'empty' }
  /** recovered: файл новее был испорчен или пропал, взята прежняя копия. */
  | { state: 'ok'; head: Head; body: string; text: string; recovered: boolean; /** Целые копии старше этой, от новой к старой. */ older: Whole[] }
  /** future: записано более новой игрой, не трогать. broken: целых копий нет. */
  | { state: 'future' } | { state: 'broken' }
  /** Диск не читается. copy: целая копия, которую игрок может взять сам, зная, что новый файл, возможно, цел. */
  | { state: 'error'; code: HostCode; copy: Whole & { older: Whole[] } | null };

/** Версия мира есть и в начале тела: у первых файлов её нет в заголовке. */
const worldOf = (head: Head, body: string): number => head.world ?? Number(/^\{"v":(\d+),"map":/.exec(body)?.[1] ?? 0);
const seqOf = (f: Found): number => (f.state === 'ok' ? f.head.seq : f.state === 'future' ? Infinity : 0);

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
  if (f?.state === 'future' || (f?.state === 'ok' && worldOf(f.head, f.body) > SAVE_VERSION)) return { state: 'future' };
  const whole = files.flatMap((it, n): Whole[] => (it?.state === 'ok' && n !== best && texts[n] !== texts[best] && worldOf(it.head, it.body) <= SAVE_VERSION ? [{ head: it.head, body: it.body, text: texts[n]! }] : []));
  const older = whole.filter((it, n) => whole.findIndex((x) => x.text === it.text) === n).sort((a, b) => b.head.seq - a.head.seq);
  // Самый свежий файл нечитаем сейчас, но, может быть, цел: старую копию молча не подсовываем.
  if (error && (!f || texts[0] === null)) return { state: 'error', code: error, copy: f?.state === 'ok' ? { head: f.head, body: f.body, text: texts[best]!, older } : null };
  if (f?.state === 'ok') return { state: 'ok', head: f.head, body: f.body, text: texts[best]!, recovered: best > 0 && files[0]?.state !== 'ok', older };
  return { state: texts.some((t) => t !== null) ? 'broken' : 'empty' };
}

export type SlotInfo =
  | { slot: SlotNumber; state: 'ok'; card: Card; savedAt: number; recovered: boolean }
  /** copy: можно предложить «Взять копию», open(slot, o, true). null: целой копии нет. */
  | { slot: SlotNumber; state: 'error'; code: HostCode; copy: { card: Card; savedAt: number } | null }
  | { slot: SlotNumber; state: 'empty' | 'broken' | 'future' };

export type Opening =
  /** copy: свежий файл не открылся, игра идёт с копии, об этом надо сказать. lost: секунд игры, которых в ней нет, null: неизвестно. */
  | { state: 'ok'; loaded: Loaded; recovered: boolean; copy: { savedAt: number; lost: number | null } | null; writer: Writer }
  /** busy: место открыто в другом окне. */
  | { state: 'busy' | 'empty' | 'broken' | 'future' | 'error' };

export interface Saves {
  /** Для экрана сохранений. */
  list(): Promise<SlotInfo[]>;
  /** Продолжить. Место занято этим окном, пока не позвать writer.close(). fromCopy: игрок сам выбрал копию вместо нечитаемого файла. */
  open(slot: SlotNumber, o?: SimOptions, fromCopy?: boolean): Promise<Opening>;
  /** Новая игра. Место должно быть пустым: занятое сначала удаляют. Писать начинает writer.use(sim). */
  create(slot: SlotNumber): Promise<{ state: 'ok'; writer: Writer } | { state: 'busy' | 'taken' | 'error' }>;
  remove(slot: SlotNumber): Promise<{ state: 'ok' | 'busy' } | { state: 'error'; code: HostCode }>;
}

const keyOf = (slot: SlotNumber): string => `slot${slot}`;
/** Сюда уходит файл с верной суммой, из которого мир не поднялся: игра пишет дальше и вытеснила бы его. */
const badOf = (slot: SlotNumber): string => `${keyOf(slot)}-bad`;
/** Нечитаемый файл мог быть новее копии и однажды прочитаться: новые номера заведомо больше его. */
const SKIP = 1_000_000;

const summary = (head: Head, body: string): { card: Card; savedAt: number } => ({ card: head.card ?? cardOf((JSON.parse(body) as Body).w), savedAt: head.time });
/** Сколько игры в копии нет. Известно, только когда у обоих файлов есть карточка. */
function lostIn(fresh: Whole | undefined, copy: Whole): number | null {
  const a = fresh?.head.card?.seconds, b = copy.head.card?.seconds;
  return typeof a === 'number' && typeof b === 'number' && a >= b ? a - b : null;
}

export function makeSaves(host: Host): Saves {
  const send = makeSend(host);
  /** Номера удалённых игр: их опоздавшая запись не должна оказаться свежее новой. */
  const gone = new Map<SlotNumber, number>();
  /** Занять место и прочитать его после прошлого окна. null — занято. */
  async function take(slot: SlotNumber): Promise<{ free: () => void; f: Found; seq: number } | null> {
    const key = keyOf(slot), held = await lock(key);
    if (!held) return null;
    const [f, seq] = await settled(key, held.waited, () => find(host, key), seqOf);
    return { free: held.free, f, seq };
  }
  /** Отложить негодные файлы рядом, свежий сверху. Уже отложенный второй раз не пишем. */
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
          // Карточка не складывается: то же сделает и мир, показываем копию, с которой пойдёт игра.
          for (const [n, it] of [f, ...f.older].entries()) try { return { slot, state: 'ok', ...summary(it.head, it.body), recovered: f.recovered || n > 0 }; } catch { /* следующая */ }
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
      // Слушатель нужен миру раньше, чем ясно, что мир годен и его можно писать.
      const hear = (e: GameEvent): void => writer?.hear(e);
      for (const it of [use, ...use.older]) {
        let loaded: Loaded;
        try { loaded = resume(JSON.parse(it.body) as Body, { ...o, listeners: [hear, ...(o?.listeners ?? [])] }); } catch (e) {
          if ((e as Error).message === 'future') { free(); return { state: 'future' }; }
          unfit.push(it);
          continue;
        }
        // Не отложили: играть дальше нельзя, следующие записи вытеснили бы единственный файл с этим временем.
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
      // Дождаться последней записи прошлого окна: иначе она вернула бы удалённую игру.
      const got = await take(slot);
      if (!got) return { state: 'busy' };
      // Отложенный файл первым: не стёрся он, значит, и само сохранение на месте.
      try { await host.remove(badOf(slot)); await host.remove(keyOf(slot)); if (Number.isFinite(got.seq)) gone.set(slot, got.seq); return { state: 'ok' }; } catch (e) { return { state: 'error', code: toHostError(e).code }; } finally { got.free(); }
    },
  };
}
