// Передача места между окнами одного браузера.

const LOCK_WAIT = 2000;
export interface Lock { free: () => void; /** Место только что держало другое окно. */ waited: boolean }

/** Одно место, одно окно: иначе вкладки затирали бы прогресс друг друга. null — занято. Нет Web Locks (оболочка Mac) — окно и так одно. */
export async function lock(key: string): Promise<Lock | null> {
  const alone: Lock = { free: () => {}, waited: false };
  const locks = (globalThis.navigator as Navigator | undefined)?.locks;
  if (!locks) return alone;
  const ask = (o: LockOptions, waited: boolean): Promise<Lock | null> => new Promise<Lock | null>((done, no) => {
    locks.request(`fonar-${key}`, o, (got) => (got ? new Promise<void>((free) => done({ free, waited })) : done(null))).catch(no);
  }).catch((e: unknown) => {
    // Браузер запретил хранилище сайта, а с ним и замки: играть можно, защиты от второй вкладки нет.
    if ((e as Error).name === 'SecurityError') return alone;
    return null;
  });
  // Перезагрузка отпускает место не сразу: ждём прошлую страницу.
  return (await ask({ ifAvailable: true }, false)) ?? ask({ signal: AbortSignal.timeout(LOCK_WAIT) }, true);
}

/*
 * Место освобождается раньше, чем последняя запись с keepalive доходит до диска. Поэтому уходящее окно оставляет
 * номер этой записи в localStorage, а следующее ждёт, пока он не появится на диске.
 */
const mark = (key: string): string => `fonar-last-${key}`;
export function left(key: string, seq: number): void { try { localStorage.setItem(mark(key), String(seq)); } catch { /* нет хранилища: остаётся пауза в settled */ } }
function expected(key: string): number { try { const n = Number(localStorage.getItem(mark(key))); return Number.isSafeInteger(n) && n > 0 ? n : 0; } catch { return 0; } }
function forget(key: string): void { try { localStorage.removeItem(mark(key)); } catch { /* нечего забывать */ } }

const CALM = 300, STEP = 50, LONGEST = 3000;

/** Прочитать место, когда прошлое окно дописало. Второе число: номер, после которого можно писать новое. */
export async function settled<T>(key: string, waited: boolean, read: () => Promise<T>, seqOf: (t: T) => number): Promise<[T, number]> {
  const start = performance.now();
  let found = await read(), calm = start;
  for (;;) {
    const now = performance.now(), done = seqOf(found) >= expected(key) && (!waited || now - calm >= CALM);
    // Запись так и не дошла: дальше ждать нечего.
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
