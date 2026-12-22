import type { Host } from '../host.ts';
import { seal } from './format.ts';
import { find } from './slots.ts';

const KEY = 'settings', GAP = 500;
type Sections = Record<string, unknown>;

export interface Settings {
  /** Раздел: 'controls', 'picture', 'sound'… Чужое или старое значение чинит владелец раздела, как readControls. */
  get(section: string): unknown;
  /** Пишется само, ползунок не пишет на каждое движение. */
  set(section: string, value: unknown): void;
  /** Перед выходом. */
  flush(last?: boolean): Promise<void>;
}

/** Нет файла или он испорчен: настройки обычные, игра не спорит. */
export async function loadSettings(host: Host): Promise<Settings> {
  const f = await find(host, KEY).catch(() => null);
  let all: Sections = {}, seq = 0, timer: ReturnType<typeof setTimeout> | undefined;
  if (f?.state === 'ok') { seq = f.head.seq; try { all = JSON.parse(f.body) as Sections; } catch { /* обычные */ } }
  // Файл более новой игры не затираем: настройки живут до закрытия.
  const mute = f?.state === 'future';
  const write = async (last = false): Promise<void> => {
    clearTimeout(timer);
    timer = undefined;
    if (mute) return;
    try { await host.save(KEY, seal({ seq: ++seq, time: Date.now(), packed: false, card: null }, JSON.stringify(all)), last); } catch { timer ??= setTimeout(() => void write(), 10_000); }
  };
  return {
    get: (section) => all[section],
    set(section, value) {
      if (JSON.stringify(all[section]) === JSON.stringify(value)) return;
      all = { ...all, [section]: value };
      clearTimeout(timer);
      timer = setTimeout(() => void write(), GAP);
    },
    async flush(last) { if (timer) await write(last); },
  };
}
