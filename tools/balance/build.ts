import type { Content, Sim } from '../../src/core/api.ts';
import type { Difficulty, Item, Profile, Rarity, Slot } from '../../src/core/types.ts';
import { data } from '../../src/data/index.ts';
import { content } from '../../src/sim/content.ts';
import { legends as drafts } from '../../src/sim/examples/legends.ts';
import { quiet } from '../../src/sim/examples/fight.ts';
import { makeItem } from '../../src/sim/loot/index.ts';

/** Сборка одной строкой: 'forge+sharp3+coal3 bow+aim3 cloak bell drum heat boiler'. Слова в любом порядке: вещь или легендарная с чарами, артефакты, линза, зелье. */
export interface Gear { family: string; legend: string; charms: Record<string, number> }
export interface Build { melee: Gear; ranged: Gear; armor: Gear; art: string[]; lens: string; potion: string }
export const SLOTS: readonly Slot[] = ['melee', 'ranged', 'armor'];

const bare = (family: string, legend = ''): Gear => ({ family, legend, charms: {} });
export const base = (): Build => ({ melee: bare('sword'), ranged: bare('bow'), armor: bare('cloak'), art: [], lens: 'plain', potion: 'resin' });

function gearOf(id: string): [Slot, Gear] | null {
  for (const slot of SLOTS) if (data[slot][id]) return [slot, bare(id)];
  const l = data.legends[id];
  return l ? [l.slot, bare(l.family, id)] : null;
}
export function parse(text: string): Build {
  const b = base();
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const [id, ...charms] = word.split('+'), gear = gearOf(id);
    if (gear) {
      const [slot, g] = gear;
      for (const c of charms) {
        const m = /^(.*?)([123])?$/.exec(c)!, def = data.charms[m[1]];
        if (def?.slot !== slot) throw new Error(`Чары ${m[1]} для «${id}» нет`);
        g.charms[m[1]] = Number(m[2] ?? 3);
      }
      b[slot] = g;
    } else if (data.artifacts[id]) b.art.push(id);
    else if (data.lenses[id]) b.lens = id;
    else if (data.potions[id]) b.potion = id;
    else throw new Error(`Не знаю слова «${id}»: нужна вещь, легендарная, артефакт, линза или зелье`);
  }
  if (b.art.length > 3) throw new Error('Мест под артефакты три');
  return b;
}
const word = (g: Gear): string => [g.legend || g.family, ...Object.entries(g.charms).filter(([, n]) => n > 0).map(([id, n]) => `${id}${n}`).sort()].join('+');
/** Одна и та же сборка всегда даёт одну строку: по ней помнятся замеры. */
export const format = (b: Build): string => [...SLOTS.map((s) => word(b[s])), ...[...b.art].sort(), ...(b.lens === 'plain' ? [] : [b.lens]), ...(b.potion === 'resin' ? [] : [b.potion])].join(' ');

const NAMES = (): Record<string, { name: string }>[] => [data.legends, data.melee, data.ranged, data.armor, data.artifacts, data.lenses, data.potions, data.charms, data.foes];
export const nameOf = (id: string): string => NAMES().find((t) => t[id])?.[id].name ?? id;
export const nameBuild = (text: string): string => text.split(' ').map((w) => { const [id, ...c] = w.split('+'); return nameOf(id) + (c.length ? ` (${c.map((x) => nameOf(x.slice(0, -1))).join(', ')})` : ''); }).join(' · ');

// ───────────── Что уже работает

const real = new Set(content.flatMap((c) => Object.keys(c.perks ?? {})));
/** Наброски легендарных из sim/examples работают, пока настоящей вещи нет. */
const spare: Content = { perks: Object.fromEntries(Object.entries(drafts.perks!).filter(([id]) => !real.has(id))) };
export const isDraft = (legend: string): boolean => !!spare.perks![`legend.${legend}`];
/** Легендарные с поведением. Остальные ждут своих тикетов и появятся здесь сами. */
export const legendsReady = (): string[] => Object.keys(data.legends).filter((id) => real.has(`legend.${id}`) || isDraft(id));
export const legendsWaiting = (): string[] => Object.keys(data.legends).filter((id) => !real.has(`legend.${id}`) && !isDraft(id));

// ───────────── Мир

export interface WorldOptions { power: number; diff: Difficulty; rarity: Rarity; seed: number; walls: boolean; extra?: Content }
export function wear(p: Profile, slot: Slot, g: Gear, power: number, rarity: Rarity): Item {
  const it = makeItem(p, slot, g.family, power, rarity, g.legend);
  for (const [id, n] of Object.entries(g.charms)) if (n) it.charms.push({ options: [id, id], pick: 0, level: n as 1 | 2 | 3 });
  p.bag.push(it);
  p.worn[slot] = it.uid;
  return it;
}
/** Порча sim для проверки самого симулятора, см. plant.ts. */
export const patches: ((s: Sim) => void)[] = [];

/** Герой в этой сборке на пробной арене. Врагов нет. */
export function world(b: Build, o: WorldOptions): Sim {
  const s = quiet({ extra: [spare, { perks: { 'balance.watch': {} } }, ...(o.extra ? [o.extra] : [])] }, { power: o.power, difficulty: o.diff, seed: o.seed });
  for (const patch of patches) patch(s);
  const p = s.w.profile;
  p.level = 60;
  for (const slot of SLOTS) wear(p, slot, b[slot], o.power, o.rarity);
  p.artifacts = [...b.art];
  b.art.forEach((id, i) => { p.artifactSlots[i] = id; });
  p.lens = b.lens;
  p.potion = b.potion;
  s.hero.refresh();
  s.w.hero.ammo = s.w.hero.ammoMax;
  if (!o.walls) { s.map.walls.length = 0; s.w.navVersion++; }
  return s;
}
