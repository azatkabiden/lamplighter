// Things: props, walls, platforms, zones, decorations, townsfolk, finds. ThingLook entries turn into model copies and lamps.
import * as THREE from 'three';
import type { GameEvent } from '../../core/events.ts';
import type { DeepReadonly, Drop, Id, Platform, Prop, Spot, TempWall, WorldView, Zone } from '../../core/types.ts';
import { FOREVER } from '../../core/types.ts';
import { blockOf } from '../../data/worlds/survey.ts';
import { Mob, type MobAct, type MobKind } from '../anim/clips.ts';
import type { Blocker, Fade } from '../camera/index.ts';
import type { Placed, Placement } from '../render/index.ts';
import type { WorldLamp } from '../world/index.ts';
import type { Bank } from './bank.ts';
import { find, need } from './book.ts';
import { blockerOf, hides, shapeOf } from './shape.ts';
import type { Copy, Frame, Kit, LampLook, Own, PartLook, Pose3, Thing, ThingLook } from './types.ts';

type Section = 'props' | 'walls' | 'platforms' | 'zones' | 'decor' | 'people' | 'drops';
type Mutable<T> = { -readonly [K in keyof T]: T[K] };
export type Live = Mutable<Thing>;

const NONE: Readonly<Record<string, number>> = {}, NO_TAGS: readonly string[] = [];
const q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), e1 = new THREE.Euler(0, 0, 0, 'YXZ'), v1 = new THREE.Vector3(), v2 = new THREE.Vector3();
export const zero = (p: Pose3): Pose3 => { p.x = p.y = p.z = p.pitch = p.yaw = p.roll = p.flash = 0; p.scale = p.tint = 1; p.visible = true; return p; };
/** Pose in parent axes. */
export const pose3 = (): Pose3 => zero({} as Pose3);
export const variant = (m: string | readonly string[] | undefined, id: number): string => (m === undefined ? '' : typeof m === 'string' ? m : m[(Math.imul(id, 2654435761) >>> 8) % m.length]);
const LAMP = { at: [0, 1.1, 0] as [number, number, number], color: '#ffa552', power: 13, range: 7 };
const isOne = (l: NonNullable<ThingLook['lamp']>): l is LampLook => 'at' in l || 'color' in l || 'power' in l || 'range' in l;

type Part = { look: PartLook; copy: Copy | null };
type Shown = {
  thing: Live; look: ThingLook; parts: Part[]; own: Own<Thing> | null; rig: { mob: Mob; copy: Copy } | null; lamp: WorldLamp | null; light: number;
  /** Put into the static. */
  placed: Placed | null; seen: number;
  /** What covers the hero: one number for the whole item. How visible it is now. */
  blockers: Blocker[]; opacity: number;
  /** Stretch from fit. Copies along the wall. */
  size: number; copies: number; base: { x: number; y: number; z: number; turn: number; scale: number };
  still: boolean; settled: string;
};
export type Yard = ReturnType<typeof makeThings>;
/** wet: water height for rafts. */
export function makeThings(kit: Kit, bank: Bank, o: { spots: readonly Spot[]; float: (x: number, z: number) => number; kinds: Map<string, MobKind>; rescue: string; /** level boss or guardian: the fight spot may have its own look 'arena.<name>' */ arena: string }) {
  const { view, place } = kit, all = new Map<number, Shown>(), lamps: WorldLamp[] = [], blockers: Blocker[] = [], hiding = new Map<number, Shown>(), faded: Shown[] = [], pose = pose3(), at = { x: 0, y: 0, z: 0, turn: 0 };
  let tick = 0, late = 0, now = 0, lampsChanged = true, blockersChanged = true, nextBlocker = 1_000_000;
  const blocks = o.spots.filter((s) => s.kind === 'block' || s.kind === 'door').map((s) => { const b = blockOf(s); return { s, x: (b.x + b.x2) / 2, z: (b.z + b.z2) / 2 }; });

  /** Remember what the item blocks the view with. Has no effect while below a meter. */
  function shade(s: Shown, main: string | null): void {
    const b = s.base, L = s.look, list: Blocker[] = [], c = Math.cos(b.turn), n = Math.sin(b.turn);
    const add = (name: string, [x, y, z]: readonly [number, number, number], long?: number): void => {
      const shape = shapeOf(bank.get(name));
      if (hides(shape, b.scale)) list.push(blockerOf(shape, nextBlocker, b.x + (x * c + z * n) * b.scale, b.z + (z * c - x * n) * b.scale, b.turn, b.scale, Math.max(0, L.offset?.[1] ?? 0) + y * b.scale, long));
    };
    if (main) add(main, ZERO3, s.copies > 1 ? Math.max(0, s.thing.w - s.thing.d) / 2 : undefined);
    for (const p of L.parts ?? []) if (p.model !== undefined && !p.airy) add(variant(p.model, s.thing.id), p.at ?? ZERO3);
    if (!list.length) return;
    hiding.set(nextBlocker++, s);
    s.blockers = list; blockers.push(...list); blockersChanged = true;
  }
  function lampOf(s: Shown): LampLook | null {
    const l = s.look.lamp;
    if (l) return isOne(l) ? l : (l as Readonly<Record<string, LampLook>>)[s.thing.state] ?? null;
    return s.thing.light > 0 ? LAMP : null;
  }
  function relight(s: Shown): void {
    const l = lampOf(s);
    if (!l) { if (s.lamp) { s.lamp.cold = s.lamp.warm = 0; } return; }
    const y = kit.height(s.thing.x, s.thing.z), [x, h, z] = l.at ?? LAMP.at, c = Math.cos(s.base.turn), n = Math.sin(s.base.turn);
    if (!s.lamp) { s.lamp = { at: [0, 0, 0], color: '#fff', power: 1, range: 1 }; lamps.push(s.lamp); lampsChanged = true; }
    const q = s.lamp;
    if (q.color !== (l.color ?? LAMP.color)) { q.color = l.color ?? LAMP.color; lampsChanged = true; }
    if (q.range !== (l.range ?? LAMP.range)) { q.range = l.range ?? LAMP.range; lampsChanged = true; }
    q.at[0] = s.base.x + x * c + z * n; q.at[1] = y + h; q.at[2] = s.base.z + z * c - x * n;
    q.power = l.power ?? LAMP.power; q.cold = l.cold ?? 1; q.warm = l.warm ?? 1; q.flicker = l.flicker; q.prism = l.prism; q.under = l.under;
  }
  /** Where to put the root. */
  function root(s: Shown, y: number): void {
    const t = s.thing, L = s.look, c = Math.cos(at.turn), n = Math.sin(at.turn), [x, h, z] = L.offset ?? ZERO3, b = s.base;
    b.turn = (L.south ? 0 : at.turn) + (L.turn ?? 0); b.x = t.x + x * c + z * n; b.z = t.z + z * c - x * n; b.y = y + h; b.scale = (L.scale ?? 1) * s.size;
  }
  /** Copy into place: offset and rotation of a part within the item. */
  function put(c: Copy, s: Shown, part: PartLook | null, p: Pose3, along: number): void {
    const a = c.actor, b = s.base, k = b.scale, pivot = part?.at ?? ZERO3;
    q1.setFromAxisAngle(UP, b.turn);
    if (part) {
      v1.set(pivot[0] + p.x + along / k, pivot[1] + p.y, pivot[2] + p.z).multiplyScalar(k).applyQuaternion(q1);
      a.position.set(b.x + v1.x, b.y + v1.y, b.z + v1.z);
    } else { v1.set(p.x * k + along, p.y * k, p.z * k).applyQuaternion(q1); a.position.set(b.x + v1.x, b.y + v1.y, b.z + v1.z); }
    if (p.pitch || p.yaw || p.roll) a.turn.copy(q1).multiply(q2.setFromEuler(e1.set(p.pitch, p.yaw, p.roll))); else a.turn.copy(q1);
    a.scale = k * p.scale; a.flash = p.flash; a.visible = p.visible; a.tint.setScalar(p.tint);
  }

  function open(id: number, section: Section, name: string, t: Live, turn: number, y: number, permanent: boolean, look = need(section, name, place) ?? (section === 'walls' ? MISSING_WALL : MISSING)): Shown {
    at.x = t.x; at.z = t.z; at.y = y; at.turn = turn;
    const s: Shown = { thing: t, look, parts: [], own: null, rig: null, lamp: null, light: t.light, placed: null, blockers: [], opacity: 1, seen: tick, size: 1, copies: 1, base: { x: 0, y: 0, z: 0, turn: 0, scale: 1 }, still: false, settled: '\0' };
    if (look.fit === 'radius') s.size = Math.max(0.2, t.r) / (look.size ?? 1);
    if (look.fit === 'width') { const w = Math.max(0.5, t.w), one = look.size ?? 1; s.copies = Math.max(1, Math.round(w / one)); s.size = w / s.copies / one; }
    root(s, y);
    if (look.make) s.own = look.make(kit, t);
    else {
      const name = variant(look.model, t.id), model = name ? bank.get(name) : null, kindOf = look.kind;
      if (section !== 'drops' && section !== 'people') shade(s, name || null);
      if (name && model && kindOf && model.bones) {
        let kind = o.kinds.get(`${section}.${name}`);
        if (!kind) o.kinds.set(`${section}.${name}`, (kind = kindOf(model.bones)));
        s.rig = { mob: new Mob(kind, t.id), copy: bank.copy(name, 'mob') };
      } else if (name && model && look.still && (look.tall || permanent)) {
        const list: Placement[] = [];
        for (let i = 0; i < s.copies; i++) list.push({ model, at: matrix(s, along(s, i)), id: s.blockers[0]?.id });
        s.placed = view.addStatic(list);
      } else if (name) for (let i = 0; i < s.copies; i++) s.parts.push({ look: { model: name, move: look.move }, copy: bank.copy(name, 'prop') });
      for (const p of look.parts ?? []) s.parts.push({ look: p, copy: null });
      s.still = !look.move && !look.parts?.length && !s.rig;
    }
    relight(s);
    all.set(id, s);
    return s;
  }
  const along = (s: Shown, i: number): number => (s.copies > 1 ? (i - (s.copies - 1) / 2) * (s.look.size ?? 1) * s.size : 0);
  const matrix = (s: Shown, shift: number): THREE.Matrix4 => { const b = s.base; q1.setFromAxisAngle(UP, b.turn); v1.set(shift, 0, 0).applyQuaternion(q1); return new THREE.Matrix4().compose(v2.set(b.x + v1.x, b.y, b.z + v1.z), q1, new THREE.Vector3(b.scale, b.scale, b.scale)); };
  function close(id: number, s: Shown): void {
    for (const p of s.parts) p.copy?.free();
    s.own?.free(); s.rig?.copy.free(); s.placed?.remove();
    if (s.blockers.length) { hiding.delete(s.blockers[0].id); for (const b of s.blockers) blockers.splice(blockers.indexOf(b), 1); blockersChanged = true; }
    if (s.lamp) { lamps.splice(lamps.indexOf(s.lamp), 1); lampsChanged = true; }
    all.delete(id);
  }
  const act: MobAct = { id: '', t: 0, touch: 1, total: 2 };
  function draw(s: Shown, turn: number, y: number, f: Frame, moved: boolean, near: boolean): void {
    s.seen = tick;
    const t = s.thing, L = s.look, fresh = s.settled !== t.state;
    if (fresh || moved || t.light !== s.light) {
      const { x, z } = s.base;
      at.turn = turn; root(s, y); relight(s); s.light = t.light;
      if (fresh && L.pale) for (const b of s.blockers) b.seen = L.pale[t.state];
      if (moved && s.blockers.length) { for (const b of s.blockers) { b.x += s.base.x - x; b.z += s.base.z - z; b.x2! += s.base.x - x; b.z2! += s.base.z - z; } blockersChanged = true; }
    }
    // lamp stays, and there's no point moving what isn't seen
    if (!near && !fresh) return;
    if (s.own) { at.x = t.x; at.y = y; at.z = t.z; at.turn = turn; s.own.update(t, at, f); s.settled = t.state; return; }
    if (s.rig) {
      const { mob, copy } = s.rig, want = L.act ? L.act(t, f) : t.state, clip = want ? mob.kind.clips[want] : undefined;
      let go: MobAct | null = null;
      if (clip) { act.id = want!; if (clip.loop) { act.t = f.clock; act.touch = mob.kind.breath; act.total = 2 * act.touch; } else { act.t = Math.min(1, f.time - t.since); act.touch = 0.4; act.total = 1; } go = act; }
      mob.update(s.base.x, s.base.z, s.base.turn, go, f.dt); mob.write(copy.bones, copy.actor.row);
      zero(pose); L.move?.(pose, t, f); put(copy, s, null, pose, 0);
    }
    if (s.still && !fresh && !moved) return;
    let n = 0;
    for (const p of s.parts) {
      const main = p.look.model !== undefined && n < s.copies && p.copy !== null && !L.parts?.includes(p.look), on = !p.look.states || p.look.states.includes(t.state);
      if (!on) { p.copy?.free(); p.copy = null; continue; }
      p.copy ??= bank.copy(variant(p.look.model, t.id), 'prop');
      zero(pose); p.look.move?.(pose, t, f);
      put(p.copy, s, main ? null : p.look, pose, main ? along(s, n++) : 0);
    }
    s.settled = t.state;
  }

  // ───────────── From the world

  const live = (id: Id, def: string): Live => ({ id, def, x: 0, z: 0, face: 0, r: 0, w: 0, d: 0, state: '', since: 0, until: FOREVER, hp: 0, uses: 0, light: 0, moving: false, cue: '', cueAt: -99, data: NONE, tags: NO_TAGS });
  const mix = (a: number, b: number, k: number): number => (Math.abs(b - a) > 3 ? b : a + (b - a) * k);
  const tagsOf = (spot: string): readonly string[] => o.spots.find((s) => s.id === spot)?.tags ?? NO_TAGS;

  function prop(p: DeepReadonly<Prop>, f: Frame, k: number, near: (x: number, z: number) => boolean): void {
    let s = all.get(p.id);
    const t = s?.thing ?? live(p.id, p.def), x = mix(p.px, p.x, k), z = mix(p.pz, p.z, k), moved = t.x !== x || t.z !== z || t.face !== p.face;
    t.x = x; t.z = z; t.face = p.face; t.r = p.r; t.state = p.state; t.since = p.since; t.until = p.until; t.hp = p.hp; t.uses = p.uses; t.light = p.light; t.data = p.data; t.moving = p.vx !== 0 || p.vz !== 0;
    const turn = Math.PI / 2 - p.face, y = kit.height(x, z);
    if (!s) {
      t.tags = tagsOf(p.spot);
      const person = p.def === 'rescue' && o.rescue ? find('people', o.rescue, place) : undefined;
      s = open(p.id, person ? 'people' : 'props', person ? o.rescue : p.def, t, turn, y, false, person);
    }
    draw(s, turn, y, f, moved, near(x, z));
  }
  function wall(w: DeepReadonly<TempWall>, f: Frame, near: (x: number, z: number) => boolean): void {
    const id = -w.id, x = (w.x + w.x2) / 2, z = (w.z + w.z2) / 2;
    let s = all.get(id);
    if (!s) {
      const t = live(w.id, w.def), spot = blocks.find((b) => Math.abs(b.x - x) + Math.abs(b.z - z) < 0.2)?.s;
      t.x = x; t.z = z; t.w = Math.hypot(w.x2 - w.x, w.z2 - w.z) + 2 * w.r; t.d = 2 * w.r; t.r = w.r; t.until = w.until; t.since = f.time; t.tags = spot?.tags ?? NO_TAGS;
      t.face = spot ? spot.face : Math.atan2(w.x2 - w.x, -(w.z2 - w.z));
      // for a thick structure the segment runs along the long side, and the place gives sizes
      if (spot) { t.w = size(spot, 'w', t.w); t.d = size(spot, 'd', t.d); }
      s = open(id, 'walls', w.def, t, Math.PI / 2 - t.face, kit.height(x, z), w.until >= FOREVER);
    }
    draw(s, Math.PI / 2 - s.thing.face, s.base.y, f, false, near(x, z));
  }
  const size = (s: Spot, name: string, none: number): number => { const t = s.tags.find((q) => q.startsWith(`${name}=`)); return t ? Number(t.slice(name.length + 1)) : none; };
  function platform(p: DeepReadonly<Platform>, f: Frame, k: number, near: (x: number, z: number) => boolean): void {
    let s = all.get(p.id);
    const t = s?.thing ?? live(p.id, p.def), x = mix(p.px, p.x, k), z = mix(p.pz, p.z, k), moved = t.x !== x || t.z !== z;
    t.x = x; t.z = z; t.face = p.face; t.w = p.hw * 2; t.d = p.hd * 2; t.r = Math.min(p.hw, p.hd); t.data = p.data;
    if (t.moving !== p.moving || !s) { t.moving = p.moving; t.state = p.moving ? 'moving' : 'idle'; t.since = f.time; }
    const y = o.float(x, z);
    s ??= open(p.id, 'platforms', p.def, t, -p.face, y, false);
    draw(s, -p.face, y, f, moved, near(x, z));
  }
  function zone(z: DeepReadonly<Zone>, f: Frame, k: number, near: (x: number, z: number) => boolean): void {
    const look = find('zones', z.def, place);
    if (!look) return;
    let s = all.get(z.id);
    const t = s?.thing ?? live(z.id, z.def), x = mix(z.px, z.x, k), y = mix(z.pz, z.z, k), moved = t.x !== x || t.z !== y;
    t.x = x; t.z = y; t.face = z.face; t.r = z.shape.r; t.w = z.shape.len; t.d = z.shape.w; t.data = z.data; t.since = z.from; t.until = z.until; t.state = z.from > f.time ? 'soon' : 'on';
    const h = kit.height(x, y), turn = Math.PI / 2 - z.face;
    s ??= open(z.id, 'zones', z.def, t, turn, h, false, look);
    draw(s, turn, h, f, moved, near(x, y));
  }
  function drop(d: DeepReadonly<Drop>, f: Frame, near: (x: number, z: number) => boolean): void {
    let s = all.get(d.id);
    // bounces with its beam, which effects draw
    const age = f.time - d.bornAt, fly = kit.fx.bounce(age), t = s?.thing ?? live(d.id, d.kind), { x, z } = d, moved = age < 1.6 || t.x !== x || t.z !== z;
    t.x = x; t.z = z; t.since = d.bornAt; t.until = d.until; t.state = age < 0.62 ? 'fly' : 'idle';
    const y = kit.height(x, z) + fly;
    if (!s) { const name = d.kind === 'item' ? `item.${d.item?.rarity ?? 'common'}` : d.kind === 'artifact' ? `artifact.${d.ref}` : d.kind; s = open(d.id, 'drops', name, t, 0, y, false, find('drops', name, place) ?? need('drops', d.kind, place)); }
    if (moved) s.base.y = y;
    draw(s, 0, y, f, moved, near(x, z));
  }

  // map decorations and townsfolk: always there
  const fixed: Shown[] = [], stood = new Set<Spot>(), lots = new Map<Spot, Shown>();
  let id = -1e6;
  /** Can be called again: adds new ones. A townsperson comes to camp after rescue, decoration after purchase, the cat comes on its own. */
  function settle(stage: number, { unlocked, decor }: { unlocked: readonly string[]; decor: readonly string[] }): void {
    for (const s of o.spots) {
      // 'free=pond' marking stays until the decoration is bought
      const free = s.tags.find((t) => t.startsWith('free=')), bought = !!free && decor.includes(free.slice(5)), lot = lots.get(s);
      if (bought && lot) { close(lot.thing.id, lot); fixed.splice(fixed.indexOf(lot), 1); lots.delete(s); }
      if (bought || stood.has(s) || (s.kind !== 'decor' && s.kind !== 'npc' && s.kind !== 'start' && s.kind !== 'boss') || size(s, 'stage', 0) > stage || size(s, 'till', 99) < stage) continue;
      // world entrance has its own look: decor 'start@world'
      // boss or guardian arena has its own: 'arena.<name>'
      const own = s.kind === 'start' ? 'start' : s.kind === 'boss' ? `arena.${o.arena}` : '';
      if (own && !find('decor', own, place)) continue;
      const name = own || s.tags.find((t) => !t.includes('=')) || '', t = live(--id, name);
      if (s.kind === 'npc' ? name !== 'cat' && !unlocked.includes(`person:${name}`) : name.startsWith('decor.') && !decor.includes(name.slice(6))) continue;
      stood.add(s);
      t.x = s.x; t.z = s.z; t.face = s.face; t.tags = s.tags; t.r = 0.5; t.state = 'idle';
      // cat breed or decoration spot follows the name: 'cat cinder'
      const one = open(id, s.kind === 'npc' ? 'people' : 'decor', name, t, Math.PI / 2 - s.face, kit.height(s.x, s.z), true);
      if (one.look.aloft) one.base.y = Math.max(0, one.base.y);
      fixed.push(one);
      if (free) lots.set(s, one);
    }
  }

  return {
    lamps, blockers, settle,
    get lampsChanged(): boolean { return lampsChanged; }, get blockersChanged(): boolean { return blockersChanged; },
    seen(): void { lampsChanged = blockersChanged = false; },
    frame(w: WorldView, f: Frame, k: number, near: (x: number, z: number) => boolean): void {
      tick++; now = f.time;
      // a late model arrived: things rebuild with it
      if (bank.late !== late) { late = bank.late; for (const [id, s] of all) if (!fixed.includes(s)) close(id, s); }
      for (const p of w.props) if (!p.dead) prop(p, f, k, near);
      for (const q of w.walls) if (!q.dead) wall(q, f, near);
      for (const p of w.platforms) if (!p.dead) platform(p, f, k, near);
      for (const z of w.zones) if (!z.dead) zone(z, f, k, near);
      for (const d of w.drops) if (!d.dead) drop(d, f, near);
      for (const s of fixed) draw(s, s.base.turn - (s.look.turn ?? 0), s.base.y - (s.look.offset?.[1] ?? 0), f, false, near(s.thing.x, s.thing.z));
      for (const [id, s] of all) if (s.seen !== tick) close(id, s);
    },
    /** A signal without a creature goes to things standing at its point. */
    on(e: GameEvent): void {
      if (e.type !== 'cue' || e.actor) return;
      for (const { thing: t } of all.values()) if (Math.hypot(t.x - e.x, t.z - e.z) < 0.3) { t.cue = e.id.slice(e.id.indexOf('.') + 1); t.cueAt = now; }
    },
    /** Movable things before the hero: transparency list from the camera. Merged ones fade in the renderer itself. */
    fade(list: readonly Fade[]): void {
      for (const s of faded) s.opacity = 1;
      const was = faded.length;
      for (const q of list) { const s = hiding.get(q.id); if (s && !s.placed) { s.opacity = q.opacity; faded.push(s); } }
      for (let i = 0; i < faded.length; i++) for (const p of faded[i].parts) if (p.copy) p.copy.actor.opacity = faded[i].opacity;
      faded.splice(0, was);
    },
    /** Where the item is drawn: for lines and hints. */
    find: (id: number): Thing | undefined => all.get(id)?.thing,
    dispose(): void { for (const [id, s] of all) close(id, s); },
  };
}
const UP = new THREE.Vector3(0, 1, 0), ZERO3 = [0, 0, 0] as const;
const MISSING: ThingLook = { model: '@thing' }, MISSING_WALL: ThingLook = { model: '@wall', fit: 'width', size: 1 };

