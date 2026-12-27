import type { Content, Sim } from '../../src/core/api.ts';
import type { Difficulty, Item, Profile, Rarity, Slot } from '../../src/core/types.ts';
import { data } from '../../src/data/index.ts';
import { content } from '../../src/sim/content.ts';
import { quiet } from '../../src/sim/examples/fight.ts';
import { makeItem } from '../../src/sim/loot/index.ts';

/** Build in one line: 'forge+sharp3+coal3 bow+aim3 cloak bell drum heat boiler'. Words in any order: item or legendary with charms, artifacts, lens, potion. */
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
        if (def?.slot !== slot) throw new Error(`No charm ${m[1]} for “${id}”`);
        g.charms[m[1]] = Number(m[2] ?? 3);
      }
      b[slot] = g;
    } else if (data.artifacts[id]) b.art.push(id);
    else if (data.lenses[id]) b.lens = id;
    else if (data.potions[id]) b.potion = id;
    else throw new Error(`Unknown word “${id}”: an item, legendary, artifact, lens or potion is required`);
  }
  if (b.art.length > 3) throw new Error('There are three artifact slots');
  return b;
}
const word = (g: Gear): string => [g.legend || g.family, ...Object.entries(g.charms).filter(([, n]) => n > 0).map(([id, n]) => `${id}${n}`).sort()].join('+');
/** The same build always gives one string: measurements are remembered by it. */
export const format = (b: Build): string => [...SLOTS.map((s) => word(b[s])), ...[...b.art].sort(), ...(b.lens === 'plain' ? [] : [b.lens]), ...(b.potion === 'resin' ? [] : [b.potion])].join(' ');

const NAMES = (): Record<string, { name: string }>[] => [data.legends, data.melee, data.ranged, data.armor, data.artifacts, data.lenses, data.potions, data.charms, data.foes];
export const nameOf = (id: string): string => NAMES().find((t) => t[id])?.[id].name ?? id;
export const nameBuild = (text: string): string => text.split(' ').map((w) => { const [id, ...c] = w.split('+'); return nameOf(id) + (c.length ? ` (${c.map((x) => nameOf(x.slice(0, -1))).join(', ')})` : ''); }).join(' · ');

// ───────────── What already works

const real = new Set(content.flatMap((c) => Object.keys(c.perks ?? {})));
/** Legendaries with behavior. The rest await their tickets and appear here by themselves. */
export const legendsReady = (): string[] => Object.keys(data.legends).filter((id) => real.has(`legend.${id}`));
export const legendsWaiting = (): string[] => Object.keys(data.legends).filter((id) => !real.has(`legend.${id}`));

// ───────────── World

export interface WorldOptions { power: number; diff: Difficulty; rarity: Rarity; seed: number; walls: boolean; extra?: Content }
export function wear(p: Profile, slot: Slot, g: Gear, power: number, rarity: Rarity): Item {
  const it = makeItem(p, slot, g.family, power, rarity, g.legend);
  for (const [id, n] of Object.entries(g.charms)) if (n) it.charms.push({ options: [id, id], pick: 0, level: n as 1 | 2 | 3 });
  p.bag.push(it);
  p.worn[slot] = it.uid;
  return it;
}
/** sim sabotage to check the simulator itself, see plant.ts. */
export const patches: ((s: Sim) => void)[] = [];

/** Hero with this build on a test arena. No foes. */
export function world(b: Build, o: WorldOptions): Sim {
  const s = quiet({ extra: [{ perks: { 'balance.watch': {} } }, ...(o.extra ? [o.extra] : [])] }, { power: o.power, difficulty: o.diff, seed: o.seed });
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
