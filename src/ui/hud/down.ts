import { t } from '../../core/text.ts';
import type { Sim } from '../../core/api.ts';
import { HERO } from '../../data/rules.ts';
import { cell, el, icons, svg } from '../kit/index.ts';
import { attempts } from './news.ts';

/** Death: two seconds of darkness, attempt flames and what remains. No buttons: return happens itself. */
export function makeDown() {
  const title = el('h2'), lamps = el('div', 'lamps'), text = el('p'), root = el('div', 'fallen', el('div', 'scroll', title, lamps, text));
  root.setAttribute('role', 'alert');
  root.hidden = true;
  const build = (s: Sim): void => {
    const { run } = s.w, trial = run.kind === 'trial', left = run.done ? 1 : Math.max(0, run.tries), alive = run.done || left > 0, max = run.kind === 'abyss' ? 1 : HERO.tries;
    title.textContent = alive ? t('The fire still holds') : t('The fire went out');
    lamps.replaceChildren(...(run.done ? [svg(icons[trial ? 'star' : 'beacon'], 'lamp')] : Array.from({ length: max }, (_, i) => svg(icons[i < left ? 'lamp' : 'lamp-off'], `lamp${i === left ? ' lost' : ''}`))));
    text.textContent = run.done ? (trial ? t('Trial complete, no attempt spent.') : t('The beacon is lit, no attempt spent.'))
      : alive ? `${attempts(left)}. ${run.rest ? t('Back to the campfire.') : t('Back to the entrance.')}`
      : run.kind === 'abyss' ? t('Some finds from the descent stay below. You keep the XP.') : run.kind === 'trial' ? t('Trial failed. You can start it over.') : t('You keep your XP, embers and items.');
    root.classList.toggle('last', !alive);
  };
  let sim: Sim | null = null;
  const show = cell((key: string) => { if (key) build(sim!); root.hidden = !key; });
  return { root, update(s: Sim): void { sim = s; const { hero, run } = s.w; show(hero.reviveAt > 0 && !run.over ? `${hero.reviveAt}` : ''); } };
}
