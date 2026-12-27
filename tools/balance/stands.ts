import type { Sim } from '../../src/core/api.ts';
import type { Input } from '../../src/core/commands.ts';
import { buttons } from '../../src/core/make.ts';
import { atan2, cos, hypot, sin, TAU } from '../../src/core/math.ts';
import { makeRng, next, range } from '../../src/core/rng.ts';
import type { RngState } from '../../src/core/rng.ts';
import type { Actor, Button, Rank, Vec, Weight } from '../../src/core/types.ts';
import { data } from '../../src/data/index.ts';
import { foeHealth, growth, RARITY } from '../../src/data/formulas.ts';
import { FLASH } from '../../src/data/rules.ts';
import { world } from './build.ts';
import type { Build, WorldOptions } from './build.ts';

/** BALANCE measure: sword, damage per second to one target for Power 0. */
export const SWORD = 40;
/** melee: hits only. ranged: shots only, ammo never ends. mix: shoots while there's charge, else hits. */
export type Way = 'melee' | 'ranged' | 'mix';
export type Out = Record<string, number>;
const ARTS: Button[] = ['art1', 'art2', 'art3'];
const HUGE = 1e12;

const still = (): Input => ({ moveX: 0, moveZ: 0, aimX: 1, aimZ: 0, held: buttons(false), pressed: [], commands: [], assist: true });
/** Target faces the hero: back for daggers counted separately. Half health, so "Opening Strike" and "Execution" are silent here: their place is where a foe dies. */
const doll = (s: Sim, x: number, z: number, o: Partial<Actor> = {}): Actor => Object.assign(s.ai.spawn('dummy', x, z), { hp: HUGE / 2, maxHp: HUGE, speed: 0, face: atan2(-z, -x) }, o);

/** Tick buttons: weapon by way, artifacts and flash when ready. */
function press(s: Sim, i: Input, way: Way, x: number, z: number): Input {
  const h = s.w.hero, gun = data.ranged[s.hero.weapon('ranged')!.family], cost = gun.mode === 'beam' ? gun.time : 1;
  if (way === 'ranged') h.ammo = Math.max(h.ammo, h.ammoMax - 1);
  const fire = way === 'ranged' || (way === 'mix' && h.ammo >= cost - 1e-6);
  i.aimX = x; i.aimZ = z;
  i.held.melee = !fire;
  i.held.ranged = fire;
  i.pressed = s.w.profile.artifactSlots.flatMap((id, n) => (id && s.ready(`artifact:${id}`) ? [ARTS[n]] : []));
  if (h.flash >= FLASH.cost && s.ready('flash')) i.pressed.push('flash');
  return i;
}
const unit = (o: WorldOptions): number => SWORD * growth(o.power) * RARITY[o.rarity];

/**
 * DPS on immortal targets, as share of sword. all: everything; far: all but hits, with fire from shots. Measurement start random: else a short window would count
 * either an extra strong combo hit or a missing one.
 */
function dps(b: Build, o: WorldOptions, spots: readonly Vec[], way: Way, seconds: number, move?: (s: Sim, a: Actor, n: number) => Vec, at: Vec = spots[0]): Out {
  // With ammo, BALANCE measure: two minutes from full stock.
  const s = world(b, o), me = s.hero.actor(), from = way === 'mix' ? 0 : Math.floor(range(makeRng(o.seed, 'window'), 60, 260)), to = from + seconds * 60;
  const list = spots.map((p) => doll(s, p.x, p.z)), i = still();
  let all = 0, far = 0;
  me.wardUntil = 1e9;
  // A short measurement starts mid-fight: full stock would inflate it.
  if (way === 'mix' && seconds < 60) s.w.hero.ammo *= 0.4;
  for (let n = 0; n < to; n++) {
    s.place(me, 0, 0);
    if (!move) list.forEach((a, k) => { if (a.x !== spots[k].x || a.z !== spots[k].z) s.place(a, spots[k].x, spots[k].z); });
    const aim = move ? move(s, list[0], n) : at;
    s.step(press(s, i, way, aim.x, aim.z));
    if (n < from) continue;
    for (const e of s.events) if (e.type === 'hit' && e.target !== me.id) { all += e.amount; if (e.kind !== 'melee') far += e.amount; }
  }
  const k = 1 / (seconds * unit(o));
  return { all: all * k, far: far * k };
}

/** One target up close. */
export const one = (b: Build, o: WorldOptions, way: Way = 'melee', seconds = way === 'mix' ? 120 : 60): Out => dps(b, o, [{ x: way === 'mix' ? 1.9 : 1.3, z: 0 }], way, seconds);
/** One target far: full shot power, ammo not counted. */
export const volley = (b: Build, o: WorldOptions, at = 6.8): Out => dps(b, o, [{ x: at, z: 0 }], 'ranged', 40);

/** Target circles the hero at common foe speed and keeps switching sides. Hero leads the aim. */
export function walk(b: Build, o: WorldOptions, way: Way, at: number, seconds = way === 'mix' ? 120 : 40): Out {
  const rng = makeRng(o.seed, 'walk'), speed = 3, gun = data.ranged[b.ranged.family], late = gun.mode === 'lob' ? gun.numbers.flight : gun.speed ? at / gun.speed : 0;
  let angle = 0, side = 1, turn = 0;
  return dps(b, o, [{ x: at, z: 0 }], way, seconds, (s, a, n) => {
    if (n >= turn) { side = -side; turn = n + Math.floor(range(rng, 60, 150)); }
    angle += (side * speed) / at / 60;
    s.place(a, cos(angle) * at, sin(angle) * at);
    a.face = angle + TAU / 2;
    const ahead = way === 'melee' ? 0 : (side * speed * late) / at;
    return { x: cos(angle + ahead) * at, z: sin(angle + ahead) * at };
  });
}

function scatter(rng: RngState, count: number, one: (i: number) => [number, number], gap: number): Vec[] {
  for (;;) {
    const list: Vec[] = [];
    for (let i = 0, tries = 0; i < count && tries < 400; tries++) {
      const [a, d] = one(i), p = { x: cos(a) * d, z: sin(a) * d };
      if (list.every((q) => hypot(q.x - p.x, q.z - p.z) >= gap)) { list.push(p); i++; }
    }
    if (list.length === count) return list.sort((p, q) => hypot(p.x, p.z) - hypot(q.x, q.z));
  }
}
/** BALANCE, "Crowd of 5": three at 0.9–2.6 m, two wait at 3–5 m, all within 240°. */
export function group(b: Build, o: WorldOptions, way: Way = 'melee', seconds = way === 'mix' ? 120 : 10): Out {
  const rng = makeRng(o.seed, 'group'), spots = scatter(rng, 5, (i) => [range(rng, -TAU / 3, TAU / 3), i < 3 ? range(rng, 0.9, 2.6) : range(rng, 3, 5)], 0.85);
  return dps(b, o, spots, way, seconds);
}
/** Surrounded: fourteen small ones from all sides. Falloff after the fifth target shows. */
export function crowd(b: Build, o: WorldOptions, way: Way = 'melee', seconds = way === 'mix' ? 120 : 10): Out {
  const rng = makeRng(o.seed, 'crowd'), spots = scatter(rng, 14, () => [range(rng, 0, TAU), Math.sqrt(range(rng, 0.8, 20))], 0.72);
  return dps(b, o, spots, way, seconds);
}

/** Five in a clump afar: ricochet, pierce, blast. Ammo not counted. The player aims where more foes are in line. */
export function flock(b: Build, o: WorldOptions): Out {
  const rng = makeRng(o.seed, 'flock'), x = data.ranged[b.ranged.family].mode === 'beam' ? 4.5 : 6.5;
  const spots = scatter(rng, 5, () => [range(rng, 0, TAU), 3 * Math.sqrt(range(rng, 0, 1))], 0.8).map((p) => ({ x: p.x + x, z: p.z })).sort((p, q) => hypot(p.x, p.z) - hypot(q.x, q.z));
  const online = (p: Vec): number => { const d = hypot(p.x, p.z); return spots.filter((q) => Math.abs(q.x * p.z - q.z * p.x) / d < 0.45).length; }, best = spots.reduce((a, c) => (online(c) > online(a) ? c : a));
  return dps(b, o, spots, 'ranged', 10, undefined, best);
}

export interface Mark { hp: number; rank: Rank; weight: Weight }
const many = (count: number, hp: number, weight: Weight): Mark[] => Array.from({ length: count }, () => ({ hp, rank: 'plain', weight }));
/** Whom stands kill. wave: an ordinary wave's makeup, shows what a charm is worth on average. */
export const MARKS = {
  boss: [{ hp: 3400, rank: 'boss', weight: 'heavy' }], heavy: many(10, 210, 'heavy'), normal: many(20, 85, 'normal'), small: many(30, 30, 'small'),
  wave: [...many(6, 30, 'small'), ...many(4, 85, 'normal'), ...many(1, 210, 'heavy'), ...many(6, 30, 'small'), ...many(4, 85, 'normal'), ...many(1, 210, 'heavy')],
} satisfies Record<string, Mark[]>;

/** Seconds to kill foes in a row. They stand in reach and don't reply. Conditional bonuses, flash and crit work here. */
export function kill(b: Build, o: WorldOptions, marks: readonly Mark[], way: Way = 'melee'): Out {
  const s = world(b, o), me = s.hero.actor(), i = still(), rng = makeRng(o.seed, 'marks'), at = way === 'mix' ? 1.9 : 1.3 + (marks[0].rank === 'boss' ? 0.8 : 0);
  // Common foes have varied health: else everything would hinge on whether exactly two hits suffice.
  const list = marks.map((m) => ({ ...m, hp: m.hp * foeHealth(o.power) * (m.rank === 'plain' ? range(rng, 0.8, 1.2) : 1) }));
  const spawn = (m: Mark): Actor => doll(s, at, 0, { ...m, maxHp: m.hp, ...(m.rank === 'boss' ? { r: 1.5 } : {}) });
  let k = 0, a = spawn(list[0]), n = 0;
  me.wardUntil = 1e9;
  // Start mid-fight: flash is charged randomly.
  s.w.hero.flash = next(rng) * FLASH.cost;
  for (; n < 60 * 900; n++) {
    if (a.dead || a.hp <= 0) { if (++k >= list.length) break; a = spawn(list[k]); }
    s.place(me, 0, 0);
    if (a.x !== at || a.z !== 0) s.place(a, at, 0);
    s.step(press(s, i, way, at, 0));
  }
  return { time: n / 60, each: n / 60 / list.length, share: list.reduce((v, m) => v + m.hp, 0) / (n / 60) / unit(o) };
}

/** Strongest hit and sum of "conditional" bonuses in it during the fight with this build. */
export function peak(b: Build, o: WorldOptions): Out {
  let cond = 0, add = 0, hits = 0, sum = 0;
  const s = world(b, { ...o, extra: { perks: { 'balance.peak': { dealt(_s, _me, _p, hit) { if (hit.blow.kind === 'melee' || hit.blow.kind === 'ranged') { cond = Math.max(cond, hit.cond); add = Math.max(add, hit.add); hits++; sum += hit.cond; } } } } } });
  const me = s.hero.actor(), i = still();
  s.addPerk(me, 'balance.peak');
  me.wardUntil = 1e9;
  const hp = 90 * foeHealth(o.power);
  let a: Actor | null = null;
  for (let n = 0; n < 60 * 120; n++) {
    if (!a || a.dead) a = doll(s, 1.3, 0, { hp, maxHp: hp });
    // Best case: a flash every 8 s.
    s.w.hero.flash = FLASH.cost;
    s.place(me, 0, 0);
    s.place(a, 1.3, 0);
    s.step(press(s, i, 'melee', 1.3, 0));
  }
  return { cond, add, mean: sum / Math.max(1, hits) };
}

/**
 * Survival without fight randomness: hero stands hitting, six small and two common press, killed ones replaced at once.
 * Health stays at half, so healing isn't wasted and death doesn't cut the measurement. Potion when ready.
 * loss: own health lost per minute minus healing, without potion; net: and minus potion.
 */
export function siege(b: Build, o: WorldOptions, seconds = 60): Out {
  const s = world(b, o), me = s.hero.actor(), rng = makeRng(o.seed, 'siege'), i = still(), second: number[] = [], hits: number[] = [];
  let taken = 0, healed = 0, potion = 0, window = 0, top = 0, topHit = 0, kills = 0;
  for (let n = 0; n < seconds * 60; n++) {
    while (s.ai.alive() < 8) {
      const a = range(rng, 0, TAU), near = s.w.actors.filter((x) => x.def !== 'rustle' && x.team === 'foe').length;
      s.ai.spawn(near < 2 ? 'shieldbearer' : 'rustle', cos(a) * 6, sin(a) * 6).ai.state = 'chase';
    }
    let to: Actor | null = null, least = 1e9;
    for (const a of s.w.actors) if (a.team === 'foe' && !a.dead) { const d = hypot(a.x - me.x, a.z - me.z); if (d < least) { least = d; to = a; } }
    me.hp = me.maxHp / 2;
    // One knocked off its spot returns: it stands on purpose.
    if (hypot(me.x, me.z) > 3) s.place(me, 0, 0);
    press(s, i, 'melee', to!.x, to!.z);
    if (s.ready('potion')) i.pressed.push('potion');
    s.step(i);
    let now = 0, hit = 0;
    for (const e of s.events) {
      if (e.type === 'hit' && e.target === me.id) taken += e.amount / me.maxHp;
      if (e.type === 'kill' && e.source === me.id) kills++;
      if (e.type !== 'heal' || e.target !== me.id) continue;
      if (e.why === 'hit') hit += e.amount / me.maxHp;
      if (e.why === 'potion' || e.why === 'rest') potion += e.amount / me.maxHp; else now += e.amount / me.maxHp;
    }
    healed += now;
    second.push(now);
    hits.push(hit);
    window += now - (n >= 60 ? second[n - 60] : 0);
    top = Math.max(top, window);
    topHit = Math.max(topHit, hits.slice(-60).reduce((v, x) => v + x, 0));
  }
  // Healing caught up with damage: hero unkillable. A twentieth of damage instead of zero, to have something to divide by.
  const k = 60 / seconds, left = (v: number): number => Math.max(taken * 0.05, v) * k;
  return { loss: left(taken - healed), net: left(taken - healed - potion), taken: taken * k, healed: healed * k, potion: potion * k, top, topHit, kills: kills * k };
}

/** Hits or shots mixed with hits: the better manner is taken. */
const WAYS: Way[] = ['melee', 'mix'];
export const hunt = (b: Build, o: WorldOptions): Out => ({ boss: Math.max(...WAYS.map((w) => kill(b, o, MARKS.boss, w).share)) });
export function pack(b: Build, o: WorldOptions): Out {
  return { pack: Math.max(...WAYS.map((w) => [0, 1, 2].reduce((v, k) => v + group(b, { ...o, seed: o.seed * 3 + k }, w, w === 'mix' ? 20 : 10).all / 3, 0))) };
}
/** For pairs: everything that hits. */
export const duo = (b: Build, o: WorldOptions): Out => ({ ...hunt(b, o), ...pack(b, o) });
/** For search: crowd and health the hero loses per minute, potion not counted. Boss searched separately. */
export const bench = (b: Build, o: WorldOptions): Out => ({ ...pack(b, o), loss: siege(b, o).loss });
