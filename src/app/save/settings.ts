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

const RETRY = 10_000;

/** Нет файла или он испорчен: настройки обычные, игра не спорит. */
export async function loadSettings(host: Host): Promise<Settings> {
  let all: Sections = {}, seq = 0, timer: ReturnType<typeof setTimeout> | undefined;
  /** Изменённое игроком и ещё не записанное точно. */
  let changed: Sections = {};
  /** Файл более новой игры не затираем: настройки живут до закрытия. Нечитаемый тоже: он может быть цел, читаем снова. */
  let file: 'ready' | 'unread' | 'future' = 'unread';
  const read = async (): Promise<void> => {
    const f = await find(host, KEY);
    if (f.state === 'error') {
      // Показываем прежние из копии, но файл не трогаем.
      if (f.copy) try { all = { ...(JSON.parse(f.copy.body) as Sections), ...changed }; } catch { /* обычные */ }
      return;
    }
    file = f.state === 'future' ? 'future' : 'ready';
    if (f.state !== 'ok') return;
    seq = f.head.seq;
    try { all = { ...(JSON.parse(f.body) as Sections), ...changed }; } catch { /* обычные */ }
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
    // Запись в пути не в счёт: при закрытии страницы браузер её бросит, повторяем с last.
    flush: write,
  };
}
