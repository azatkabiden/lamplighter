import type { Content, Sim } from '../../src/core/api.ts';
import { DIFFICULTIES } from './words.ts';
import type { Difficulty, Item, Profile, RunSpec, Slot, World5 } from '../../src/core/types.ts';
import { makeRng, pick } from '../../src/core/rng.ts';
import { data } from '../../src/data/index.ts';
import { expectedLevel } from '../../src/data/formulas.ts';
import { sampleOf } from '../../src/data/worlds/sample/index.ts';
import { firstRun, homeRun } from '../../src/sim/campaign/index.ts';
import { content } from '../../src/sim/content.ts';
import { transport } from '../../src/sim/examples/transport.ts';
import { makeItem, starter } from '../../src/sim/loot/index.ts';
import { createSim, newProfile } from '../../src/sim/sim.ts';
import type { SimOptions } from '../../src/sim/sim.ts';

/** The whole run: it repeats tick for tick by this line. */
export interface Plan {
  /** '1-1' … '5-3', 'campaign', 'abyss' (descent till death), 'trial' (three trials of one day, day by seed), 'camp' (campaign from the middle, from camp with embers), 'test' (waves on test arena), 'boss.toad', 'boss.snuffer', 'raft', 'lift'. */
  scene: string;
  diff: Difficulty;
  bot: string;
  seed: number;
  /** How much item Power is above recommended. */
  gear: number;
  /** Limit, game minutes. */
  min: number;
  /** campaign: how many beacons to light on difficulty diff. */
  until: number;
  /** Deliberate fault 'kind:tick', watchdog check. */
  fault: string;
  /** Every how many seconds to compare the world with its loaded copy, 0 — never. */
  twin: number;
  /** Progress name from saves: 'campaign', 'abyss' and 'trial' start with it, from camp. '' — new game. */
  save: string;
}
/** Progress by name, as text. Put by whoever can read files: this file lives in the browser too. */
export const saves = new Map<string, string>();
const BASE: Plan = { scene: '1-1', diff: 'dusk', bot: 'medium', seed: 1, gear: 0, min: 0, until: 15, fault: '', twin: 30, save: '' };

/** Not one place but a path through camp. */
export const tour = (p: Plan): boolean => p.scene === 'campaign' || p.scene === 'camp' || p.scene === 'abyss' || p.scene === 'trial';
/** Limit if unspecified: hooligan just plays five minutes. */
const minutes = (p: Plan): number => (p.bot === 'hooligan' ? 5 : tour(p) ? 15 * 45 : 40);

/** Words like 'scene=1-1 seed=7'. */
export function readPlan(words: readonly string[]): Plan {
  const plan: Record<string, string | number> = { ...BASE };
  for (const word of words) {
    const at = word.indexOf('='), key = word.slice(0, at), v = word.slice(at + 1);
    if (at < 1 || !(key in BASE)) throw new Error(`Can't parse “${word}”, there are: ${Object.keys(BASE).join(', ')}`);
    plan[key] = typeof BASE[key as keyof Plan] === 'number' ? Number(v) : v;
    if (Number.isNaN(plan[key])) throw new Error(`“${word}”: a number is required`);
  }
  if (!DIFFICULTIES.includes(plan.diff as Difficulty)) throw new Error(`No difficulty ${plan.diff}`);
  const out = plan as unknown as Plan;
  if (!SCENES.includes(out.scene) && !data.levels[out.scene]) throw new Error(`No spot ${out.scene}, there are levels 1-1…5-3 and ${SCENES.join(', ')}`);
  out.min ||= minutes(out);
  return out;
}
export const writePlan = (p: Plan): string => Object.entries(p).filter(([k, v]) => v !== (k === 'min' ? minutes(p) : BASE[k as keyof Plan]) || k === 'scene' || k === 'bot' || k === 'seed').map(([k, v]) => `${k}=${v}`).join(' ');

const SCENES = ['campaign', 'camp', 'abyss', 'trial', 'test', 'boss.toad', 'boss.snuffer', 'raft', 'lift'];
/** Waves on the test arena to victory. */
export const WAVES = 5;

/** While a world has no pieces of its own, test ones stand in. Finished worlds are left alone. */
export function fillWorlds(): void {
  for (const world of Object.keys(data.worlds) as World5[]) {
    if (!Object.values(data.pieces).some((p) => p.world === world)) for (const p of sampleOf(world)) data.pieces[p.id] = p;
  }
}
/** Sketch of transports until real ones exist. */
function drafts(): Content[] {
  const has = (kind: keyof Content, id: string): boolean => content.some((c) => c[kind] && id in c[kind]);
  return has('platforms', 'raft') || has('platforms', 'lift') ? [] : [transport];
}
export const options = (): SimOptions => ({ extra: drafts() });

/** Hero as they arrive at the level: past beacons, expected level, items of power power. The bot spends charm points itself. */
export function equipped(power: number, number: number, diff: Difficulty, seed: number): Profile {
  const p = starter(newProfile()), rng = makeRng(seed, 'gear');
  const at = DIFFICULTIES.indexOf(diff);
  DIFFICULTIES.forEach((d, i) => { p.beacons[d] = i < at ? 15 : i === at ? number : 0; });
  if (at === 0 && number === 0) return p;
  p.level = Math.floor(expectedLevel(power));
  for (const slot of ['melee', 'ranged', 'armor'] as Slot[]) {
    const item = makeItem(p, slot, pick(rng, Object.keys(data[slot])), Math.max(1, Math.floor(power + 0.5)), 'rare');
    const pool = Object.values(data.charms).filter((c) => c.slot === slot).map((c) => c.id), draw = (): string => pool.splice(Math.floor(pool.length * pick(rng, [0.1, 0.3, 0.5, 0.7, 0.9])), 1)[0];
    for (let i = 0; i < 2; i++) item.charms.push({ options: [draw(), draw()], pick: -1, level: 0 });
    p.bag.push(item);
    p.worn[slot] = item.uid;
  }
  return p;
}

export function begin(plan: Plan, o: SimOptions): Sim {
  fillWorlds();
  const { scene, diff, seed } = plan, level = data.levels[scene];
  if (plan.save || scene === 'abyss' || scene === 'trial') {
    const text = saves.get(plan.save);
    if (!text) throw new Error(`No progress “${plan.save}” for ${scene}: save=file is required`);
    const p = JSON.parse(text) as Profile;
    return createSim(homeRun(p, { difficulty: diff, power: 1 }, seed), p, o);
  }
  if (scene === 'campaign') return createSim(firstRun(seed), starter(newProfile()), o);
  const power = level ? level.power[diff] : { dusk: 1, night: 45, dark: 80 }[diff];
  if (scene === 'camp') {
    const p = equipped(power, 7, diff, seed);
    p.embers = 20000;
    // Mid-campaign: charm points already exist.
    p.level = Math.max(p.level, 8);
    // A legendary and a stronger item of the same kind: without them transfer can't be tested.
    const legend = pick(makeRng(seed, 'legend'), Object.values(data.legends)), add = (list: Item[], up: number, rarity: Item['rarity'], id: string): void => { list.push(makeItem(p, legend.slot, legend.family, Math.max(1, Math.floor(power)) + up, rarity, id)); };
    add(p.bag, 0, 'legendary', legend.id);
    add(p.chest, 6, 'common', '');
    add(p.bag, 5, 'common', '');
    const s = createSim(homeRun(p, { difficulty: diff, power }, seed), p, o);
    // As if just after victory: Galka's counter is full.
    s.loot.complete({ ...s.w.run, kind: 'campaign' });
    return s;
  }
  const spec: RunSpec = { kind: level || scene === 'test' ? 'campaign' : 'trial', level: scene === 'lift' ? 'lift' : level ? scene : 'test', difficulty: diff, power, seed, conditions: [] };
  const s = createSim(spec, equipped(power + plan.gear, level?.number ?? (diff === 'dusk' ? 0 : 1), diff, seed), o);
  if (scene.startsWith('boss.')) s.boss.start(scene.slice(5), 8, 0);
  if (scene === 'raft') s.level.platform({ def: 'raft', path: [{ x: -14, z: 0 }, { x: 14, z: 0 }], speed: 28 / 60, moving: true, closed: true });
  if (scene === 'lift') s.level.platform({ def: 'lift', path: [-6, -2, 2, 6].map((x) => ({ x, z: 0 })), speed: 4, moving: true, closed: true });
  if (scene === 'raft' || scene === 'lift') s.place(s.hero.actor(), s.w.platforms[0].x, s.w.platforms[0].z);
  return s;
}
