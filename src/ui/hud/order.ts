import type { Sim } from '../../core/api.ts';
import { data } from '../../data/index.ts';
import { HOMEWARD } from '../../data/tasks.ts';
import { classCell, el, textCell } from '../kit/index.ts';
import { wordsOf } from './task.ts';
import type { Task } from './task.ts';

/** Сколько видна строка: при входе, у особого места и после дела, с. Снова у того же места не раньше AGAIN. */
export const SHOWN = { enter: 7, near: 5, news: 4 };
const AGAIN = 25, LEAVE = 0.3;

/** Строка дела сверху: при входе, у преграды и после каждого шага. Время своё, по кадрам: на паузе ждёт. */
export function makeOrder() {
  const score = el('b'), say = el('span'), root = el('p', 'order', score, say), put = textCell(score), tell = textCell(say), leaving = classCell(root, 'leaving');
  root.setAttribute('role', 'status');
  root.hidden = true;
  let left = 0, quiet = 0, was: Task | null = null, fresh = true, near = false;
  function show(seconds: number): void { left = Math.max(left, seconds); quiet = AGAIN; root.hidden = false; leaving(false); }

  return {
    root,
    world(): void { was = null; fresh = true; near = false; left = quiet = 0; root.hidden = true; },
    update(s: Sim, t: Task | null, dt: number): void {
      const { run } = s.w, level = data.levels[run.level];
      if (run.kind === 'camp' || run.done || run.over || (!t && !level)) { left = 0; root.hidden = true; return; }
      quiet -= dt;
      if (fresh) {
        fresh = false;
        // Уже спасли или уровень пройден иначе: телеги и кокона нет, и слов о них тоже.
        put(level?.name ?? '');
        tell(t && !t.done ? level?.special ?? wordsOf(t)[1] : HOMEWARD);
        if (level) show(SHOWN.enter);
      } else if (t && (!was || t.id !== was.id || t.have !== was.have || t.done !== was.done) && !(t.done && !was)) { words(t); show(SHOWN.news); }
      else if (t?.near && !near && quiet <= 0) { words(t); show(SHOWN.near); }
      // Плывём или бежим: сколько ещё, видно всю дорогу.
      else if (t && t.left > 0) { words(t); show(1); }
      was = t;
      near = !!t?.near;
      if (left <= 0) return;
      left -= dt;
      leaving(left <= LEAVE);
      if (left <= 0) root.hidden = true;
    },
  };
  function words(t: Task): void { const [a, b] = wordsOf(t); put(a); tell(b); }
}
