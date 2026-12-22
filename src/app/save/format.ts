import type { Difficulty, RunKind } from '../../core/types.ts';
import { hashText } from '../../core/rng.ts';

/**
 * Файл: `fonar <версия> <сумма>`, строка заголовка (Head), строка с миром.
 * Первая строка и сумма одинаковы во всех версиях: по ним старая игра узнаёт файл новой и не трогает его.
 * Версия 1: голый мир без заголовка и суммы, так писал первый каркас.
 */
export const FORMAT = 2;

/** Сводка места: экран сохранений рисуется без разбора мира. Картинку выбирают по level и beacons. */
export interface Card {
  kind: RunKind; level: string; difficulty: Difficulty;
  heroLevel: number; seconds: number; createdAt: number;
  beacons: Record<Difficulty, number>;
}
export interface Head {
  /** Номер записи: растёт всегда, самая свежая копия та, где он больше. */
  seq: number;
  /** Часы компьютера, мс. */
  time: number;
  packed: boolean;
  /** Версия мира (SAVE_VERSION). Нет у первых файлов и у настроек. */
  world?: number;
  card: Card | null;
}
export type File =
  | { state: 'ok'; version: number; head: Head; body: string }
  | { state: 'future'; seq: number }
  | { state: 'broken' };

const sum = (version: number, rest: string): string => hashText(rest, hashText(String(version))).toString(16).padStart(8, '0');

export function seal(head: Head, body: string, version = FORMAT): string {
  const rest = `${JSON.stringify(head)}\n${head.packed ? pack(body) : body}`;
  return `fonar ${version} ${sum(version, rest)}\n${rest}`;
}

export function unseal(text: string): File {
  try {
    const first = /^fonar (\d+) ([0-9a-f]{8})\n/.exec(text);
    if (!first) {
      const old = JSON.parse(text) as { v?: number; w?: { profile?: object } };
      if (old.v !== 1 || !old.w?.profile) return { state: 'broken' };
      return { state: 'ok', version: 1, head: { seq: 0, time: 0, packed: false, card: null }, body: text };
    }
    const version = Number(first[1]), rest = text.slice(first[0].length);
    if (sum(version, rest) !== first[2]) return { state: 'broken' };
    const cut = rest.indexOf('\n');
    if (version > FORMAT) return { state: 'future', seq: futureSeq(rest.slice(0, cut)) };
    const head = JSON.parse(rest.slice(0, cut)) as Head, body = rest.slice(cut + 1);
    return { state: 'ok', version, head, body: head.packed ? unpack(body) : body };
  } catch { return { state: 'broken' }; }
}

function futureSeq(head: string): number {
  try { return Number((JSON.parse(head) as Head).seq) || Infinity; } catch { return Infinity; }
}

// ───────────── Сжатие

/*
 * Последняя запись при закрытии страницы идёт с keepalive, а браузер пускает так не больше 64 КБ.
 * Своё, а не CompressionStream: тот асинхронный и не успевает.
 * Каждый бит предсказывается по 1, 3 и 6 прошлым байтам и пишется арифметическим кодом. Считает десятки мс, в бою не зовётся.
 */
const ORDERS = [1, 3, 6], BITS = 18, SIZE = 1 << BITS;

/** Предсказатель одинаков у писателя и читателя: только + × ÷, поэтому и в разных браузерах считает одно и то же. */
function model() {
  const chance = ORDERS.map(() => new Uint16Array(SIZE).fill(32768)), seen = ORDERS.map(() => new Uint8Array(SIZE));
  const past = new Uint8Array(8), base = ORDERS.map(() => 0), at = ORDERS.map(() => 0);
  let node = 1;
  return {
    /** Вероятность единицы, 1…4095 из 4096. */
    guess(): number {
      let sum = 0, all = 0;
      for (let k = 0; k < ORDERS.length; k++) {
        const i = (at[k] = Math.imul(base[k] + node, 0x9e3779b1) >>> (32 - BITS)), n = seen[k][i], p = chance[k][i];
        // Верим тому, кто видел больше, уверен сильнее и помнит дальше.
        const sure = Math.abs(p - 32768) / 32768, w = n ? (0.02 + sure * sure * sure) * n * (k * k + 1) : 0.0001;
        sum += p * w; all += w;
      }
      return Math.min(4095, Math.max(1, Math.floor(sum / all / 16)));
    },
    learn(bit: number): void {
      for (let k = 0; k < ORDERS.length; k++) {
        const i = at[k], n = seen[k][i], p = chance[k][i];
        chance[k][i] = Math.floor(p + ((bit ? 65535 : 0) - p) / (n + 1.5));
        if (n < 30) seen[k][i]++;
      }
      node = node * 2 + bit;
      if (node < 256) return;
      past.copyWithin(1, 0); past[0] = node; node = 1;
      for (let k = 0; k < ORDERS.length; k++) {
        let h = k + 1;
        for (let j = 0; j < ORDERS[k]; j++) h = Math.imul(h ^ past[j], 0x01000193) + 0x3d4d51cb;
        base[k] = h << 8;
      }
    },
  };
}

/** Знак несёт 15 бит, занимает 3 байта UTF-8 и не попадает на суррогаты. */
export function pack(text: string): string {
  const bytes = new TextEncoder().encode(text), m = model(), codes: number[] = [];
  let lo = 0, hi = 0xffffffff, acc = 0, bits = 0;
  const put = (byte: number): void => {
    acc = (acc << 8) | byte;
    bits += 8;
    if (bits >= 15) { bits -= 15; codes.push((acc >>> bits) + 32); acc &= (1 << bits) - 1; }
  };
  for (const b of bytes) for (let i = 7; i >= 0; i--) {
    const bit = (b >> i) & 1, mid = lo + Math.floor((hi - lo) / 4096) * m.guess();
    if (bit) hi = mid; else lo = mid + 1;
    m.learn(bit);
    while (((lo ^ hi) >>> 24) === 0) { put(hi >>> 24); lo = (lo << 8) >>> 0; hi = ((hi << 8) | 255) >>> 0; }
  }
  for (const s of [24, 16, 8, 0, 0, 0]) put((lo >>> s) & 255);
  let out = `${bytes.length} `;
  for (const c of codes) out += String.fromCharCode(c);
  return out;
}

export function unpack(text: string): string {
  let i = text.indexOf(' ') + 1, lo = 0, hi = 0xffffffff, at = 0, acc = 0, bits = 0;
  const bytes = new Uint8Array(Number(text.slice(0, i))), m = model();
  const take = (): number => {
    if (bits < 8) { acc = (acc << 15) | (i < text.length ? text.charCodeAt(i++) - 32 : 0); bits += 15; }
    bits -= 8;
    const byte = acc >>> bits;
    acc &= (1 << bits) - 1;
    return byte;
  };
  for (let k = 0; k < 4; k++) at = ((at << 8) | take()) >>> 0;
  for (let n = 0; n < bytes.length; n++) {
    let b = 0;
    for (let k = 0; k < 8; k++) {
      const mid = lo + Math.floor((hi - lo) / 4096) * m.guess(), bit = at <= mid ? 1 : 0;
      if (bit) hi = mid; else lo = mid + 1;
      m.learn(bit);
      b = b * 2 + bit;
      while (((lo ^ hi) >>> 24) === 0) { lo = (lo << 8) >>> 0; hi = ((hi << 8) | 255) >>> 0; at = ((at << 8) | take()) >>> 0; }
    }
    bytes[n] = b;
  }
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
}
