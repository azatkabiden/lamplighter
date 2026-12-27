// Reads a saved file and its copies. Apart from the slots, because the settings are read before the game modules load.
import { SAVE_VERSION } from '../../core/version.ts';
import { toHostError } from '../host.ts';
import type { Host, HostCode } from '../host.ts';
import { unseal } from './format.ts';
import type { Head } from './format.ts';

export const COPIES = 3;

/** A file with a correct sum. text: as it lies on the disk. */
export interface Whole { head: Head; body: string; text: string }

export type Found =
  | { state: 'empty' }
  /** recovered: a newer file was broken or lost, an earlier copy was taken. */
  | { state: 'ok'; head: Head; body: string; text: string; recovered: boolean; /** Whole copies older than this one, newest first. */ older: Whole[] }
  /** future: written by a newer game, do not touch. broken: no whole copies. */
  | { state: 'future' } | { state: 'broken' }
  /** The disk does not read. copy: a whole copy the player may choose to take, knowing that the newer file may be fine. */
  | { state: 'error'; code: HostCode; copy: Whole & { older: Whole[] } | null };

/** The world version is also at the start of the body: the first files lack it in the header. */
const worldOf = (head: Head, body: string): number => head.world ?? Number(/^\{"v":(\d+),"map":/.exec(body)?.[1] ?? 0);
export const seqOf = (f: Found): number => (f.state === 'ok' ? f.head.seq : f.state === 'future' ? Infinity : 0);

/** The newest whole copy. */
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
  // The newest file does not read now but may be fine: we do not slip in an old copy silently.
  if (error && (!f || texts[0] === null)) return { state: 'error', code: error, copy: f?.state === 'ok' ? { head: f.head, body: f.body, text: texts[best]!, older } : null };
  if (f?.state === 'ok') return { state: 'ok', head: f.head, body: f.body, text: texts[best]!, recovered: best > 0 && files[0]?.state !== 'ok', older };
  return { state: texts.some((t) => t !== null) ? 'broken' : 'empty' };
}
