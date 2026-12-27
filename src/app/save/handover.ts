// Slot handover between windows of one browser.

const LOCK_WAIT = 2000;
export interface Lock { free: () => void; /** Another window held the slot just now. */ waited: boolean }

/** One slot, one window: otherwise tabs would overwrite each other's progress. null — taken. No Web Locks (Mac shell) — there is only one window anyway. */
export async function lock(key: string): Promise<Lock | null> {
  const alone: Lock = { free: () => {}, waited: false };
  const locks = (globalThis.navigator as Navigator | undefined)?.locks;
  if (!locks) return alone;
  const ask = (o: LockOptions, waited: boolean): Promise<Lock | null> => new Promise<Lock | null>((done, no) => {
    locks.request(`fonar-${key}`, o, (got) => (got ? new Promise<void>((free) => done({ free, waited })) : done(null))).catch(no);
  }).catch((e: unknown) => {
    // The browser forbade site storage, and locks with it: you can play, there is no protection from a second tab.
    if ((e as Error).name === 'SecurityError') return alone;
    return null;
  });
  // A reload does not release the slot at once: wait for the previous page.
  return (await ask({ ifAvailable: true }, false)) ?? ask({ signal: AbortSignal.timeout(LOCK_WAIT) }, true);
}

/*
 * The slot is freed before the last keepalive write reaches the disk. So the leaving window leaves
 * that write's number in localStorage, and the next one waits until it appears on disk.
 */
const mark = (key: string): string => `fonar-last-${key}`;
export function left(key: string, seq: number): void { try { localStorage.setItem(mark(key), String(seq)); } catch { /* no storage: the pause in settled remains */ } }
function expected(key: string): number { try { const n = Number(localStorage.getItem(mark(key))); return Number.isSafeInteger(n) && n > 0 ? n : 0; } catch { return 0; } }
function forget(key: string): void { try { localStorage.removeItem(mark(key)); } catch { /* nothing to forget */ } }

const CALM = 300, STEP = 50, LONGEST = 3000;

/** Read the slot once the previous window finished writing. Second number: the one after which a new write is allowed. */
export async function settled<T>(key: string, waited: boolean, read: () => Promise<T>, seqOf: (t: T) => number): Promise<[T, number]> {
  const start = performance.now();
  let found = await read(), calm = start;
  for (;;) {
    const now = performance.now(), done = seqOf(found) >= expected(key) && (!waited || now - calm >= CALM);
    // The write never arrived: nothing more to wait for.
    if (done || now - start > LONGEST) break;
    await new Promise((r) => setTimeout(r, STEP));
    const next = await read();
    if (seqOf(next) !== seqOf(found)) calm = performance.now();
    found = next;
  }
  const seq = Math.max(expected(key), seqOf(found), 0);
  forget(key);
  return [found, seq];
}
