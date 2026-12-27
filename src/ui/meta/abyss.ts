import { t } from '../../core/text.ts';
import type { Sim } from '../../core/api.ts';
import { abyssConditions, abyssLoot, abyssPower, abyssRules } from '../../data/formulas.ts';
import { shadow } from '../../data/bosses.ts';
import { data } from '../../data/index.ts';
import { ABYSS, DIFFICULTY, STORAGE } from '../../data/rules.ts';
import { button, count, el, icons, num, panel, percent, picture, roll, svg, WORDS } from '../kit/index.ts';
import { ask, blocked, closeButton, launch, rolling, warning } from './host.ts';
import type { Kit } from './host.ts';
import { conditionIcons } from './icons.ts';
import { abyssPart, abyssRun } from './needs.ts';
import { conditionLine } from './trials.ts';

const ID = 'abyss', REST = 'abyss-rest';
const fact = (icon: string, name: string, value: string): HTMLElement => el('div', 'fact', svg(icons[icon], 'glyph'), el('span', '', name), el('b', '', value));

/** Ignat's entry: where to start from, records, conditions. */
export function openAbyss(s: Sim, kit: Kit): void {
  const { screens } = kit, p = s.w.profile;
  if (!p.unlocked.includes('service:abyss')) {
    const root = panel({ title: t('The Abyss'), cls: 'meta bare', body: [el('div', 'nothing', svg(icons.lock, 'picture p96'), el('p', '', t('The descent is closed. It opens once the last beacon on Dusk is lit.')))], foot: [closeButton(kit, ID)] });
    screens.show({ id: ID, root });
    return;
  }
  const { starts, records } = abyssPart(p), best = p.counters['abyss.best'] ?? 0, mine = Math.round(s.hero.power()), stop = blocked(s);
  // Deepest of those within reach.
  let from = starts.filter((f) => abyssPower(f) <= mine).at(-1) ?? starts[0];
  const about = el('div', 'about-start paper'), rows = starts.map((f) => {
    const n = abyssConditions(f), ok = abyssPower(f) <= mine, b = el('button', 'row start', el('i', 'dot'), el('span', 'label', t`From floor ${num(f)}`, el('small', '', n ? count(n, WORDS.condition) : t('no conditions'))), el('span', `need ${ok ? 'ok' : 'hard'}`, el('small', '', t('Power')), el('b', '', num(abyssPower(f)))));
    b.type = 'button';
    b.setAttribute('role', 'radio');
    // A press selects, not movement: the mouse on the way to a button won't change the floor.
    b.addEventListener('click', () => { from = f; screens.sound('ui.accept'); paint(); go.focus(); });
    return b;
  });
  const go = button({ label: t('Descend'), kind: 'main', icon: 'lamp', disabled: !!stop, onPress: () => launch(s, kit, go, { type: 'abyssStart', floor: from }) });
  function paint(): void {
    rows.forEach((r, i) => { r.setAttribute('aria-checked', String(starts[i] === from)); r.classList.toggle('picked', starts[i] === from); });
    const need = abyssPower(from), n = abyssConditions(from), boss = Math.ceil(from / ABYSS.bossEvery) * ABYSS.bossEvery;
    about.replaceChildren(
      el('h3', '', t`From floor ${num(from)}`),
      el('div', 'facts', fact('level', t('Power needed'), num(need)), fact('person', t('Your Power'), num(mine)), fact('skull', t('Rules'), DIFFICULTY[abyssRules(from)].name), fact('beacon', t('Next boss'), t`Floor ${num(boss)}`), fact('rest', t('Campfire'), t`every ${count(ABYSS.restEvery, WORDS.floor)}`)),
      el('p', `verdict ${need <= mine ? 'ok' : 'hard'}`, svg(icons[need <= mine ? 'check' : 'warn'], 'glyph'), need <= mine ? t('Within reach.') : t`${num(need - mine)} short, it'll be tough.`),
    );
  }
  paint();
  const top = abyssLoot(p.beacons), next = p.beacons.night >= 15 ? t('Darkness', 'object') : t('Night');
  // What neither depth nor passed difficulty opened yet.
  const later = ABYSS.opens.map((f, i) => ({ f, by: [t('Night'), t('Darkness', 'object')][i] })).find((o) => !starts.includes(o.f));
  const list = roll(el('div', 'starts', ...rows));
  list.setAttribute('role', 'radiogroup');
  list.setAttribute('aria-label', t('Where to start'));
  const medals = Object.values(data.melee).map((f) => el('div', `medal${records[f.id] ? '' : ' none'}`, el('span', 'nest', picture('item', f.id, 48)), el('span', '', el('small', '', f.name), el('b', '', records[f.id] ? t`Floor ${num(records[f.id])}` : t('none yet')))));
  const root = panel({
    title: t('The Abyss'), note: best ? t`Deepest: floor ${num(best)}` : t("It's dark below. But there's someone waiting up top."), cls: 'meta abyss',
    body: [
      stop && warning(stop),
      el('div', 'halls', el('section', '', el('h3', '', t('Where to start')), list, later && el('small', 'later', t`Clear ${later.by} and you can start from floor ${num(later.f)}.`)), about, el('section', '', el('h3', '', t('Weapon records')), el('div', 'medals', ...medals))),
      el('p', 'law', svg(icons.warn, 'glyph'), el('span', '', t`At a campfire you can take it all. Die or leave early, and you lose ${percent(ABYSS.loss)} of the descent's embers and items. XP stays.${top < Infinity ? t` Items here won't go above ${num(top)} until you clear ${next}.` : ''}`)),
      el('section', '', el('h3', '', t('Conditions '), el('small', '', t`from floor ${ABYSS.conditionFrom}, one more every ${count(ABYSS.conditionEvery, WORDS.floor)}, up to ${num(ABYSS.conditionMax)} at once`)), el('ul', 'conditions wide', ...Object.keys(data.conditions).map(conditionLine))),
    ],
    foot: [closeButton(kit, ID), go],
  });
  screens.show({ id: ID, root: rolling(root), first: () => (stop ? rows[starts.indexOf(from)] : go) });
  rows[starts.indexOf(from)]?.scrollIntoView({ block: 'nearest' });
}

/** Campfire: take or risk. Esc leaves you by the fire, the choice waits. */
export function openAbyssRest(s: Sim, kit: Kit): void {
  const { screens, notices, host } = kit, a = abyssRun(s);
  if (!a) return;
  const { profile: p } = s.w, floor = s.abyss.depth(), seen = [...new Set(a.ahead.flatMap((f) => f.conditions))], grows = a.nextBonus > a.bonus, empty = !a.stake.embers && !a.stake.items;
  const loot = (o: { embers: number; items: number }): string => t`${count(o.embers, WORDS.ember)} and ${count(o.items, WORDS.item)}`;
  const decide = (risk: boolean): void => {
    screens.sound('ui.accept');
    host.send({ type: 'abyssChoice', risk });
    if (abyssRun(s) && !s.w.run.over) { screens.sound('ui.error'); notices.show({ id: 'rest', kind: 'error', title: t('Choice not accepted'), text: t('Your loot is safe. Try again.') }); return; }
    screens.close(REST);
  };
  const take = button({ label: t('Take'), kind: 'main', icon: 'chest', note: empty ? t('the descent ends') : t("the descent ends, it's all yours"), onPress: () => decide(false) });
  const risk = button({
    label: t('Take the risk'), icon: 'lamp', note: t`${count(a.ahead.length, WORDS.floor)} more with no campfire`,
    onPress: () => void ask(kit, { title: t('Take the risk?'), text: empty ? t('Nothing to lose yet, but the next campfire is a long way off.') : t`Die or leave before the campfire, and you lose ${loot(a.lose)}.`, yes: t('Take the risk'), no: t('Never mind') }).then((yes) => { if (yes) decide(true); }),
  });
  const full = p.bag.length >= STORAGE.bag && p.chest.length >= STORAGE.chest, carts = count(p.wagon.length, WORDS.item);
  const root = panel({
    title: t('Campfire'), note: t`Floor ${num(floor)} is behind you. Health is full, it's dark below.`, cls: 'meta rest',
    body: [el('div', 'two',
      el('section', 'way paper', el('h3', '', t('Return with the loot')),
        el('div', 'facts', fact('ember', t('Embers'), num(a.stake.embers)), fact('bag', t('Items'), num(a.stake.items))),
        el('p', '', empty ? t('No loot this time. The XP is already yours.') : t('None of this can be lost now. The XP is yours, too.')),
        p.wagon.length > 0 && warning(full ? t`Bag and chest are full. The rest is in Galka's wagon: ${carts}.` : t`Awaiting salvage in Galka's wagon: ${carts}.`)),
      el('section', 'way dark', el('h3', '', t('Go deeper')),
        el('div', 'facts', fact('star', grows ? t('Loot bonus') : t('The bonus is already at its highest'), grows ? a.bonus ? `+${percent(a.bonus)} → +${percent(a.nextBonus)}` : `+${percent(a.nextBonus)}` : `+${percent(a.bonus)}`), !empty && fact('warn', t('At stake'), loot(a.lose))),
        el('div', 'ahead', ...a.ahead.map((f) => el('div', 'floor', el('b', '', t`Floor ${num(f.floor)}`), el('span', '', el('small', '', t('Power ')), num(f.power)), el('span', 'marks-of', ...f.conditions.map((id) => { const i = svg(conditionIcons[id] ?? icons.warn, 'glyph'); i.title = data.conditions[id]?.name ?? ''; return i; })), !!f.boss && el('span', 'boss-ahead', svg(icons.skull, 'glyph'), f.floor === ABYSS.shadowFloor ? shadow.name : data.bosses[f.boss]?.name ?? t('Boss'))))),
        seen.length > 0 && el('ul', 'conditions', ...seen.map(conditionLine))))],
    foot: [take, risk, closeButton(kit, REST, t('Sit a while longer'))],
  });
  screens.show({ id: REST, root: rolling(root), guard: 400, first: () => take });
}
