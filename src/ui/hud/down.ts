import type { Sim } from '../../core/api.ts';
import { HERO } from '../../data/rules.ts';
import { cell, el, icons, svg } from '../kit/index.ts';
import { attempts } from './news.ts';

/** Гибель: две секунды темноты, огоньки попыток и что останется. Кнопок нет: возврат идёт сам. */
export function makeDown() {
  const title = el('h2'), lamps = el('div', 'lamps'), text = el('p'), root = el('div', 'fallen', el('div', 'scroll', title, lamps, text));
  root.setAttribute('role', 'alert');
  root.hidden = true;
  const build = (s: Sim): void => {
    const { run } = s.w, trial = run.kind === 'trial', left = run.done ? 1 : Math.max(0, run.tries), alive = run.done || left > 0, max = run.kind === 'abyss' ? 1 : HERO.tries;
    title.textContent = alive ? 'Огонь ещё держит' : 'Огонь погас';
    lamps.replaceChildren(...(run.done ? [svg(icons[trial ? 'star' : 'beacon'], 'lamp')] : Array.from({ length: max }, (_, i) => svg(icons[i < left ? 'lamp' : 'lamp-off'], `lamp${i === left ? ' lost' : ''}`))));
    text.textContent = run.done ? (trial ? 'Испытание пройдено, попытка не тратится.' : 'Маяк горит, попытка не тратится.')
      : alive ? `${attempts(left)}. ${run.rest ? 'Возврат к привалу.' : 'Возврат ко входу.'}`
      : run.kind === 'abyss' ? 'Часть находок спуска останется внизу. Опыт с тобой.' : run.kind === 'trial' ? 'Испытание не пройдено. Начать его можно заново.' : 'Опыт, угольки и вещи остаются с тобой.';
    root.classList.toggle('last', !alive);
  };
  let sim: Sim | null = null;
  const show = cell((key: string) => { if (key) build(sim!); root.hidden = !key; });
  return { root, update(s: Sim): void { sim = s; const { hero, run } = s.w; show(hero.reviveAt > 0 && !run.over ? `${hero.reviveAt}` : ''); } };
}
