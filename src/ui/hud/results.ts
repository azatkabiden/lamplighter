import type { Sim } from '../../core/api.ts';
import type { Item } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { scrapValue, xpToNext } from '../../data/formulas.ts';
import { STORAGE } from '../../data/rules.ts';
import { bar, button, clock, count, el, icons, itemCard, itemName, itemTile, list, nests, num, panel, roll, svg, WORDS } from '../kit/index.ts';
import type { Kit } from './host.ts';
import { difficultyName, newsLines, placeName, secret } from './words.ts';

type Result = 'win' | 'lost' | 'left';
const TITLE: Record<Result, string> = { win: 'Маяк горит', lost: 'Огонь погас', left: 'Назад к костру' };
const TRIAL: Record<Result, string> = { win: 'Испытание пройдено', lost: 'Испытание не пройдено', left: 'Назад к костру' };
const UNDO = 'KeyZ';

/**
 * Итоги вылазки. Читает mod.campaign.summary и news, вещи надевает и разбирает командами.
 * Щелчок и стрелки выбирают вещь, Enter и двойной щелчок надевают. Esc то же, что главная кнопка.
 */
export function openResults(s: Sim, { host, screens, notices }: Kit): void {
  const { profile: p, mod, run } = s.w, m = mod.campaign, sum = m.summary, home = run.kind === 'camp', firstRun = !p.beacons.dusk;
  // found помнит и то, чего уже нет: разобрали по дороге или потеряли в Бездне.
  const items = (sum?.found ?? run.found).map((uid) => s.loot.find(uid)).filter((it): it is Item => !!it).sort((a, b) => b.power - a.power);
  const gone = (sum?.found.length ?? 0) - items.length;
  const lostBelow = run.kind === 'abyss' && gone > 0;
  const below = run.kind === 'abyss' ? mod.abyss.lost?.embers ?? 0 : 0, short = gone > 0 || below > 0;
  const missing = lostBelow || below ? `Осталось внизу: ${[below > 0 && count(below, WORDS.ember), gone > 0 && count(gone, WORDS.item)].filter(Boolean).join(' и ')}.` : `Разобрано по дороге: ${count(gone, WORDS.item)}.`;
  const worn = (it: Item): Item | null => { const uid = p.worn[it.slot]; return uid ? s.loot.find(uid) : null; };
  const on = (it: Item): boolean => p.worn[it.slot] === it.uid, waits = (it: Item): boolean => !!p.parts.loot?.scrap?.uids.includes(it.uid);
  let picked: Item | null = items[0] ?? null;
  /** Почему кнопка погасла. '' значит можно. Решает всё равно sim. */
  const noWear = (it: Item): string => (on(it) ? 'уже на тебе' : p.wagon.includes(it) ? 'ждёт в повозке Галки, надеть можно в лагере' : !p.bag.includes(it) ? 'лежит в сундуке' : it.slot === 'armor' && s.hero.inCombat() ? 'броню в бою не сменить' : '');
  const noMelt = (it: Item): string => (!p.unlocked.includes('service:scrap') ? 'научит Захар' : on(it) ? 'на тебе' : it.temporary ? 'выдана на испытание' : it.locked ? 'под замком'
    : p.parts.loot?.lent[it.slot] === it.uid ? 'вернётся после испытания' : p.parts.enchants?.recut?.uid === it.uid ? 'Искра ждёт выбора чары' : s.hero.inCombat() ? 'сначала закончи бой' : '');

  // ─── Числа вылазки
  const fact = (icon: string, name: string, value: string): HTMLElement => el('div', 'fact', svg(icons[icon], 'glyph'), el('span', '', name), el('b', '', value));
  const secrets = home ? 0 : s.map.spots.filter((it) => it.kind === 'secret').length, grown = sum ? sum.levelTo - sum.levelFrom : 0;
  const xp = bar('lamp', 'Опыт до следующего уровня');
  xp.set(p.xp / xpToNext(p.level), `Уровень ${num(p.level)}`);
  const facts = el('div', 'facts paper', ...(sum ? [
    fact('clock', 'Время', clock(sum.seconds)), fact('skull', 'Врагов рассыпано', num(sum.kills)), fact('secret', 'Секреты', secrets ? `${num(sum.secrets)} из ${num(secrets)}` : num(sum.secrets)),
    fact('ember', 'Угольки', `+${num(sum.embers)}`), fact('xp', 'Опыт', `+${num(sum.xp)}`), xp.root,
    grown > 0 && el('p', 'grown', `+${count(grown, WORDS.level)}, +${count(grown, WORDS.point)} чар`),
  ] : [el('p', '', 'Итоги не сохранились. Опыт, угольки и вещи на месте.')]));

  // ─── Находки
  const detail = el('div', 'detail paper'), acts = el('div', 'acts');
  const wear = button({ label: 'Надеть', key: () => host.key('KeyE'), kind: 'quiet', onPress: () => putOn() }), melt = button({ label: 'Разобрать', key: () => host.key('KeyX'), kind: 'quiet', onPress: () => scrap() });
  const grid = list<Item>({
    key: (it) => it.uid, stamp: (it) => `${on(it)}${waits(it)}${worn(it)?.power}`, label: 'Находки', grid: true,
    empty: lostBelow ? 'Находки остались внизу.' : gone > 0 ? 'Находки разобраны по дороге.' : 'Вещей в этот раз нет.',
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
    detail.replaceChildren(...(it ? [itemCard(it, { worn: worn(it), on: on(it) })] : [el('p', 'empty', short ? missing : run.kind === 'trial' ? 'Награду за испытание дают раз в день.' : 'Угольки и опыт уже у тебя. Вещи чаще лежат в сундуках и у элитных.')]));
    acts.hidden = !it;
    if (!it) return;
    const held = document.activeElement, no = noWear(it), stop = noMelt(it);
    wear.set({ disabled: !!no, note: no });
    melt.set(waits(it) ? { label: 'Вернуть', note: 'ещё не поздно', disabled: false } : { label: 'Разобрать', note: stop || count(scrapValue(it), WORDS.ember), disabled: !!stop });
    // Кнопка под выбором погасла: выбор на вещь.
    if ((held === wear && wear.disabled) || (held === melt && melt.disabled)) focusPicked();
  }
  const focusPicked = (): void => (grid.root.children[Math.max(0, items.indexOf(picked!))] as HTMLElement | undefined)?.focus();
  const refuse = (): void => { screens.sound('ui.error'); notices.show({ id: 'refused', kind: 'error', text: 'Не вышло, вещь цела.', time: 3 }); paint(); };
  function putOn(): void {
    if (!picked || wear.disabled) { screens.sound('ui.error'); return; }
    host.send({ type: 'equip', uid: picked.uid });
    if (!on(picked)) { refuse(); return; }
    // Надели вещь, которая ждала разбора: возвращать больше нечего.
    if (!p.parts.loot?.scrap) notices.drop('scrap');
    screens.sound('ui.accept');
    paint();
  }
  function scrap(): void {
    if (!picked || melt.disabled) { screens.sound('ui.error'); return; }
    const it = picked, back = (): void => { host.send({ type: 'scrapUndo' }); notices.drop('scrap'); paint(); };
    if (waits(it)) { back(); return; }
    // Новый разбор завершает прежний: вещь с прошлого раза уже не вернуть.
    host.send({ type: 'scrap', uids: [it.uid] });
    if (!waits(it)) { refuse(); return; }
    screens.sound('ui.accept');
    notices.show({ id: 'scrap', icon: 'ember', title: itemName(it), text: `Разобрано: ${count(scrapValue(it), WORDS.ember)}`, time: 10, action: { label: 'Вернуть', code: UNDO, key: () => host.key(UNDO), onPress: back }, onEnd: commit });
    sweep();
    paint();
  }
  const commit = (): void => { notices.drop('scrap'); if (p.parts.loot?.scrap) host.send({ type: 'scrapCommit' }); sweep(); if (screens.top?.id === 'results') paint(); };
  /** Разобранного окончательно в списке больше нет. */
  function sweep(): void { for (let i = items.length - 1; i >= 0; i--) if (!s.loot.find(items[i].uid)) { if (picked === items[i]) picked = items[i + 1] ?? items[i - 1] ?? null; items.splice(i, 1); } }

  // ─── Что нового и низ
  const lines = newsLines(m.news.filter((key) => !secret(p, key))), wagon = p.wagon.length, over = wagon - STORAGE.wagon;
  const news = lines.length > 0 && el('section', 'fresh-news', el('h3', '', 'Что нового'), el('div', 'cards', ...lines.map((l) => el('div', 'line', l.icon, el('span', '', el('b', '', l.title), el('small', '', l.text))))));
  const warn = wagon > 0 && el('p', 'wagon', svg(icons.warn, 'glyph'), `Сумка и сундук полны, в повозке Галки ждёт ${count(wagon, WORDS.item)}.${over > 0 ? ` Чтобы выйти снова, разбери ещё ${count(over, WORDS.item)}.` : ''}`);
  const go = button({
    label: home ? 'К костру' : firstRun ? 'Начать тропу заново' : 'В лагерь', kind: 'main', icon: 'rest',
    onPress: () => {
      screens.sound('ui.accept');
      commit();
      if (home) { screens.close('results'); return; }
      go.disabled = true;
      host.send({ type: 'goHome' });
      // Увезла сборка: новое место закроет экран само. Осталась на месте: отказ.
      setTimeout(() => { if (!go.isConnected || m.away) return; go.disabled = false; go.focus(); notices.show({ id: 'home', kind: 'error', title: 'Дорога не открылась', text: 'Находки целы. Нажми ещё раз.' }); }, 400);
    },
  });
  const level = sum && run.kind !== 'trial' && data.levels[sum.level] ? `${data.levels[sum.level].name} · ${difficultyName(sum.difficulty)}` : placeName(run);
  const result = sum?.result ?? (run.over || 'left') as Result;
  const root = panel({
    title: result === 'left' && firstRun ? 'Тропа подождёт' : run.kind === 'trial' ? TRIAL[result] : result === 'win' && (run.kind === 'abyss' || !data.levels[sum?.level ?? run.level]) ? 'Добыча твоя' : TITLE[result], note: level, cls: `results ${result}${items.length ? '' : ' bare'}`,
    body: [el('div', 'columns', facts, el('div', 'finds', el('h3', '', 'Находки ', items.length > 0 && el('small', '', num(items.length))), grid.root, short && items.length > 0 && el('p', 'missing', missing)), el('div', 'side', roll(detail)), news)], foot: [warn || el('span'), go, acts],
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
