/** Shared by melee trials, no trials here. Name is .test.ts: only tests may import from neighbor modules. */
import type { Content, Sim } from '../../core/api.ts';
import type { Input } from '../../core/commands.ts';
import type { EventType, EventOf, GameEvent } from '../../core/events.ts';
import { blow, buttons, shape } from '../../core/make.ts';
import { lerp } from '../../core/math.ts';
import type { Actor, Button, Vec } from '../../core/types.ts';
import { DT } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { emptyInput, quiet } from '../examples/fight.ts';
import { makeItem } from '../loot/index.ts';
import { loadSim } from '../sim.ts';

const breath = data.legends['deep-breath'].numbers, stars = data.legends.constellation.numbers, smoke = data.legends['two-smokes'].numbers;
const third = data.melee.hammer.hits[2], round = data.melee.censer.hits, chop = data.melee.axe.hits[2];
const orbit = blow({ tag: 'try.stars', kind: 'echo', scale: 'melee', base: (stars.share * round.reduce((n, h) => n + h.damage, 0)) / round.length, secondary: true, area: true });
const echo = blow({ tag: 'try.smoke', kind: 'echo', scale: 'melee', base: chop.damage * smoke.share, secondary: true, area: true });

/** Test traits. Own ids: real legendaries will take legend.*, and duplicates are forbidden. */
const probe: Content = {
  perks: {
    /** Without crit numbers are exact, and speed speeds up hits. */
    'try.calm': { mods(_s, _me, p, m) { m.critChance -= 1; m.attackSpeed += p.data.speed ?? 0; m.area += p.data.area ?? 0; m.reach += p.data.reach ?? 0; } },
    'try.haste': { swingStart(_s, _me, _p, act) { act.speed *= 9; } },
    /** Heavy Sigh: while the button is held, the third windup lasts, circle and damage grow. */
    'try.breath': {
      swingHold(_s, _me, _p, act) {
        if (act.step !== 2 || act.held > breath.hold) return;
        const more = Math.max(0, act.t + DT * act.speed - act.windup), k = act.held / breath.hold;
        act.windup += more;
        act.total += more;
        act.power = 1 + breath.damage * k;
        act.area = lerp(1, breath.radius / third.reach, k) ** 2;
      },
    },
    /** Constellation: after a series the censer flies around. */
    'try.stars': {
      comboEnd(s, me) { s.addZone({ def: 'try.stars', owner: me.id, team: me.team, x: me.x, z: me.z, follow: me.id, shape: { r: stars.radius }, blow: orbit, every: stars.every, nextTick: s.w.time + stars.every, until: s.w.time + stars.time }); },
    },
    /** Two Smokes: the third hit repeats at the same spot. */
    'try.smoke': {
      swingDone(s, me, _p, act) { if (act.step === 2) s.after(smoke.delay, 'try.smoke', { owner: me.id, x: me.x, z: me.z, data: { face: act.face, reach: act.data.reach, power: act.power } }); },
      timer(s, me, _p, t) { s.combat.strike(shape({ kind: 'sector', r: t.data.reach, arc: chop.arc }), t.x, t.z, t.data.face, echo, { source: me.id, team: me.team, x: t.x, z: t.z, swing: s.newId(), mul: t.data.power }); },
    },
  },
};

/** Hero with a common Power 0 weapon: damage exactly per table. */
export function arena(family = 'sword', more: Content = {}): Sim {
  const s = quiet({ extra: [probe, more] });
  s.addPerk(s.hero.actor(), 'try.calm');
  wear(s, family);
  // Not every trial needs hand switching.
  s.w.mod.melee.drawn = true;
  return s;
}
/** Same arena from a save. */
export const load = (text: string): Sim => loadSim(text, { extra: [probe] });
export function wear(s: Sim, family: string): void {
  const item = makeItem(s.w.profile, 'melee', family, 0);
  s.w.profile.bag.push(item);
  s.command({ type: 'equip', uid: item.uid });
}
export const tune = (s: Sim, what: 'speed' | 'area' | 'reach', v: number): void => { s.hero.actor().perks.find((p) => p.id === 'try.calm')!.data[what] = v; };
/** Mannequin facing the hero: stands, doesn't attack, doesn't die. */
export function doll(s: Sim, x: number, z = 0): Actor {
  const a = s.ai.spawn('dummy', x, z, { face: Math.PI });
  a.hp = a.maxHp = 1e6;
  return a;
}
export const lost = (a: Actor): number => a.maxHp - a.hp;
export const held = (...on: Button[]): Record<Button, boolean> => ({ ...buttons(false), ...Object.fromEntries(on.map((b) => [b, true])) });
export const HOLD: Partial<Input> = { held: held('melee') };

/** Ticks: presses and commands only in the first. */
export function run(s: Sim, steps: number, i: Partial<Input> = {}): GameEvent[] {
  const seen: GameEvent[] = [];
  for (let n = 0; n < steps; n++) {
    s.step({ ...emptyInput(), ...i, pressed: n ? [] : (i.pressed ?? []), commands: n ? [] : (i.commands ?? []) });
    seen.push(...s.events);
  }
  return seen;
}
/** Until own hero's event, no longer than 10 s. */
export function until<K extends EventType>(s: Sim, type: K, i: Partial<Input> = {}, fits: (e: EventOf<K>) => boolean = () => true): EventOf<K> {
  for (let n = 0; n < 600; n++) {
    s.step({ ...emptyInput(), ...i, pressed: n ? [] : (i.pressed ?? []) });
    for (const e of s.events) if (e.type === type && fits(e as unknown as EventOf<K>)) return e as unknown as EventOf<K>;
  }
  throw new Error(`Never got ${type}`);
}
export const only = <K extends EventType>(list: GameEvent[], type: K): EventOf<K>[] => list.filter((e) => e.type === type) as unknown as EventOf<K>[];

export const FAMILIES = Object.keys(data.melee);
/** Damage per second over n full series in the real sim. Smolder is waited out after. */
export function perSecond(s: Sim, dolls: Actor[], n: number, aim: Vec = { x: 1, z: 0 }): number {
  const me = s.hero.actor(), last = data.melee[s.hero.weapon('melee')!.family].hits.length - 1, i = { ...HOLD, aimX: aim.x, aimZ: aim.z };
  until(s, 'swing', i);
  const from = s.w.time;
  for (let k = 0; k < n; k++) until(s, 'touch', i, (e) => e.step === last);
  let time = 0;
  for (; me.action; run(s, 1)) time = s.w.time;
  // Without smolder the pause that resets the series is enough.
  run(s, s.hero.weapon('melee')!.family === 'censer' ? 190 : 50);
  return dolls.reduce((sum, a) => sum + lost(a), 0) / (time + 1 / 60 - from);
}
