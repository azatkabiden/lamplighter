/** Договор: docs/CONTRACTS.md, раздел «Host». */
export type HostCode = 'badkey' | 'toobig' | 'nospace' | 'io' | 'badop';
export interface Backup { n: number; time: number; size: number }
export interface HostInfo { kind: 'mac' | 'desktop' | 'serve' | 'memory'; version: 1; os: string; savesDir: string; recovered: boolean; bot: string | null }
export type HostEvent = { type: 'before-quit' } | { type: 'blur' } | { type: 'focus' } | { type: 'fullscreen'; on: boolean } | { type: 'hidden'; on: boolean };

export interface Host {
  info(): Promise<HostInfo>;
  /** null — такого сохранения или копии нет. */
  load(key: string, backup?: number): Promise<string | null>;
  save(key: string, text: string, last?: boolean): Promise<void>;
  remove(key: string): Promise<void>;
  backups(key: string): Promise<Backup[]>;
  fullscreen(on: boolean): Promise<boolean>;
  quit(): Promise<void>;
  /** Только Mac с --bot: настоящее нажатие клавиши или мыши (сообщения press и mouse). */
  press?(p: object): void;
  listen(on: (e: HostEvent) => void): void;
}

export class HostError extends Error {
  readonly code: HostCode;
  constructor(code: HostCode) { super(code); this.code = code; }
}
const CODES: readonly string[] = ['badkey', 'toobig', 'nospace', 'io', 'badop'];
/** WebKit отдаёт причину то строкой, то объектом Error. */
export function toHostError(e: unknown): HostError {
  const text = e instanceof Error ? e.message : String(e);
  return new HostError((CODES.find((c) => text.includes(c)) ?? 'io') as HostCode);
}

type Post = (message: object) => Promise<unknown>;

export function macHost(post: Post, target: EventTarget): Host {
  const ask = async (message: object): Promise<unknown> => { try { return await post(message); } catch (e) { throw toHostError(e); } };
  return {
    info: async () => (await ask({ op: 'info' })) as HostInfo,
    load: async (key, backup = 0) => ((await ask({ op: 'load', key, backup })) ?? null) as string | null,
    save: async (key, text) => void (await ask({ op: 'save', key, text })),
    remove: async (key) => void (await ask({ op: 'remove', key })),
    backups: async (key) => (await ask({ op: 'backups', key })) as Backup[],
    fullscreen: async (on) => (await ask({ op: 'fullscreen', on })) as boolean,
    quit: async () => void (await ask({ op: 'quit' })),
    press(p) { void ask(p).catch((e: unknown) => console.error(`оболочка не нажала ${JSON.stringify(p)}: ${String(e)}`)); },
    listen(on) { target.addEventListener('host', (e) => on((e as CustomEvent<HostEvent>).detail)); },
  };
}

export function serveHost(base = ''): Host {
  const ask = async (method: string, path: string, body?: string, keepalive = false, signal?: AbortSignal): Promise<Response> => {
    let r: Response;
    // Браузер не пускает keepalive с телом больше 64 КБ.
    const alive = keepalive && (body?.length ?? 0) < 20000;
    try { r = await fetch(base + path, { method, body, keepalive: alive, signal, cache: 'no-store', headers: method === 'GET' ? {} : { 'X-Host': '1' } }); } catch { throw new HostError('io'); }
    if (r.ok || r.status === 404) return r;
    throw toHostError(await r.text());
  };
  const save = (key: string): string => `/api/save/${encodeURIComponent(key)}`;
  return {
    async info() {
      const r = await ask('GET', '/api/info', undefined, false, AbortSignal.timeout(5000));
      // Сервер разработки отвечает 404 или страницей игры.
      if (r.status === 404 || r.headers.get('Content-Type')?.includes('text/html')) throw new HostError('badop');
      return r.json() as Promise<HostInfo>;
    },
    async load(key, backup = 0) { const r = await ask('GET', `${save(key)}?backup=${backup}`); return r.status === 404 ? null : r.text(); },
    save: async (key, text, last) => void (await ask('PUT', save(key), text, last)),
    remove: async (key) => void (await ask('DELETE', save(key))),
    backups: async (key) => (await ask('GET', `${save(key)}/backups`)).json() as Promise<Backup[]>,
    async fullscreen(on) {
      if (on) {
        await document.documentElement.requestFullscreen();
        // Esc ставит паузу, а из полного экрана выводит долгое нажатие. Умеет только Chromium.
        const { keyboard } = navigator as Navigator & { keyboard?: { lock?(keys: string[]): Promise<void> } };
        await keyboard?.lock?.(['Escape']).catch(() => {});
      } else if (document.fullscreenElement) await document.exitFullscreen();
      return on;
    },
    quit: async () => void (await ask('POST', '/api/quit')),
    listen(on) {
      addEventListener('blur', () => on({ type: 'blur' }));
      addEventListener('focus', () => on({ type: 'focus' }));
      addEventListener('pagehide', () => on({ type: 'before-quit' }));
      document.addEventListener('fullscreenchange', () => on({ type: 'fullscreen', on: !!document.fullscreenElement }));
    },
  };
}

/** Для тестов и разработки без оболочки. */
export function memoryHost(): Host {
  const files = new Map<string, { text: string; time: number }[]>();
  const check = (key: string): void => { if (!/^[a-z0-9-]{1,32}$/.test(key)) throw new HostError('badkey'); };
  return {
    info: async () => ({ kind: 'memory', version: 1, os: '', savesDir: '', recovered: false, bot: null }),
    async load(key, backup = 0) { check(key); return files.get(key)?.[backup]?.text ?? null; },
    async save(key, text) {
      check(key);
      if (text.length > 8 * 1024 * 1024) throw new HostError('toobig');
      files.set(key, [{ text, time: Date.now() }, ...(files.get(key) ?? [])].slice(0, 4));
    },
    async remove(key) { check(key); files.delete(key); },
    async backups(key) { check(key); return (files.get(key) ?? []).slice(1).map((f, i) => ({ n: i + 1, time: f.time, size: f.text.length })); },
    fullscreen: async (on) => on,
    quit: async () => {},
    listen() {},
  };
}

/** dev: страницу отдаёт сервер разработки, про /api он не знает, и сохранения живут в памяти. В готовой игре это сбой: память молча потеряла бы всё. */
export async function findHost(dev = !!import.meta.env?.DEV): Promise<Host> {
  const shell = globalThis as { webkit?: { messageHandlers?: { host?: { postMessage: Post } } }; fonarHost?: { postMessage: Post } }, handler = shell.webkit?.messageHandlers?.host ?? shell.fonarHost;
  if (handler) return macHost((m) => handler.postMessage(m), window);
  const host = serveHost();
  for (let n = 0; ; n++) {
    try {
      if ((await host.info()).kind === 'serve') return host;
      throw new HostError('badop');
    } catch (e) {
      if (dev && toHostError(e).code === 'badop') return memoryHost();
      if (n >= WAITS.length) { lost(); throw new HostError('io'); }
      await new Promise((r) => setTimeout(r, WAITS[n]));
    }
  }
}

const WAITS = [200, 500, 1000, 2000];
function lost(): void {
  const p = document.createElement('p');
  p.setAttribute('role', 'alert');
  p.style.cssText = 'position:fixed;inset:0;margin:0;display:grid;place-content:center;text-align:center;padding:24px;background:#1b1512;color:#f3e3c3;font:20px/1.5 system-ui;z-index:9999';
  p.textContent = 'Нет связи с сохранениями, поэтому игра не началась. Прогресс на диске цел. Закрой игру и запусти её снова.';
  document.body.append(p);
}
