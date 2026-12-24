// Сверка надписей с миром и данными: сам ничего не проверяет, зовут truth и after. Ожидаемое считается здесь заново, из профиля и таблиц, а не кодом экранов.
import assert from 'node:assert/strict';
import type { Page } from 'playwright-core';
import type { Item, Slot } from '../../core/types.ts';
import { charmCost, growth, MAX_UPGRADES, RARITY, recutCost, scrapValue, transferCost, upgradeCost } from '../../data/formulas.ts';
import { data } from '../../data/index.ts';
import { HERO, SHOP, STORAGE } from '../../data/rules.ts';
import type { State } from './page/states.ts';
import { each, go, page, problems } from './stand.test.ts';
import type { P } from './stand.test.ts';

// ─── Что на экране

interface Tile { label: string; power: string; up: boolean; down: boolean; lock: boolean; fresh: boolean; on: boolean; waits: boolean; picked: boolean; marked: boolean }
interface Seen {
  p: P & { level: number; potion: string; lenses: string[] }; power: number; hp: number; points: number; time: number; cools: Record<string, { ready: number }>; combat: boolean; junk: string[]; artifactsOpen: boolean;
  id: string; tab: string; badges: string[]; embers: string; size: string; full: boolean; lists: Tile[][]; gear: Tile[]; arts: string[]; facts: string[]; filters: string[];
  heads: { text: string; full: boolean }[]; foot: string; alarm: string; deeds: Record<string, { note: string; off: boolean }>;
  side: { name: string; kind: string; force: string; versus: string; about: string[]; charms: { name: string; text: string; pips: number }[]; beside: string; remark: string; joke: string; changes: string[][]; pegs: number; price: string; dear: boolean; lines: string[][]; sum: string[]; empty: string };
  charm: { head: string; under: string; state: string; works: boolean; places: { options: { name: string; text: string; on: boolean }[]; steps: string[][] }[] } | null;
  wares: { name: string; small: string; versus: string; cost: string; dear: boolean; lack: string; picked: boolean; pips: number; text: string; same: boolean }[]; what: string;
}
/** Снимок экрана и мира одним взглядом. tour: пройти по стольким местам каждой сетки и полки и снять каждое. */
export const look = (on: Page = page, tour = 0): Promise<Seen[]> => on.evaluate((tour) => {
  const ui = (window as any).__ui, flat = (t: string | null | undefined): string => (t ?? '').replaceAll('\u00a0', ' ').trim();
  const read = (): any => {
    const root = document.querySelector<HTMLElement>('.screen:not(.leaving) .items')!, s = ui.sim, all = (sel: string, at: ParentNode = root): HTMLElement[] => [...at.querySelectorAll<HTMLElement>(sel)].filter((n) => !n.closest('[hidden]')), one = (sel: string, at?: ParentNode): string => flat(all(sel, at)[0]?.textContent), has = (n: Element, sel: string): boolean => !!n.querySelector(sel);
    const tile = (n: HTMLElement): any => ({ label: flat(n.getAttribute('aria-label')), power: one('.power', n), up: has(n, '.trend') && /сильнее/.test(n.getAttribute('aria-label')!), down: has(n, '.trend') && /слабее/.test(n.getAttribute('aria-label')!), lock: has(n, '.locked'), fresh: has(n, '.fresh'), on: has(n, '.on'), waits: n.classList.contains('waits'), picked: n.classList.contains('picked'), marked: has(n, '.marked') });
    const side = all('.side')[0] ?? document.createElement('div'), board = all('.charm-board')[0], label = (n: HTMLElement): string => flat(n.querySelector('.label')!.firstChild!.textContent);
    const texts = (sel: string, at?: ParentNode): string[] => all(sel, at).map((n) => flat(n.textContent)), pips = (n: ParentNode): number => n.querySelectorAll('.pips .full').length;
    return {
      p: structuredClone(s.w.profile), power: s.hero.power(), hp: s.hero.actor().maxHp, points: s.enchants.points(), time: s.w.time, cools: structuredClone(s.w.cooldowns), combat: s.hero.inCombat(), junk: s.loot.junk().map((it: any) => it.uid), artifactsOpen: s.campaign.unlocked('shop:artifacts'),
      id: root.closest<HTMLElement>('.screen')!.dataset.screen, tab: flat(all('[role=tab][aria-selected=true]')[0]?.firstChild?.textContent), badges: all('[role=tab]').map((n) => `${flat(n.firstChild!.textContent)} ${flat(n.querySelector('.badge')?.textContent)}`.trim()), embers: one('.counter b'), size: one('.sums .size'), full: all('.sums .size')[0]?.classList.contains('full') ?? false,
      lists: all('.list:not(.relics .list)').map((l) => all('.tile', l).map(tile)), gear: all('.gear:not(.arts)>*').map(tile), arts: all('.arts>*').map((n) => flat(n.getAttribute('aria-label'))), facts: texts('.body-facts b'), filters: texts('.filters .label'),
      heads: all('.store h3').map((n) => ({ text: flat(n.textContent), full: n.classList.contains('full') })), foot: one('.foot>.size:not(.full)'), alarm: one('.foot>.full'),
      deeds: Object.fromEntries(all('.deed').map((n) => [label(n), { note: one('.label small', n), off: n.hasAttribute('aria-disabled') }])),
      side: { name: one('.card h3', side) || one('h3:not(.sum)', side), kind: one('.kind', side), force: one('.force', side), versus: one('.card .versus', side), about: texts('.about', side), charms: all('.charm', side).map((n) => ({ name: one('b', n), text: flat(n.lastElementChild!.textContent), pips: pips(n) })), beside: one('.beside', side), remark: one('.remark', side), joke: one('.joke', side), changes: all('.change', side).map((n) => all('span,b', n).map((k) => flat(k.textContent))), pegs: side.querySelectorAll('.pegs .full').length, price: one('.price', side), dear: has(side, '.price.dear'), lines: all('.line-item', side).map((n) => all('span>b,small,b', n).map((k) => flat(k.textContent)).filter((v, i, a) => a.indexOf(v) === i)), sum: texts('.sum>*', side), empty: one('.empty', side) },
      charm: board && all('.charm-head', board).length ? { head: one('h3', board), under: one('.charm-head div p', board), state: one('.state', board), works: has(board, '.state.works'), places: all('.place', board).map((n) => ({ options: all('.option', n).map((o) => ({ name: one('b', o), text: one('b+span', o), on: o.getAttribute('aria-pressed') === 'true' && has(o, '.tick') })), steps: all('.step', n).map((k) => [one('b', k), one('small', k), k.classList.contains('full') ? 'full' : '']) })) } : null,
      wares: all('.ware').map((n) => ({ name: one('b', n), small: texts('small', n).filter((t) => !t.startsWith('не хватает')).join(' '), versus: one('.what .versus', n), cost: one('.cost b', n), dear: has(n, '.cost.dear'), lack: one('.cost small', n), picked: n.classList.contains('picked'), pips: pips(n), text: one('b+span', n), same: has(n, ':scope>.versus.same') })), what: one('.what-line'),
    };
  };
  const out = [read()];
  if (tour) {
    const spots = (): HTMLElement[][] => [...document.querySelectorAll('.screen:not(.leaving) .items :is(.list,.shelf,.three)')].map((l) => [...l.querySelectorAll<HTMLElement>('button.tile:not(.empty),button.ware')]);
    spots().forEach((list, i) => { for (let k = 0; k < Math.min(tour, list.length); k++) { const at = Math.round((k * (list.length - 1)) / Math.max(1, Math.min(tour, list.length) - 1)), n = spots()[i]?.[at]; if (n) { n.focus(); out.push(read()); } } });
  }
  return out;
}, tour);

// ─── Что должно быть

const SPACE = (n: number): string => String(Math.round(Math.abs(n))).replace(/\B(?=(\d{3})+$)/g, ' '), LAST = (n: number, a: string, b: string, c: string): string => `${SPACE(n)} ${n % 100 > 10 && n % 100 < 15 ? c : n % 10 === 1 ? a : n % 10 > 1 && n % 10 < 5 ? b : c}`;
const embers = (n: number): string => LAST(n, 'уголёк', 'уголька', 'угольков'), points = (n: number): string => LAST(n, 'очко', 'очка', 'очков'), things = (n: number): string => LAST(n, 'вещь', 'вещи', 'вещей');
const tenth = (v: number): string => String(Math.round(v * 10) / 10).replace('.', ',');
const RARE = { common: 'Обычная', rare: 'Редкая', legendary: 'Легендарная' }, RANK = { common: 0, rare: 1, legendary: 2 }, PLACE: Record<Slot, string> = { melee: 'Ближний бой', ranged: 'Дальний бой', armor: 'Броня' }, SLOTS: Slot[] = ['melee', 'ranged', 'armor'];
const kin = (it: Item): { name: string; about: string } => (data as any)[it.slot][it.family], named = (it: Item): string => data.legends[it.legend]?.name ?? kin(it).name;
const GIVES: Record<Slot, string> = { melee: 'Урон удара', ranged: 'Урон выстрела', armor: 'Здоровье' };
/** Урон обычного удара или здоровье, посчитанные из таблиц. */
const gives = (it: Item, power = it.power): number => {
  const k = growth(power) * RARITY[it.rarity], hits = it.slot === 'melee' ? data.melee[it.family].hits : [];
  return it.slot === 'armor' ? Math.round(HERO.health * data.armor[it.family].health * k) : k * (it.slot === 'ranged' ? data.ranged[it.family].damage : hits.reduce((v, h) => v + h.damage, 0) / hits.length);
};
const gain = (it: Item, power: number): string[] => { const a = gives(it), b = gives(it, power), f = Math.round(a) === Math.round(b) && tenth(a) !== tenth(b) ? tenth : SPACE; return [GIVES[it.slot], f(a), f(b)]; };
const chosen = (c: Item['charms'][number]): string => c.options[c.pick as 0 | 1];
const put = (it: Item): number => it.charms.reduce((v, c) => v + (c.level * (c.level + 1)) / 2, 0), share = (id: string, k: string, level: number): string => `${tenth(data.charms[id].levels[k][Math.max(1, level) - 1] * 100)}%`;
const magic = (id: string, level: number): string => data.charms[id].about.replace(/\{(\w+)\}/g, (_, k) => share(id, k, level));
const versus = (it: Item, w: Item | undefined): string => { const d = it.power - (w?.power ?? 0); return !w ? 'место пусто' : d > 0 ? `сильнее на ${d}` : d < 0 ? `слабее на ${-d}` : 'вровень с надетой'; };

export function wrong(v: Seen): string[] {
  const bad: string[] = [], { p, side, deeds } = v, is = (what: string, got: unknown, want: unknown): void => { if (JSON.stringify(got) !== JSON.stringify(want)) bad.push(`${v.id} ${v.tab} ${what}: «${JSON.stringify(got)}», ждали «${JSON.stringify(want)}»`); };
  const all = [...p.bag, ...p.chest, ...p.wagon], find = (uid: string): Item | undefined => all.find((it) => it.uid === uid), wornAt = (it: Item): Item | undefined => find(p.worn[it.slot]), on = (it: Item): boolean => p.worn[it.slot] === it.uid, waits = (it: Item): boolean => !!p.parts.loot?.scrap?.uids.includes(it.uid), used = (l: Item[]): number => l.filter((it) => !it.temporary).length;
  const age = (it: Item): number => Number(it.uid.slice(1)), lack = (cost: number): string => `Не хватает ${embers(cost - p.embers)}`, pay = (cost: number): string => (cost > p.embers ? lack(cost) : embers(cost));
  const [kind = '', rarity = '', sort = ''] = v.filters, sorted = (list: Item[], by = sort): Item[] => [...list].sort((a, b) => (by === 'Сначала новые' ? age(b) - age(a) : by === 'Сначала редкие' ? RANK[b.rarity] - RANK[a.rarity] || b.power - a.power || age(b) - age(a) : b.power - a.power || RANK[b.rarity] - RANK[a.rarity] || age(b) - age(a)));
  const sift = (list: Item[]): Item[] => sorted(list.filter((it) => (kind === 'Все виды' || PLACE[it.slot] === kind) && (rarity === 'Любая редкость' || { Обычные: 'common', Редкие: 'rare', Легендарные: 'legendary' }[rarity] === it.rarity)));
  const tile = (it: Item, dressed = on(it)): Omit<Tile, 'picked' | 'marked'> => { const w = wornAt(it), d = dressed || !w ? 0 : it.power - w.power; return { label: [named(it), RARE[it.rarity].toLowerCase(), `Сила ${it.power}`, dressed ? 'на тебе' : !w ? '' : d > 0 ? 'сильнее надетой' : d < 0 ? 'слабее надетой' : 'вровень с надетой', it.fresh && 'новая', it.locked && 'под замком', waits(it) && 'ждёт разбора'].filter(Boolean).join(', '), power: String(it.power), up: d > 0, down: d < 0, lock: it.locked, fresh: !!it.fresh, on: dressed, waits: waits(it) }; };
  const plain = ({ picked: _, marked: __, ...rest }: Tile): unknown => rest;
  /** Сетка целиком и вещь под выбором. */
  const grid = (n: number, list: Item[]): Item | undefined => { is(`сетка ${n}`, v.lists[n]?.map(plain), list.map((it) => tile(it))); return list[v.lists[n]?.findIndex((t) => t.picked) ?? -1]; };
  const card = (it: Item, charms: boolean): void => {
    is('имя', side.name, named(it)); is('вид', side.kind, `${RARE[it.rarity]} · ${it.legend ? kin(it).name : PLACE[it.slot].toLowerCase()}`);
    is('Сила', side.force, `Сила ${it.power}${it.upgrades ? ` улучшена +${it.upgrades}` : ''}`); is('сравнение', side.versus, on(it) ? 'на тебе' : versus(it, wornAt(it)));
    is('свойства', side.about.slice(0, it.legend ? 2 : 1), [...(it.legend ? [data.legends[it.legend].about] : []), kin(it).about]); is('шутка', side.joke, it.legend ? data.legends[it.legend].joke : '');
    is('чары листа', side.charms, charms ? it.charms.map((c) => (c.pick < 0 ? { name: 'Чара не выбрана', text: c.options.map((o) => data.charms[o].name).join(' или '), pips: 0 } : { name: data.charms[chosen(c)].name, text: magic(chosen(c), c.level), pips: c.level })) : []);
  };
  const sheet = (it: Item): void => { const w = wornAt(it); card(it, true); is('надето', side.beside, w && w !== it ? `Сейчас надето: ${named(w)}, Сила ${w.power}` : ''); if (waits(it)) is('пометка', side.remark, 'Ждёт разбора. Её ещё можно надеть или вернуть.'); };
  /** Замок и разбор: одни и те же в сумке и сундуке. */
  const common = (it: Item): void => {
    is('замок', !!deeds[it.locked ? 'Снять замок' : 'Замок'], true);
    if (waits(it)) is('вернуть', deeds['Вернуть']?.note, 'ещё не поздно');
    else if (deeds['Разобрать'] && !deeds['Разобрать'].off) is('за разбор', deeds['Разобрать'].note, `+${embers(scrapValue(it))}`);
    if (deeds['Разобрать']) is('разбор под запретом', deeds['Разобрать'].off, on(it) || it.locked || v.combat || !!it.temporary || p.parts.enchants?.recut?.uid === it.uid);
  };
  if (v.id !== 'herbs') is('кошелёк', v.embers, SPACE(p.embers));

  if (v.id === 'bag') {
    is('герой', v.facts, [String(p.level), tenth(v.power), SPACE(v.hp)]);
    is('надетое', v.gear.map((t) => t.label), SLOTS.map((k) => { const it = find(p.worn[k]); return it ? `${tile(it, true).label}${it.temporary ? ', дано на испытание' : ''}` : `${PLACE[k]}: пусто`; }));
    is('места', v.arts, p.artifactSlots.map((id, i) => (p.level < HERO.artifactSlotLevels[i] ? `Место ${i + 1}: откроется с ${HERO.artifactSlotLevels[i]}-го уровня` : `Место ${i + 1}: ${data.artifacts[id]?.name ?? 'пусто'}`)));
    const fresh = p.bag.filter((it) => it.fresh).length;
    is('вкладки', v.badges, [`Вещи ${fresh || ''}`.trim(), `Чары ${v.points > 0 ? v.points : ''}`.trim(), 'Артефакты и линза']);
    if (v.tab === 'Вещи') {
      is('место в сумке', [v.size, v.full], [`Сумка ${used(p.bag)} из ${STORAGE.bag}`, used(p.bag) >= STORAGE.bag]);
      const it = grid(0, sift(p.bag));
      if (it) { sheet(it); common(it); is('надеть', deeds['Надеть']?.off, on(it) || (it.slot === 'armor' && v.combat) || p.bag.some((o) => o.temporary && o.slot === it.slot && o !== it)); } else if (p.bag.length === 0) is('пусто', side.empty, 'Здесь будет описание вещи.');
    } else if (v.tab === 'Чары') {
      is('свободно', [v.size, v.full], [`Свободно: ${points(Math.max(0, v.points))}`, false]);
      // Две одинаковые вещи различает метка на надетой.
      const it = all.filter((o) => on(o) === v.gear.some((g) => g.picked)).find((o) => named(o) === v.charm?.head && v.charm.under === `${RARE[o.rarity]} · Сила ${o.power}` && o.charms.length === v.charm.places.length && o.charms.every((c, i) => c.options.every((id, k) => v.charm!.places[i].options[k].name === data.charms[id].name)));
      if (!it) { bad.push(`чары не той вещи: ${JSON.stringify(v.charm)}`); return bad; }
      const w = wornAt(it), idle = all.filter((o) => !on(o) && !waits(o) && put(o) > 0), sum = idle.reduce((n, o) => n + put(o), 0);
      is('про вещь', [v.charm!.state, v.charm!.works], waits(it) ? ['Вещь ждёт разбора: чары не тронуть.', false] : v.combat ? ['Идёт бой. Чару выбрать можно, очки вложишь после.', false] : on(it) ? ['Вещь на тебе, чары действуют.', true] : [w && w.power > it.power ? `Слабее надетой на ${w.power - it.power}. Чары действуют только на надетой.` : 'Чары действуют только на надетой.', false]);
      it.charms.forEach((c, i) => {
        const shown = v.charm!.places[i], id = c.pick < 0 ? '' : chosen(c);
        is(`чара ${i}`, shown.options, c.options.map((o, k) => ({ name: data.charms[o].name, text: magic(o, c.pick === k ? c.level : 1), on: c.pick === k })));
        is(`ступени ${i}`, shown.steps, !id ? [] : [1, 2, 3].map((n) => { const cost = put({ charms: [{ level: n }] } as any) - charmCost(c.level), grow = [...data.charms[id].about.matchAll(/\{(\w+)\}/g)].map(([, k]) => share(id, k, n)).join(' · ');
          return n <= c.level ? [grow, `вернуть ${points(charmCost(c.level) - charmCost(n - 1))}`, 'full'] : [grow, waits(it) ? 'Ждёт разбора, сначала верни' : v.combat ? 'Сначала закончи бой' : cost > v.points ? `Не хватает ${points(cost - v.points)}` : points(cost), '']; }));
      });
      if (it.charms.length && !deeds['Вернуть очки'].off) is('вернуть очки', deeds['Вернуть очки'].note, `+${points(put(it))}`);
      is('вернуть можно', deeds['Вернуть очки'].off, put(it) === 0 || waits(it) || v.combat);
      is('собрать', v.combat ? '' : deeds['Собрать со снятых']?.note ?? '', v.combat || !idle.length ? '' : `+${points(sum)}, ${things(idle.length)}`);
    } else {
      is('открыто', [v.size, v.full], [`Открыто мест: ${HERO.artifactSlotLevels.filter((l) => p.level >= l).length} из 3`, false]);
      is('найдено', v.heads[0].text, `Артефакты ${p.artifacts.length} из ${Object.keys(data.artifacts).length}`);
      const art = Object.values(data.artifacts).find((a) => a.name === side.name), lens = Object.values(data.lenses).find((l) => l.name === side.name);
      if (art) {
        const at = p.artifactSlots.indexOf(art.id), left = Math.ceil((v.cools[`artifact:${art.id}`]?.ready ?? 0) - v.time);
        is('перезарядка', [side.kind, side.force, side.about[0]], ['Артефакт', `Перезарядка ${art.cooldown} с`, art.about]);
        is('готовность', side.beside, at < 0 ? `Поставишь, и первые ${art.cooldown} с он набирает силу.` : left > 0 ? `Будет готов через ${left} с.` : '');
        p.artifactSlots.forEach((here, i) => is(`место ${i + 1}`, deeds[`Место ${i + 1}`], p.level < HERO.artifactSlotLevels[i] ? { note: `С ${HERO.artifactSlotLevels[i]}-го уровня`, off: true } : v.combat ? { note: 'Сначала закончи бой', off: true } : here === art.id ? { note: 'Уже здесь', off: true } : { note: here ? `вместо: ${data.artifacts[here].name}` : 'пусто', off: false }));
        is('убрать', deeds['Убрать'], at < 0 ? { note: 'И так не стоит', off: true } : v.combat ? { note: 'Сначала закончи бой', off: true } : { note: '', off: false });
      } else if (lens) { is('линза', [side.kind, side.force, side.about[0]], ['Линза фонаря', `Урон вспышки ${lens.damage}`, lens.about]); is('в фонаре', deeds['Вставить в фонарь'], p.lens === lens.id ? { note: 'Уже в фонаре', off: true } : { note: v.combat ? 'Сначала закончи бой' : '', off: v.combat }); } else bad.push(`чужой артефакт: ${side.name}`);
    }
  } else if (v.id === 'chest') {
    const wagon = v.tab === 'Повозка', near = grid(0, sift(p.bag)), far = grid(1, sift(wagon ? p.wagon : p.chest)), it = near ?? far, room = near ? used(p.chest) < STORAGE.chest : used(p.bag) < STORAGE.bag, over = p.wagon.filter((o) => !waits(o)).length - STORAGE.wagon;
    is('сумка', v.heads[0], { text: `Сумка ${used(p.bag)} из ${STORAGE.bag}`, full: used(p.bag) >= STORAGE.bag });
    if (p.wagon.length) is('вкладки', v.badges, [`Сундук ${used(p.chest)}/${STORAGE.chest}`, `Повозка ${p.wagon.length}`]); else is('сундук', v.heads[1].text, `Сундук ${used(p.chest)} из ${STORAGE.chest}`);
    is('тревога', v.alarm, over > 0 ? `До вылазки разбери ещё ${things(over)} из повозки` : p.wagon.length ? `В повозке ждёт ${things(p.wagon.length)}` : '');
    is('выбор один', !!near && !!far, false);
    if (it) { sheet(it); common(it); is('переложить', deeds[near ? 'В сундук' : 'В сумку'], on(it) ? { note: 'На тебе, сначала смени', off: true } : waits(it) ? { note: 'Ждёт разбора, сначала верни', off: true } : room ? { note: '', off: false } : { note: near ? 'Сундук полон' : 'Сумка полна', off: true }); }
  } else if (v.id === 'forge' && v.tab === 'Улучшить') {
    const it = grid(0, sift(all)), free = p.parts.loot?.freeUpgrade ?? true;
    if (it) {
      const cost = free ? 0 : upgradeCost(it.power, it.upgrades), top = it.upgrades >= MAX_UPGRADES;
      card(it, false);
      is('станет', side.changes, top ? [] .concat([[]] as any) : [['Сила', String(it.power), String(it.power + 1)], gain(it, it.power + 1)]); is('колышки', side.pegs, it.upgrades);
      is('цена', [side.price, side.dear], top ? ['', false] : [cost ? embers(cost).replace(/ (?=у)/, '') : '0первый раз бесплатно', cost > p.embers]);
      is('улучшить', deeds['Улучшить'], top ? { note: 'Дальше некуда', off: true } : { note: cost ? pay(cost) : 'бесплатно', off: cost > p.embers });
    }
  } else if (v.id === 'forge' && v.tab === 'Переплавить') {
    const to = grid(0, sorted(all.filter((it) => it.rarity === 'legendary'), '')), from = to ? grid(1, sorted(all.filter((it) => it.slot === to.slot && it.power > to.power), '')) : undefined;
    if (to && from) {
      const cost = transferCost(to.power, from.power), no = on(from) ? 'На тебе, сначала смени' : from.locked ? 'Под замком' : '', closed = deeds['Переплавить'].note === 'Захар пока не умеет';
      is('станет', side.changes, [['Сила', String(to.power), String(from.power)], gain(to, from.power), ['Улучшено', String(to.upgrades), String(from.upgrades)]]); is('чья', side.name, named(to));
      is('исчезнет', side.remark, `«${named(from)}» исчезнет навсегда. Очки чар вернутся.`); is('цена', [side.price, side.dear], [embers(cost).replace(/ (?=у)/, ''), cost > p.embers]);
      if (!closed) is('переплавить', deeds['Переплавить'], { note: no || pay(cost), off: !!no || cost > p.embers });
    }
  } else if (v.id === 'forge') {
    const list = sift(all), it = grid(0, list), marked = list.filter((_, i) => v.lists[0][i].marked).sort((a, b) => scrapValue(b) - scrapValue(a)), sum = marked.reduce((n, o) => n + scrapValue(o), 0), plainLeft = v.junk.map(find).filter((o): o is Item => !!o && !marked.includes(o));
    if (it) { const no = on(it) ? 'На тебе, сначала смени' : it.locked ? 'Под замком' : waits(it) ? 'Уже ждёт разбора' : ''; is('под выбором', side.lines[0], [named(it), `Сила ${it.power}`, no || `+${SPACE(scrapValue(it))}`]); }
    if (kind === 'Все виды' && rarity === 'Любая редкость') {
      is('сумма', side.sum, marked.length ? [`Отмечено: ${things(marked.length)}`, `+${SPACE(sum)}`] : ['Ничего не отмечено']);
      is('по одной', side.lines.slice(1).map((l) => l.at(-1)), marked.map((o) => `+${SPACE(scrapValue(o))}`));
      is('разобрать', deeds[marked.length ? `Разобрать ${things(marked.length)}` : 'Разобрать'], marked.length ? { note: `+${embers(sum)}`, off: false } : { note: 'Отметь, что не нужно', off: true });
      is('всё обычное', deeds['Отметить всё обычное'], plainLeft.length ? { note: `${things(plainLeft.length)}, +${embers(plainLeft.reduce((n, o) => n + scrapValue(o), 0))}`, off: false } : { note: 'Обычных больше нет', off: true });
    }
  } else if (v.id === 'shop') {
    const shop = p.parts.loot?.shop, free = STORAGE.bag - used(p.bag), roomy = free > 0 || used(p.chest) < STORAGE.chest;
    is('место', [v.size, v.full], [`Сумка: ${free > 0 ? `свободно ${free}` : 'полна'}`, free <= 0]);
    if (shop) {
      const cost = (n: number): object => ({ cost: SPACE(n), dear: n > p.embers, lack: n > p.embers ? `не хватает ${SPACE(n - p.embers)}` : '' }), at = v.wares.findIndex((x) => x.picked), art = v.artifactsOpen ? shop.artifact : null;
      const rows = [...shop.items.map((w: any) => (w ? { name: named(w.item), small: `${RARE[w.item.rarity as Item['rarity']]} · ${PLACE[w.item.slot as Slot].toLowerCase()} · Сила ${w.item.power} · ${GIVES[w.item.slot as Slot].toLowerCase()} ${SPACE(gives(w.item))}`, versus: versus(w.item, wornAt(w.item)), ...cost(w.price) } : { name: 'Продано', small: 'Новое будет после вылазки', versus: '', cost: '', dear: false, lack: '' })), art ? { name: data.artifacts[art.id].name, small: `Артефакт · Перезарядка ${data.artifacts[art.id].cooldown} с`, versus: '', ...cost(art.price) } : null];
      v.wares.forEach((x, i) => { if (rows[i]) is(`строка ${i}`, { name: x.name, small: x.small, versus: x.versus, cost: x.cost, dear: x.dear, lack: x.lack }, rows[i]); });
      const w = shop.items[at], price = w ? w.price : at === SHOP.items ? art?.price : undefined;
      if (w) sheet(w.item); else if (at === SHOP.items && art) is('артефакт', [side.name, side.force, side.about[0]], [data.artifacts[art.id].name, `Перезарядка ${data.artifacts[art.id].cooldown} с`, data.artifacts[art.id].about]);
      if (price) is('купить', deeds['Купить'], !!w && !roomy ? { note: 'Сумка и сундук полны', off: true } : { note: pay(price), off: price > p.embers });
      is('обновить', deeds['Обновить товар'], shop.refreshed ? { note: 'До новой вылазки всё', off: true } : shop.refresh > p.embers ? { note: lack(shop.refresh), off: true } : { note: `${embers(shop.refresh)}, один раз`, off: false });
    }
  } else if (v.id === 'herbs') {
    const list = Object.values(data.potions), at = list[v.wares.findIndex((x) => x.picked)], now = data.potions[p.potion];
    is('склянки', v.wares.map((x) => [x.name, x.small, x.same]), list.map((d) => [d.name, p.potions.includes(d.id) ? d.about : 'Мята ещё не сварила', d.id === p.potion]));
    is('зелье', [side.name, side.about[0], side.lines], [at.name, at.about, [[`${tenth(at.time)} с`], [`${at.numbers.cooldown} с`]]]);
    is('с собой', side.beside, at.id === p.potion ? '' : `Сейчас с собой: ${now.name}. ${now.about}`);
    is('взять', deeds['Взять с собой'], !p.potions.includes(at.id) ? { note: 'Мята ещё не сварила', off: true } : at.id === p.potion ? { note: 'Уже в кармане', off: true } : { note: '', off: false });
  } else if (v.id === 'gems') {
    const offer = p.parts.enchants?.recut, at = v.wares.findIndex((x) => x.picked), titled = (c: Item['charms'][number]): string => (c.pick < 0 ? 'Чара не выбрана' : data.charms[chosen(c)].name), said = (c: Item['charms'][number]): string => (c.pick < 0 ? c.options.map((o) => data.charms[o].name).join(' или ') : magic(chosen(c), c.level));
    if (offer) {
      const it = find(offer.uid)!, old = it.charms[offer.place];
      is('камни', v.wares.map((x) => [x.small, x.name, x.text]), [...offer.options.map((id: string) => ['Новая', data.charms[id].name, magic(id, old.level)]), ['Как было', old.pick < 0 ? 'Не выбрана' : titled(old), said(old)]]);
      is('чья работа', v.what, `${named(it)}Работа оплачена. ${old.level ? `Ступень ${old.level} останется` : 'Очков в чаре нет'}, что бы ни вышло.`);
      is('взять', deeds, { [at === 2 ? 'Оставить как было' : `Взять: ${data.charms[offer.options[at]].name}`]: { note: 'передумать будет нельзя', off: false } }); is('обещание', v.foot, '');
      return bad;
    }
    const it = grid(0, sift(all.filter((o) => o.charms.length)));
    if (it) {
      const c = it.charms[at], cost = recutCost(it.power);
      card(it, false);
      is('чары', v.wares.map((x) => [x.name, x.small, x.pips]), it.charms.map((o) => [titled(o), said(o), o.level])); is('чара выбрана', at >= 0, true);
      if (c) { is('перековать', deeds, { [c.pick < 0 ? 'Перековать' : `Перековать: ${titled(c)}`]: { note: pay(cost), off: cost > p.embers } }); is('обещание', v.foot, `Придут две новые чары на выбор. Старую можно оставить${c.level ? `, ступень ${c.level} сохранится` : ''}.`); }
    }
  }
  return bad;
}
/** Всё ли верно прямо сейчас и на каждой вещи. */
export const right = async (what: string, tour = 0): Promise<void> => { const seen = await look(page, tour); assert.deepEqual(seen.flatMap(wrong).slice(0, 4), [], what); };
/** Все состояния из some и до 14 мест в каждой сетке. tabs: сколько разных разделов обязаны встретиться. */
export async function everything(some: (s: State) => boolean, tabs: number): Promise<void> {
  const bad: string[] = [], met = new Set<string>();
  await each(async (s, on) => { await go(s.id, on); for (const v of await look(on, 14)) { met.add(`${v.id} ${v.tab}`); bad.push(...wrong(v).map((w) => `${s.id}: ${w}`)); } }, some);
  assert.deepEqual(bad.slice(0, 6), [], `ошибок ${bad.length}`);
  if (!process.env.ONLY) assert.equal(met.size, tabs, [...met].join());
  assert.deepEqual(problems, []);
}
