import type { Host } from '../host.ts';
import { seal } from './format.ts';
import { find } from './find.ts';

const KEY = 'settings', GAP = 500;
type Sections = Record<string, unknown>;

export interface Settings {
  /** Section: 'controls', 'picture', 'sound'… A foreign or old value is fixed by the section's owner, like readControls. */
  get(section: string): unknown;
  /** Writes itself, a slider does not write on every move. */
  set(section: string, value: unknown): void;
  /** Before exit. */
  flush(last?: boolean): Promise<void>;
}

const RETRY = 10_000;

/** No file or it is corrupt: default settings, the game does not argue. */
export async function loadSettings(host: Host): Promise<Settings> {
  let all: Sections = {}, seq = 0, timer: ReturnType<typeof setTimeout> | undefined;
  /** Changed by the player and not yet surely written. */
  let changed: Sections = {};
  /** Do not overwrite a newer game's file: settings live until close. An unreadable one too: it may be intact, read again. */
  let file: 'ready' | 'unread' | 'future' = 'unread';
  const read = async (): Promise<void> => {
    const f = await find(host, KEY);
    if (f.state === 'error') {
      // Show the previous ones from the copy but leave the file alone.
      if (f.copy) try { all = { ...(JSON.parse(f.copy.body) as Sections), ...changed }; } catch { /* default */ }
      return;
    }
    file = f.state === 'future' ? 'future' : 'ready';
    if (f.state !== 'ok') return;
    seq = f.head.seq;
    try { all = { ...(JSON.parse(f.body) as Sections), ...changed }; } catch { /* default */ }
  };
  const later = (ms: number): void => { clearTimeout(timer); timer = setTimeout(() => void write(), ms); };
  const write = async (last = false): Promise<void> => {
    clearTimeout(timer);
    if (file === 'unread') {
      await read();
      if (file === 'unread') return later(RETRY);
    }
    if (file === 'future' || !Object.keys(changed).length) return;
    const sent = changed;
    try {
      await host.save(KEY, seal({ seq: ++seq, time: Date.now(), packed: false, card: null }, JSON.stringify(all)), last);
      if (sent === changed) changed = {};
    } catch { later(RETRY); }
  };
  await read();
  if (file === 'unread') later(RETRY);
  return {
    get: (section) => all[section],
    set(section, value) {
      if (JSON.stringify(all[section]) === JSON.stringify(value)) return;
      all = { ...all, [section]: value };
      changed = { ...changed, [section]: value };
      later(GAP);
    },
    // A write in flight does not count: the browser drops it on page close, repeat with last.
    flush: write,
  };
}
