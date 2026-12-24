import type { Sim } from '../../core/api.ts';
import { ABYSS, HERO } from '../../data/rules.ts';
import { button, clock, confirm, count, el, icons, num, panel, svg, WORDS } from '../kit/index.ts';
import type { Kit } from './host.ts';
import { difficultyName, placeName } from './words.ts';

/** Чем кончится уход из вылазки. null: уходить некуда. */
export function leaving(s: Sim): { label: string; note: string; ask: string } | null {
  const { run, profile, mod } = s.w, abyss = run.kind === 'abyss';
  if (run.kind === 'camp') return null;
  if (run.done && run.kind === 'campaign') return { label: 'Закончить прогулку', note: 'Маяк горит, всё найденное твоё', ask: '' };
  if (abyss) return { label: 'Вернуться в лагерь', note: `Пропадёт ${num(ABYSS.loss * 100)}% находок спуска`, ask: `Между привалами уйти можно только налегке: пропадёт ${num(ABYSS.loss * 100)}% угольков и вещей этого спуска. Опыт останется.` };
  const have = [run.embers > 0 && count(run.embers, WORDS.ember), run.found.length > 0 && count(run.found.length, WORDS.item)].filter(Boolean).join(' и ');
  const kept = have ? `Останется всё, что при тебе: ${have}.` : 'Опыт останется.';
  if (run.kind === 'trial') return { label: 'Вернуться в лагерь', note: 'Испытание не засчитается', ask: `Испытание не засчитается, начать его можно заново. ${kept}` };
  if (run.kind === 'campaign' && !(mod.campaign?.light ?? profile.beacons.dusk)) return { label: 'Начать тропу заново', note: 'Опыт, угольки и вещи останутся', ask: `${kept} Тропа начнётся сначала, враги вернутся.` };
  return { label: 'Вернуться в лагерь', note: 'Опыт, угольки и вещи останутся', ask: `${kept} Маяк так и не загорится, уровень придётся пройти заново.` };
}

export function openPause(s: Sim, { host, screens, notices }: Kit): void {
  const { run } = s.w, away = leaving(s), close = (): void => { screens.sound('ui.back'); screens.close('pause'); };
  const secrets = s.map.spots.filter((p) => p.kind === 'secret').length;
  const fact = (icon: string, name: string, value: string): HTMLElement => el('div', 'fact', svg(icons[icon], 'glyph'), el('span', '', name), el('b', '', value));
  const facts = run.kind === 'camp' ? null : el('div', 'facts paper', fact('clock', 'Время', clock(s.w.time - run.startedAt)), fact('skull', 'Врагов рассыпано', num(run.kills)), fact('ember', 'Угольки', num(run.embers)), fact('bag', 'Находки', num(run.found.length)),
    secrets > 0 && fact('secret', 'Секреты', `${num(run.secrets)} из ${num(secrets)}`),
    !run.done && run.kind !== 'abyss' && el('div', 'fact tries', el('span', '', 'Попытки'), el('span', 'lamps', ...Array.from({ length: HERO.tries }, (_, i) => svg(icons[i < run.tries ? 'lamp' : 'lamp-off'], 'glyph')))));
  const quit = button({
    label: 'Сохранить и выйти', icon: 'key',
    onPress: () => {
      quit.disabled = true;
      host.quit().catch(() => { quit.disabled = false; quit.focus(); screens.sound('ui.error'); notices.show({ id: 'quit', kind: 'error', title: 'Не удалось сохранить', text: 'Игра не закрыта, вылазка цела. Попробуй ещё раз.', time: 8 }); });
    },
  });
  const go = away && button({
    label: away.label, note: away.note, icon: 'rest',
    onPress: () => void (async () => {
      if (away.ask && !(await confirm(screens, { id: 'leave', title: `${away.label}?`, text: away.ask, yes: away.label }))) return;
      screens.close('pause');
      host.send({ type: 'goHome' });
    })(),
  });
  const root = panel({
    title: 'Пауза', note: `${placeName(run)}${run.kind === 'campaign' ? ` · ${difficultyName(run.difficulty)}` : ''}`, cls: 'pause',
    body: [el('div', 'halves', el('nav', 'stack', button({ label: 'Продолжить', kind: 'main', icon: 'lamp', key: () => host.label('pause'), onPress: close }), button({ label: 'Настройки', icon: 'tool', onPress: () => { screens.sound('ui.accept'); host.settings(); } }), go, quit), facts)],
  });
  screens.show({ id: 'pause', key: 'pause', root });
}
