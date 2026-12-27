import { t } from '../../core/text.ts';
import type { Sim } from '../../core/api.ts';
import type { Command } from '../../core/commands.ts';
import type { Item, Rarity, Slot } from '../../core/types.ts';
import { charmCost, scrapValue } from '../../data/formulas.ts';
import { button, confirm, counter, count, el, icons, itemName, itemTile, list, num, panel, RARITY_WORD, relabel, nests, replay, roll, SLOT_WORD, svg, tip, versus, WORDS } from '../kit/index.ts';
import type { Child, IconName, MenuKey } from '../kit/index.ts';
import type { Kit } from './host.ts';
import { waits, whyScrap, worn } from './why.ts';
import type { Why } from './why.ts';

export type ScreenId = 'bag' | 'chest' | 'forge' | 'shop' | 'herbs' | 'gems';
/** Filter is remembered while the game is open. */
export interface Filter { slot: '' | Slot; rarity: '' | Rarity; sort: 'power' | 'rarity' | 'fresh' }

export interface Ctx {
  kit: Kit; s: Sim; filter: Filter; scrap: Scrap; talk: Partial<Record<ScreenId, string>>;
  /** Redraw the open screen. */
  update(): void;
  /** Trivia without reply: the "new" mark. */
  tell(c: Command): void;
  /** Send a command. why: known refusal reason, ok: whether what should change did. */
  send(c: Command, why: Why, ok: () => boolean): boolean;
  refuse(why: Why): void;
}

export function makeCtx(kit: Kit, s: Sim, filter: Filter, talk: Ctx['talk']): Ctx {
  const ctx: Ctx = {
    kit, s, filter, talk, scrap: null as unknown as Scrap, update() {},
    refuse(why) { kit.screens.sound('ui.error'); kit.notices.show({ id: 'items', icon: 'warn', text: `${why}.`, time: 3 }); },
    tell(c) { if (kit.here(s)) kit.host.send(c); },
    send(c, why, ok) {
      if (!kit.here(s)) return false;
      if (why) { ctx.refuse(why); return false; }
      kit.host.send(c);
      const done = ok();
      if (done) { kit.screens.sound('ui.accept'); kit.notices.drop('items'); } else ctx.refuse(t("That didn't work, nothing was spent"));
      ctx.update();
      return done;
    },
  };
  ctx.scrap = makeScrap(ctx);
  return ctx;
}

// ─── Salvage: item waits 10 s, the last can be undone

const UNDO = 10;
const UNDO_KEY = 'KeyZ';
export interface Scrap {
  /** Button in the header corner while still undoable. A message over the screen would cover buttons. */
  root: HTMLElement;
  /** Costly asks first. true: items await salvage. */
  start(items: Item[]): Promise<boolean>;
  undo(): void;
  commit(): void;
  /** The world could change the waiting ones itself: item equipped, save finished salvage. */
  sync(): void;
}
function makeScrap(ctx: Ctx): Scrap {
  const { kit, s } = ctx, { profile: p } = s.w, pending = (): string[] => p.parts.loot?.scrap?.uids ?? [], left = el('i', 'left');
  const root = button({ label: t('Undo'), kind: 'quiet', key: () => kit.host.key(UNDO_KEY), onPress: () => scrap.undo() });
  let timer = 0, from: HTMLElement | null = null;
  // The button vanishes with the deadline: selection goes back where it came from.
  root.addEventListener('focus', (e) => { from = e.relatedTarget as HTMLElement | null; });
  root.classList.add('undo');
  root.append(left);
  root.hidden = true;
  const hide = (): void => { const held = root === document.activeElement; clearTimeout(timer); root.hidden = true; if (held) (from?.isConnected ? from : root.closest('.screen')?.querySelector<HTMLElement>('.body button'))?.focus(); };
  const scrap: Scrap = {
    root,
    async start(items) {
      const why = (): Why => items.map((it) => whyScrap(s, it)).find(Boolean) ?? '', dear = items.filter(precious), sum = total(items);
      if (dear.length && !why()) {
        if (!(await ask(ctx, { title: t('Salvage?'), text: farewell(items, dear), yes: t('Salvage') }))) return false;
        // The world could change under the question: salvage exactly what was asked about.
        if (items.some((it) => s.loot.find(it.uid) !== it) || items.filter(precious).length !== dear.length || total(items) !== sum) { ctx.refuse(CHANGED); ctx.update(); return false; }
      }
      const uids = items.map((it) => it.uid), ok = ctx.send({ type: 'scrap', uids }, why(), () => uids.length > 0 && uids.every((uid) => waits(p, uid)));
      if (!ok) return false;
      clearTimeout(timer);
      timer = window.setTimeout(scrap.commit, UNDO * 1000);
      left.style.animationDuration = `${UNDO}s`;
      left.replaceWith(left);
      scrap.sync();
      return true;
    },
    undo() {
      hide();
      if (!kit.here(s)) return;
      if (!pending().length) { ctx.refuse(t('Too late to undo')); return; }
      kit.host.send({ type: 'scrapUndo' });
      kit.screens.sound('ui.back');
      ctx.update();
    },
    commit() { hide(); if (!kit.here(s)) return; if (pending().length) kit.host.send({ type: 'scrapCommit' }); ctx.update(); },
    sync() {
      const items = pending().map((uid) => s.loot.find(uid)).filter((it): it is Item => !!it);
      if (!items.length) { hide(); return; }
      root.hidden = false;
      root.set({ note: `${items.length === 1 ? itemName(items[0]) : count(items.length, WORDS.item)}, +${num(total(items))}` });
    },
  };
  return scrap;
}
/** Points invested in the item's charms. */
export const spent = (it: Item): number => it.charms.reduce((v, c) => v + charmCost(c.level), 0);
/** Can't salvage this with one key: leaving the screen finishes salvage at once, and "Undo" won't save. */
export const precious = (it: Item): boolean => it.rarity === 'legendary' || it.upgrades > 0 || spent(it) > 0;
export const CHANGED = t('Things changed while you were deciding. Take another look');
function farewell(items: readonly Item[], dear: readonly Item[]): string {
  const back = t`You'll get ${count(total(items), WORDS.ember)}${items.some((it) => spent(it) > 0) ? t(', plus your charm points back') : ''}.`;
  if (items.length === 1) {
    const it = items[0], what = [it.rarity === 'legendary' && t('legendary'), it.upgrades > 0 && t`upgraded +${num(it.upgrades)}`, spent(it) > 0 && t`${count(spent(it), WORDS.point)} in charms`].filter(Boolean).join(', ');
    return t`“${itemName(it)}” will be gone: ${what}. ${back}`;
  }
  const names = [...dear].sort((a, b) => scrapValue(b) - scrapValue(a)).slice(0, 3).map((it) => t`“${itemName(it)}”`);
  return t`You'll lose ${count(items.length, WORDS.item)}, including valuable ones: ${names.join(', ')}${dear.length > 3 ? t` and ${num(dear.length - 3)} more` : ''}. ${back}`;
}
export const total = (items: readonly Item[]): number => items.reduce((v, it) => v + scrapValue(it), 0);

// ─── Action button: refusal reason is on it. Disabled, but selection stays: a second Enter won't press a neighbor

export interface Action { root: HTMLButtonElement; code: string; /** Not now. */ off(): boolean; press(): void; set(o: { why?: Why; note?: string; label?: string; hide?: boolean }): void }
export function action(ctx: Ctx, o: { label: string; code?: string; icon?: IconName; kind?: 'plain' | 'main' | 'quiet'; run(): void }): Action {
  let why: Why = '';
  const press = (): void => { if (why) ctx.refuse(why); else o.run(); };
  const root = button({ label: o.label, icon: o.icon, kind: o.kind, key: o.code ? () => ctx.kit.host.key(o.code!) : undefined, onPress: press });
  root.classList.add('deed');
  return {
    root, code: o.code ?? '', off: () => !!why, press,
    set(v) {
      why = v.why ?? '';
      root.hidden = !!v.hide;
      root.set({ label: v.label ?? o.label, note: why || v.note || '' });
      if (why) root.setAttribute('aria-disabled', 'true'); else root.removeAttribute('aria-disabled');
    },
  };
}

/** Change buttons or page. The layout could change while new ones were aside: reread key labels. */
export function swap(root: HTMLElement, ...kids: HTMLElement[]): void { root.replaceChildren(...kids); relabel(root); }

/** Embers and charm points: the number jumps when it changes. */
export function purse(ctx: Ctx, points = false): { root: HTMLElement; update(): void } {
  const embers = counter('ember', WORDS.ember), free = counter('level', WORDS.point), root = el('div', 'purses', embers.root, points && free.root);
  let was = -1;
  // The kit shortens millions, and spending doesn't show. There's room here: the full number.
  const exact = embers.root.querySelector('b')!;
  return { root, update() { const p = ctx.s.w.profile; embers.set(p.embers); exact.textContent = num(p.embers); free.set(ctx.s.enchants.points()); if (was >= 0 && was !== p.embers) replay(embers.root, 'pop'); was = p.embers; } };
}

// ─── Item grid

export const wornOf = (s: Sim, it: Item): Item | null => { const uid = s.w.profile.worn[it.slot]; return uid ? s.loot.find(uid) : null; };
const RANK: Record<Rarity, number> = { common: 0, rare: 1, legendary: 2 }, age = (it: Item): number => Number(it.uid.slice(1)) || 0;
export function sift(items: readonly Item[], f: Filter): Item[] {
  const by = { power: (a: Item, b: Item) => b.power - a.power || RANK[b.rarity] - RANK[a.rarity], rarity: (a: Item, b: Item) => RANK[b.rarity] - RANK[a.rarity] || b.power - a.power, fresh: (a: Item, b: Item) => age(b) - age(a) }[f.sort];
  return items.filter((it) => (!f.slot || it.slot === f.slot) && (!f.rarity || it.rarity === f.rarity)).sort((a, b) => by(a, b) || age(b) - age(a));
}

export interface GridOptions {
  label: string; empty: string;
  picked(): string;
  /** Item selected: by arrows or click. */
  pick(it: Item): void;
  /** Enter on an item or double click. */
  use(it: Item): void;
  /** A click acts at once: salvage marks. */
  tap?: boolean;
  marked?(it: Item): boolean;
}
export function itemGrid(ctx: Ctx, o: GridOptions): { root: HTMLElement; set(items: readonly Item[], none?: string): void; focus(): boolean } {
  const { s } = ctx, p = s.w.profile, nodes = new Map<string, HTMLElement>();
  let busy = false;
  const g = list<Item>({
    key: (it) => it.uid, label: o.label, empty: o.empty, grid: true,
    stamp: (it) => `${it.power}|${it.locked}|${it.fresh}|${worn(p, it)}|${wornOf(s, it)?.power}|${waits(p, it.uid)}|${!!o.marked?.(it)}`,
    row: (it) => {
      const node = itemTile(it, { worn: wornOf(s, it), on: worn(p, it), onPick: () => { if (!busy) o.pick(it); }, ...(o.tap ? { onPress: () => o.use(it) } : { onUse: () => o.use(it) }) });
      if (waits(p, it.uid)) { node.classList.add('waits'); node.setAttribute('aria-label', t`${node.getAttribute('aria-label')}, awaiting salvage`); }
      if (o.marked) { node.setAttribute('aria-pressed', String(o.marked(it))); if (o.marked(it)) node.append(svg(icons.check, 'marked')); }
      // The selected item is already open in full beside.
      tip(node, () => o.picked() !== it.uid && el('div', 'glance', el('b', '', itemName(it)), el('span', '', t`${RARITY_WORD[it.rarity]} · Power ${num(it.power)}`), worn(p, it) ? t('equipped') : versus(it, wornOf(s, it))));
      nodes.set(it.uid, node);
      return node;
    },
  });
  nests(roll(g.root));
  return {
    root: g.root,
    set(items, none) {
      const held = g.root.contains(document.activeElement);
      busy = true;
      g.set(items, none);
      const live = new Set(items.map((it) => it.uid));
      for (const [uid, node] of nodes) if (live.has(uid)) node.classList.toggle('picked', uid === o.picked()); else nodes.delete(uid);
      if (held) nodes.get(o.picked())?.focus();
      busy = false;
    },
    focus() { const n = nodes.get(o.picked()); busy = true; n?.focus(); busy = false; return !!n; },
  };
}
/** Selected item gone: take a neighbor. */
export function repick(items: readonly Item[], uid: string, at: { i: number }): string {
  const i = items.findIndex((it) => it.uid === uid);
  if (i >= 0) { at.i = i; return uid; }
  return items[Math.min(at.i, items.length - 1)]?.uid ?? '';
}

/** Three filter buttons: each press takes the next option. */
export function filters(ctx: Ctx): HTMLElement {
  const f = ctx.filter;
  const turn = <K extends keyof Filter>(key: K, name: string, all: [Filter[K], string][]): HTMLElement => {
    const b = button({ label: name, kind: 'quiet', onPress: () => { f[key] = all[(all.findIndex(([v]) => v === f[key]) + 1) % all.length][0]; paint(); ctx.kit.screens.sound('ui.accept'); ctx.update(); } });
    const paint = (): void => { const word = all.find(([v]) => v === f[key])![1]; b.set({ label: word }); b.setAttribute('aria-label', `${name}: ${word}`); b.classList.toggle('narrow', f[key] !== all[0][0]); };
    // Width by the longest word: a press doesn't reflow the row.
    b.querySelector<HTMLElement>('.label')!.dataset.wide = all.reduce((v, [, t]) => (t.length > v.length ? t : v), '');
    paint();
    return b;
  };
  return el('div', 'filters', turn('slot', t('Type'), [['', t('All types')], ['melee', SLOT_WORD.melee], ['ranged', SLOT_WORD.ranged], ['armor', SLOT_WORD.armor]]),
    turn('rarity', t('Rarity'), [['', t('Any rarity')], ['common', t('Common')], ['rare', t('Rare')], ['legendary', t('Legendary')]]),
    turn('sort', t('Sort'), [['power', t('Strongest first')], ['rarity', t('Rarest first')], ['fresh', t('Newest first')]]));
}
export const emptyWords = (ctx: Ctx, items: readonly Item[], none: string): string => (items.length && (ctx.filter.slot || ctx.filter.rarity) ? t('Nothing matches this filter.') : none);

/** Side sheet. Past the buttons, arrows scroll it. */
export const sideSheet = (...kids: Child[]): HTMLElement => roll(el('div', 'side paper', ...kids));
const ASK = 'items-ask';
/** Item screens' question. Changing place closes it first, and that's a refusal. */
export const ask = ({ kit }: Ctx, o: Omit<Parameters<typeof confirm>[1], 'id'>): Promise<boolean> => confirm(kit.screens, { ...o, id: ASK });
/** All screens of the folder, top ones first. */
export const IDS = [ASK, 'bag', 'chest', 'forge', 'shop', 'herbs', 'gems'];
/** Button shelf: lines are new only when content changed, else a click would lose its button. */
export function shelf(root: HTMLElement): (key: string, at: number, build: () => HTMLElement[]) => void {
  let drawn = '';
  return (key, at, build) => {
    if (key !== drawn) {
      const held = [...root.children].indexOf(document.activeElement!);
      drawn = key;
      root.replaceChildren(...build());
      if (held >= 0) (root.children[Math.min(held, root.children.length - 1)] as HTMLElement | undefined)?.focus();
    }
    [...root.querySelectorAll('.ware')].forEach((n, i) => { n.classList.toggle('picked', i === at); n.setAttribute('aria-pressed', String(i === at)); });
  };
}

// ─── Screen

export interface Shell { id: ScreenId; key?: MenuKey; title: string; note?: string; /** Embers and place: in the header corner. */ have: Child[]; body: Child[]; foot: Child[]; actions(): Action[]; first(): HTMLElement | null | undefined | boolean; update(): void; onKey?(e: KeyboardEvent): boolean; onClose?(): void }
export function openShell(ctx: Ctx, o: Shell): void {
  const { screens } = ctx.kit;
  const root = panel({ title: o.title, note: o.note, cls: `items in-${o.id}`, body: o.body, foot: o.foot });
  // You can leave with the mouse too: not everyone knows Esc.
  const away = button({ label: t('Close'), kind: 'quiet', key: () => ctx.kit.host.key('Escape'), onPress: () => { screens.sound('ui.back'); screens.close(o.id); } });
  away.classList.add('away');
  root.querySelector('.head')!.prepend(el('div', 'have', el('div', 'sums', ...o.have), ctx.scrap.root));
  root.querySelector('.head')!.append(away);
  ctx.update = o.update;
  o.update();
  screens.show({
    id: o.id, key: o.key, root, first: () => { const n = o.first(); return n instanceof HTMLElement ? n : n ? document.activeElement as HTMLElement : null; },
    onKey(e) {
      if (e.ctrlKey || e.metaKey || e.altKey) return false;
      const deed = o.actions().find((a) => a.code && a.code === e.code && !a.root.hidden && a.root.isConnected);
      if (e.code === UNDO_KEY && !ctx.scrap.root.hidden) { if (!e.repeat) ctx.scrap.undo(); return true; }
      if (deed) { if (!e.repeat) deed.press(); return true; }
      if (e.code === 'PageDown' || e.code === 'PageUp') { for (const n of root.querySelectorAll('.side')) n.scrollBy({ top: n.clientHeight * (e.code === 'PageDown' ? 0.6 : -0.6) }); return true; }
      return o.onKey?.(e) ?? false;
    },
    onClose() { ctx.update = () => {}; ctx.scrap.commit(); o.onClose?.(); },
  });
}
