// Check of labels against world and data: checks nothing itself, called by truth and after. Expected values are computed here anew from profile and tables, not by screen code.
import assert from 'node:assert/strict';
import type { Page } from 'playwright-core';
import type { Item, Slot } from '../../core/types.ts';
import { charmCost, growth, MAX_UPGRADES, RARITY, recutCost, scrapValue, transferCost, upgradeCost } from '../../data/formulas.ts';
import { data } from '../../data/index.ts';
import { HERO, SHOP, STORAGE } from '../../data/rules.ts';
import type { State } from './page/states.ts';
import { each, go, page, problems } from './stand.test.ts';
import type { P } from './stand.test.ts';

// ─── What's on screen

interface Tile { label: string; power: string; up: boolean; down: boolean; lock: boolean; fresh: boolean; on: boolean; waits: boolean; picked: boolean; marked: boolean }
interface Seen {
  p: P & { level: number; potion: string; lenses: string[] }; power: number; hp: number; points: number; time: number; cools: Record<string, { ready: number }>; combat: boolean; junk: string[]; artifactsOpen: boolean;
  id: string; tab: string; badges: string[]; embers: string; size: string; full: boolean; lists: Tile[][]; gear: Tile[]; arts: string[]; facts: string[]; filters: string[];
  heads: { text: string; full: boolean }[]; foot: string; alarm: string; deeds: Record<string, { note: string; off: boolean }>;
  side: { name: string; kind: string; force: string; versus: string; about: string[]; charms: { name: string; text: string; pips: number }[]; beside: string; remark: string; joke: string; changes: string[][]; pegs: number; price: string; dear: boolean; lines: string[][]; sum: string[]; empty: string };
  charm: { head: string; under: string; state: string; works: boolean; places: { options: { name: string; text: string; on: boolean }[]; steps: string[][] }[] } | null;
  wares: { name: string; small: string; versus: string; cost: string; dear: boolean; lack: string; picked: boolean; pips: number; text: string; same: boolean }[]; what: string;
}
/** Screen and world snapshot at a glance. tour: walk this many places of each grid and shelf and snap each. */
export const look = (on: Page = page, tour = 0): Promise<Seen[]> => on.evaluate((tour) => {
  const ui = (window as any).__ui, flat = (t: string | null | undefined): string => (t ?? '').replaceAll('\u00a0', ' ').trim();
  const read = (): any => {
    const root = document.querySelector<HTMLElement>('.screen:not(.leaving) .items')!, s = ui.sim, all = (sel: string, at: ParentNode = root): HTMLElement[] => [...at.querySelectorAll<HTMLElement>(sel)].filter((n) => !n.closest('[hidden]')), one = (sel: string, at?: ParentNode): string => flat(all(sel, at)[0]?.textContent), has = (n: Element, sel: string): boolean => !!n.querySelector(sel);
    const tile = (n: HTMLElement): any => ({ label: flat(n.getAttribute('aria-label')), power: one('.power', n), up: has(n, '.trend') && /stronger/.test(n.getAttribute('aria-label')!), down: has(n, '.trend') && /weaker/.test(n.getAttribute('aria-label')!), lock: has(n, '.locked'), fresh: has(n, '.fresh'), on: has(n, '.on'), waits: n.classList.contains('waits'), picked: n.classList.contains('picked'), marked: has(n, '.marked') });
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
      wares: all('.ware').map((n) => ({ name: one('b', n), small: texts('small', n).filter((t) => !t.endsWith(' short')).join(' '), versus: one('.what .versus', n), cost: one('.cost b', n), dear: has(n, '.cost.dear'), lack: one('.cost small', n), picked: n.classList.contains('picked'), pips: pips(n), text: one('b+span', n), same: has(n, ':scope>.versus.same') })), what: one('.what-line'),
    };
  };
  const out = [read()];
  if (tour) {
    const spots = (): HTMLElement[][] => [...document.querySelectorAll('.screen:not(.leaving) .items :is(.list,.shelf,.three)')].map((l) => [...l.querySelectorAll<HTMLElement>('button.tile:not(.empty),button.ware')]);
    spots().forEach((list, i) => { for (let k = 0; k < Math.min(tour, list.length); k++) { const at = Math.round((k * (list.length - 1)) / Math.max(1, Math.min(tour, list.length) - 1)), n = spots()[i]?.[at]; if (n) { n.focus(); out.push(read()); } } });
  }
  return out;
}, tour);

// ─── What should be

const SPACE = (n: number): string => String(Math.round(Math.abs(n))).replace(/\B(?=(\d{3})+$)/g, ','), LAST = (n: number, one: string, many: string): string => `${SPACE(n)} ${n === 1 ? one : many}`;
const embers = (n: number): string => LAST(n, 'ember', 'embers'), points = (n: number): string => LAST(n, 'point', 'points'), things = (n: number): string => LAST(n, 'item', 'items');
const tenth = (v: number): string => String(Math.round(v * 10) / 10);
const RARE = { common: 'Common', rare: 'Rare', legendary: 'Legendary' }, RANK = { common: 0, rare: 1, legendary: 2 }, PLACE: Record<Slot, string> = { melee: 'Melee', ranged: 'Ranged', armor: 'Armor' }, SLOTS: Slot[] = ['melee', 'ranged', 'armor'];
const kin = (it: Item): { name: string; about: string } => (data as any)[it.slot][it.family], named = (it: Item): string => data.legends[it.legend]?.name ?? kin(it).name;
const GIVES: Record<Slot, string> = { melee: 'Hit damage', ranged: 'Shot damage', armor: 'Health' };
/** Plain hit damage or health computed from the tables. */
const gives = (it: Item, power = it.power): number => {
  const k = growth(power) * RARITY[it.rarity], hits = it.slot === 'melee' ? data.melee[it.family].hits : [];
  return it.slot === 'armor' ? Math.round(HERO.health * data.armor[it.family].health * k) : k * (it.slot === 'ranged' ? data.ranged[it.family].damage : hits.reduce((v, h) => v + h.damage, 0) / hits.length);
};
const gain = (it: Item, power: number): string[] => { const a = gives(it), b = gives(it, power), f = Math.round(a) === Math.round(b) && tenth(a) !== tenth(b) ? tenth : SPACE; return [GIVES[it.slot], f(a), f(b)]; };
const chosen = (c: Item['charms'][number]): string => c.options[c.pick as 0 | 1];
const put = (it: Item): number => it.charms.reduce((v, c) => v + (c.level * (c.level + 1)) / 2, 0), share = (id: string, k: string, level: number): string => `${tenth(data.charms[id].levels[k][Math.max(1, level) - 1] * 100)}%`;
const magic = (id: string, level: number): string => data.charms[id].about.replace(/\{(\w+)\}/g, (_, k) => share(id, k, level));
const versus = (it: Item, w: Item | undefined): string => { const d = it.power - (w?.power ?? 0); return !w ? 'slot is empty' : d > 0 ? `stronger by ${d}` : d < 0 ? `weaker by ${-d}` : 'same as equipped'; };

export function wrong(v: Seen): string[] {
  const bad: string[] = [], { p, side, deeds } = v, is = (what: string, got: unknown, want: unknown): void => { if (JSON.stringify(got) !== JSON.stringify(want)) bad.push(`${v.id} ${v.tab} ${what}: “${JSON.stringify(got)}”, expected “${JSON.stringify(want)}”`); };
  const all = [...p.bag, ...p.chest, ...p.wagon], find = (uid: string): Item | undefined => all.find((it) => it.uid === uid), wornAt = (it: Item): Item | undefined => find(p.worn[it.slot]), on = (it: Item): boolean => p.worn[it.slot] === it.uid, waits = (it: Item): boolean => !!p.parts.loot?.scrap?.uids.includes(it.uid), used = (l: Item[]): number => l.filter((it) => !it.temporary).length;
  const age = (it: Item): number => Number(it.uid.slice(1)), lack = (cost: number): string => `You're ${embers(cost - p.embers)} short`, pay = (cost: number): string => (cost > p.embers ? lack(cost) : embers(cost));
  const [kind = '', rarity = '', sort = ''] = v.filters, sorted = (list: Item[], by = sort): Item[] => [...list].sort((a, b) => (by === 'Newest first' ? age(b) - age(a) : by === 'Rarest first' ? RANK[b.rarity] - RANK[a.rarity] || b.power - a.power || age(b) - age(a) : b.power - a.power || RANK[b.rarity] - RANK[a.rarity] || age(b) - age(a)));
  const sift = (list: Item[]): Item[] => sorted(list.filter((it) => (kind === 'All types' || PLACE[it.slot] === kind) && (rarity === 'Any rarity' || { Common: 'common', Rare: 'rare', Legendary: 'legendary' }[rarity] === it.rarity)));
  const tile = (it: Item, dressed = on(it)): Omit<Tile, 'picked' | 'marked'> => { const w = wornAt(it), d = dressed || !w ? 0 : it.power - w.power; return { label: [named(it), RARE[it.rarity].toLowerCase(), `Power ${it.power}`, dressed ? 'equipped' : !w ? '' : d > 0 ? 'stronger than equipped' : d < 0 ? 'weaker than equipped' : 'same as equipped', it.fresh && 'new', it.locked && 'locked', waits(it) && 'awaiting salvage'].filter(Boolean).join(', '), power: String(it.power), up: d > 0, down: d < 0, lock: it.locked, fresh: !!it.fresh, on: dressed, waits: waits(it) }; };
  const plain = ({ picked: _, marked: __, ...rest }: Tile): unknown => rest;
  /** Whole grid and the item under selection. */
  const grid = (n: number, list: Item[]): Item | undefined => { is(`grid ${n}`, v.lists[n]?.map(plain), list.map((it) => tile(it))); return list[v.lists[n]?.findIndex((t) => t.picked) ?? -1]; };
  const card = (it: Item, charms: boolean): void => {
    is('name', side.name, named(it)); is('view', side.kind, `${RARE[it.rarity]} · ${it.legend ? kin(it).name : PLACE[it.slot].toLowerCase()}`);
    is('Power', side.force, `Power ${it.power}${it.upgrades ? ` upgraded +${it.upgrades}` : ''}`); is('comparison', side.versus, on(it) ? 'equipped' : versus(it, wornAt(it)));
    is('traits', side.about.slice(0, it.legend ? 2 : 1), [...(it.legend ? [data.legends[it.legend].about] : []), kin(it).about]); is('joke', side.joke, it.legend ? data.legends[it.legend].joke : '');
    is('sheet charms', side.charms, charms ? it.charms.map((c) => (c.pick < 0 ? { name: 'No charm chosen', text: c.options.map((o) => data.charms[o].name).join(' or '), pips: 0 } : { name: data.charms[chosen(c)].name, text: magic(chosen(c), c.level), pips: c.level })) : []);
  };
  const sheet = (it: Item): void => { const w = wornAt(it); card(it, true); is('equipped one', side.beside, w && w !== it ? `Now equipped: ${named(w)}, Power ${w.power}` : ''); if (waits(it)) is('remark', side.remark, 'Awaiting salvage. You can still equip it or undo.'); };
  /** Lock and salvage: the same in bag and chest. */
  const common = (it: Item): void => {
    is('padlock', !!deeds[it.locked ? 'Unlock' : 'Lock'], true);
    if (waits(it)) is('undo', deeds['Undo']?.note, 'not too late');
    else if (deeds['Salvage'] && !deeds['Salvage'].off) is('for salvage', deeds['Salvage'].note, `+${embers(scrapValue(it))}`);
    if (deeds['Salvage']) is('salvage forbidden', deeds['Salvage'].off, on(it) || it.locked || v.combat || !!it.temporary || p.parts.enchants?.recut?.uid === it.uid);
  };
  if (v.id !== 'herbs') is('wallet', v.embers, SPACE(p.embers));

  if (v.id === 'bag') {
    is('hero', v.facts, [String(p.level), tenth(v.power), SPACE(v.hp)]);
    is('equipped', v.gear.map((t) => t.label), SLOTS.map((k) => { const it = find(p.worn[k]); return it ? `${tile(it, true).label}${it.temporary ? ', on loan for the trial' : ''}` : `${PLACE[k]}: empty`; }));
    is('slots', v.arts, p.artifactSlots.map((id, i) => (p.level < HERO.artifactSlotLevels[i] ? `Slot ${i + 1}: unlocks at level ${HERO.artifactSlotLevels[i]}` : `Slot ${i + 1}: ${data.artifacts[id]?.name ?? 'empty'}`)));
    const fresh = p.bag.filter((it) => it.fresh).length;
    is('tabs', v.badges, [`Items ${fresh || ''}`.trim(), `Charms ${v.points > 0 ? v.points : ''}`.trim(), 'Artifacts and lens']);
    if (v.tab === 'Items') {
      is('bag space', [v.size, v.full], [`Bag ${used(p.bag)} of ${STORAGE.bag}`, used(p.bag) >= STORAGE.bag]);
      const it = grid(0, sift(p.bag));
      if (it) { sheet(it); common(it); is('equip', deeds['Equip']?.off, on(it) || (it.slot === 'armor' && v.combat) || p.bag.some((o) => o.temporary && o.slot === it.slot && o !== it)); } else if (p.bag.length === 0) is('empty', side.empty, "An item's description will appear here.");
    } else if (v.tab === 'Charms') {
      is('free points', [v.size, v.full], [`Available: ${points(Math.max(0, v.points))}`, false]);
      // Two identical items are told apart by the mark on the worn one.
      const it = all.filter((o) => on(o) === v.gear.some((g) => g.picked)).find((o) => named(o) === v.charm?.head && v.charm.under === `${RARE[o.rarity]} · Power ${o.power}` && o.charms.length === v.charm.places.length && o.charms.every((c, i) => c.options.every((id, k) => v.charm!.places[i].options[k].name === data.charms[id].name)));
      if (!it) { bad.push(`charms of the wrong item: ${JSON.stringify(v.charm)}`); return bad; }
      const w = wornAt(it), idle = all.filter((o) => !on(o) && !waits(o) && put(o) > 0), sum = idle.reduce((n, o) => n + put(o), 0);
      is('about item', [v.charm!.state, v.charm!.works], waits(it) ? ['The item awaits salvage: its charms are off limits.', false] : v.combat ? ["You're in combat. Pick a charm now, spend the points after.", false] : on(it) ? ['The item is equipped, its charms are active.', true] : [w && w.power > it.power ? `${w.power - it.power} weaker than the one equipped. Charms only work on equipped items.` : 'Charms only work on equipped items.', false]);
      it.charms.forEach((c, i) => {
        const shown = v.charm!.places[i], id = c.pick < 0 ? '' : chosen(c);
        is(`charm ${i}`, shown.options, c.options.map((o, k) => ({ name: data.charms[o].name, text: magic(o, c.pick === k ? c.level : 1), on: c.pick === k })));
        is(`ranks ${i}`, shown.steps, !id ? [] : [1, 2, 3].map((n) => { const cost = put({ charms: [{ level: n }] } as any) - charmCost(c.level), grow = [...data.charms[id].about.matchAll(/\{(\w+)\}/g)].map(([, k]) => share(id, k, n)).join(' · ');
          return n <= c.level ? [grow, `refund ${points(charmCost(c.level) - charmCost(n - 1))}`, 'full'] : [grow, waits(it) ? 'Awaiting salvage, undo first' : v.combat ? 'Finish the fight first' : cost > v.points ? `You're ${points(cost - v.points)} short` : points(cost), '']; }));
      });
      if (it.charms.length && !deeds['Refund points'].off) is('refund points', deeds['Refund points'].note, `+${points(put(it))}`);
      is('can refund', deeds['Refund points'].off, put(it) === 0 || waits(it) || v.combat);
      is('collect', v.combat ? '' : deeds['Collect from unequipped']?.note ?? '', v.combat || !idle.length ? '' : `+${points(sum)}, ${things(idle.length)}`);
    } else {
      is('unlocked', [v.size, v.full], [`Slots open: ${HERO.artifactSlotLevels.filter((l) => p.level >= l).length} of 3`, false]);
      is('found', v.heads[0].text, `Artifacts ${p.artifacts.length} of ${Object.keys(data.artifacts).length}`);
      const art = Object.values(data.artifacts).find((a) => a.name === side.name), lens = Object.values(data.lenses).find((l) => l.name === side.name);
      if (art) {
        const at = p.artifactSlots.indexOf(art.id), left = Math.ceil((v.cools[`artifact:${art.id}`]?.ready ?? 0) - v.time);
        is('cooldown', [side.kind, side.force, side.about[0]], ['Artifact', `Cooldown ${art.cooldown} s`, art.about]);
        is('charge', side.beside, at < 0 ? `Once slotted, it needs ${art.cooldown} s to charge up.` : left > 0 ? `Ready in ${left} s.` : '');
        p.artifactSlots.forEach((here, i) => is(`slot ${i + 1}`, deeds[`Slot ${i + 1}`], p.level < HERO.artifactSlotLevels[i] ? { note: `From level ${HERO.artifactSlotLevels[i]}`, off: true } : v.combat ? { note: 'Finish the fight first', off: true } : here === art.id ? { note: 'Already here', off: true } : { note: here ? `replaces: ${data.artifacts[here].name}` : 'empty', off: false }));
        is('remove', deeds['Remove'], at < 0 ? { note: "It isn't slotted anyway", off: true } : v.combat ? { note: 'Finish the fight first', off: true } : { note: '', off: false });
      } else if (lens) { is('lens', [side.kind, side.force, side.about[0]], ['Lantern lens', `Flash damage ${lens.damage}`, lens.about]); is('in the lantern', deeds['Fit into lantern'], p.lens === lens.id ? { note: 'Already fitted', off: true } : { note: v.combat ? 'Finish the fight first' : '', off: v.combat }); } else bad.push(`foreign artifact: ${side.name}`);
    }
  } else if (v.id === 'chest') {
    const wagon = v.tab === 'Wagon', near = grid(0, sift(p.bag)), far = grid(1, sift(wagon ? p.wagon : p.chest)), it = near ?? far, room = near ? used(p.chest) < STORAGE.chest : used(p.bag) < STORAGE.bag, over = p.wagon.filter((o) => !waits(o)).length - STORAGE.wagon;
    is('bag', v.heads[0], { text: `Bag ${used(p.bag)} of ${STORAGE.bag}`, full: used(p.bag) >= STORAGE.bag });
    if (p.wagon.length) is('tabs', v.badges, [`Chest ${used(p.chest)}/${STORAGE.chest}`, `Wagon ${p.wagon.length}`]); else is('chestBox', v.heads[1].text, `Chest ${used(p.chest)} of ${STORAGE.chest}`);
    is('alarm', v.alarm, over > 0 ? `Before the next run, salvage ${things(over)} from the wagon` : p.wagon.length ? `Waiting in the wagon: ${things(p.wagon.length)}` : '');
    is('one selection', !!near && !!far, false);
    if (it) { sheet(it); common(it); is('move', deeds[near ? 'To chest' : 'To bag'], on(it) ? { note: "In use, swap first", off: true } : waits(it) ? { note: 'Awaiting salvage, undo first', off: true } : room ? { note: '', off: false } : { note: near ? 'Chest is full' : 'Bag is full', off: true }); }
  } else if (v.id === 'forge' && v.tab === 'Upgrade') {
    const it = grid(0, sift(all)), free = p.parts.loot?.freeUpgrade ?? true;
    if (it) {
      const cost = free ? 0 : upgradeCost(it.power, it.upgrades), top = it.upgrades >= MAX_UPGRADES;
      card(it, false);
      is('becomes', side.changes, top ? [] .concat([[]] as any) : [['Power', String(it.power), String(it.power + 1)], gain(it, it.power + 1)]); is('pegs', side.pegs, it.upgrades);
      is('price', [side.price, side.dear], top ? ['', false] : [cost ? embers(cost).replace(/ (?=e)/, '') : "0first one's free", cost > p.embers]);
      is('upgrade', deeds['Upgrade'], top ? { note: 'As good as it gets', off: true } : { note: cost ? pay(cost) : 'free', off: cost > p.embers });
    }
  } else if (v.id === 'forge' && v.tab === 'Transfer') {
    const to = grid(0, sorted(all.filter((it) => it.rarity === 'legendary'), '')), from = to ? grid(1, sorted(all.filter((it) => it.slot === to.slot && it.power > to.power), '')) : undefined;
    if (to && from) {
      const cost = transferCost(to.power, from.power), no = on(from) ? "In use, swap first" : from.locked ? 'Locked' : '', closed = deeds['Transfer'].note === "Zahar can't do that yet";
      is('becomes', side.changes, [['Power', String(to.power), String(from.power)], gain(to, from.power), ['Upgraded', String(to.upgrades), String(from.upgrades)]]); is('whose', side.name, named(to));
      is('will vanish', side.remark, `“${named(from)}” will be gone for good. Charm points come back.`); is('price', [side.price, side.dear], [embers(cost).replace(/ (?=e)/, ''), cost > p.embers]);
      if (!closed) is('transfer', deeds['Transfer'], { note: no || pay(cost), off: !!no || cost > p.embers });
    }
  } else if (v.id === 'forge') {
    const list = sift(all), it = grid(0, list), marked = list.filter((_, i) => v.lists[0][i].marked).sort((a, b) => scrapValue(b) - scrapValue(a)), sum = marked.reduce((n, o) => n + scrapValue(o), 0), plainLeft = v.junk.map(find).filter((o): o is Item => !!o && !marked.includes(o));
    if (it) { const no = on(it) ? "In use, swap first" : it.locked ? 'Locked' : waits(it) ? 'Already awaiting salvage' : ''; is('under selection', side.lines[0], [named(it), `Power ${it.power}`, no || `+${SPACE(scrapValue(it))}`]); }
    if (kind === 'All types' && rarity === 'Any rarity') {
      is('checksum', side.sum, marked.length ? [`Marked: ${things(marked.length)}`, `+${SPACE(sum)}`] : ['Nothing marked']);
      is('one by one', side.lines.slice(1).map((l) => l.at(-1)), marked.map((o) => `+${SPACE(scrapValue(o))}`));
      is('salvage', deeds[marked.length ? `Salvage ${things(marked.length)}` : 'Salvage'], marked.length ? { note: `+${embers(sum)}`, off: false } : { note: "Mark what you don't need", off: true });
      is('all common', deeds['Mark all common'], plainLeft.length ? { note: `${things(plainLeft.length)}, +${embers(plainLeft.reduce((n, o) => n + scrapValue(o), 0))}`, off: false } : { note: 'No common items left', off: true });
    }
  } else if (v.id === 'shop') {
    const shop = p.parts.loot?.shop, free = STORAGE.bag - used(p.bag), roomy = free > 0 || used(p.chest) < STORAGE.chest;
    is('space', [v.size, v.full], [`Bag: ${free > 0 ? `${free} free` : 'full'}`, free <= 0]);
    if (shop) {
      const cost = (n: number): object => ({ cost: SPACE(n), dear: n > p.embers, lack: n > p.embers ? `${SPACE(n - p.embers)} short` : '' }), at = v.wares.findIndex((x) => x.picked), art = v.artifactsOpen ? shop.artifact : null;
      const rows = [...shop.items.map((w: any) => (w ? { name: named(w.item), small: `${RARE[w.item.rarity as Item['rarity']]} · ${PLACE[w.item.slot as Slot].toLowerCase()} · Power ${w.item.power} · ${GIVES[w.item.slot as Slot].toLowerCase()} ${SPACE(gives(w.item))}`, versus: versus(w.item, wornAt(w.item)), ...cost(w.price) } : { name: 'Sold', small: 'New stock after your next run', versus: '', cost: '', dear: false, lack: '' })), art ? { name: data.artifacts[art.id].name, small: `Artifact · Cooldown ${data.artifacts[art.id].cooldown} s`, versus: '', ...cost(art.price) } : null];
      v.wares.forEach((x, i) => { if (rows[i]) is(`row ${i}`, { name: x.name, small: x.small, versus: x.versus, cost: x.cost, dear: x.dear, lack: x.lack }, rows[i]); });
      const w = shop.items[at], price = w ? w.price : at === SHOP.items ? art?.price : undefined;
      if (w) sheet(w.item); else if (at === SHOP.items && art) is('artifact', [side.name, side.force, side.about[0]], [data.artifacts[art.id].name, `Cooldown ${data.artifacts[art.id].cooldown} s`, data.artifacts[art.id].about]);
      if (price) is('buy', deeds['Buy'], !!w && !roomy ? { note: 'Bag and chest are full', off: true } : { note: pay(price), off: price > p.embers });
      is('refresh', deeds['Refresh stock'], shop.refreshed ? { note: "That's all until the next run", off: true } : shop.refresh > p.embers ? { note: lack(shop.refresh), off: true } : { note: `${embers(shop.refresh)}, one time`, off: false });
    }
  } else if (v.id === 'herbs') {
    const list = Object.values(data.potions), at = list[v.wares.findIndex((x) => x.picked)], now = data.potions[p.potion];
    is('vials', v.wares.map((x) => [x.name, x.small, x.same]), list.map((d) => [d.name, p.potions.includes(d.id) ? d.about : "Mint hasn't brewed it yet", d.id === p.potion]));
    is('potion', [side.name, side.about[0], side.lines], [at.name, at.about, [[`${tenth(at.time)} s`], [`${at.numbers.cooldown} s`]]]);
    is('carried', side.beside, at.id === p.potion ? '' : `Now carrying: ${now.name}. ${now.about}`);
    is('take', deeds['Take along'], !p.potions.includes(at.id) ? { note: "Mint hasn't brewed it yet", off: true } : at.id === p.potion ? { note: 'Already in your pocket', off: true } : { note: '', off: false });
  } else if (v.id === 'gems') {
    const offer = p.parts.enchants?.recut, at = v.wares.findIndex((x) => x.picked), titled = (c: Item['charms'][number]): string => (c.pick < 0 ? 'No charm chosen' : data.charms[chosen(c)].name), said = (c: Item['charms'][number]): string => (c.pick < 0 ? c.options.map((o) => data.charms[o].name).join(' or ') : magic(chosen(c), c.level));
    if (offer) {
      const it = find(offer.uid)!, old = it.charms[offer.place];
      is('stones', v.wares.map((x) => [x.small, x.name, x.text]), [...offer.options.map((id: string) => ['New', data.charms[id].name, magic(id, old.level)]), ['As it was', old.pick < 0 ? 'Not chosen' : titled(old), said(old)]]);
      is('whose work', v.what, `${named(it)}The work is paid for. ${old.level ? `Rank ${old.level} stays` : 'The charm has no points'}, whatever comes out.`);
      is('take', deeds, { [at === 2 ? 'Keep as it was' : `Take: ${data.charms[offer.options[at]].name}`]: { note: 'no changing your mind', off: false } }); is('promise', v.foot, '');
      return bad;
    }
    const it = grid(0, sift(all.filter((o) => o.charms.length)));
    if (it) {
      const c = it.charms[at], cost = recutCost(it.power);
      card(it, false);
      is('charms', v.wares.map((x) => [x.name, x.small, x.pips]), it.charms.map((o) => [titled(o), said(o), o.level])); is('charm picked', at >= 0, true);
      if (c) { is('recut', deeds, { [c.pick < 0 ? 'Recut' : `Recut: ${titled(c)}`]: { note: pay(cost), off: cost > p.embers } }); is('promise', v.foot, `You'll get two new charms to choose from. You can keep the old one${c.level ? `, and rank ${c.level} stays either way` : ''}.`); }
    }
  }
  return bad;
}
/** Whether all is right now and on each item. */
export const right = async (what: string, tour = 0): Promise<void> => { const seen = await look(page, tour); assert.deepEqual(seen.flatMap(wrong).slice(0, 4), [], what); };
/** All states of some and up to 14 places in each grid. tabs: how many distinct sections must be met. */
export async function everything(some: (s: State) => boolean, tabs: number): Promise<void> {
  const bad: string[] = [], met = new Set<string>();
  await each(async (s, on) => { await go(s.id, on); for (const v of await look(on, 14)) { met.add(`${v.id} ${v.tab}`); bad.push(...wrong(v).map((w) => `${s.id}: ${w}`)); } }, some);
  assert.deepEqual(bad.slice(0, 6), [], `errors ${bad.length}`);
  if (!process.env.ONLY) assert.equal(met.size, tabs, [...met].join());
  assert.deepEqual(problems, []);
}
