import type { Sim } from '../../core/api.ts';
import type { Difficulty, Slot } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { expectedLevel } from '../../data/formulas.ts';
import { makeItem, starter } from '../../sim/loot/index.ts';
import { createSim, newProfile, type SimOptions } from '../../sim/sim.ts';

/** Place from the URL, without menu or saves. Words are described in docs/VIEW.md. */
export interface Quick {
  level: string; seed: number; difficulty: Difficulty;
  /** How many beacons already burn, -1: as many as the level needs. */
  beacons: number;
  spot: string; n: number; warm: number | null; foes: string; props: string; gear: string[]; hud: boolean; speed: number;
}
const DIFFICULTIES: readonly Difficulty[] = ['dusk', 'night', 'dark'];

/** null: no place in the URL, the game starts from the menu. */
export function readQuick(q: URLSearchParams): Quick | null {
  const level = q.get('level');
  if (level === null) return null;
  if (level !== 'camp' && !data.levels[level]) throw new Error(`No level “${level}”: there is camp, ${Object.keys(data.levels).join(', ')}`);
  const num = (key: string, none: number): number => { const v = q.get(key), n = v === null ? none : Number(v); if (!Number.isFinite(n)) throw new Error(`${key}=${v}: a number is required`); return n; };
  const difficulty = (q.get('difficulty') ?? 'dusk') as Difficulty;
  if (!DIFFICULTIES.includes(difficulty)) throw new Error(`No difficulty “${difficulty}”: there is ${DIFFICULTIES.join(', ')}`);
  return {
    level, difficulty, seed: num('seed', 3), beacons: q.has('stage') ? num('stage', 0) * 3 : num('beacons', -1), spot: q.get('spot') ?? '', n: num('n', 0), warm: q.has('warm') ? num('warm', 1) : null,
    foes: q.get('foes') ?? '', props: q.get('props') ?? '', gear: (q.get('gear') ?? '').split(',').filter(Boolean), hud: q.get('hud') !== '0', speed: Math.max(0.1, num('speed', 1)),
  };
}

const pairs = (text: string): [string, string][] => text.split(',').filter(Boolean).map((t) => { const [a, b = ''] = t.split(':'); return [a, b]; });

export function quickSim(q: Quick, o: SimOptions): Sim {
  const camp = q.level === 'camp', def = data.levels[q.level], power = camp ? 1 : def.power[q.difficulty], p = starter(newProfile());
  const lit = q.beacons >= 0 ? Math.min(15, q.beacons) : camp ? 1 : q.difficulty === 'dusk' ? def.number : 15;
  p.beacons.dusk = lit;
  if (power > 1) p.level = Math.max(1, Math.floor(expectedLevel(power)));
  for (const text of q.gear) {
    // 'mantle.rare': same kind but rare
    const [name, rare] = text.split('.'), legend = data.legends[name], slot = legend?.slot ?? (['melee', 'ranged', 'armor'] as Slot[]).find((k) => name in data[k]);
    if (!slot) throw new Error(`No item “${name}”`);
    const it = makeItem(p, slot, legend?.family ?? name, Math.max(1, power), legend ? 'legendary' : rare ? 'rare' : 'common', legend?.id ?? '');
    p.bag.push(it);
    p.worn[slot] = it.uid;
  }
  const s = createSim({ kind: camp ? 'camp' : 'campaign', level: q.level, difficulty: q.difficulty, power, seed: q.seed, conditions: [] }, p, o);
  arrange(s, q);
  return s;
}

/** Place hero, foes and items as the URL asks. */
function arrange(s: Sim, q: Quick): void {
  const me = s.hero.actor();
  if (q.spot) {
    const list = s.map.spots.filter((p) => p.kind === q.spot || p.tags.includes(q.spot)), at = list[q.n];
    if (!at) throw new Error(`“${q.spot}” spots on level ${list.length}, there are: ${[...new Set(s.map.spots.map((p) => p.kind))].join(', ')}`);
    const free = s.nav.nearest(at.x + 1.2, at.z + 1.5, me.r);
    s.place(me, free.x, free.z);
  }
  if (q.warm !== null) s.w.env.warm = s.w.env.warmTarget = q.warm;
  let i = 0;
  for (const [def, count] of pairs(q.foes)) {
    if (!data.foes[def]) throw new Error(`No foe “${def}”`);
    for (let k = 0, n = Number(count || 1); k < n; k++, i++) {
      const a = i * 2.4, r = 4 + 0.35 * i, free = s.nav.nearest(me.x + Math.cos(a) * r, me.z + Math.sin(a) * r, 0.5);
      s.ai.spawn(def, free.x, free.z);
    }
  }
  // chest:open: all chests already open
  for (const [def, state] of pairs(q.props)) for (const p of s.w.props) if (p.def === def) s.level.setProp(p, state);
}
