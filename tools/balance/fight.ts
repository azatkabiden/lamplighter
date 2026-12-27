import type { GameEvent } from '../../src/core/events.ts';
import type { Content, Sim } from '../../src/core/api.ts';
import { cos, sin, TAU } from '../../src/core/math.ts';
import { chance, int, makeRng, pick, range } from '../../src/core/rng.ts';
import type { World5 } from '../../src/core/types.ts';
import { data } from '../../src/data/index.ts';
import { COMMON_FOES } from '../../src/data/levels.ts';
import { makeBot } from '../bot/bot.ts';
import { world } from './build.ts';
import type { Build, WorldOptions } from './build.ts';
import type { Out } from './stands.ts';

export interface FightOptions extends WorldOptions { bot: string; waves: number; count: number }
const LIMIT = 240;

/** Foe can do something besides stand. Once behavior appears, it joins combat by itself. */
export const awake = (s: Sim, id: string): boolean => !!s.reg.mobs[id] && data.foes[id].attacks.every((a) => !!s.reg.attacks[a]);

/** Wave composition by level weights: two thirds small, one or two heavies, no more than one support. Seed decides world and spots. */
function wave(s: Sim, rng: ReturnType<typeof makeRng>, kinds: string[], count: number, elite: boolean): void {
  const by = (w: string): string[] => kinds.filter((id) => data.foes[id].weight === w), once = new Set<string>();
  for (let i = 0; i < count; i++) {
    const roll = range(rng, 0, 1), want = i === 0 && elite ? 'normal' : roll < 0.63 ? 'small' : roll < 0.95 ? 'normal' : 'heavy';
    let id = pick(rng, by(want).length ? by(want) : by('normal'));
    if (id === 'candlesnuff' && once.has(id)) id = 'rustle';
    once.add(id);
    const a = range(rng, 0, TAU), at = s.nav.nearest(cos(a) * 13, sin(a) * 10, data.foes[id].r + 0.2);
    s.ai.spawn(id, at.x, at.z, i === 0 && elite ? { elite: s.elite.roll(-1, 'elite') } : {}).ai.state = 'chase';
  }
}

/** Spare lives: the fight plays to the end, death is counted, and the hero is whole again at once. */
const lives: Content = { perks: { 'balance.lives': { lethal(_s, me, p) { if (me.hp > 0) return; me.hp = me.maxHp; me.safeUntil = _s.w.time + 1; p.data.lost = (p.data.lost ?? 0) + 1; } } } };

/**
 * Real fight: bot vs waves of living foes. Time, deaths, own health taken and returned,
 * healing without potion in the most generous second.
 */
export function fight(b: Build, o: FightOptions): Out {
  const s = world(b, { ...o, walls: true, extra: lives }), me = s.hero.actor(), rng = makeRng(o.seed, 'waves'), bot = makeBot(o.bot, o.seed, { diff: 'dark', until: 15 });
  s.addPerk(me, 'balance.lives');
  const place = pick(rng, Object.keys(data.worlds) as World5[]), local = data.worlds[place].foes.filter((id) => awake(s, id));
  const kinds = [...COMMON_FOES.filter((id) => awake(s, id)), ...local].filter((id) => id === 'rustle' || local.length === 0 || local.includes(id) || chance(rng, 0.6));
  s.w.hero.flash = int(rng, 0, 100);
  let events: GameEvent[] = [], n = 0, waves = 0, taken = 0, healed = 0, top = 0, free = 0;
  const heals: number[] = [];
  for (; n < LIMIT * 60; n++) {
    if (s.ai.alive() === 0) { if (waves++ >= o.waves) break; wave(s, rng, kinds, o.count, waves === o.waves); }
    s.step(bot.turn(s, events).input);
    events = [...s.events];
    let now = 0;
    for (const e of events) {
      if (e.type === 'hit' && e.target === me.id) taken += e.amount / me.maxHp;
      if (e.type === 'heal' && e.target === me.id) { healed += e.amount / me.maxHp; if (e.why !== 'potion' && e.why !== 'rest') now += e.amount / me.maxHp; }
    }
    heals.push(now);
    free += now - (n >= 60 ? heals[n - 60] : 0);
    top = Math.max(top, free);
  }
  const deaths = me.perks.find((p) => p.id === 'balance.lives')!.data.lost ?? 0;
  return { time: n / 60, deaths, taken, healed, lost: deaths + 1 - Math.max(0, me.hp) / me.maxHp, regen: top, stuck: n >= LIMIT * 60 ? 1 : 0 };
}
