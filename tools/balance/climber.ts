import { existsSync, readFileSync } from 'node:fs';
import type { Command } from '../../src/core/commands.ts';
import type { GameEvent } from '../../src/core/events.ts';
import { makeRng, pick } from '../../src/core/rng.ts';
import type { Difficulty, Profile, RunSpec, Slot } from '../../src/core/types.ts';
import { data } from '../../src/data/index.ts';
import { abyssPower, expectedLevel } from '../../src/data/formulas.ts';
import { HERO, LOOT } from '../../src/data/rules.ts';
import { leave } from '../../src/app/save/world.ts';
import { floorSpec } from '../../src/sim/abyss/rules.ts';
import { due, homeRun, levelRun, open } from '../../src/sim/campaign/rules.ts';
import { makeItem } from '../../src/sim/loot/index.ts';
import { createSim } from '../../src/sim/sim.ts';
import { makeBot } from '../bot/bot.ts';
import { equipped, fillWorlds, options } from '../bot/scene.ts';

/** scene: '1-1' … '5-3', 'abyss' or 'trial'. at: first descent floor or trial number. power: item Power, 0 means recommended. heroes: folder with real campaign heroes, '' means build by BALANCE. lead: worn exactly that much above P. */
export interface Climb { scene: string; diff: Difficulty; bot: string; seed: number; at: number; power: number; heroes?: string; lead?: number }
/** falls: deaths. fights: guardian and boss fights, longest without break. hurt: what wounded, in hero health. floor: floor reached. */
export interface Ascent { climb: Climb; level: string; win: boolean; falls: number; seconds: number; fights: { def: string; seconds: number; won: boolean }[]; hurt: Record<string, number>; killers: string[]; floor: number; late: boolean }

/** How many game minutes to wait for level end and whole descent. */
const LIMIT = { level: 40, abyss: 240 };
const ORDER: Difficulty[] = ['dusk', 'night', 'dark'];
/** Tutorial gifts and what you'd managed to find and buy by this point: an artifact per about two runs. */
const GIFTS: [number, string][] = [[1, 'top'], [3, 'bell'], [4, 'thunder-jar']];

/** Hero as they arrive here per BALANCE: everything from equipped plus gifts, lens, potion and legendaries, one on Night, two on Darkness, with Power above the find cap three. */
export function ready(power: number, number: number, diff: Difficulty, seed: number): Profile {
  const p = equipped(power, number, diff, seed), rng = makeRng(seed, 'ready'), at = ORDER.indexOf(diff), done = at * 15 + number;
  if (!done) return p;
  for (const id of due(p)) open(p, id);
  p.artifacts = GIFTS.filter(([n]) => done >= n).map(([, id]) => id);
  const rest = Object.keys(data.artifacts).filter((id) => !p.artifacts.includes(id));
  while (rest.length && p.artifacts.length < Math.floor(done / 2) + 1) p.artifacts.push(rest.splice(Math.floor(pick(rng, [0.05, 0.25, 0.45, 0.65, 0.85]) * rest.length), 1)[0]);
  const spare = [...p.artifacts];
  for (const i of [0, 1, 2] as const) if (p.level >= HERO.artifactSlotLevels[i] && spare.length) p.artifactSlots[i] = spare.splice(Math.floor(pick(rng, [0.1, 0.5, 0.9]) * spare.length), 1)[0];
  if (p.lenses.length) p.lens = pick(rng, p.lenses);
  if (p.potions.length) p.potion = pick(rng, p.potions);
  const slots = (['melee', 'ranged', 'armor'] as Slot[]).sort((a, b) => (a < b ? -1 : 1));
  for (let i = 0; i < at + (power > LOOT.cap[2] ? 1 : 0); i++) {
    const slot = slots.splice(pick(rng, [0, 1, 2]) % slots.length, 1)[0], old = p.bag.find((it) => it.uid === p.worn[slot])!;
    const legend = pick(rng, Object.values(data.legends).filter((l) => l.slot === slot && ORDER.indexOf(l.difficulty) <= at - 1));
    const it = makeItem(p, slot, legend.family, old.power, 'legendary', legend.id), pool = Object.values(data.charms).filter((c) => c.slot === slot).map((c) => c.id);
    for (let k = 0; k < 3; k++) it.charms.push({ options: [0, 1].map(() => pool.splice(Math.floor(pick(rng, [0.1, 0.3, 0.5, 0.7, 0.9]) * pool.length), 1)[0]) as [string, string], pick: -1, level: 0 });
    p.bag.push(it);
    p.worn[slot] = it.uid;
  }
  return p;
}

export function climb(c: Climb): Ascent {
  fillWorlds();
  const events: GameEvent[] = [], o = { ...options(), listeners: [(e: GameEvent): void => { events.push(e); }] };
  const abyss = c.scene === 'abyss', trial = c.scene === 'trial', row = data.levels[c.scene];
  const power = c.power || (row ? row.power[c.diff] : { dusk: 45, night: 80, dark: 115 }[c.diff]);
  const real = c.heroes ? `${c.heroes}/${c.scene}-${c.diff}/${c.seed}.json` : '';
  if (real && !existsSync(real)) throw new Error(`No hero ${real}`);
  const profile = real ? JSON.parse(readFileSync(real, 'utf8')) as Profile : ready(power, row?.number ?? 14, c.diff, c.seed);
  if (c.lead !== undefined) for (const it of profile.bag) if (Object.values(profile.worn).includes(it.uid)) it.power = Math.max(1, Math.round(power + c.lead));
  let spec: RunSpec = row ? { ...levelRun(c.scene, c.diff, c.seed) } : abyss ? { ...floorSpec(c.seed, c.at), seed: c.seed } : homeRun(profile, { difficulty: c.diff, power }, c.seed);
  if (abyss) { profile.parts.abyss = { records: {}, starts: [c.at], next: null }; profile.level = Math.floor(expectedLevel(Math.max(power, abyssPower(c.at)))); }
  let s = createSim(spec, profile, o), bot = makeBot(c.bot, c.seed, { diff: c.diff, until: 15 }), now: GameEvent[] = [], steps = 0, blow = '', fight: { def: string; from: number; seconds: number; won: boolean } | null = null;
  const out: Ascent = { climb: c, level: spec.level, win: false, falls: 0, seconds: 0, fights: [], hurt: {}, killers: [], floor: abyss ? c.at : 0, late: false };
  const day = `2031-${String(1 + (Math.floor(c.seed / 28) % 12)).padStart(2, '0')}-${String(1 + (c.seed % 28)).padStart(2, '0')}`;
  const step = (list: Command[], input: Parameters<typeof s.step>[0]): void => { events.length = 0; for (const it of list) s.command(it); s.step(input); now = [...events]; steps++; };
  const close = (won: boolean): void => { if (fight) { fight.seconds = s.w.time - fight.from; fight.won = won; const { from: _, ...rest } = fight; out.fights.push(rest); fight = null; } };
  for (const most = (abyss ? LIMIT.abyss : LIMIT.level) * 3600; steps < most;) {
    const turn = bot.turn(s, now), list = turn.ops.flatMap((it) => (it.op === 'command' ? [it.c] : []));
    if (trial && s.w.run.kind === 'camp') { list.length = 0; list.push(...(s.w.mod.trials.day ? [{ type: 'trialStart', index: c.at, date: day } as Command] : [{ type: 'clock', date: day, now: 1.9e12 } as Command])); }
    if (abyss && s.w.mod.abyss.rest) { list.length = 0; list.push({ type: 'abyssChoice', risk: true }); }
    step(list, turn.input);
    const me = s.w.hero.id, hero = s.hero.actor();
    for (const e of now) {
      if (e.type === 'hit' && e.target === me && e.amount > 0) { blow = e.tag; out.hurt[e.tag] = (out.hurt[e.tag] ?? 0) + e.amount / hero.maxHp; }
      if (e.type === 'heroDown') { out.falls++; out.killers.push(blow); close(false); }
      if (e.type === 'kill' && fight && (e.rank === 'boss' || e.rank === 'guard')) close(true);
      if (e.type === 'bossEnd') close(true);
    }
    if (!fight) { const b = s.w.actors.find((a) => (a.rank === 'boss' || a.rank === 'guard') && !a.dead && a.team === 'foe' && !a.body && a.hp < a.maxHp && s.hero.inCombat()); if (b && hero.hp > 0) fight = { def: b.def, from: s.w.time, seconds: 0, won: false }; }
    const go = now.find((e) => e.type === 'travel');
    if (go?.type === 'travel') {
      spec = go.spec;
      close(false);
      if (spec.kind === 'camp') break;
      s = createSim(spec, leave(s), o);
      if (abyss) out.floor = Number(spec.level.split('-')[1]);
      if (trial) { out.level = spec.level; steps = 0; }
      now = [];
    }
    if (s.w.run.over) { out.win = s.w.run.over === 'win'; break; }
  }
  out.seconds = steps / 60;
  out.late = steps >= (abyss ? LIMIT.abyss : LIMIT.level) * 3600;
  return out;
}
