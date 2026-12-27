import { t } from '../../core/text.ts';
import type { Charm, Item, Slot } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { growth, RARITY } from '../../data/formulas.ts';
import { HERO } from '../../data/rules.ts';
import { el, svg } from './dom.ts';
import { num, percent, signed } from './format.ts';
import { icons, picture } from './icons.ts';

export const RARITY_WORD = { common: t('Common', 'item'), rare: t('Rare', 'item'), legendary: t('Legendary', 'item') } as const;
export const SLOT_WORD: Record<Slot, string> = { melee: t('Melee'), ranged: t('Ranged'), armor: t('Armor') };

const familyOf = (it: Item) => (it.slot === 'melee' ? data.melee : it.slot === 'ranged' ? data.ranged : data.armor)[it.family];
export const familyName = (it: Item): string => familyOf(it)?.name ?? t('Unknown item');
export const itemName = (it: Item): string => data.legends[it.legend]?.name ?? familyName(it);
/** A rare item has its own silhouette. */
export const itemPicture = (it: Item, size: 48 | 96): HTMLElement => picture('item', it.legend || (it.rarity === 'common' ? it.family : `${it.family}.rare`), size, icons[it.family] ? it.family : 'bag');

/** "Damage +{damage}" → "Damage +10%". All charm numbers in the table are shares. */
export function charmText(id: string, level: number): string {
  const c = data.charms[id];
  return c ? c.about.replace(/\{(\w+)\}/g, (_, k: string) => percent(c.levels[k]?.[Math.max(1, level) - 1] ?? 0)) : t('Unknown charm');
}

/** What item Power gives: plain hit damage (series average for melee) or health (whole, as on the hero), without charms. */
export function worth(it: Item, power = it.power): { name: string; value: number } {
  const k = growth(power) * RARITY[it.rarity], hits = data.melee[it.family]?.hits;
  if (it.slot === 'armor') return { name: t('Health'), value: Math.round(HERO.health * (data.armor[it.family]?.health ?? 1) * k) };
  return { name: it.slot === 'melee' ? t('Hit damage') : t('Shot damage'), value: (it.slot === 'melee' ? (hits ?? []).reduce((v, h) => v + h.damage, 0) / (hits?.length || 1) : (data.ranged[it.family]?.damage ?? 0)) * k };
}
/** Two numbers side by side. Different but looking alike are written with decimals. */
export const pair = (a: number, b: number): [string, string] => { const n = Math.round(a) === Math.round(b) && num(a, 1) !== num(b, 1) ? 1 : 0; return [num(a, n), num(b, n)]; };
/** "Hit damage 21 → 24": against the worn one of the same kind, else one number. */
function worthLine(it: Item, worn: Item | null | undefined): HTMLElement {
  const w = worth(it), old = worn && worn !== it && (it.slot === 'armor' || worn.family === it.family) ? worth(worn).value : null, [a, b] = old === null ? ['', num(w.value)] : pair(old, w.value);
  return el('p', 'worth', `${w.name} `, old !== null && a !== b && el('span', '', `${a} → `), el('b', old === null || a === b ? '' : w.value > old ? 'up' : 'down', b));
}

/** Stronger, weaker or equal to the worn one: arrow, word and number, color only as aid. */
export function versus(it: Item, worn: Item | null | undefined): HTMLElement {
  const d = Math.round(it.power) - Math.round(worn?.power ?? 0), way = !worn || d > 0 ? 'up' : d < 0 ? 'down' : 'same';
  const word = !worn ? t('slot is empty') : d > 0 ? t`stronger by ${num(d)}` : d < 0 ? t`weaker by ${num(-d)}` : t('same as equipped');
  return el('span', `versus ${way}`, svg(icons[way]), word);
}

export interface TileOptions {
  worn?: Item | null; /** Worn now. */ on?: boolean; size?: 48 | 96;
  /** Any press: click, Enter, space. */
  onPress?(): void;
  /** Item selected: click or keyboard arrival. Hover doesn't select. */
  onPick?(): void;
  /** Action with the item: Enter, space or double click. */
  onUse?(): void;
}
/** Slot with an item: picture, Power, rarity by rim and diamonds, "new" and "worn" marks, lock, arrow. */
export function itemTile(it: Item, o: TileOptions = {}): HTMLButtonElement {
  const d = o.worn && !o.on ? Math.round(it.power) - Math.round(o.worn.power) : 0;
  const node = el('button', `tile nest ${it.rarity}${o.size === 96 ? ' big' : ''}`, itemPicture(it, o.size ?? 48), el('b', 'power', num(it.power)),
    it.fresh && el('i', 'fresh'), it.locked && svg(icons.lock, 'locked'), o.on && svg(icons.check, 'on'), d !== 0 && svg(icons[d > 0 ? 'up' : 'down'], 'trend'));
  node.type = 'button';
  const trend = o.on ? t('equipped') : !o.worn ? '' : d > 0 ? t('stronger than equipped') : d < 0 ? t('weaker than equipped') : t('same as equipped');
  node.setAttribute('aria-label', [itemName(it), RARITY_WORD[it.rarity].toLowerCase(), t`Power ${num(it.power)}`, trend, it.fresh && t('new'), it.locked && t('locked')].filter(Boolean).join(', '));
  if (o.onPress) node.addEventListener('click', o.onPress);
  if (o.onPick) node.addEventListener('focus', o.onPick);
  // detail 0: the click was made by a key.
  if (o.onUse) { node.addEventListener('click', (e) => { if (e.detail === 0) o.onUse!(); }); node.addEventListener('dblclick', o.onUse); }
  return node;
}
/** Empty slot: place exists, no item; or closed for now. With onPress it's a button: keyboard selection reaches it. */
export function emptyTile(label: string, icon?: string, onPress?: () => void): HTMLElement {
  const n = el(onPress ? 'button' : 'span', 'tile nest empty', icon ? svg(icons[icon], 'picture p48') : null);
  n.setAttribute('aria-label', label);
  if (onPress) { (n as HTMLButtonElement).type = 'button'; n.addEventListener('click', onPress); } else n.setAttribute('role', 'img');
  return n;
}

function charmRow(c: Charm): HTMLElement {
  const id = c.pick >= 0 ? c.options[c.pick as 0 | 1] : '', pips = el('span', 'pips', ...[1, 2, 3].map((n) => el('i', n <= c.level ? 'full' : '')));
  if (!id) return el('li', 'charm unset', el('b', '', t('No charm chosen')), el('span', '', c.options.map((o) => data.charms[o]?.name ?? '?').join(t(' or '))));
  return el('li', `charm${c.level ? '' : ' unset'}`, el('b', '', data.charms[id]?.name ?? '?'), pips, el('span', '', charmText(id, c.level)));
}

/** Full item card: name, rarity, Power and comparison, what it does, charms. */
export function itemCard(it: Item, o: { worn?: Item | null; on?: boolean } = {}): HTMLElement {
  const legend = data.legends[it.legend];
  return el('article', `card ${it.rarity}`,
    el('header', '', el('span', `nest big ${it.rarity}`, itemPicture(it, 96)), el('div', '', el('h3', '', itemName(it)), el('p', 'kind', `${RARITY_WORD[it.rarity]} · ${legend ? familyName(it) : SLOT_WORD[it.slot].toLowerCase()}`),
      el('p', 'force', t('Power '), el('b', '', num(it.power)), it.upgrades > 0 && el('small', '', t` upgraded ${signed(it.upgrades)}`)), familyOf(it) && worthLine(it, o.on ? null : o.worn), o.on ? el('span', 'versus same', svg(icons.check), t('equipped')) : versus(it, o.worn))),
    legend && el('p', 'about legend', legend.about),
    el('p', 'about', familyOf(it)?.about ?? t('This item is from another version of the game.')),
    it.charms.length > 0 && el('ul', 'charms', ...it.charms.map(charmRow)),
    legend?.joke && el('p', 'joke', legend.joke));
}
