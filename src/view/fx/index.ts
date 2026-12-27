// Effects. From outside:
// const fx = createFx(view, { quality: 'high', height: (x, z) => ground height, lamp: beacon flame height });
// listeners: [fx.on]                      sim events
// fx.frame(s.w, alpha, dt, camera.position); view.setLamps(world lamps and fx.lamps); view.render(…);
// fx.add(book); fx.play('name', x, z, { face, r });   own effects, language in look.ts
import type * as THREE from 'three';
import type { GameEvent } from '../../core/events.ts';
import type { Layer, WorldView } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import type { View } from '../render/index.ts';
import type { Level } from '../render/quality.ts';
import { artifacts } from './book/artifacts.ts';
import { combat, WORLD_MATTER } from './book/combat.ts';
import { elite } from './book/elite.ts';
import { world } from './book/world.ts';
import { createEngine, type Place } from './engine.ts';
import type { Ink, Scheme } from './inks.ts';
import type { Book, Effect, Matter, ZoneLook } from './look.ts';
import { kindOf, makeMoment, sizeOf, type Shelf } from './moment.ts';
import { makeNumbers } from './numbers.ts';
import type { Segment } from './shade.ts';
import { makeZones } from './zones.ts';

export type * from './look.ts';
export type { Scheme } from './inks.ts';
export type { Ribbon } from './engine.ts';
export const BOOKS: readonly Book[] = [combat, elite, artifacts, world];
/** Particle density by quality. What matters for reading combat (key) never thins out. */
export const DENSITY: Record<Level, number> = { low: 0.45, medium: 0.75, high: 1 };

export interface FxOptions {
  quality?: Level;
  /** "Fewer flashes", "Reduce motion", zone color scheme, damage numbers. */
  lessFlashes?: boolean; lessMotion?: boolean; /** bold edge of danger zones */ bold?: boolean; scheme?: Scheme; numbers?: boolean;
  /** Ground height and beacon flame height above its base. */
  height?: (x: number, z: number) => number; lamp?: number;
  /** Level walls: no danger zone is drawn behind them, it doesn't hit there either. */
  walls?: readonly Segment[];
}
type Actor = WorldView['actors'][number];
type How = Partial<Pick<Place, 'y' | 'face' | 'r' | 'arc' | 'tx' | 'ty' | 'tz' | 'anchor' | 'dir' | 'scale' | 'wait'>>;
const CHEST = 0.85;
/** They drive their own line point to point: the shared by-name playback doesn't suit them. */
const OWN = new Set(['hook', 'thunder-jar']);

export function createFx(view: View, o: FxOptions = {}) {
  const fx = createEngine(view), { tuning, here, pen } = fx, height = o.height ?? (() => 0), flameAt = o.lamp ?? 5.6;
  const shelf: Shelf = { effects: {}, shots: {}, auras: {}, props: {}, throws: {} }, { effects, auras } = shelf, looks: Record<string, ZoneLook> = {}, matter: Record<string, Matter> = {};
  const numbers = makeNumbers(fx), moment = makeMoment(fx, shelf, height, flameAt);
  let w: WorldView | null = null, prized = -9;
  const bolt = { x: 0.5, z: 0.5, at: -9.5 }, layers = new Map<number, Layer>();

  /** Three-part name without string concatenation: there are dozens per second in combat. */
  const names = new Map<string, Map<string, Map<string | number, Effect | null>>>();
  function named(kind: string, id: string, sub: string | number = ''): Effect | null {
    let ids = names.get(kind);
    if (!ids) names.set(kind, (ids = new Map()));
    let subs = ids.get(id);
    if (!subs) ids.set(id, (subs = new Map()));
    let e = subs.get(sub);
    if (e === undefined) subs.set(sub, (e = effects[sub === '' ? `${kind}.${id}` : `${kind}.${id}.${sub}`] ?? null));
    return e;
  }

  function add(b: Book): void {
    Object.assign(effects, b.effects); Object.assign(looks, b.zones); Object.assign(shelf.shots, b.shots); Object.assign(auras, b.auras); Object.assign(shelf.props, b.props); Object.assign(shelf.throws, b.throws); Object.assign(matter, b.matter);
    names.clear(); moment.forget();
  }
  for (const b of BOOKS) add(b);

  const set = (s: FxOptions): void => {
    if (s.quality) tuning.density = DENSITY[s.quality];
    tuning.bold = s.bold ?? tuning.bold; tuning.calm = s.lessFlashes ?? tuning.calm; tuning.still = s.lessMotion ?? tuning.still; numbers.on = s.numbers ?? numbers.on;
    if (s.scheme && s.scheme !== tuning.scheme) { tuning.scheme = s.scheme; fx.recolor(); }
  };
  set({ quality: 'high', ...o });

  const at = (x: number, z: number): Place => fx.at(x, z, height(x, z));
  /** Play into here. value: number from the cue. */
  function go(e: Effect | null | undefined, times = 1, value = 0): boolean {
    if (!e) return false;
    if (e.r === 'value' && value > 0) here.r = value;
    if (e.aim === 'hero') { here.tx = moment.hero.x; here.tz = moment.hero.z; here.ty = moment.hero.y; } else if (e.aim === 'face') { here.tx = here.x + Math.cos(here.face) * here.r; here.tz = here.z + Math.sin(here.face) * here.r; } else if (e.aim === 'actor') { const b = w ? moment.find(value) : undefined; if (b) { here.tx = b.x; here.tz = b.z; here.ty = height(b.x, b.z); } }
    fx.play(e, here, times);
    return true;
  }
  /** Play by name. No such one: false. y from the ground. */
  function play(name: string, x: number, z: number, how?: How, times = 1, value = 0): boolean {
    if (!effects[name]) return false;
    at(x, z);
    if (how) { const { y, ...rest } = how; Object.assign(here, rest); if (y !== undefined) here.y += y; if (how.tx !== undefined) here.ty = here.floor; }
    return go(effects[name], times, value);
  }
  const zones = makeZones(fx, looks, (name, x, z, face, r) => { if (!effects[name]) return; at(x, z); here.face = face; here.r = r; go(effects[name]); }, height, o.walls);

  // ───────────── Events

  const actor = (id: number): Actor | undefined => (w ? moment.find(id) : undefined);
  const hero = (): Actor | undefined => (w ? moment.find(w.hero.id) : undefined);
  /** On the body: flies along with it. */
  function body(a: Actor): Place { at(a.x, a.z); here.anchor = a.id === w!.hero.id ? 0 : fx.anchor(a.id); here.scale = sizeOf(a); here.face = a.face; return here; }
  function on(name: string, a: Actor | undefined): void { if (a && effects[name]) { body(a); go(effects[name]); } }
  let where: keyof typeof WORLD_MATTER = 'forest';
  /** Hits this frame: a fortieth spark per frame adds nothing but covers the hero. */
  let busy = 0;

  type On = { [K in GameEvent['type']]?: (e: Extract<GameEvent, { type: K }>) => void };
  const handlers: On = {
    hit(e) {
      const a = actor(e.target), mine = e.target === w!.hero.id, k = a ? sizeOf(a) : 1, still = e.kind === 'status', from = actor(e.source), floor = height(e.x, e.z);
      const face = e.dirX || e.dirZ ? Math.atan2(e.dirZ, e.dirX) : from ? Math.atan2(e.z - from.z, e.x - from.x) : 0, back = mine ? 0 : (a?.r ?? 0.4) * 0.7, x = e.x - Math.cos(face) * back, z = e.z - Math.sin(face) * back;
      pen.x = e.x; pen.z = e.z; pen.y = floor + (mine ? 2.1 : 1.25 * k + 0.35);
      if (e.amount > 0) numbers.add(e.target, e.amount, mine ? 'wound' : e.crit ? 'crit' : still ? 'tick' : 'number');
      if (e.absorbed > 0) numbers.add(e.target, e.absorbed, 'guard');
      if (still) return;
      const own = named('hit', e.tag);
      at(x, z); here.face = face; here.y += CHEST * Math.min(k, 1.5);
      if (mine) { if (!go(own) && a) { here.anchor = 0; go(effects[e.heavy ? 'hero.hit.heavy' : 'hero.hit']); } return; }
      const crowd = ++busy > 6 ? 0.35 : 1;
      if (!go(own, crowd)) go(effects[e.secondary ? 'hit.small' : 'hit'], crowd);
      go(named('matter', matter[e.targetDef] ?? WORLD_MATTER[where]), (e.secondary ? 0.4 : e.heavy ? 1.6 : 1) * crowd);
      if (busy > 12) return;
      if (e.heavy && !e.secondary) go(effects['hit.heavy']);
      if (e.crit) go(effects['hit.crit']);
      if (e.element !== 'none' && !own) go(named('hit', e.element), e.secondary ? 0.5 : crowd);
    },
    blocked(e) {
      const a = actor(e.target), from = actor(e.source), face = from ? Math.atan2(from.z - e.z, from.x - e.x) : 0, r = (a?.r ?? 0.4) + 0.15;
      at(e.x + Math.cos(face) * r, e.z + Math.sin(face) * r); here.face = face; here.y += CHEST; go(named('blocked', e.why));
    },
    kill(e) {
      const a = actor(e.target), k = a ? sizeOf(a) : 1, own = named('kill', e.def);
      if (e.rank === 'guard' || e.rank === 'boss') prized = fx.now;
      layers.delete(e.target); zones.stopped(e.target);
      at(e.x, e.z); here.r = a?.r ?? 0.4; here.scale = own ? k : Math.min(k, 2);
      go(own ?? (e.rank === 'boss' ? effects['kill.boss'] : e.rank === 'guard' || e.elite.length ? effects['kill.elite'] : named('kill', e.weight)));
    },
    heal(e) {
      const a = actor(e.target);
      if (!a) return;
      on('heal', a);
      if (e.target === w!.hero.id) { pen.x = a.x; pen.z = a.z; pen.y = height(a.x, a.z) + 2; numbers.add(e.target, e.amount, 'cure', '+'); }
    },
    shield(e) {
      const a = actor(e.target);
      if (!a) return;
      if (e.broken) on('shield.break', a); else if (Math.abs(a.shield - e.amount) < 1e-6) on(e.target === w!.hero.id ? 'shield.up.hero' : 'shield.up', a);
    },
    status(e) { const a = actor(e.target), start = auras[e.status]?.start; if (a && start && (e.on ? e.stacks === 1 : e.status === 'frozen')) { body(a); here.y += 0.4; go(effects[start]); } },
    interrupted(e) { if (e.actor === w!.hero.id) fx.cancelSlashes(0); else zones.stopped(e.actor); },
    swing(e) {
      const a = actor(e.actor), look = named('swing', e.id, e.step) ?? named('swing', e.id), s = look?.slashes?.[0], hit = data.melee[e.id]?.hits[e.step];
      if (!a || !s) return;
      // The stroke starts slightly before contact: the tip reaches the middle exactly at the moment of the hit.
      const lead = Math.min(s.sweep * 0.6, e.windup * 0.4);
      at(a.x, a.z); here.anchor = e.actor === w!.hero.id ? 0 : fx.anchor(a.id); here.face = e.face; here.r = a.action?.data.reach ?? hit?.reach ?? 2; here.arc = hit?.arc ?? 2; here.dir = e.step % 2 ? -1 : 1; here.wait = e.windup - lead;
      go(look);
    },
    touch(e) {
      const a = actor(e.actor), act = a?.action, mine = e.actor === w!.hero.id;
      if (!mine) zones.touched(e.actor);
      if (!a) return;
      const face = act?.face ?? a.face, step = named('touch', e.id, e.step), own = named('touch', e.id), look = step ?? own;
      if (mine) {
        const ahead = step && (data.melee[e.id]?.hits[e.step]?.arc ?? 0) > 6 ? 0 : 1.3;
        at(a.x + Math.cos(face) * ahead, a.z + Math.sin(face) * ahead); here.face = face; here.r = act?.data.reach ?? 1.5; go(look);
        return;
      }
      const info = data.attacks[e.id], kind = kindOf(e.id), far = (shelf.throws[e.id] || kind === 'target') && act;
      if (far) at(act.x, act.z); else at(a.x, a.z);
      here.face = face; here.r = info?.warn?.len ?? info?.warn?.r ?? act?.data.reach ?? 1.5; here.arc = info?.warn?.arc || 6.2;
      if (look) go(look); else if (info && !far && (kind === 'near' || kind === 'line')) go(effects[kind === 'near' ? 'strike.near' : 'strike.line']);
    },
    windup(e) { const a = actor(e.actor); if (!a || a.id === w!.hero.id) return; body(a); here.face = a.action?.face ?? a.face; go(named('windup', e.id) ?? effects.windup); },
    layer(e) {
      const was = layers.get(e.actor) ?? 'ground', a = actor(e.actor);
      if (e.layer === 'ground') layers.delete(e.actor); else layers.set(e.actor, e.layer);
      if (!a || was === e.layer) return;
      const kind = e.layer === 'under' ? 'layer.under' : was === 'under' ? 'layer.out' : e.layer === 'air' ? 'layer.air' : 'layer.land';
      // Hero's burrow: the artifact has its own look.
      if (a.id === w!.hero.id && (e.layer === 'under' || was === 'under')) return;
      body(a); go(named(kind, a.def) ?? effects[kind]);
    },
    shot(e) {
      let face = 0;
      for (let i = 0; i < w!.shots.length; i++) { const s = w!.shots[i]; if (s.id === e.shot) face = Math.atan2(s.total ? s.tz - s.z : s.vz, s.total ? s.tx - s.x : s.vx); }
      const l = moment.leads.get(e.shot);
      if (l) { at(l.x, l.z); here.y = l.y; } else { at(e.x + Math.cos(face) * 0.4, e.z + Math.sin(face) * 0.4); here.y += CHEST; }
      here.face = face; go(named('shot', e.def));
    },
    shotEnd(e) {
      at(e.x, e.z);
      for (let i = 0; i < w!.shots.length; i++) { const s = w!.shots[i]; if (s.id === e.shot) { here.r = s.data.area ?? 1; here.face = Math.atan2(s.vz, s.vx); } }
      go(named('end', e.def, e.why) ?? named('end', e.why));
    },
    dodge(e) { fx.cancelSlashes(0); const a = actor(e.actor); if (a) { body(a); here.face = Math.atan2(e.dirZ, e.dirX); here.anchor = -1; go(effects.dodge); } },
    dodgedThrough(e) { on('dodgedThrough', actor(e.actor)); },
    flash(e) { fx.cancelSlashes(0); at(e.x, e.z); here.r = e.r; go(named('flash', e.lens) ?? effects['flash.plain']); },
    potion(e) { const a = hero(); if (a) { body(a); go(named('potion', e.id)); } },
    artifact(e) { if (OWN.has(e.id)) return; at(e.x, e.z); here.anchor = 0; here.face = hero()?.face ?? 0; go(named('artifact', e.id)); },
    spawn(e) { const a = actor(e.actor); if (a && a.team === 'foe' && w!.time > 1) on('spawn', a); },
    noticed(e) { const a = actor(e.actor); if (a) { pen.x = a.x; pen.z = a.z; pen.y = height(a.x, a.z) + 1.5 * sizeOf(a); numbers.add(a.id, 1, 'alert', '!'); } },
    phase(e) { const a = actor(e.actor); if (a) { body(a); here.scale = 1; here.r = a.r; go(named('phase', a.def) ?? effects.phase); } },
    prop(e) { at(e.x, e.z); go(named('prop', e.def, e.state)); if (e.def === 'chest' && e.state === 'open') prized = fx.now; },
    wall(e) {
      const it = w!.walls.find((q) => q.id === e.wall), look = e.on ? named('wall', e.def) : named('wall', e.def, 'off');
      if (!it || !look) return;
      const len = Math.hypot(it.x2 - it.x, it.z2 - it.z), n = Math.max(1, Math.round(len / 1.4)), face = Math.atan2(it.z2 - it.z, it.x2 - it.x);
      for (let i = 0; i < n; i++) { const k = (i + 0.5) / n; at(it.x + (it.x2 - it.x) * k, it.z + (it.z2 - it.z) * k); here.face = face; go(look, e.def === 'artifact.seed' ? 0.6 : 1); }
    },
    fall(e) { at(e.x, e.z); go(named('fall', e.ground) ?? effects.fall); },
    secret() { const a = hero(); if (a) play('secret', a.x, a.z); },
    heroDown() { fx.cancelSlashes(0); const a = hero(); if (a) play('heroDown', a.x, a.z); },
    revive(e) { play('revive', e.x, e.z); },
    rest(e) { const p = w!.props.find((q) => q.id === e.prop); if (p) play('rest', p.x, p.z); on('rest.hero', hero()); },
    lit() {
      const it = w!.props.find((q) => q.def === 'beacon') ?? hero(), { light } = moment;
      if (!it) return;
      light.on = true; light.x = it.x; light.z = it.z; light.at = fx.now; light.wake = 0;
      play('beacon', it.x, it.z);
      play('beacon.lit', it.x, it.z, { y: flameAt, wait: moment.SPIRAL });
    },
    levelUp() { on('levelUp', hero()); },
    drop(e) {
      const d = w!.drops.find((q) => q.id === e.drop), rarity = d?.item?.rarity ?? 'legendary', gem = e.kind === 'item' ? rarity : e.kind === 'artifact' || e.kind === 'lens' ? 'legendary' : e.kind;
      // Guardian, boss or stash reward: the sky opens before the item even falls.
      if (gem === 'legendary' && fx.now - prized < 4) play('drop.promised', e.x, e.z);
      at(e.x, e.z); go(named('drop', gem));
    },
    pickup(e) {
      // The event has no position: the item is still in the list, take the nearest of that kind.
      const { hero: me } = moment;
      let { x, z } = me, best = 9;
      for (let i = 0; i < w!.drops.length; i++) { const d = w!.drops[i], q = (d.x - me.x) ** 2 + (d.z - me.z) ** 2; if (d.kind === e.kind && q < best) { best = q; x = d.x; z = d.z; } }
      at(x, z); go(named('pickup', e.kind) ?? effects['pickup.artifact'], e.kind === 'embers' ? Math.min(2.5, 0.6 + e.amount / 40) : 1);
    },
    cue(e) {
      const a = actor(e.actor), { x, z } = e;
      if (e.id === 'artifact.thunder-jar') {
        if (!e.value || fx.now - bolt.at > 0.5) { play('artifact.thunder-jar.sky', x, z); bolt.x = moment.hero.x; bolt.z = moment.hero.z; }
        play(e.id, bolt.x, bolt.z, { tx: x, tz: z }); play('artifact.thunder-jar.hit', x, z);
        bolt.x = x; bolt.z = z; bolt.at = fx.now;
      } else if (e.id === 'artifact.hook') { const { rope, hero: me } = moment; rope.from = w!.hero.id; rope.to = e.actor; rope.at = fx.now; play(e.id, x, z, { face: Math.atan2(z - me.z, x - me.x) }); }
      else if (e.id === 'elite.blink') play(e.value ? 'elite.blink.in' : 'elite.blink.out', x, z);
      else if (e.id === 'elite.twin') { play(e.id, x, z, undefined, 1, e.value); const b = actor(e.value); if (b) play(e.id, b.x, b.z, undefined, 0.6, e.value); }
      else if (e.id === 'artifact.tar.fire') play(e.id, x, z, { r: w!.zones.find((q) => q.id === e.value)?.shape.r ?? 4 });
      else if ((e.actor || x || z) && effects[e.id]) {
        at(x, z); here.face = a?.face ?? 0; here.r = a?.r ?? 1;
        if (a && Math.abs(a.x - x) + Math.abs(a.z - z) < 0.5) here.anchor = a.id === w!.hero.id ? 0 : fx.anchor(a.id);
        go(effects[e.id], 1, e.value);
      }
    },
  };

  return {
    /** sim event listener: called inside the tick. Silent until the first frame. */
    on: (e: GameEvent): void => { if (w) (handlers[e.type] as ((e: GameEvent) => void) | undefined)?.(e); },
    /** Every frame before view.render. alpha: fraction between ticks, dt: frame seconds (0 during frame freeze). */
    frame(s: WorldView, alpha: number, dt: number, eye: THREE.Vector3): void {
      if (w !== s) { fx.clear(); zones.clear(); numbers.clear(); moment.clear(); layers.clear(); prized = bolt.at = -9; }
      w = s; busy = 0;
      fx.begin(dt, s.env.warm, eye);
      moment.before(s, alpha); zones.frame(s, alpha); moment.after(alpha); numbers.frame(eye, moment.hero.x, moment.hero.y, moment.hero.z);
      fx.finish();
    },
    add, play, set, bounce: moment.bounce,
    /** Wand stone this frame: the beam fires from there. null: not holding a wand. */
    tip(p: ArrayLike<number> | null): void { const t = moment.tip; t.on = !!p; if (p) { t.x = p[0]; t.y = p[1]; t.z = p[2]; } },
    /** Projectiles from the hand: the first frames are shifted to the item's end. */
    lead(l: typeof moment.leads): void { moment.leads = l; },
    /** Map's world: what common foes are made of. */
    world(id: keyof typeof WORLD_MATTER): void { where = id; },
    /** This frame's lamps: up to six flashes and up to four from zones, projectiles and items. Always the same array. */
    lamps: fx.lamps,
    /** Ribbon behind a real blade: take it, push every frame, on = false at the end. */
    ribbon: fx.ribbon, push: fx.push,
    stats: fx.stats, engine: fx, zones, numbers,
    names: () => ({ effects: Object.keys(effects), zones: Object.keys(looks), shots: Object.keys(shelf.shots), auras: Object.keys(auras), props: Object.keys(shelf.props), throws: Object.keys(shelf.throws) }),
    dispose: fx.dispose,
  };
}
export type Fx = ReturnType<typeof createFx>;
