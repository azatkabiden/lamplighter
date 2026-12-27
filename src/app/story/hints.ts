import type { Sim } from '../../core/api.ts';
import type { GameEvent } from '../../core/events.ts';
import { cos, hypot, sin } from '../../core/math.ts';
import type { Actor, Prop } from '../../core/types.ts';
import { FLASH } from '../../data/rules.ts';
import type { Spot } from '../../ui/talk/index.ts';
import { add } from './part.ts';
import { keysOf } from './texts.ts';
import type { StoryPart } from './part.ts';

/** What hints see besides the world. */
interface Eyes {
  me: Actor;
  /** Visible foes, nearer first. */
  foes: { a: Actor; d: number }[];
  calm: boolean; camp: boolean;
  /** Walked on own feet, m. */
  walked: number;
  /** When someone last wound up nearby. */
  danger: number;
  /** This one is already learned, was shown or timed out: it does not hold up the next. */
  past(id: string): boolean;
  /** Nearest item not used yet. */
  thing: Prop | null;
}
interface Hint {
  id: string;
  /** How many seconds the cue must hold: time to guess alone. */
  wait: number;
  at(s: Sim, e: Eyes): Spot | null;
  /** Done: by event or by the world. */
  did?(s: Sim, e: GameEvent): boolean;
  learned?(s: Sim, e: Eyes): boolean;
  /** How many times in one place, if not PATIENCE.perPlace. */
  times?: number;
  /** How many times in the whole game, if not PATIENCE.total. */
  total?: number;
  /** Learned once one of these screens was opened. */
  screens?: string[];
}

const NEAR = 7;
const hero: Spot = { on: 'hero' };
const mine = (s: Sim, id: number): boolean => id === s.w.hero.id;
const worn = (s: Sim) => (['melee', 'ranged', 'armor'] as const).flatMap((k) => s.hero.weapon(k) ?? []);
const seen = (s: Sim, p: Prop): boolean => p.data.room === undefined || s.w.run.kind === 'camp' || (s.w.mod.level?.seen.includes(p.data.room) ?? true);
function prop(s: Sim, { me }: Eyes, ok: (p: Prop) => boolean = () => true): Prop | null {
  let best: Prop | null = null, d = NEAR;
  for (const p of s.w.props) {
    const b = s.reg.props[p.def], n = hypot(p.x - me.x, p.z - me.z);
    if (!p.dead && b?.use && n < d && ok(p) && (!b.usable || b.usable(s, p)) && seen(s, p)) { d = n; best = p; }
  }
  return best;
}
const slotOf = (s: Sim): number => s.w.profile.artifactSlots.findIndex((id) => id && s.ready(`artifact:${id}`));
/** Key in the {art} text: the slot of the ready artifact. */
export const artKey = (s: Sim): 'art1' | 'art2' | 'art3' => (['art1', 'art2', 'art3'] as const)[Math.max(0, slotOf(s))];

/** Avalanche shelter nearby while it has not come and the hero is not behind it. */
function shelter(s: Sim, { me }: Eyes): Spot | null {
  const top = s.w.props.find((p) => p.def === 'pass.avalanche' && !p.data.lead);
  if (!top || top.data.done) return null;
  // Must call to the side the wave will not reach: down the slope.
  const lee = 1.8, [near] = s.map.spots.filter((p) => p.tags.includes('pass.refuge')).map((p) => { const x = p.x + cos(top.face) * lee, z = p.z + sin(top.face) * lee; return { x, z, d: hypot(x - me.x, z - me.z) }; }).sort((a, b) => a.d - b.d);
  return near && near.d > 1.6 && near.d < 16 ? { on: 'point', x: near.x, z: near.z } : null;
}

/** By importance: the upper displaces the lower. */
export const HINTS: readonly Hint[] = [
  { id: 'potion', wait: 0.5, at: (s, { me }) => (me.hp < me.maxHp * 0.5 && s.ready('potion') ? { on: 'slot', slot: 'potion' } : null), did: (_s, e) => e.type === 'potion' },
  { id: 'shelter', wait: 0.2, total: 3, at: shelter, did: (_s, e) => e.type === 'cue' && e.id === 'pass.calm' },
  { id: 'dodge', wait: 0.1, at: (s, e) => (e.past('melee') && e.foes.length && s.w.time - e.danger < 2 && s.w.hero.dodge.charges > 0 ? hero : null), did: (s, e) => e.type === 'dodge' && mine(s, e.actor) },
  { id: 'flash', wait: 0.4, at: (s, { foes }) => (s.w.hero.flash >= FLASH.cost && foes.some(({ d }) => d < FLASH.radius) ? { on: 'slot', slot: 'flash' } : null), did: (_s, e) => e.type === 'flash' },
  { id: 'melee', wait: 0.8, at: (_s, { foes }) => (foes[0]?.d < 4.5 ? { on: 'actor', id: foes[0].a.id } : null), did: (s, e) => e.type === 'hit' && e.kind === 'melee' && mine(s, e.source) },
  {
    id: 'ranged', wait: 0.4, did: (s, e) => e.type === 'shot' && mine(s, e.owner),
    at: (s, { foes, past }) => (past('melee') && s.w.hero.ammo >= 1 && s.hero.weapon('ranged') && foes[0]?.d > 5 && foes[0].d < 13 ? { on: 'actor', id: foes[0].a.id } : null),
  },
  { id: 'artifact', wait: 1.5, at: (s, { foes }) => (foes.length && slotOf(s) >= 0 ? { on: 'slot', slot: artKey(s) } : null), did: (_s, e) => e.type === 'artifact' },
  {
    id: 'wear', wait: 0.2, did: (_s, e) => e.type === 'equipped',
    at: (s, { calm, camp }) => (calm && !camp && s.w.profile.bag.some((it) => it.fresh && s.w.profile.worn[it.slot] !== it.uid && it.power > (s.hero.weapon(it.slot)?.power ?? 0)) ? hero : null),
  },
  { id: 'walk', wait: 1.5, at: (_s, { calm, camp }) => (calm && !camp ? hero : null), learned: (_s, e) => e.walked > 1.5 },
  {
    // The bar at an item is drawn by the combat screen, here only the word "hold".
    id: 'hold', wait: 0.8, at: (s) => { const h = s.w.hero; return h.useProp && h.useTime > 0 && (h.useLeft < 0 || h.useLeft === h.useTime) ? { on: 'prop', id: h.useProp, under: true } : null; },
    did: (s, e) => (e.type === 'prop' || e.type === 'rest') && e.prop === s.w.hero.useProp && s.w.hero.useTime > 0,
  },
  {
    // Point-blank the combat screen already shows the key.
    id: 'use', wait: 0.4, at: (s, e) => { const p = e.past('walk') && e.calm && !e.camp && !s.w.hero.useProp ? prop(s, e) : null; return p && { on: 'prop', id: p.id }; },
    did: (s, e) => (e.type === 'prop' || e.type === 'rest') && e.prop === s.w.hero.useProp,
  },
  {
    id: 'slot', wait: 1, times: 1, total: 2, at: (s, { calm }) => { const p = s.w.profile; return calm && p.artifacts.length && !p.artifactSlots.some(Boolean) ? hero : null; },
    learned: (s) => s.w.profile.artifactSlots.some(Boolean),
  },
  {
    id: 'charm', wait: 2, at: (s, { calm }) => (calm && s.enchants.points() > 0 && worn(s).some((it) => it.charms.length) ? hero : null),
    learned: (s) => worn(s).some((it) => it.charms.some((c) => c.level > 0)),
  },
  { id: 'map', wait: 2, times: 1, screens: ['level-map', 'world'], at: (s, { calm, camp }) => (calm && !camp && !s.w.run.done && s.w.time > 90 && (s.w.mod.level?.seen.length ?? 0) >= 4 ? hero : null) },
  {
    id: 'forge', wait: 1, did: (_s, e) => e.type === 'cue' && e.id === 'loot.upgrade',
    at(s, { camp }) { const p = camp && s.campaign.unlocked('service:upgrade') ? s.map.spots.find((it) => it.kind === 'npc' && it.tags.includes(s.w.mod.campaign.stage ? 'stage=1' : 'till=0') && it.tags.includes('zahar')) : null; return p ? { on: 'point', x: p.x, z: p.z } : null; },
  },
  {
    id: 'road', wait: 4, did: (s, e) => e.type === 'travel' && s.w.run.kind === 'camp',
    at(s, { camp, past }) { const p = camp && past('forge') ? s.w.props.find((it) => it.def === 'camp.board') : null; return p ? { on: 'prop', id: p.id } : null; },
  },
];
/** The first trail teaches this. */
export const BASICS = HINTS.map((h) => h.id).filter((id) => id !== 'shelter');
/** Each item kind has its own hint: fire, bell and mirror are met many levels after the first E. */
const kindOf = (p: Prop): string => `to.${p.def.replace(/\.\d$/, '')}`;
const THINGS: Hint[] = keysOf('to.').map((id) => ({
  id, wait: 0.4, times: 2, total: 3,
  at: (_s, { thing }) => (thing && kindOf(thing) === id ? { on: 'prop', id: thing.id } : null),
  did(s, e) { if ((e.type !== 'prop' && e.type !== 'rest') || e.prop !== s.w.hero.useProp) return false; const p = s.prop(e.prop); return !!p && kindOf(p) === id; },
}));
const ORDER = HINTS.flatMap((h) => (h.id === 'use' ? [h, ...THINGS] : [h]));

/** Shown and not done: goes out, reminds ever more rarely and falls behind. */
export const PATIENCE = { show: 9, again: [20, 45, 90], perPlace: 3, total: 6 };
/** Between two different hints, s: time to try the first. */
export const PAUSE = 7;
/** These do not wait: health, avalanche, first find and "hold" at the same E. Walking starts no pause: the fire comes right after. */
const URGENT = new Set(['potion', 'shelter', 'wear', 'hold']);
/** No flickering: the shortest holds this long. LOST: the cue vanished for a moment. */
const LEAST = 1.2, /** How long we wait for a hint without which the next is early. */ TURN = 60, LOST = 0.7, PRAISE = 0.7, LOOK = 0.1;

export interface HintNow { id: string; spot: Spot; /** Done: a moment of praise, then it goes out. */ done: boolean }

/** One hint at a time. Everything the player did alone is remembered even with hints off. */
export function makeHints(s: Sim, part: StoryPart) {
  const open = ORDER.filter((h) => !part.done.includes(h.id)), since = new Map<string, number>(), rest = new Map<string, number>(), times = new Map<string, number>();
  const eyes: Eyes = { me: s.hero.actor(), foes: [], calm: true, camp: s.w.run.kind === 'camp', walked: 0, danger: -99, thing: null, past: (id) => part.done.includes(id) || (part.shown[id] ?? 0) > 0 || clock > TURN };
  let now: { hint: Hint; spot: Spot; t: number; lost: number; praise: number } | null = null, clock = 0, look = 0, taught = -PAUSE, x = eyes.me.x, z = eyes.me.z, screen = '';

  function done(h: Hint): void {
    open.splice(open.indexOf(h), 1);
    add(part.done, h.id);
    if (now?.hint === h) now.praise = PRAISE;
  }
  function hide(seconds: number): void { if (now) { rest.set(now.hint.id, clock + seconds); since.delete(now.hint.id); now = null; } }

  function watch(): void {
    const { me } = eyes, { w } = s;
    eyes.calm = !s.hero.inCombat();
    eyes.foes = w.actors.filter((a) => a.team === 'foe' && !a.dead && !a.hidden && a.layer !== 'under').map((a) => ({ a, d: hypot(a.x - me.x, a.z - me.z) - a.r })).filter((f) => f.d < 14).sort((a, b) => a.d - b.d);
    eyes.thing = part.done.includes('use') && eyes.calm && !eyes.camp && !w.hero.useProp ? prop(s, eyes, (p) => open.some((h) => h.id === kindOf(p))) : null;
    for (const h of [...open]) if (h.learned?.(s, eyes) || (screen && h.screens?.includes(screen))) done(h);
  }

  function choose(): void {
    for (const h of open) {
      const spot = h.at(s, eyes);
      if (now?.hint === h) { if (spot) { now.spot = spot; now.lost = 0; } else now.lost += LOOK; continue; }
      if (!spot) { since.delete(h.id); continue; }
      if (!since.has(h.id)) since.set(h.id, clock);
      if (clock - taught < PAUSE && !URGENT.has(h.id)) continue;
      const n = times.get(h.id) ?? 0;
      if (clock - since.get(h.id)! < h.wait || (rest.get(h.id) ?? 0) > clock || n >= (h.times ?? PATIENCE.perPlace) || (part.shown[h.id] ?? 0) >= (h.total ?? PATIENCE.total)) continue;
      if (now && (now.praise > 0 || now.t < LEAST || ORDER.indexOf(h) > ORDER.indexOf(now.hint))) continue;
      hide(2);
      now = { hint: h, spot, t: 0, lost: 0, praise: 0 };
      if (h.id !== 'walk') taught = clock;
      times.set(h.id, n + 1);
      part.shown[h.id] = (part.shown[h.id] ?? 0) + 1;
      return;
    }
  }

  return {
    /** Just appeared or praising: do not interrupt. */
    get busy(): boolean { return !!now && (now.t < LEAST || now.praise > 0); },
    get now(): HintNow | null { return now && { id: now.hint.id, spot: now.spot, done: now.praise > 0 }; },
    event(e: GameEvent): void {
      if (e.type === 'windup' && hypot(e.x - eyes.me.x, e.z - eyes.me.z) < 6) eyes.danger = s.w.time;
      if (open.length) for (const h of [...open]) if (h.did?.(s, e)) done(h);
    },
    /** top: the top open screen. */
    screen(top: string): void { if (top !== screen) { screen = top; if (top) watch(); } },
    /** mute: hints are off, a villager is speaking or the hero is down. */
    step(dt: number, mute: boolean): void {
      clock += dt;
      const me = (eyes.me = s.hero.actor()), d = hypot(me.x - x, me.z - z);
      // Farther per frame is a teleport, not walking.
      if (d < 0.4 && !me.drive) eyes.walked += d;
      x = me.x; z = me.z;
      if (now) {
        now.t += dt;
        if (mute) hide(1);
        else if (now.praise > 0) { now.praise -= dt; if (now.praise <= 0) now = null; }
        else if (now.t >= PATIENCE.show) { const n = times.get(now.hint.id) ?? 1; hide(PATIENCE.again[Math.min(n, PATIENCE.again.length) - 1]); }
        else if (now.lost > LOST && now.t >= LEAST) hide(3);
        // The combat screen showed the key at the item: no need for a second.
        else if (now.lost > 0 && (now.hint.id === 'use' || now.hint.id === 'hold' || now.hint.id.startsWith('to.'))) hide(1);
      }
      look -= dt;
      if (look > 0 || !open.length) return;
      look = LOOK;
      watch();
      if (!mute) choose();
    },
  };
}
export type Hints = ReturnType<typeof makeHints>;
