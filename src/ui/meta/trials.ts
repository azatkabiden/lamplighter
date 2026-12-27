import { t } from '../../core/text.ts';
import type { Sim } from '../../core/api.ts';
import type { Item } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { DIFFICULTY } from '../../data/rules.ts';
import { button, count, el, icons, itemCard, num, panel, picture, roll, svg, WORDS } from '../kit/index.ts';
import { ask, blocked, closeButton, launch, readCard, warning } from './host.ts';
import type { Kit } from './host.ts';
import { conditionIcons } from './icons.ts';
import { trialsDay } from './needs.ts';
import type { Trial, TrialsDay } from './needs.ts';
import { dayName, TRIAL_WORD, soon, whereLevel } from './words.ts';

const ID = 'trials', CHEST = 'trials-chest';
export const conditionLine = (id: string): HTMLElement => {
  const c = data.conditions[id];
  return el('li', 'condition', svg(conditionIcons[id] ?? icons.warn, 'glyph'), el('span', '', el('b', '', c?.name ?? t('Unknown condition')), el('small', '', c?.about ?? t("It's from another version of the game."))));
};
const fact = (icon: string, name: string, value: string): HTMLElement => el('div', 'fact', svg(icons[icon], 'glyph'), el('span', '', name), el('b', '', value));
/** Same words as on the world map. */
const verdict = (need: number, mine: number): HTMLElement => el('p', `verdict ${need <= mine ? 'ok' : 'hard'}`, svg(icons[need <= mine ? 'check' : 'warn'], 'glyph'), t`${need <= mine ? t('Within reach') : need - mine >= 8 ? t('Very hard') : t('A bit harder')}: you have ${num(mine)}`);

const CLOCK: Record<TrialsDay['clock'], (d: TrialsDay) => string> = {
  ok: (d) => t`New trials ${soon(d.nextIn)}.`,
  early: (d) => t`Tikhon is still setting up new trials. They open ${soon(d.nextIn)}.`,
  back: (d) => t`The clock went backward, so we're going by game time. New trials ${soon(d.nextIn)}.`,
};

/** The chest was opened for past trials and waited. */
const old = (d: TrialsDay): boolean => d.chest === 'open' && !!d.chestDay && d.chestDay !== d.day;
/** Where the item really lies. '': the hero doesn't have it. */
function keeps(s: Sim, uid: string): string {
  const p = s.w.profile, has = (list: Item[]): boolean => list.some((it) => it.uid === uid);
  return has(p.bag) ? t("It's already in your bag.") : has(p.chest) ? t('The bag is full, so the item went into the chest.') : has(p.wagon) ? t("The bag is full, so the item is waiting in Galka's wagon.") : '';
}

export function openTrials(s: Sim, kit: Kit, onClose: () => void): { refresh(): void } {
  const { screens } = kit, body = el('div', 'days'), strip = el('div', 'reward'), root = panel({ title: t('Daily trials'), note: ' ', cls: 'meta trials', body: [body], foot: [strip, closeButton(kit, ID)] }), note = root.querySelector('.head p')!;
  let drawn = '';

  function card(it: Trial, i: number, day: TrialsDay, stop: string): HTMLElement {
    const gear = data[it.slot][it.family], mine = Math.round(s.hero.power()), go = button({ label: it.done ? t('Go again') : t('Set out'), kind: it.done ? 'plain' : 'main', note: it.done ? t('no reward') : it.tried ? t('no finds') : '', disabled: !!stop, onPress: () => launch(s, kit, go, { type: 'trialStart', index: i as 0 | 1 | 2, date: day.day }) });
    go.dataset.trial = String(i);
    return el('article', `trial paper${it.done ? ' passed' : ''}`, roll(el('div', 'text',
      el('header', '', el('h3', '', TRIAL_WORD[i]), it.done && el('span', 'done', svg(icons.check, 'glyph'), t('Complete'))),
      el('p', 'place', data.levels[it.level]?.name ?? t('Unknown place'), el('small', '', ` ${DIFFICULTY[it.difficulty].name}`)),
      el('div', 'facts', fact('level', t('Power needed'), num(it.power)), verdict(it.power, mine)),
      el('div', 'lent', el('span', 'nest', picture('item', it.family, 48)), el('span', '', el('small', '', t('Weapon'), el('span', '', t(' on loan'))), el('b', '', gear?.name ?? t('Unknown item')))),
      // When tight, descriptions go under scroll, condition names stay visible.
      it.conditions.length > 0 && el('p', 'names', el('small', '', t('Conditions ')), el('b', '', it.conditions.map((id) => data.conditions[id]?.name ?? t('Unknown condition')).join(', '))),
      el('ul', 'conditions', ...it.conditions.map(conditionLine)),
      el('div', 'prize', el('small', '', it.done ? t('Reward claimed') : t('Reward')), el('b', '', t`${count(it.embers, WORDS.ember)} and a rare item`), it.tried && !it.done && el('p', 'again', t('Retry: no finds or XP until you win'))))), go);
  }
  function chest(day: TrialsDay): void {
    const done = day.list.filter((t) => t.done).length;
    const text = day.chest === 'taken' ? t('You already have the item from it.') : day.chest === 'open' ? t`${old(day) ? t`The chest from ${dayName(day.chestDay)} waited for you.` : t('You have the key.')} You can take one of three items, no rush.` : t`The key is for all three daily trials. Complete: ${num(done)} of ${num(day.list.length)}.`;
    strip.className = `reward ${day.chest}`;
    strip.replaceChildren(svg(icons[day.chest === 'closed' ? 'lock' : day.chest === 'open' ? 'key' : 'check'], 'glyph'), el('span', 'label', el('b', '', t("Tikhon's chest")), el('span', '', text)), day.chest === 'open' && button({ label: t('Open'), kind: 'main', icon: 'chest', onPress: () => { screens.sound('ui.accept'); openChest(); } }) || '');
  }
  function paint(): void {
    const open = s.w.profile.unlocked.includes('service:trials'), day = open ? trialsDay(s) : null, stop = blocked(s), stamp = JSON.stringify([open, day, stop, Math.round(s.hero.power())]);
    if (stamp === drawn) return;
    drawn = stamp;
    root.classList.toggle('bare', !day);
    const at = document.activeElement as HTMLElement | null, held = body.contains(at) || strip.contains(at) ? at!.dataset.trial ?? 'chest' : '';
    if (!day) {
      note.textContent = open ? t('The board is empty for now') : t("The board isn't up yet");
      body.replaceChildren(el('div', 'nothing', svg(icons.clock, 'picture p96'), el('p', '', open ? t("Tikhon is still sketching today's trails. Check back a bit later.") : t`The guide will find the trials. Nobody's seen him in a while, so try looking here: ${whereLevel(s.w.profile, '4-1')}.`)));
      return;
    }
    note.replaceChildren(`${dayName(day.day)} · ${CLOCK[day.clock](day)}`, day.clock === 'ok' ? el('span', 'extra', t(' Skip a day and you lose nothing.')) : '');
    body.replaceChildren(...(stop ? [warning(stop)] : []), el('div', 'three', ...day.list.map((t, i) => card(t, i, day, stop))));
    chest(day);
    if (held) (body.querySelector<HTMLElement>(`[data-trial="${held}"]:not(:disabled)`) ?? root.querySelector<HTMLElement>('.foot button'))?.focus();
  }
  function openChest(): void {
    const day = trialsDay(s)!;
    const shut = (): void => {
      screens.close(CHEST);
      paint();
      root.querySelector<HTMLElement>('.foot button')?.focus();
    };
    const take = async (it: Item, i: number): Promise<void> => {
      const text = old(day) ? t('The other two stay in the chest. New trials will earn you a new key.') : t('The other two stay in the chest, and it closes until the new trials.');
      if (!(await ask(kit, { title: t('Take this item?'), text, yes: t('Take', 'action'), no: t('Think it over') }))) return;
      const offered = (d: TrialsDay | null): boolean => d?.chest === 'open' && d.choice[i]?.uid === it.uid;
      // The module may mutate the same object: remember the day before the command.
      const ready = offered(trialsDay(s)), date = trialsDay(s)?.day;
      if (ready) kit.host.send({ type: 'trialPick', index: i as 0 | 1 | 2 });
      const now = trialsDay(s), place = keeps(s, it.uid);
      if (place || (ready && now?.chest === 'taken' && now.day === date)) {
        shut();
        kit.notices.show({ id: 'chest', icon: 'chest', title: t('The item is yours'), text: place || t('Look for it among your things.') });
        return;
      }
      screens.sound('ui.error');
      if (offered(now)) { kit.notices.show({ id: 'chest', kind: 'error', title: t("The chest wouldn't budge"), text: t('The items are still there. Try again.') }); return; }
      shut();
      kit.notices.show({ id: 'chest', kind: 'error', title: t('The chest is already closed'), text: t("Couldn't take the item, it's still inside.") });
    };
    const worn = (it: Item): Item | null => s.loot.find(s.w.profile.worn[it.slot]);
    const offers = day.choice.map((it, i) => el('div', 'offer', el('div', 'paper', roll(el('div', 'text', itemCard(it, { worn: worn(it) })))), button({ label: t('Take', 'action'), kind: 'main', onPress: () => void take(it, i) })));
    const box = panel({ title: t("Tikhon's chest"), note: old(day) ? t`Open since ${dayName(day.chestDay)}. Pick one of three items` : t('Pick one of three items'), cls: 'meta chest', body: [el('div', 'three', ...offers)], foot: [closeButton(kit, CHEST, t('Choose later'))] });
    screens.show({ id: CHEST, root: box, onKey: readCard });
  }
  paint();
  screens.show({ id: ID, root, first: () => root.querySelector<HTMLElement>('.reward.open button') ?? root.querySelector<HTMLElement>('.trial:not(.passed) .button:not(:disabled)'), onKey: readCard, onClose });
  return { refresh: paint };
}
