/** Одна реплика или записка: до трёх строк подряд. */
export interface Talk {
  id: string; who: string; kind: 'say' | 'note'; lines: string[];
  /** Важное раньше. */
  weight: number;
  /** Через столько секунд ожидания говорить уже незачем. */
  ttl: number;
  /** Можно и в бою: слово босса, пока он сам стоит. */
  loud?: boolean;
  /** Начинать не раньше, чем через столько секунд тишины после боя. */
  calm?: number;
  /** Слово о неудаче: ключ текста, чтобы не повторить. */
  key?: string;
}
export interface Shown { talk: Talk; at: number }
interface Entry { talk: Talk; at: number; until: number; order: number; /** Сколько раз перебили: с каждым разом хватает меньшего, иначе одно и то же звучит трижды. */ cut: number }

const GAP = 0.5, LIMIT = 6;
/** Прочитал столько от строки: после боя её не повторяем. */
const ENOUGH = 0.6;
/** Сколько висит строка: успеть заметить и прочесть вслух. */
export const readTime = (text: string): number => Math.max(2.4, 1.4 + text.length * 0.055);

/** Очередь: одна за раз, важное раньше, устаревшее выбрасывается, в бою молчит. Время идёт только вместе с миром. */
export function makeQueue(onEnd: (t: Talk) => void) {
  let list: Entry[] = [], now: Entry | null = null, left = 0, clock = 0, gap = 0, order = 0;

  function line(): void { left = readTime(now!.talk.lines[now!.at]); }
  function finish(): void { const t = now!.talk; now = null; gap = GAP; onEnd(t); }
  function next(): void { if (++now!.at < now!.talk.lines.length) line(); else finish(); }
  /** Бой перебил: недочитанное вернётся. */
  function hush(): void {
    const e = now!;
    if (left < readTime(e.talk.lines[e.at]) * (1 - ENOUGH / ++e.cut) && ++e.at >= e.talk.lines.length) { finish(); return; }
    now = null;
    list.push(e);
  }

  return {
    /** Что на экране. */
    get now(): Shown | null { return now; },
    get size(): number { return list.length; },
    /** false: уже звучит или ждёт. */
    add(talk: Talk): boolean {
      if (!talk.lines.length || now?.talk.id === talk.id || list.some((e) => e.talk.id === talk.id)) return false;
      list.push({ talk, at: 0, until: clock + talk.ttl, order: order++, cut: 0 });
      if (list.length > LIMIT) list.splice(list.indexOf(list.reduce((a, b) => (b.talk.weight < a.talk.weight || (b.talk.weight === a.talk.weight && b.order > a.order) ? b : a))), 1);
      return list.some((e) => e.talk.id === talk.id);
    },
    /** Сверху показывают «открылось»: подождать. */
    hold(seconds: number): void { gap = Math.max(gap, seconds); },
    skip(): void { if (now) next(); },
    /** Сказано иначе: ждать больше нечего. */
    drop(told: (t: Talk) => boolean): void { list = list.filter((e) => !told(e.talk)); if (now && told(now.talk)) now = null; },
    /** Герой лежит: слово босса уже не к месту, остальное вернётся. */
    hush(): void { list = list.filter((e) => !e.talk.loud); if (now?.talk.loud) now = null; if (now) hush(); },
    clear(): void { list = []; now = null; gap = 0; },
    /** calm: сколько секунд нет боя. */
    step(dt: number, fight: boolean, calm = Infinity): void {
      clock += dt;
      gap -= dt;
      list = list.filter((e) => e.until > clock);
      const loud = list.some((e) => e.talk.loud);
      if (now && !now.talk.loud && (fight || loud)) hush();
      if (now) { left -= dt; if (left <= 0) next(); return; }
      if (gap > 0 && !loud) return;
      const ready = list.filter((e) => e.talk.loud || (!fight && calm >= (e.talk.calm ?? 0)));
      if (!ready.length) return;
      now = ready.reduce((a, b) => (b.talk.weight > a.talk.weight || (b.talk.weight === a.talk.weight && b.order < a.order) ? b : a));
      list.splice(list.indexOf(now), 1);
      line();
    },
  };
}
export type Queue = ReturnType<typeof makeQueue>;
