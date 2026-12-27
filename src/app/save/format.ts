import type { Difficulty, RunKind } from '../../core/types.ts';
import { hashText } from '../../core/rng.ts';

/**
 * File: `fonar <version> <checksum>`, a header line (Head), a line with the world.
 * The first line and checksum are the same in all versions: an old game recognizes a newer file by them and leaves it alone.
 * Version 1: a bare world without header or checksum, as the first skeleton wrote it.
 */
export const FORMAT = 2;

/** Slot summary: the saves screen is drawn without parsing the world. The picture is chosen by level and beacons. */
export interface Card {
  kind: RunKind; level: string; difficulty: Difficulty;
  heroLevel: number; seconds: number; createdAt: number;
  beacons: Record<Difficulty, number>;
}
export interface Head {
  /** Write number: always grows, the freshest copy is the one with the larger. */
  seq: number;
  /** Computer clock, ms. */
  time: number;
  packed: boolean;
  /** World version (SAVE_VERSION). Absent in the first files and in settings. */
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

// ───────────── Compression

/*
 * The last write on page close goes with keepalive, and the browser allows no more than 64 KB that way.
 * Own, not CompressionStream: that one is async and too slow.
 * Each bit is predicted from 1, 3 and 6 past bytes and written by arithmetic coding. Takes tens of ms, not called in combat.
 */
const ORDERS = [1, 3, 6], BITS = 18, SIZE = 1 << BITS;

/** The predictor is the same for writer and reader: only + × ÷, so it computes the same in different browsers too. */
function model() {
  const chance = ORDERS.map(() => new Uint16Array(SIZE).fill(32768)), seen = ORDERS.map(() => new Uint8Array(SIZE));
  const past = new Uint8Array(8), base = ORDERS.map(() => 0), at = ORDERS.map(() => 0);
  let node = 1;
  return {
    /** Probability of a one, 1…4095 of 4096. */
    guess(): number {
      let sum = 0, all = 0;
      for (let k = 0; k < ORDERS.length; k++) {
        const i = (at[k] = Math.imul(base[k] + node, 0x9e3779b1) >>> (32 - BITS)), n = seen[k][i], p = chance[k][i];
        // Trust the one that saw more, is more sure and remembers further.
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

/** A character carries 15 bits, takes 3 UTF-8 bytes and does not land on surrogates. */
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
