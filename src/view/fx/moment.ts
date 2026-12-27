// What is drawn every frame while it lasts: statuses on bodies, windups, projectiles, items, beacon. Events are handled by index.ts.
// No garbage here: no objects, strings or closures, fractional numbers go through the engine's pen.
import type { WorldView } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { RARITY } from './book/world.ts';
import type { Engine } from './engine.ts';
import type { Ink } from './inks.ts';
import type { AuraLook, Drip, Effect, PropLook, Puff, Shape, ShotLook } from './look.ts';

type Actor = WorldView['actors'][number];
const TAU = Math.PI * 2, CHEST = 0.85;
export const sizeOf = (a: Actor): number => Math.min(3.2, Math.max(0.75, a.r / 0.42));

/** Foe attack kind: picks the shared windup and shared strike. */
export type AttackKind = 'near' | 'line' | 'target' | 'shot' | 'cast';
const kinds = new Map<string, AttackKind>();
export function kindOf(id: string): AttackKind {
  let k = kinds.get(id);
  if (!k) { const a = data.attacks[id]; kinds.set(id, (k = !a ? 'cast' : a.atTarget ? 'target' : a.warn ? (a.warn.kind === 'line' ? 'line' : 'near') : a.numbers.speed && a.seat === 'ranged' ? 'shot' : 'cast')); }
  return k;
}
/** Trait of one shape: all fields present and fractional. Otherwise the JS engine boxes every number read from a book into garbage. */
type Trait = { every: readonly Drip[]; mark: { shape: Shape; ink: Ink; size: number; spin: number; alpha: number } | null; orbit: { shape: Shape; ink: Ink; n: number; size: number; y: number; r: number; speed: number; upright: boolean } | null; charge: { shape: Shape; ink: Ink; size: number; y: number; ahead: number } | null };
const NONE: readonly Drip[] = [];
const evenDrips = (list: readonly Drip[] | undefined): readonly Drip[] => (list ? list.map((d) => ({ rate: d.rate, puff: d.puff })) : NONE);
const evenMark = (m: AuraLook['mark']): Trait['mark'] => (m ? { shape: m.shape, ink: m.ink, size: m.size, spin: m.spin ?? 0, alpha: m.alpha ?? 0.85 } : null);
const even = (l: AuraLook): Trait => { const { orbit: b, charge: c } = l; return { every: evenDrips(l.every), mark: evenMark(l.mark), orbit: b ? { shape: b.shape, ink: b.ink, n: b.n, size: b.size, y: b.y, r: b.r, speed: b.speed, upright: !!b.upright } : null, charge: c ? { shape: c.shape, ink: c.ink, size: c.size, y: c.y, ahead: c.ahead } : null }; };
// Fractional fields are set by the first entry of each kind.
even({ every: [{ rate: 0.5, puff: { shape: 'dab', ink: 'gold', n: 1, size: [0.5, 0.5], life: [0.5, 0.5] } }], mark: { shape: 'dab', ink: 'gold', size: 0.5, spin: 0.5, alpha: 0.5 }, orbit: { shape: 'dab', ink: 'gold', n: 1, size: 0.5, y: 0.5, r: 0.5, speed: 0.5 }, charge: { shape: 'dab', ink: 'gold', size: 0.5, y: 0.5, ahead: 0.5 } });
/** Projectile from the hero's hand: launch point, this frame's offset and its speed. */
export type Lead = { readonly x: number; readonly y: number; readonly z: number; readonly dx: number; readonly dy: number; readonly dz: number; readonly vx: number; readonly vz: number };
export interface Shelf { effects: Record<string, Effect>; shots: Record<string, ShotLook>; auras: Record<string, AuraLook>; props: Record<string, PropLook>; throws: Record<string, ShotLook> }

/** Table "id and suffix → entry": the name can't be concatenated every frame. */
function table<T>(find: (id: string, tail: string) => T | undefined) {
  const all = new Map<string, Map<string, T | null>>();
  return {
    get(id: string, tail: string): T | null {
      let row = all.get(id);
      if (!row) all.set(id, (row = new Map()));
      let v = row.get(tail);
      if (v === undefined) row.set(tail, (v = find(id, tail) ?? null));
      return v;
    },
    clear: (): void => all.clear(),
  };
}

const SPIRAL = 0.95;
const RISE: Puff = { shape: 'mote', ink: 'ember', n: 1, size: [0.24, 0.08], life: [0.35, 0.6], speed: [0.1, 0.5], key: true };
const FLY: readonly Drip[] = [{ rate: 5, puff: { shape: 'mote', ink: 'gold', n: 1, size: [0.15, 0.05], life: [2, 4], speed: [0.2, 0.7], lift: 0.6, fall: -0.12, from: 7, y: [0.4, 4] } }];
const spark = (ink: Ink, rate: number): readonly Drip[] => [{ rate, puff: { shape: 'star', ink, n: 1, size: [0.13, 0.03], life: [0.5, 1], speed: [0.2, 0.7], lift: 1, fall: -0.5, from: 0.4, y: [0.1, 0.6] } }];
const SPARK = { common: spark('steel', RARITY.common.rate), rare: spark('ice', RARITY.rare.rate), legendary: spark('gold', RARITY.legendary.rate) };
const PRISM = ['ice', 'gold', 'petal'] as const;

export function makeMoment(fx: Engine, shelf: Shelf, height: (x: number, z: number) => number, flameAt: number) {
  const { pen, tuning, here } = fx, { effects, shots, auras, props, throws } = shelf;
  const opened = table<Trait>((id, tail) => { const l = auras[id + tail]; return l && even(l); }), windups = table<Trait>((id) => { const l = auras[`windup.${id}`] ?? (throws[id] ? auras['windup.target'] : auras[`windup.${kindOf(id)}`]); return l && even(l); }), stands = table<PropLook>((id, state) => props[`${id}.${state}`] ?? props[id]);
  /** The hero this frame. */
  const hero = { x: 0.5, y: 0.5, z: 0.5 }, body = { x: 0.5, y: 0.5, z: 0.5, k: 0.5, grow: 0.5, face: 0.5 };
  const rope = { from: 0, to: 0, at: -9.5 }, tip = { on: false, x: 0.5, y: 0.5, z: 0.5 }, light = { on: false, at: 0.5, x: 0.5, z: 0.5, wake: -1.5 };
  /** How a projectile looks is decided at the moment of the shot: after piercing everyone, a drawn bow's arrow doesn't go back from white. */
  const flying = new Map<number, ShotLook>(), gone: number[] = [];
  let leads: ReadonlyMap<number, Lead> = new Map();
  let w!: WorldView;

  const find = (id: number): Actor | undefined => { for (let i = 0; i < w.actors.length; i++) if (w.actors[i].id === id) return w.actors[i]; return undefined; };
  /** Drops this frame from a point already in here: x, y, z, scale, face. */
  function spill(list: readonly Drip[]): void { here.floor = 0; here.r = 1; here.anchor = -1; here.wait = 0; fx.drip(list); }
  /** Trait on the body body. */
  function aura(look: Trait): void {
    const { x, y, z, k } = body, { orbit: b, mark: m, charge: c } = look;
    if (look.every.length) { here.x = x; here.y = y; here.z = z; here.scale = k; here.face = body.face; spill(look.every); }
    if (m) { pen.x = x; pen.y = y; pen.z = z; pen.size = m.size * k; pen.alpha = m.alpha; pen.turn = 0; pen.spin = m.spin; fx.decal(m.shape, m.ink); }
    if (b) for (let i = 0; i < b.n; i++) {
      const a = (i / b.n) * TAU + (tuning.still ? 0 : fx.now * b.speed);
      pen.x = x + Math.cos(a) * b.r * k; pen.y = y + b.y * k + (b.speed ? Math.sin(a * 2) * 0.04 : (i % 2) * 0.3); pen.z = z + Math.sin(a) * b.r * k; pen.size = b.size * Math.min(k, 1.6); pen.turn = b.upright ? 0 : i * 1.9;
      fx.sprite(b.shape, b.ink);
    }
    if (c) { const g = body.grow, far = c.ahead * k; pen.x = x + Math.cos(body.face) * far; pen.y = y + c.y * k; pen.z = z + Math.sin(body.face) * far; pen.size = c.size * k * (0.25 + 0.75 * g); pen.turn = tuning.still ? 0 : fx.now * 3; fx.sprite(c.shape, c.ink); }
  }
  /** Foe windup: you see it started and what it will hit with. Cancelled: nothing next frame. */
  function windup(a: Actor): void {
    const act = a.action!, look = windups.get(act.id, ''), g = act.windup > 0 ? Math.min(1, act.t / act.windup) : 1, thrown = throws[act.id];
    body.grow = g; body.face = act.face;
    if (look) aura(look);
    if (!thrown) return;
    // The lump grows over the head, then flies and lands exactly at the moment of the hit.
    const q = Math.max(0, (g - 0.45) / 0.55), top = 1.9 * body.k;
    pen.x = body.x + (act.x - body.x) * q; pen.z = body.z + (act.z - body.z) * q; pen.y = body.y + top * (1 - q) + (thrown.arc ?? 2) * 4 * q * (1 - q) + 0.1; pen.size = (thrown.size ?? 0.3) * Math.min(1, 0.3 + g * 1.6); pen.turn = tuning.still ? 0 : fx.now * (thrown.spin ?? 0);
    if (thrown.size !== 0) fx.sprite(thrown.head ?? 'dab', thrown.ink);
    const { x, y, z } = pen;
    if (q > 0) { pen.y = height(x, z); pen.size = thrown.spot ?? 0.26; pen.alpha = thrown.spot ? 0.85 : 0.6; pen.turn = pen.spin = 0; fx.decal('dab', thrown.spot ? 'shadow' : 'soot'); if (thrown.every) { here.x = x; here.y = y; here.z = z; here.scale = 1; here.face = act.face; spill(thrown.every); } }
  }
  function bodies(alpha: number): void {
    const t = w.time;
    for (let i = 0; i < w.actors.length; i++) {
      const a = w.actors[i], mine = a.id === w.hero.id;
      if (a.dead || a.layer === 'under' || (a.hidden && a.revealUntil < t && a.team === 'foe')) continue;
      const x = a.px + (a.x - a.px) * alpha, z = a.pz + (a.z - a.pz) * alpha, y = height(x, z), own = mine ? 0 : fx.anchorOf(a.id);
      if (own >= 0) fx.setAnchor(own, x, y, z);
      body.x = x; body.y = y; body.z = z; body.k = sizeOf(a); body.face = a.face;
      if (mine) {
        hero.x = x; hero.y = y; hero.z = z;
        if (a.action && a.action.phase === 'windup') fx.aimSlashes(0, a.action.face);
        if (a.action && a.action.id === 'wand' && a.action.phase === 'hold') wand(a);
      } else if (a.team === 'foe' && a.action && a.action.phase === 'windup') { windup(a); body.face = a.face; }
      for (let k = 0; k < a.statuses.length; k++) { const s = a.statuses[k], l = opened.get(s.id, ''); if (l && s.until > t) aura(l); }
      for (let k = 0; k < a.perks.length; k++) {
        const p = a.perks[k], l = opened.get(p.id, ''), until = p.data.until;
        // These two require a duration: without it the trait hasn't triggered yet.
        if (l && (until === undefined ? p.id !== 'elite.mirror' && p.id !== 'elite.last-breath' : until > t)) aura(l);
      }
      if (a.rank === 'elite') { const l = opened.get('elite', ''); if (l) aura(l); }
      if (a.data.open > t) { const l = opened.get(a.def, '.open'); if (l) aura(l); }
      if (a.shield > 0 && a.shieldUntil > t) { pen.x = x; pen.y = y + 0.7 * body.k; pen.z = z; pen.size = 0.92 * body.k; pen.turn = 0; fx.sprite('bubble', mine ? 'warm' : 'ward'); }
      if (w.env.foeTempo < 1 && a.team === 'foe') { const l = opened.get('sand', ''); if (l) aura(l); }
      if (a.def === 'artifact.top') { pen.x = x; pen.y = y; pen.z = z; pen.size = 0.8; pen.alpha = 0.8; pen.turn = 0; pen.spin = 9; fx.decal('swirl', 'gold'); }
    }
  }
  /** The candle glows with fire, other wands with lightning. */
  function candle(a: Actor): boolean {
    for (let i = 0; i < a.perks.length; i++) if (a.perks[i].id === 'legend.wick') return true;
    return false;
  }
  /** Wand beam: from the stone, wherever it is this frame, to the target, with branches to two neighbors. */
  function wand(a: Actor): void {
    const act = a.action!, { x, y, z } = body, c = Math.cos(act.face), n = Math.sin(act.face), fork = fx.tick * 30, warm = candle(a), ink = warm ? 'fire' : 'shock', end = effects[warm ? 'beam.end.fire' : 'beam.end'];
    if (tip.on) { pen.x = tip.x; pen.y = tip.y; pen.z = tip.z; pen.size = 0.34; pen.turn = 0; fx.sprite('glow', ink); } else { pen.x = x + c * 0.5; pen.y = y + 0.95; pen.z = z + n * 0.5; }
    pen.x2 = act.x; pen.y2 = y + CHEST; pen.z2 = act.z; pen.width = 0.19; pen.grain = 0.3; fx.beam('beam', ink);
    pen.width = 0.09; pen.grain = 0.7; fx.beam('bolt', warm ? 'ember' : 'gold');
    for (let i = 0; i < 2; i++) {
      const id = i ? act.data.near2 : act.data.near1, b = id ? find(id) : undefined;
      if (!b) continue;
      pen.x = act.x; pen.y = y + CHEST; pen.z = act.z; pen.x2 = b.x; pen.y2 = y + 0.7; pen.z2 = b.z; pen.width = 0.13; pen.grain = id * 0.13; fx.beam('bolt', ink);
      fx.play(end, fx.at(b.x, b.z, height(b.x, b.z)), fork * 0.5);
    }
    fx.play(end, fx.at(act.x, act.z, height(act.x, act.z)), fork);
  }

  function flights(alpha: number): void {
    for (let i = 0; i < w.shots.length; i++) {
      const q = w.shots[i];
      if (q.dead) continue;
      let l = flying.get(q.id);
      // A legendary renames the projectile its own way a tick after launch: the look changes with the name.
      if (!l || (l !== shots[q.def] && q.def.startsWith('legend.'))) flying.set(q.id, (l = (q.def === 'bow' && q.pierce > 0 ? shots['bow.drawn'] : shots[q.def]) ?? shots[q.team === 'hero' ? 'hero' : 'foe']));
      let x = q.px + (q.x - q.px) * alpha, z = q.pz + (q.z - q.pz) * alpha; const floor = height(x, z), k = q.total ? Math.min(1, Math.max(0, (q.t - (1 - alpha) / 60) / q.total)) : 0;
      let y = floor + (q.total ? 0.8 * (1 - k) + 0.12 + (l.arc ?? 2) * 4 * k * (1 - k) : l.y ?? 0.9), face = q.total ? Math.atan2(q.tz - z, q.tx - x) : Math.atan2(q.vz, q.vx);
      const from = leads.get(q.id); if (from) { x += from.dx; y += from.dy; z += from.dz; if (!q.total) face = Math.atan2(q.vz + from.vz, q.vx + from.vx); }
      if (l.tail) { const t = Math.min(l.tail, q.dist + 0.2), c = Math.cos(face), n = Math.sin(face); pen.x = x - c * t; pen.y = pen.y2 = y; pen.z = z - n * t; pen.x2 = x + c * 0.12; pen.z2 = z + n * 0.12; pen.width = l.width ?? 0.12; pen.grain = (q.id % 7) / 7; fx.beam('tail', l.ink); }
      if (l.head) { pen.x = x; pen.y = y; pen.z = z; pen.size = l.size ?? 0.15; pen.turn = l.spin && !tuning.still ? fx.now * l.spin : 0; fx.sprite(l.head, l.ink); }
      if (l.lamp) { pen.x = x; pen.y = floor; pen.z = z; pen.k = 1; fx.hold(l.lamp); }
      if (l.every) { here.x = x; here.y = y; here.z = z; here.scale = 1; here.face = face; spill(l.every); }
      if (!q.total) continue;
      const area = q.data.area ?? 0, mine = q.team === 'hero';
      pen.x = x; pen.y = floor; pen.z = z; pen.size = 0.22; pen.alpha = 0.6; pen.turn = pen.spin = 0; fx.decal('dab', 'soot');
      if (area <= 0) continue;
      // Where a thrown thing will land: own with a soft help circle, foreign with a danger one.
      pen.x = q.tx; pen.y = height(q.tx, q.tz); pen.z = q.tz; pen.face = 0; pen.r = area; pen.r0 = 0; pen.w = TAU; pen.fill = k; pen.alpha = mine ? 0.6 : 1; pen.pattern = mine ? 9 : 0; pen.strike = 0; pen.priority = mine ? 1 : 3;
      fx.zone(0, mine ? 'warm' : 'danger', mine ? 'safe' : 'danger', mine ? 1 : 0);
    }
    if (flying.size > w.shots.length) { gone.length = 0; for (const id of flying.keys()) { let has = false; for (let i = 0; i < w.shots.length && !has; i++) has = w.shots[i].id === id; if (!has) gone.push(id); } for (let i = 0; i < gone.length; i++) flying.delete(gone[i]); }
    for (let i = 0; i < w.zones.length; i++) {
      const q = w.zones[i];
      if (q.dead) continue;
      if (q.def === 'thread') {
        const b = find(q.data.to), y = height(q.x, q.z);
        if (b) { pen.x = q.x; pen.y = y + 1.1; pen.z = q.z; pen.x2 = b.x; pen.y2 = y + 0.9; pen.z2 = b.z; pen.width = 0.12 + 0.2 * (q.hitAt > 0 ? Math.min(1, Math.max(0, (w.time - q.from) / (q.hitAt - q.from))) : 1); pen.grain = 0; fx.beam('thread', q.data.heal ? 'heal' : 'teal'); }
      } else if (q.def === 'prism-ray') {
        const k = Math.abs(Math.round(q.face * 3)) % 3;
        pen.x = q.x; pen.z = q.z; pen.y = pen.y2 = height(q.x, q.z) + 0.8; pen.x2 = q.x + Math.cos(q.face) * q.shape.len; pen.z2 = q.z + Math.sin(q.face) * q.shape.len; pen.width = q.shape.w * 1.1; pen.grain = k * 0.31; fx.beam('beam', PRISM[k]);
      } else if (q.def === 'artifact.firefly') {
        pen.x = q.px + (q.x - q.px) * alpha; pen.z = q.pz + (q.z - q.pz) * alpha; pen.y = height(pen.x, pen.z) + 0.95 + Math.sin(fx.now * 5 + q.id) * 0.1; pen.turn = 0; pen.size = 0.42; fx.sprite('glow', 'gold'); pen.size = 0.16; fx.sprite('mote', 'light');
      }
    }
    if (fx.now - rope.at < 0.3) { const a = find(rope.from), b = find(rope.to); if (a && b) { pen.x = a.x; pen.y = height(a.x, a.z) + 0.9; pen.z = a.z; pen.x2 = b.x; pen.y2 = height(b.x, b.z) + 0.8; pen.z2 = b.z; pen.width = 0.13; pen.grain = 0; fx.beam('rope', 'metal'); } }
  }

  /** Bounce of a dropped item, m. Whoever draws it also uses this to move the item's model. */
  function bounce(age: number): number {
    if (tuning.still || age <= 0 || age > 1.5) return 0;
    let t = age, h = 1.15, up = 0.62;
    for (let i = 0; i < 3; i++) { if (t < up) { const k = t / up; return 4 * h * k * (1 - k); } t -= up; h *= 0.3; up *= 0.55; }
    return 0;
  }
  function loot(): void {
    const { now } = fx;
    for (let q = 0; q < w.drops.length; q++) {
      const d = w.drops[q];
      if (d.dead) continue;
      const age = w.time - d.bornAt, y = height(d.x, d.z), up = bounce(age), open = Math.min(1, Math.max(0, (age - 0.35) * 2.2));
      if (d.kind === 'embers' || d.kind === 'spark') {
        for (let i = 0; i < 3; i++) { const a = i * 2.1 + d.id; pen.x = d.x + Math.cos(a) * 0.17; pen.y = y + 0.16 + up + Math.sin(now * 3 + i * 2) * 0.03; pen.z = d.z + Math.sin(a) * 0.17; pen.size = i ? 0.17 : 0.27; pen.turn = 0; fx.sprite('mote', d.kind === 'spark' ? 'heal' : 'ember'); }
        continue;
      }
      const rarity = d.kind === 'item' ? d.item?.rarity ?? 'common' : d.kind === 'note' ? 'common' : 'legendary', gem = RARITY[rarity], tall = gem.up > 4;
      pen.x = d.x; pen.y = y; pen.z = d.z; pen.size = gem.size * (0.6 + 0.4 * open); pen.alpha = 0.75; pen.turn = d.id; pen.spin = tall ? 0.35 : 0; fx.decal(tall ? 'medal' : 'pool', gem.ink);
      if (gem.up) { pen.x2 = d.x; pen.y2 = y + gem.up * (0.3 + 0.7 * open); pen.z2 = d.z; pen.width = gem.width; pen.grain = d.id * 0.17; fx.beam('pillar', d.kind === 'artifact' || d.kind === 'lens' ? 'light' : gem.ink); }
      here.x = d.x; here.y = y; here.z = d.z; here.scale = 1; here.face = 0; spill(SPARK[rarity]);
      if (d.kind !== 'item') { pen.x = d.x; pen.y = y + 0.45 + up + Math.sin(now * 2.2 + d.id) * 0.05; pen.z = d.z; pen.size = d.kind === 'note' ? 0.22 : 0.32; pen.turn = d.kind === 'artifact' ? now * 0.8 : 0.3; fx.sprite(d.kind === 'note' ? 'leaf' : d.kind === 'lens' ? 'bubble' : 'star', d.kind === 'note' ? 'sand' : 'gold'); }
    }
  }
  function things(): void {
    for (let i = 0; i < w.props.length; i++) {
      const p = w.props[i], l = stands.get(p.def, p.state);
      if (!l || p.dead || (p.def === 'beacon' && p.state === 'lit')) continue;
      const y = height(p.x, p.z), { mark: m, ray: r } = l;
      if (l.every) { here.x = p.x; here.y = y; here.z = p.z; here.scale = 1; here.face = 0; spill(l.every); }
      pen.x = p.x; pen.y = y; pen.z = p.z;
      if (l.lamp) { pen.k = 1; fx.hold(l.lamp); }
      if (m) { pen.size = m.size; pen.alpha = m.alpha ?? 0.8; pen.turn = 0; pen.spin = m.spin ?? 0; fx.decal(m.shape, m.ink); }
      if (r) { pen.x2 = p.x; pen.y2 = y + r.up; pen.z2 = p.z; pen.width = r.width; pen.grain = 0; fx.beam(r.style, r.ink); }
    }
  }

  /** Beacon: ember spiral, wave along the ground, then beams and fireflies while it burns. */
  function beacon(): void {
    if (!light.on) for (let i = 0; i < w.props.length; i++) { const p = w.props[i]; if (p.def === 'beacon' && p.state === 'lit') { light.on = true; light.at = fx.now - 30; light.wake = -1; light.x = p.x; light.z = p.z; } }
    if (!light.on) return;
    const t = fx.now - light.at, { x, z } = light, y = height(x, z);
    if (t < SPIRAL) {
      const n = Math.floor(130 * fx.tick + fx.rnd());
      for (let i = 0; i < n; i++) { const k = Math.min(1, (t + fx.rnd() * fx.tick) / SPIRAL), a = k * 11 + (fx.rnd() < 0.5 ? 0 : Math.PI), r = 1.9 * (1 - k * 0.72), p = fx.at(x + Math.cos(a) * r, z + Math.sin(a) * r, y + k * k * flameAt); p.floor = y; fx.puff(RISE, p); }
      return;
    }
    const age = t - SPIRAL, rise = Math.min(1, age / 1.1), turn = tuning.still ? 0.4 : fx.now * 0.11, top = y + flameAt, burst = 1 + 0.7 * Math.exp(-age * 0.8), far = 10.5 * rise * burst;
    // Beams: long and bright right after the flash, then calm.
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU + turn + Math.sin(i * 2.3) * 0.2, k = 0.72 + 0.28 * Math.sin(i * 4.1 + fx.now * 0.4), dy = -0.13 - 0.1 * (i % 3), c = Math.cos(a), n = Math.sin(a);
      pen.x = x + c * 0.35; pen.y = top; pen.z = z + n * 0.35; pen.x2 = x + c * far * k; pen.y2 = top + dy * far * k; pen.z2 = z + n * far * k; pen.width = 1.7 * burst; pen.grain = i * 0.13;
      fx.beam('god', i % 3 ? 'warm' : 'gold');
    }
    pen.x = x; pen.y = top; pen.z = z; pen.size = 1.7 + 0.12 * Math.sin(fx.now * 1.7); pen.turn = 0; fx.sprite('glow', 'gold');
    here.x = x; here.y = y; here.z = z; here.scale = 1; here.face = 0; spill(FLY);
    if (light.wake < 0 || light.wake >= 24) return;
    light.wake = Math.max(light.wake, Math.min(24, age * 7.4));
    const n = Math.floor(light.wake * 10.5 * fx.tick + fx.rnd());
    for (let i = 0; i < n; i++) { const a = fx.rnd() * TAU, r = light.wake + (fx.rnd() - 0.5) * 1.5, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; if (Math.abs(px - hero.x) < 14 && Math.abs(pz - hero.z) < 11) fx.play(effects['beacon.wake'], fx.at(px, pz, height(px, pz))); }
  }

  return {
    hero, rope, tip, light, bounce, find, SPIRAL,
    get leads() { return leads; }, set leads(l: ReadonlyMap<number, Lead>) { leads = l; },
    /** Before zones: they need the hero's position this frame. */
    before(s: WorldView, alpha: number): void { w = s; bodies(alpha); },
    after(alpha: number): void { flights(alpha); things(); loot(); beacon(); },
    /** Books changed. */
    forget(): void { opened.clear(); windups.clear(); stands.clear(); flying.clear(); },
    clear(): void { flying.clear(); rope.at = -9.5; light.on = false; light.wake = -1; },
  };
}
export type { Shape };
