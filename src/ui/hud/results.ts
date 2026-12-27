import { t } from '../../core/text.ts';
import type { Sim } from '../../core/api.ts';
import type { Item } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { scrapValue, xpToNext } from '../../data/formulas.ts';
import { STORAGE } from '../../data/rules.ts';
import { bar, button, clock, count, el, icons, itemCard, itemName, itemTile, list, nests, num, panel, roll, svg, WORDS } from '../kit/index.ts';
import type { Kit } from './host.ts';
import { difficultyName, newsLines, placeName, secret } from './words.ts';

type Result = 'win' | 'lost' | 'left';
const TITLE: Record<Result, string> = { win: t('The beacon is lit'), lost: t('The fire went out'), left: t('Back to the fire') };
const TRIAL: Record<Result, string> = { win: t('Trial complete'), lost: t('Trial failed'), left: t('Back to the fire') };
const UNDO = 'KeyZ';

/**
 * Run results. Reads mod.campaign.summary and news, equips and salvages items via commands.
 * Click and arrows select an item, Enter and double click equip. Esc same as the main button.
 */
export function openResults(s: Sim, { host, screens, notices }: Kit): void {
  const { profile: p, mod, run } = s.w, m = mod.campaign, sum = m.summary, home = run.kind === 'camp', firstRun = !p.beacons.dusk;
  // found remembers what's gone too: salvaged on the way or lost in the Abyss.
  const items = (sum?.found ?? run.found).map((uid) => s.loot.find(uid)).filter((it): it is Item => !!it).sort((a, b) => b.power - a.power);
  const gone = (sum?.found.length ?? 0) - items.length;
  const lostBelow = run.kind === 'abyss' && gone > 0;
  const below = run.kind === 'abyss' ? mod.abyss.lost?.embers ?? 0 : 0, short = gone > 0 || below > 0;
  const missing = lostBelow || below ? t`Left below: ${[below > 0 && count(below, WORDS.ember), gone > 0 && count(gone, WORDS.item)].filter(Boolean).join(t(' and '))}.` : t`Salvaged on the way: ${count(gone, WORDS.item)}.`;
  const worn = (it: Item): Item | null => { const uid = p.worn[it.slot]; return uid ? s.loot.find(uid) : null; };
  const on = (it: Item): boolean => p.worn[it.slot] === it.uid, waits = (it: Item): boolean => !!p.parts.loot?.scrap?.uids.includes(it.uid);
  let picked: Item | null = items[0] ?? null;
  /** Why a button is disabled. '' means allowed. sim decides anyway. */
  const noWear = (it: Item): string => (on(it) ? t('already equipped') : p.wagon.includes(it) ? t("waiting in Galka's wagon, equip it at camp") : !p.bag.includes(it) ? t('in the chest') : it.slot === 'armor' && s.hero.inCombat() ? t("can't change armor in combat") : '');
  const noMelt = (it: Item): string => (!p.unlocked.includes('service:scrap') ? t('Zahar will teach you') : on(it) ? t('equipped') : it.temporary ? t('on loan for the trial') : it.locked ? t('locked')
    : p.parts.loot?.lent[it.slot] === it.uid ? t('returns after the trial') : p.parts.enchants?.recut?.uid === it.uid ? t('Spark awaits your charm choice') : s.hero.inCombat() ? t('finish the fight first') : '');

  // ─── Run numbers
  const fact = (icon: string, name: string, value: string): HTMLElement => el('div', 'fact', svg(icons[icon], 'glyph'), el('span', '', name), el('b', '', value));
  const secrets = home ? 0 : s.map.spots.filter((it) => it.kind === 'secret').length, grown = sum ? sum.levelTo - sum.levelFrom : 0;
  const xp = bar('lamp', t('XP to next level'));
  xp.set(p.xp / xpToNext(p.level), t`Level ${num(p.level)}`);
  const facts = el('div', 'facts paper', ...(sum ? [
    fact('clock', t('Time'), clock(sum.seconds)), fact('skull', t('Enemies scattered'), num(sum.kills)), fact('secret', t('Secrets'), secrets ? t`${num(sum.secrets)} of ${num(secrets)}` : num(sum.secrets)),
    fact('ember', t('Embers'), `+${num(sum.embers)}`), fact('xp', t('XP'), `+${num(sum.xp)}`), xp.root,
    grown > 0 && el('p', 'grown', t`+${count(grown, WORDS.level)}, +${count(grown, WORDS.point)} for charms`),
  ] : [el('p', '', t("The results weren't saved. XP, embers and items are safe."))]));

  // ─── Finds
  const detail = el('div', 'detail paper'), acts = el('div', 'acts');
  const wear = button({ label: t('Equip'), key: () => host.key('KeyE'), kind: 'quiet', onPress: () => putOn() }), melt = button({ label: t('Salvage'), key: () => host.key('KeyX'), kind: 'quiet', onPress: () => scrap() });
  const grid = list<Item>({
    key: (it) => it.uid, stamp: (it) => `${on(it)}${waits(it)}${worn(it)?.power}`, label: t('Finds'), grid: true,
    empty: lostBelow ? t('The finds stayed below.') : gone > 0 ? t('The finds were salvaged on the way.') : t('No items this time.'),
    row: (it) => {
      const node = itemTile(it, { worn: worn(it), on: on(it), onPick: () => { if (picked !== it) { picked = it; paint(); } }, onUse: () => putOn() });
      node.classList.toggle('waits', waits(it));
      return node;
    },
  });
  function paint(): void {
    grid.set(items);
    [...grid.root.querySelectorAll('.tile')].forEach((n, i) => n.classList.toggle('picked', items[i] === picked));
    const it = picked;
    detail.replaceChildren(...(it ? [itemCard(it, { worn: worn(it), on: on(it) })] : [el('p', 'empty', short ? missing : run.kind === 'trial' ? t('The trial reward comes once a day.') : t('Embers and XP are already yours. Items are mostly in chests and on elites.'))]));
    acts.hidden = !it;
    if (!it) return;
    const held = document.activeElement, no = noWear(it), stop = noMelt(it);
    wear.set({ disabled: !!no, note: no });
    melt.set(waits(it) ? { label: t('Undo'), note: t('not too late'), disabled: false } : { label: t('Salvage'), note: stop || count(scrapValue(it), WORDS.ember), disabled: !!stop });
    // Button under selection disabled: selection to the item.
    if ((held === wear && wear.disabled) || (held === melt && melt.disabled)) focusPicked();
  }
  const focusPicked = (): void => (grid.root.children[Math.max(0, items.indexOf(picked!))] as HTMLElement | undefined)?.focus();
  const refuse = (): void => { screens.sound('ui.error'); notices.show({ id: 'refused', kind: 'error', text: t("That didn't work, the item is safe."), time: 3 }); paint(); };
  function putOn(): void {
    if (!picked || wear.disabled) { screens.sound('ui.error'); return; }
    host.send({ type: 'equip', uid: picked.uid });
    if (!on(picked)) { refuse(); return; }
    // Equipped an item awaiting salvage: nothing more to return.
    if (!p.parts.loot?.scrap) notices.drop('scrap');
    screens.sound('ui.accept');
    paint();
  }
  function scrap(): void {
    if (!picked || melt.disabled) { screens.sound('ui.error'); return; }
    const it = picked, back = (): void => { host.send({ type: 'scrapUndo' }); notices.drop('scrap'); paint(); };
    if (waits(it)) { back(); return; }
    // A new salvage finishes the previous: the last item can't be returned.
    host.send({ type: 'scrap', uids: [it.uid] });
    if (!waits(it)) { refuse(); return; }
    screens.sound('ui.accept');
    notices.show({ id: 'scrap', icon: 'ember', title: itemName(it), text: t`Salvaged: ${count(scrapValue(it), WORDS.ember)}`, time: 10, action: { label: t('Undo'), code: UNDO, key: () => host.key(UNDO), onPress: back }, onEnd: commit });
    sweep();
    paint();
  }
  const commit = (): void => { notices.drop('scrap'); if (p.parts.loot?.scrap) host.send({ type: 'scrapCommit' }); sweep(); if (screens.top?.id === 'results') paint(); };
  /** Finally salvaged ones are no longer in the list. */
  function sweep(): void { for (let i = items.length - 1; i >= 0; i--) if (!s.loot.find(items[i].uid)) { if (picked === items[i]) picked = items[i + 1] ?? items[i - 1] ?? null; items.splice(i, 1); } }

  // ─── What's new and bottom
  const lines = newsLines(m.news.filter((key) => !secret(p, key))), wagon = p.wagon.length, over = wagon - STORAGE.wagon;
  const news = lines.length > 0 && el('section', 'fresh-news', el('h3', '', t("What's new")), el('div', 'cards', ...lines.map((l) => el('div', 'line', l.icon, el('span', '', el('b', '', l.title), el('small', '', l.text))))));
  const warn = wagon > 0 && el('p', 'wagon', svg(icons.warn, 'glyph'), t`Bag and chest are full, ${count(wagon, WORDS.item)} waiting in Galka's wagon.${over > 0 ? t` To head out again, salvage ${count(over, WORDS.item)}.` : ''}`);
  const go = button({
    label: home ? t('To the fire') : firstRun ? t('Restart the trail') : t('To camp'), kind: 'main', icon: 'rest',
    onPress: () => {
      screens.sound('ui.accept');
      commit();
      if (home) { screens.close('results'); return; }
      go.disabled = true;
      host.send({ type: 'goHome' });
      // Assembly took us away: the new place closes the screen itself. Stayed put: refusal.
      setTimeout(() => { if (!go.isConnected || m.away) return; go.disabled = false; go.focus(); notices.show({ id: 'home', kind: 'error', title: t("The road didn't open"), text: t('Your finds are safe. Press again.') }); }, 400);
    },
  });
  const level = sum && run.kind !== 'trial' && data.levels[sum.level] ? `${data.levels[sum.level].name} · ${difficultyName(sum.difficulty)}` : placeName(run);
  const result = sum?.result ?? (run.over || 'left') as Result;
  const root = panel({
    title: result === 'left' && firstRun ? t('The trail can wait') : run.kind === 'trial' ? TRIAL[result] : result === 'win' && (run.kind === 'abyss' || !data.levels[sum?.level ?? run.level]) ? t('The loot is yours') : TITLE[result], note: level, cls: `results ${result}${items.length ? '' : ' bare'}`,
    body: [el('div', 'columns', facts, el('div', 'finds', el('h3', '', t('Finds '), items.length > 0 && el('small', '', num(items.length))), grid.root, short && items.length > 0 && el('p', 'missing', missing)), el('div', 'side', roll(detail)), news)], foot: [warn || el('span'), go, acts],
  });
  nests(roll(grid.root));
  acts.append(wear, melt);
  paint();
  screens.show({
    id: 'results', root, closable: false, guard: 500, first: () => go, onClose: () => { if (p.parts.loot?.scrap) commit(); },
    onKey(e) {
      if (e.code === 'Escape') { if (!e.repeat) go.click(); return true; }
      if (e.repeat || !picked) return false;
      if (e.code === 'KeyE') { putOn(); return true; } if (e.code === 'KeyX') { scrap(); return true; }
      return false;
    },
  });
}
