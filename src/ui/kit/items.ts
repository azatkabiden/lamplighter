import type { Charm, Item, Slot } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { growth, RARITY } from '../../data/formulas.ts';
import { HERO } from '../../data/rules.ts';
import { el, svg } from './dom.ts';
import { num, percent, signed } from './format.ts';
import { icons, picture } from './icons.ts';

export const RARITY_WORD = { common: 'Обычная', rare: 'Редкая', legendary: 'Легендарная' } as const;
export const SLOT_WORD: Record<Slot, string> = { melee: 'Ближний бой', ranged: 'Дальний бой', armor: 'Броня' };

const familyOf = (it: Item) => (it.slot === 'melee' ? data.melee : it.slot === 'ranged' ? data.ranged : data.armor)[it.family];
export const familyName = (it: Item): string => familyOf(it)?.name ?? 'Неизвестная вещь';
export const itemName = (it: Item): string => data.legends[it.legend]?.name ?? familyName(it);
/** У редкой вещи свой силуэт. */
export const itemPicture = (it: Item, size: 48 | 96): HTMLElement => picture('item', it.legend || (it.rarity === 'common' ? it.family : `${it.family}.rare`), size, icons[it.family] ? it.family : 'bag');

/** «Урон +{damage}» → «Урон +10%». Все числа чар в таблице доли. */
export function charmText(id: string, level: number): string {
  const c = data.charms[id];
  return c ? c.about.replace(/\{(\w+)\}/g, (_, k: string) => percent(c.levels[k]?.[Math.max(1, level) - 1] ?? 0)) : 'Чара неизвестна';
}

/** Что даёт Сила вещи: урон обычного удара (у ближнего боя средний по серии) или здоровье (целое, как у героя), без чар. */
export function worth(it: Item, power = it.power): { name: string; value: number } {
  const k = growth(power) * RARITY[it.rarity], hits = data.melee[it.family]?.hits;
  if (it.slot === 'armor') return { name: 'Здоровье', value: Math.round(HERO.health * (data.armor[it.family]?.health ?? 1) * k) };
  return { name: it.slot === 'melee' ? 'Урон удара' : 'Урон выстрела', value: (it.slot === 'melee' ? (hits ?? []).reduce((v, h) => v + h.damage, 0) / (hits?.length || 1) : (data.ranged[it.family]?.damage ?? 0)) * k };
}
/** Два числа рядом. Разные, но одинаковые на вид пишутся с десятыми. */
export const pair = (a: number, b: number): [string, string] => { const n = Math.round(a) === Math.round(b) && num(a, 1) !== num(b, 1) ? 1 : 0; return [num(a, n), num(b, n)]; };
/** «Урон удара 21 → 24»: с надетой того же рода, иначе одно число. */
function worthLine(it: Item, worn: Item | null | undefined): HTMLElement {
  const w = worth(it), old = worn && worn !== it && (it.slot === 'armor' || worn.family === it.family) ? worth(worn).value : null, [a, b] = old === null ? ['', num(w.value)] : pair(old, w.value);
  return el('p', 'worth', `${w.name} `, old !== null && a !== b && el('span', '', `${a} → `), el('b', old === null || a === b ? '' : w.value > old ? 'up' : 'down', b));
}

/** Сильнее, слабее или вровень с надетой: стрелка, слово и число, цвет только в помощь. */
export function versus(it: Item, worn: Item | null | undefined): HTMLElement {
  const d = Math.round(it.power) - Math.round(worn?.power ?? 0), way = !worn || d > 0 ? 'up' : d < 0 ? 'down' : 'same';
  const word = !worn ? 'место пусто' : d > 0 ? `сильнее на ${num(d)}` : d < 0 ? `слабее на ${num(-d)}` : 'вровень с надетой';
  return el('span', `versus ${way}`, svg(icons[way]), word);
}

export interface TileOptions {
  worn?: Item | null; /** Надета сейчас. */ on?: boolean; size?: 48 | 96;
  /** Любое нажатие: щелчок, Enter, пробел. */
  onPress?(): void;
  /** Вещь выбрана: щелчок или приход с клавиатуры. Наведение не выбирает. */
  onPick?(): void;
  /** Дело с вещью: Enter, пробел или двойной щелчок. */
  onUse?(): void;
}
/** Гнездо с вещью: картинка, Сила, редкость ободом и ромбиками, метки «новое», «надето», замок, стрелка. */
export function itemTile(it: Item, o: TileOptions = {}): HTMLButtonElement {
  const d = o.worn && !o.on ? Math.round(it.power) - Math.round(o.worn.power) : 0;
  const node = el('button', `tile nest ${it.rarity}${o.size === 96 ? ' big' : ''}`, itemPicture(it, o.size ?? 48), el('b', 'power', num(it.power)),
    it.fresh && el('i', 'fresh'), it.locked && svg(icons.lock, 'locked'), o.on && svg(icons.check, 'on'), d !== 0 && svg(icons[d > 0 ? 'up' : 'down'], 'trend'));
  node.type = 'button';
  const trend = o.on ? 'на тебе' : !o.worn ? '' : d > 0 ? 'сильнее надетой' : d < 0 ? 'слабее надетой' : 'вровень с надетой';
  node.setAttribute('aria-label', [itemName(it), RARITY_WORD[it.rarity].toLowerCase(), `Сила ${num(it.power)}`, trend, it.fresh && 'новая', it.locked && 'под замком'].filter(Boolean).join(', '));
  if (o.onPress) node.addEventListener('click', o.onPress);
  if (o.onPick) node.addEventListener('focus', o.onPick);
  // detail 0: щелчок сделала клавиша.
  if (o.onUse) { node.addEventListener('click', (e) => { if (e.detail === 0) o.onUse!(); }); node.addEventListener('dblclick', o.onUse); }
  return node;
}
/** Пустое гнездо: место есть, вещи нет; или закрыто до поры. С onPress это кнопка: в неё приходит выбор с клавиатуры. */
export function emptyTile(label: string, icon?: string, onPress?: () => void): HTMLElement {
  const n = el(onPress ? 'button' : 'span', 'tile nest empty', icon ? svg(icons[icon], 'picture p48') : null);
  n.setAttribute('aria-label', label);
  if (onPress) { (n as HTMLButtonElement).type = 'button'; n.addEventListener('click', onPress); } else n.setAttribute('role', 'img');
  return n;
}

function charmRow(c: Charm): HTMLElement {
  const id = c.pick >= 0 ? c.options[c.pick as 0 | 1] : '', pips = el('span', 'pips', ...[1, 2, 3].map((n) => el('i', n <= c.level ? 'full' : '')));
  if (!id) return el('li', 'charm unset', el('b', '', 'Чара не выбрана'), el('span', '', c.options.map((o) => data.charms[o]?.name ?? '?').join(' или ')));
  return el('li', `charm${c.level ? '' : ' unset'}`, el('b', '', data.charms[id]?.name ?? '?'), pips, el('span', '', charmText(id, c.level)));
}

/** Карточка вещи целиком: имя, редкость, Сила и сравнение, что делает, чары. */
export function itemCard(it: Item, o: { worn?: Item | null; on?: boolean } = {}): HTMLElement {
  const legend = data.legends[it.legend];
  return el('article', `card ${it.rarity}`,
    el('header', '', el('span', `nest big ${it.rarity}`, itemPicture(it, 96)), el('div', '', el('h3', '', itemName(it)), el('p', 'kind', `${RARITY_WORD[it.rarity]} · ${legend ? familyName(it) : SLOT_WORD[it.slot].toLowerCase()}`),
      el('p', 'force', 'Сила ', el('b', '', num(it.power)), it.upgrades > 0 && el('small', '', ` улучшена ${signed(it.upgrades)}`)), familyOf(it) && worthLine(it, o.on ? null : o.worn), o.on ? el('span', 'versus same', svg(icons.check), 'на тебе') : versus(it, o.worn))),
    legend && el('p', 'about legend', legend.about),
    el('p', 'about', familyOf(it)?.about ?? 'Эта вещь из другой версии игры.'),
    it.charms.length > 0 && el('ul', 'charms', ...it.charms.map(charmRow)),
    legend?.joke && el('p', 'joke', legend.joke));
}
