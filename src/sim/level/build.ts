import { chance, int, makeRng } from '../../core/rng.ts';
import type { GameMap, RunSpec, World5 } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { ABYSS, DIFFICULTY, LEVEL, LOOT } from '../../data/rules.ts';
import type { FoeDef, GameData, PieceDef } from '../../data/types.ts';
import { BUILD } from '../../data/worlds/norms.ts';
import { arenaMap, campMap } from './fixed.ts';
import { fill } from './fill.ts';
import { campaignRoles, frame } from './frame.ts';
import type { Pools } from './frame.ts';

/** Grows when the same seed gives a different map. */
export const GENERATOR = 11;
const WORLDS: World5[] = ['forest', 'swamp', 'mines', 'pass', 'city'];

/** Where the generator takes content from. */
export type Bank = Pick<GameData, 'pieces' | 'foes' | 'conditions' | 'bosses' | 'levels'>;

const ofWorld = (bank: Bank, world: World5): PieceDef[] => Object.values(bank.pieces).filter((p) => p.world === world);
const role = (list: PieceDef[], r: PieceDef['role']): PieceDef[] => list.filter((p) => p.role === r);

/** Fight pieces of the world's three levels. Neighbors share at most two, and a level has at least four. */
const SHARE = [[0, 1, 2, 3, 4, 5], [4, 5, 6, 7, 8], [0, 1, 2, 3, 6, 7]];

/** Level set: pieces from the level table, or if empty, in order: place and arena of its number, fight ones by SHARE. */
export function pools(bank: Bank, level: string): Pools {
  const def = bank.levels[level], stage = def.number % 3, all = ofWorld(bank, def.world), named = def.pieces.map((id) => bank.pieces[id]).filter((p) => !!p);
  const own = (r: PieceDef['role'], auto: PieceDef[]): PieceDef[] => { const list = role(named, r); return list.length ? list : auto; };
  const fights = role(all, 'fight'), specials = role(all, 'special'), arenas = role(all, 'arena');
  const passages = own('passage', role(all, 'passage')), entry = def.entry ? bank.pieces[def.entry] : undefined;
  return {
    entry: entry ? [entry] : passages, passage: passages.filter((p) => p !== entry), fork: own('fork', role(all, 'fork')),
    fight: own('fight', SHARE[stage].map((i) => fights[i]).filter((p) => !!p)),
    special: own('special', specials.slice(stage, stage + 1)), arena: own('arena', arenas.slice(def.boss ? 1 : 0, def.boss ? 2 : 1)),
  };
}

const foesOf = (bank: Bank, world: World5): FoeDef[] => Object.values(bank.foes).filter((f) => f.world === world || f.world === 'all');

function changes(bank: Bank, conditions: string[]): { small: number; elites: number; rare: Record<string, number> } {
  const n = conditions.map((id) => bank.conditions[id]?.numbers ?? {});
  const times = (key: string): number => n.reduce((v, it) => v * (it[key] ?? 1), 1);
  return { small: n.reduce((v, it) => v + (it.count ?? 0), 1), elites: times('elites'), rare: { shieldbearer: times('shields') } };
}

const about = (rng: ReturnType<typeof makeRng>, v: number): number => Math.floor(v * (0.94 + int(rng, 0, 12) / 100) + 0.5);

/** A frame that can't fit the rewards is discarded whole. */
function assemble(make: () => GameMap | null): GameMap {
  for (let n = 0; n < 20; n++) { const map = make(); if (map) return map; }
  throw new Error('Not enough spots for rewards: check that the piece layouts have chest, note and secret');
}

function campaign(spec: RunSpec, bank: Bank): GameMap {
  const rng = makeRng(spec.seed, 'map'), def = bank.levels[spec.level], rules = DIFFICULTY[spec.difficulty], more = changes(bank, spec.conditions);
  const { roles, calm } = campaignRoles(rng), pool = pools(bank, spec.level);
  const foes = foesOf(bank, def.world);
  for (const f of foes) if (def.numbers[f.id]) more.rare[f.id] = def.numbers[f.id];
  const elites = int(rng, ...rules.elites) * more.elites, mean = (LOOT.perRun[0] + LOOT.perRun[1]) / 2;
  return assemble(() => fill(rng, frame(rng, pool, roles, calm), foes, {
    version: GENERATOR, world: def.world,
    budget: { small: about(rng, LEVEL.foes.small * more.small), normal: about(rng, LEVEL.foes.normal), heavy: LEVEL.foes.heavy, elites, rare: more.rare, easyStart: true }, close: def.numbers.close ?? 0,
    chests: [LEVEL.chests[0], LEVEL.chests[1]], secrets: [LEVEL.secrets[0], LEVEL.secrets[1]],
    // Elites and the guardian give an item each.
    items: Math.max(1, Math.floor(mean - elites - 1 + 0.5)),
    notes: BUILD.notes, traps: BUILD.traps, extraRest: chance(rng, 0.5), boss: def.boss || def.guard, end: '', quiet: def.numbers.quiet,
  }));
}

/** Floor world: cycles, and on a boss floor the boss's own. */
export function floorWorld(floor: number): { world: World5; boss: number } {
  const boss = floor % ABYSS.bossEvery === 0 ? floor / ABYSS.bossEvery - 1 : -1;
  return { world: WORLDS[(boss < 0 ? floor - 1 : boss) % 5], boss };
}

function abyss(spec: RunSpec, bank: Bank, floor: number): GameMap {
  const rng = makeRng(spec.seed, `floor-${floor}`), { world, boss } = floorWorld(floor), all = ofWorld(bank, world), more = changes(bank, spec.conditions);
  const elites = ABYSS.elites * more.elites, part = ABYSS.share, small = LEVEL.foes.small * part * more.small;
  // Three fight pieces with two fights of six foes need at least 36.
  const fights = small + (LEVEL.foes.normal + LEVEL.foes.heavy) * part + elites > 38 && chance(rng, 0.5) ? 3 : 2;
  const roles = ['entry', ...Array<string>(fights - 1).fill('fight'), 'elite', ...(boss >= 0 ? ['arena'] : chance(rng, 0.4) ? ['rest'] : [])];
  const list = role(all, 'arena'), passages = role(all, 'passage'), pool = { entry: passages, passage: passages, fork: [], fight: role(all, 'fight'), special: [], arena: list.slice(-1) };
  const guard = Object.values(bank.bosses).find((b) => b.world === world);
  const map = assemble(() => fill(rng, frame(rng, pool, roles, 0), foesOf(bank, world), {
    version: GENERATOR, world,
    budget: { small: about(rng, small), normal: about(rng, LEVEL.foes.normal * part), heavy: LEVEL.foes.heavy * part, elites, rare: more.rare, easyStart: false },
    chests: BUILD.floorChests, secrets: [0, 1], items: Math.max(0, Math.floor(BUILD.floorItems - elites + 0.5)), notes: 0, traps: BUILD.traps, extraRest: false,
    boss: boss >= 0 ? (guard?.id ?? '') : '', end: 'descent',
  }));
  // A campfire after every third floor: also where to "take" or "risk".
  if (floor % ABYSS.restEvery === 0) map.spots.find((s) => s.kind === 'descent')?.tags.push('camp');
  return map;
}

/** Whether there are pieces for a run. While the world is empty, a trial arena replaces the level. */
export function ready(spec: RunSpec, bank: Bank = data): boolean {
  if (spec.kind === 'camp') return true;
  const floor = spec.kind === 'abyss' ? Number(spec.level.split('-')[1]) : 0, world = floor ? floorWorld(floor).world : bank.levels[spec.level]?.world;
  return !!world && Object.values(bank.pieces).some((p) => p.world === world);
}

export function build(spec: RunSpec, bank: Bank = data): GameMap {
  if (spec.kind === 'camp') return campMap(GENERATOR);
  if (!ready(spec, bank)) return arenaMap(spec, GENERATOR);
  return spec.kind === 'abyss' ? abyss(spec, bank, Number(spec.level.split('-')[1])) : campaign(spec, bank);
}
