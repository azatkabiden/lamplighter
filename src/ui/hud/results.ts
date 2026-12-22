import type { Sim } from '../../core/api.ts';
import type { Item } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { scrapValue, xpToNext } from '../../data/formulas.ts';
import { STORAGE } from '../../data/rules.ts';
import { bar, button, clock, count, el, icons, itemCard, itemName, itemTile, list, num, panel, svg, WORDS } from '../kit/index.ts';
import type { Kit } from './host.ts';
import { difficultyName, newsLine, placeName } from './words.ts';

const TITLE = { win: 'Маяк горит', lost: 'Огонь погас', left: 'Назад к костру' };

/** Итоги вылазки. Читает mod.campaign.summary и news, вещи надевает и разбирает командами. */
export function openResults(s: Sim, { host, screens, notices }: Kit): void {
  const { profile: p, mod, run } = s.w, m = mod.campaign, sum = m.summary, home = run.kind === 'camp', firstRun = !p.beacons.dusk;
  // found помнит и то, что по дороге разобрали.
  const items = (sum?.found ?? run.found).map((uid) => s.loot.find(uid)).filter((it): it is Item => !!it).sort((a, b) => b.power - a.power);
  const gone = (sum?.found.length ?? 0) - items.length;
  const worn = (it: Item): Item | null => { const uid = p.worn[it.slot]; return uid ? s.loot.find(uid) : null; };
  const on = (it: Item): boolean => p.worn[it.slot] === it.uid, waits = (it: Item): boolean => !!p.parts.loot?.scrap?.uids.includes(it.uid);
  let picked: Item | null = items[0] ?? null;

  // ─── Числа вылазки
  const fact = (icon: string, name: string, value: string): HTMLElement => el('div', 'fact', svg(icons[icon], 'glyph'), el('span', '', name), el('b', '', value));
  const secrets = home ? 0 : s.map.spots.filter((it) => it.kind === 'secret').length, grown = sum ? sum.levelTo - sum.levelFrom : 0;
  const xp = bar('lamp', 'Опыт до следующего уровня');
  xp.set(p.xp / xpToNext(p.level), `Уровень ${num(p.level)}`);
  const facts = el('div', 'facts paper', ...(sum ? [
    fact('clock', 'Время', clock(sum.seconds)), fact('skull', 'Рассыпано', num(sum.kills)), fact('secret', 'Секреты', secrets ? `${num(sum.secrets)} из ${num(secrets)}` : num(sum.secrets)),
    fact('ember', 'Угольки', `+${num(sum.embers)}`), fact('xp', 'Опыт', `+${num(sum.xp)}`), xp.root,
    grown > 0 && el('p', 'grown', `+${count(grown, WORDS.level)}, +${count(grown, WORDS.point)} чар`),
  ] : [el('p', '', 'Итоги не сохранились. Опыт, угольки и вещи на месте.')]));

  // ─── Находки
  const detail = el('div', 'detail paper'), acts = el('div', 'acts');
  const wear = button({ label: 'Надеть', key: host.key('KeyE'), kind: 'quiet', onPress: () => putOn() }), melt = button({ label: 'Разобрать', key: host.key('KeyX'), kind: 'quiet', onPress: () => scrap() });
  const grid = list<Item>({
    key: (it) => it.uid, stamp: (it) => `${on(it)}${waits(it)}${worn(it)?.power}`, label: 'Находки', grid: true,
    empty: gone > 0 ? 'Находки разобраны по дороге.' : 'Вещей в этот раз нет.',
    row: (it) => {
      const node = itemTile(it, { worn: worn(it), on: on(it), onPress: () => { if (!on(it)) putOn(); } });
      node.classList.toggle('waits', waits(it));
      node.addEventListener('focus', () => { if (picked !== it) { picked = it; paint(); } });
      return node;
    },
  });
  const canScrap = p.unlocked.includes('service:scrap');
  function paint(): void {
    grid.set(items);
    [...grid.root.querySelectorAll('.tile')].forEach((n, i) => n.classList.toggle('picked', items[i] === picked));
    const it = picked;
    detail.replaceChildren(...(it ? [itemCard(it, { worn: worn(it), on: on(it) })] : [el('p', 'empty', gone > 0 ? `Разобрано по дороге: ${count(gone, WORDS.item)}.` : 'Угольки и опыт уже у тебя. Вещи чаще лежат в сундуках и у элитных.')]));
    acts.hidden = !it;
    if (!it) return;
    const held = document.activeElement, bag = p.bag.includes(it);
    wear.disabled = on(it) || waits(it) || !bag;
    melt.hidden = !canScrap;
    melt.disabled = on(it) || it.locked || it.temporary;
    melt.querySelector('.label')!.replaceChildren(waits(it) ? 'Вернуть' : 'Разобрать', el('small', '', waits(it) ? 'ещё не поздно' : count(scrapValue(it), WORDS.ember)));
    // Кнопка под выбором погасла: выбор на вещь.
    if ((held === wear && wear.disabled) || (held === melt && melt.disabled)) focusPicked();
  }
  const focusPicked = (): void => (grid.root.children[Math.max(0, items.indexOf(picked!))] as HTMLElement | undefined)?.focus();
  function putOn(): void {
    if (!picked || wear.disabled) { screens.sound('ui.error'); return; }
    host.send({ type: 'equip', uid: picked.uid });
    screens.sound('ui.accept');
    paint();
  }
  function scrap(): void {
    if (!picked || melt.hidden || melt.disabled) { screens.sound('ui.error'); return; }
    const it = picked, back = (): void => { host.send({ type: 'scrapUndo' }); notices.drop('scrap'); paint(); };
    if (waits(it)) { back(); return; }
    // Новый разбор завершает прежний: вещь с прошлого раза уже не вернуть.
    host.send({ type: 'scrap', uids: [it.uid] });
    if (!waits(it)) { screens.sound('ui.error'); return; }
    screens.sound('ui.accept');
    notices.show({ id: 'scrap', icon: 'ember', title: itemName(it), text: `Разобрано: ${count(scrapValue(it), WORDS.ember)}`, time: 10, action: { label: 'Вернуть', onPress: back }, onEnd: commit });
    sweep();
    paint();
  }
  const commit = (): void => { notices.drop('scrap'); if (p.parts.loot?.scrap) host.send({ type: 'scrapCommit' }); sweep(); if (screens.top?.id === 'results') paint(); };
  /** Разобранного окончательно в списке больше нет. */
  function sweep(): void { for (let i = items.length - 1; i >= 0; i--) if (!s.loot.find(items[i].uid)) { if (picked === items[i]) picked = items[i + 1] ?? items[i - 1] ?? null; items.splice(i, 1); } }

  // ─── Что нового и низ
  const lines = m.news.map(newsLine).filter((l) => !!l), wagon = p.wagon.length, over = wagon - STORAGE.wagon;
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
  const level = sum && data.levels[sum.level] ? `${data.levels[sum.level].name} · ${difficultyName(sum.difficulty)}` : placeName(run);
  const result = sum?.result ?? (run.over || 'left');
  const root = panel({
    title: result === 'left' && firstRun ? 'Тропа подождёт' : result === 'win' && !data.levels[sum?.level ?? run.level] ? 'Пройдено' : TITLE[result], note: level, cls: `results ${result}`,
    body: [el('div', 'columns', facts, el('div', 'finds', el('h3', '', 'Находки ', items.length > 0 && el('small', '', num(items.length))), grid.root), el('div', 'side', detail), news)], foot: [warn || el('span'), go, acts],
  });
  acts.append(wear, melt);
  paint();
  screens.show({
    id: 'results', root, closable: false, guard: 500, first: () => go, onClose: () => { if (p.parts.loot?.scrap) commit(); },
    onKey(e) { if (e.repeat || !picked) return false; if (e.code === 'KeyE') { putOn(); return true; } if (e.code === 'KeyX') { scrap(); return true; } return false; },
  });
}
