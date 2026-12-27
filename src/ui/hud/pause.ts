import { t } from '../../core/text.ts';
import type { Sim } from '../../core/api.ts';
import { ABYSS, HERO } from '../../data/rules.ts';
import { button, clock, confirm, count, el, icons, num, panel, svg, WORDS } from '../kit/index.ts';
import type { Kit } from './host.ts';
import { difficultyName, placeName } from './words.ts';

/** How leaving a run ends. null: nowhere to leave. */
export function leaving(s: Sim): { label: string; note: string; ask: string } | null {
  const { run, profile, mod } = s.w, abyss = run.kind === 'abyss';
  if (run.kind === 'camp') return null;
  if (run.done && run.kind === 'campaign') return { label: t('End the walk'), note: t('The beacon is lit, all finds are yours'), ask: '' };
  if (abyss) return { label: t('Back to camp'), note: t`You'll lose ${num(ABYSS.loss * 100)}% of this descent's finds`, ask: t`Between campfires you can only leave traveling light: you'll lose ${num(ABYSS.loss * 100)}% of this descent's embers and items. XP stays.` };
  const have = [run.embers > 0 && count(run.embers, WORDS.ember), run.found.length > 0 && count(run.found.length, WORDS.item)].filter(Boolean).join(t(' and '));
  const kept = have ? t`You keep everything you carry: ${have}.` : t('You keep the XP.');
  if (run.kind === 'trial') return { label: t('Back to camp'), note: t("The trial won't count"), ask: t`The trial won't count, but you can start it over. ${kept}` };
  if (run.kind === 'campaign' && !(mod.campaign?.light ?? profile.beacons.dusk)) return { label: t('Restart the trail'), note: t('You keep XP, embers and items'), ask: t`${kept} The trail starts over and the enemies return.` };
  return { label: t('Back to camp'), note: t('You keep XP, embers and items'), ask: t`${kept} The beacon stays dark, and you'll have to replay the level.` };
}

export function openPause(s: Sim, { host, screens, notices }: Kit): void {
  const { run } = s.w, away = leaving(s), close = (): void => { screens.sound('ui.back'); screens.close('pause'); };
  const secrets = s.map.spots.filter((p) => p.kind === 'secret').length;
  const fact = (icon: string, name: string, value: string): HTMLElement => el('div', 'fact', svg(icons[icon], 'glyph'), el('span', '', name), el('b', '', value));
  const facts = run.kind === 'camp' ? null : el('div', 'facts paper', fact('clock', t('Time'), clock(s.w.time - run.startedAt)), fact('skull', t('Enemies scattered'), num(run.kills)), fact('ember', t('Embers'), num(run.embers)), fact('bag', t('Finds'), num(run.found.length)),
    secrets > 0 && fact('secret', t('Secrets'), t`${num(run.secrets)} of ${num(secrets)}`),
    !run.done && run.kind !== 'abyss' && el('div', 'fact tries', el('span', '', t('Attempts')), el('span', 'lamps', ...Array.from({ length: HERO.tries }, (_, i) => svg(icons[i < run.tries ? 'lamp' : 'lamp-off'], 'glyph')))));
  const quit = button({
    label: t('Save and quit'), icon: 'key',
    onPress: () => {
      quit.disabled = true;
      host.quit().catch(() => { quit.disabled = false; quit.focus(); screens.sound('ui.error'); notices.show({ id: 'quit', kind: 'error', title: t("Couldn't save"), text: t('The game is still open, your run is safe. Try again.'), time: 8 }); });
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
    title: t('Paused'), note: `${placeName(run)}${run.kind === 'campaign' ? ` · ${difficultyName(run.difficulty)}` : ''}`, cls: 'pause',
    body: [el('div', 'halves', el('nav', 'stack', button({ label: t('Continue'), kind: 'main', icon: 'lamp', key: () => host.label('pause'), onPress: close }), button({ label: t('Settings'), icon: 'tool', onPress: () => { screens.sound('ui.accept'); host.settings(); } }), go, quit), facts)],
  });
  screens.show({ id: 'pause', key: 'pause', root });
}
