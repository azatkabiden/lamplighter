// Foes: creature state → motion, place, hit flash, death. Pose is computed only for those visible.
import * as THREE from 'three';
import type { GameEvent } from '../../core/events.ts';
import type { WorldView } from '../../core/types.ts';
import { Mob, type MobAct, type MobKind } from '../anim/clips.ts';
import { Recoil, type Comfort } from '../feel/index.ts';
import { faceOf } from '../hero/drive.ts';
import type { WorldLamp } from '../world/index.ts';
import type { Bank } from './bank.ts';
import { inFront, type Bulk } from './cover.ts';
import { need, warn } from './book.ts';
import type { Crowd } from '../render/crowd.ts';
import type { Copy, Foe, Frame, Kit, MobLook, Own } from './types.ts';

const SPAWN = 0.6, DIG = 0.3, CUE = 0.6, SWELL = 1.25;
const TALL = { small: 1.1, normal: 1.6, heavy: 2.3 };
/** Elite color: model multiplier by its trait, both for shared model and own patterned one. Effects draw glow and ring. */
export const TINT: Record<string, readonly [number, number, number]> = {
  'elite.fast': [0.75, 1.6, 1.5], 'elite.fire-trail': [1.8, 0.95, 0.6], 'elite.light-shield': [1.6, 1.45, 0.9], 'elite.twin': [1.35, 1, 1.8], 'elite.thrower': [1.4, 1.2, 1], 'elite.leader': [1.7, 1.25, 0.7],
  'elite.vampire': [1.8, 0.7, 0.95], 'elite.icy': [0.85, 1.4, 1.9], 'elite.teleport': [1.1, 0.8, 1.9], 'elite.magnet': [1.5, 0.75, 1.6], 'elite.mirror': [1.45, 1.55, 1.6], 'elite.last-breath': [0.8, 1.75, 1.1],
};
const OTHER = [0.95, 1.4, 1.5] as const;

type Body = {
  id: number; def: string; r: number; /** Body top in world, m; none for hidden. */ top: number; look: MobLook; mob: Mob | null; copy: Copy | null; own: Own<Foe> | null; parts: (Copy | null)[]; lamp: WorldLamp | null;
  x: number; y: number; z: number; turn: number; scale: number; seen: number; recoil: Recoil; act: MobAct;
  /** Depth underground 0…1 and when the layer changed. */
  under: number; layer: string; layerAt: number;
  /** Motion by cue signal: name, when it came, how many seconds. */
  cue: string; cueAt: number; cueFor: number; dead: number; last: Foe | null; killed: boolean; air: number;
};
export type Pack = ReturnType<typeof makeMobs>;
export function makeMobs(kit: Kit, bank: Bank, o: { kinds: Map<string, MobKind>; walk: (x: number, z: number, platform: number) => number; comfort: () => Comfort }) {
  const crowds = new Set<Crowd>(), take: Kit['copy'] = (name, kind) => note(bank.copy(name, kind)), note = (c: Copy): Copy => { crowds.add(c.crowd); return c; }, mine: Kit = { ...kit, copy: take };
  const { place } = kit, all = new Map<number, Body>(), lamps: WorldLamp[] = [], q1 = new THREE.Quaternion(), v1 = new THREE.Vector3(), m1 = new THREE.Matrix4(), at = { x: 0, y: 0, z: 0, turn: 0, flash: 0 };
  let tick = 0, late = 0, now = 0, lampsChanged = false;

  function open(a: Foe): Body {
    const look = need('mobs', a.def, place) ?? UNKNOWN, elite = a.rank === 'elite' && look.elite ? look.elite : look.model;
    const b: Body = { id: a.id, def: a.def, r: a.r, top: 0, look, mob: null, copy: null, own: null, parts: (look.parts ?? []).map(() => null), lamp: null, x: a.x, y: 0, z: a.z, turn: faceOf(a.face), scale: (look.scale ?? 1) * (a.rank === 'elite' ? SWELL : 1) * (a.data.shard ? 0.6 : 1), seen: 0, recoil: new Recoil(a.weight), act: { id: '', t: 0, touch: 1, total: 1 }, under: a.layer === 'under' ? 1 : 0, cue: '', cueAt: 0, cueFor: 0, layer: a.layer, layerAt: -9, dead: 0, last: null, killed: false, air: 0 };
    if (look.make) b.own = look.make(mine, a);
    else {
      const model = bank.get(elite, '@foe');
      b.copy = note(bank.copy(elite, 'mob', '@foe'));
      if (model.bones && look.kind) {
        let kind = o.kinds.get(a.def);
        if (!kind) o.kinds.set(a.def, (kind = look.kind(model.bones)));
        b.mob = new Mob(kind, a.id);
      }
      if (a.rank === 'elite') { const t = TINT[a.perks.find((p) => TINT[p.id])?.id ?? ''] ?? OTHER; b.copy.actor.tint.setRGB(t[0], t[1], t[2]); }
    }
    if (look.lamp) { const l = look.lamp; b.lamp = { at: [a.x, 1, a.z], color: l.color ?? '#7ae0e0', power: l.power ?? 5, range: l.range ?? 4, cold: l.cold ?? 1, warm: l.warm ?? 1, flicker: l.flicker }; lamps.push(b.lamp); lampsChanged = true; }
    all.set(a.id, b);
    return b;
  }
  function close(b: Body): void {
    b.copy?.free(); b.own?.free();
    for (const p of b.parts) p?.free();
    if (b.lamp) { lamps.splice(lamps.indexOf(b.lamp), 1); lampsChanged = true; }
    all.delete(b.id);
  }
  /** What to play. null: stands or walks. */
  function choose(b: Body, a: Foe, f: Frame): MobAct | null {
    const clips = b.mob!.kind.clips, act = b.act, loop = (id: string): MobAct => { act.id = id; act.t = f.clock; act.touch = b.mob!.kind.breath; act.total = 2 * act.touch; return act; }, once = (id: string, t: number, total: number): MobAct => { act.id = id; act.t = t; act.touch = total * 0.4; act.total = total; return act; };
    const q = a.action;
    if (q) {
      if (!clips[q.id]) warn(`${a.def} has no animation ${q.id}`);
      act.id = q.id; act.t = q.t; act.touch = q.windup; act.total = q.total;
      return act;
    }
    if (b.cue && clips[b.cue] && f.time - b.cueAt < b.cueFor) return clips[b.cue].loop ? loop(b.cue) : once(b.cue, f.time - b.cueAt, b.cueFor);
    if (clips.dig && a.layer === 'under' && f.time - b.layerAt < 0.6) return once('dig', f.time - b.layerAt, 0.6);
    if (clips.out && a.layer !== 'under' && b.under > 0.01) return once('out', f.time - b.layerAt, 0.5);
    if (clips.spawn && f.time - a.bornAt < SPAWN) return once('spawn', f.time - a.bornAt, SPAWN);
    for (const s of a.statuses) if ((s.id === 'stun' || s.id === 'frozen') && clips.stun) return loop('stun');
    if (a.layer === 'air' && clips.air) return loop('air');
    if (a.ai.state === 'sleep' && clips.sleep) return loop('sleep');
    return null;
  }
  const frozen = (a: Foe): boolean => { for (const s of a.statuses) if (s.id === 'frozen') return true; return false; };

  /** By the rules the body middle reaches the chasm edge. A wide one is drawn a bit farther from the edge so its feet stand on ground. */
  function inland(b: Body, a: Foe): void {
    const r = a.r * 1.1, hole = (dx: number, dz: number): number => Math.min(1, Math.max(0, -1.6 - o.walk(b.x + dx * r, b.z + dz * r, 0)) / 2);
    const x = hole(-1, 0) - hole(1, 0), z = hole(0, -1) - hole(0, 1);
    b.x += x * r * 0.7; b.z += z * r * 0.7;
  }

  function draw(b: Body, a: Foe, f: Frame, near: boolean, gone: number): void {
    const L = b.look, born = f.time - a.bornAt, rise = f.time > 1 && born < SPAWN && !b.mob?.kind.clips.spawn && a.layer !== 'air' ? Math.min(1, born / (SPAWN * 0.6)) : 1;
    const { recoil } = b;
    recoil.step(f.dt, f.real, o.comfort());
    if (recoil.landed) kit.fx.play('feel.land', b.x + recoil.x, b.z + recoil.z);
    if (a.layer !== b.layer) { b.layer = a.layer; b.layerAt = f.time; }
    const down = a.layer === 'under' && L.under !== 'show' ? 1 : 0;
    b.under += Math.sign(down - b.under) * Math.min(Math.abs(down - b.under), f.dt / DIG);
    b.air += ((a.layer === 'air' ? (L.air ?? 1.5) : 0) - b.air) * (1 - Math.exp(-9 * f.dt));
    if (gone < 0 && a.weight === 'heavy' && a.rank !== 'boss' && !a.platform && a.layer === 'ground') inland(b, a);
    const tall = L.tall ?? TALL[a.weight], floor = o.walk(b.x, b.z, a.platform), hidden = a.hidden && gone < 0;
    b.y = floor + (L.fly ?? 0) + b.air - b.under * tall * b.scale;
    const shown = near && !hidden && b.under < 0.999;
    b.top = shown && gone < 0 ? b.y + tall * b.scale : -Infinity;
    if (b.lamp) { const [x, y, z] = L.lamp!.at ?? HEAD; b.lamp.at[0] = b.x + x * Math.cos(b.turn) + z * Math.sin(b.turn); b.lamp.at[1] = b.y + y; b.lamp.at[2] = b.z + z * Math.cos(b.turn) - x * Math.sin(b.turn); b.lamp.cold = shown && gone < 0 ? (L.lamp!.cold ?? 1) : 0; b.lamp.warm = shown && gone < 0 ? (L.lamp!.warm ?? 1) : 0; }
    if (b.own) { at.x = b.x + recoil.x; at.y = b.y + recoil.y; at.z = b.z + recoil.z; at.turn = b.turn; at.flash = recoil.flash; b.own.update(a, at, f); return; }
    const c = b.copy!, act = c.actor;
    act.visible = shown;
    if (!shown) { for (const p of b.parts) if (p) p.actor.visible = false; return; }
    act.position.set(b.x + recoil.x, b.y + recoil.y, b.z + recoil.z);
    act.floor = floor;
    let sx = b.scale * (0.25 + 0.75 * rise);
    // in the last fractions of a second the body settles and is scattered by the death effect
    if (gone >= 0) { const left = (L.death ?? 0.7) - gone; if (left < 0.22) sx *= Math.max(0.01, left / 0.22); }
    act.scale = sx; act.flash = recoil.flash;
    act.turn.setFromAxisAngle(UP, b.turn);
    if (b.mob) {
      let go: MobAct | null;
      if (gone >= 0) { go = b.act; go.id = 'death'; go.t = gone; go.touch = 0.25; go.total = L.death ?? 0.7; } else go = choose(b, a, f);
      b.mob.update(b.x, b.z, b.turn, go, frozen(a) && gone < 0 ? 0 : f.dt * (a.ai.state === 'sleep' && !go ? 0.5 : 1));
      b.mob.write(c.bones, act.row);
    } else if (gone >= 0) act.turn.multiply(q1.setFromAxisAngle(ACROSS, -Math.min(1, gone * 4) * 1.4));
    else act.position.y += 0.05 * Math.abs(Math.sin(f.clock * 7 + b.id)) * (Math.abs(a.vx) + Math.abs(a.vz) > 0.3 ? 2 : 0.5);
    const parts = b.look.parts;
    if (parts) for (let i = 0; i < parts.length; i++) {
      const p = parts[i];
      if (gone >= 0 || (p.when && !p.when(a, f))) { b.parts[i]?.free(); b.parts[i] = null; continue; }
      const it = (b.parts[i] ??= take(p.model, 'prop')), bone = p.bone ? b.mob?.kind.skeleton.index[p.bone] : undefined;
      it.actor.visible = true; it.actor.scale = act.scale; it.actor.flash = p.move ? 0 : recoil.flash;
      if (p.move) { p.move(it.actor, a, b, kit.height); continue; }
      { const o = p.at ?? ORIGIN; v1.set(o[0], o[1], o[2]); } q1.copy(act.turn);
      if (bone !== undefined) {
        // bone world: 3×4 by rows, rest pose to current
        const w = b.mob!.world, r = bone * 12, rest = b.mob!.kind.skeleton.rest, x = v1.x, y = v1.y, z = v1.z, k = bone * 3;
        v1.set(w[r] * (x - rest[k]) + w[r + 1] * (y - rest[k + 1]) + w[r + 2] * (z - rest[k + 2]) + w[r + 3], w[r + 4] * (x - rest[k]) + w[r + 5] * (y - rest[k + 1]) + w[r + 6] * (z - rest[k + 2]) + w[r + 7], w[r + 8] * (x - rest[k]) + w[r + 9] * (y - rest[k + 1]) + w[r + 10] * (z - rest[k + 2]) + w[r + 11]);
        m1.set(w[r], w[r + 1], w[r + 2], 0, w[r + 4], w[r + 5], w[r + 6], 0, w[r + 8], w[r + 9], w[r + 10], 0, 0, 0, 0, 1);
        it.actor.turn.setFromRotationMatrix(m1).normalize().premultiply(q1);
      } else it.actor.turn.copy(q1);
      it.actor.position.copy(v1.multiplyScalar(act.scale).applyQuaternion(q1)).add(act.position);
    }
  }

  return {
    lamps,
    /** Crowds the foes are built from: the hero silhouette uses them to find who covered them. */
    crowds: crowds as ReadonlySet<Crowd>,
    get lampsChanged(): boolean { return lampsChanged; }, seen(): void { lampsChanged = false; },
    on(e: GameEvent): void {
      if (e.type === 'hit') { const b = all.get(e.target); if (!b || e.kind === 'status' || e.amount + e.absorbed <= 0) return; const k = b.recoil.hit(e.dirX, e.dirZ, e); if (k) { b.mob?.flinch(e.dirX, e.dirZ, b.turn, k); b.own?.flinch?.(e.dirX, e.dirZ, k); } }
      else if (e.type === 'cue' && e.actor) { const b = all.get(e.actor), name = e.id.slice(e.id.indexOf('.') + 1), time = e.value || CUE; if (!b) return; b.cue = name; b.cueAt = now; b.cueFor = time; b.own?.cue?.(name, time); }
      else if (e.type === 'kill') { const b = all.get(e.target); if (b) { b.killed = true; b.recoil.kill(); } }
    },
    frame(w: WorldView, f: Frame, k: number, near: (x: number, z: number) => boolean): void {
      tick++; now = f.time;
      if (bank.late !== late) { late = bank.late; for (const b of [...all.values()]) close(b); }
      for (const a of w.actors) {
        if (a.id === w.hero.id || a.dead) continue;
        let b = all.get(a.id);
        if (b && b.def !== a.def) { close(b); b = undefined; }
        b ??= open(a);
        const jump = Math.abs(a.x - a.px) + Math.abs(a.z - a.pz) > 2.5, turn = a.face - a.pface;
        b.x = jump ? a.x : a.px + (a.x - a.px) * k; b.z = jump ? a.z : a.pz + (a.z - a.pz) * k;
        b.turn = faceOf(a.pface + (turn - Math.PI * 2 * Math.round(turn / (Math.PI * 2))) * k);
        b.seen = tick; b.last = a;
        draw(b, a, f, near(b.x, b.z), -1);
      }
      for (const b of all.values()) {
        if (b.seen === tick) continue;
        // left the world: died or dispersed. Own snapshot: sim gives the object to the next foe
        if (!b.dead && b.last) b.last = { ...b.last, dead: true };
        b.dead += f.dt;
        const time = b.own ? (b.own.death ?? 0.5) : (b.look.death ?? 0.7);
        if (!b.last || b.dead > (b.killed ? time : 0.22) || !near(b.x, b.z)) { close(b); continue; }
        draw(b, b.last, f, true, b.killed ? b.dead : Math.max(b.dead, time - 0.22 + b.dead));
      }
    },
    /** Foe height and place in frame: health bars, numbers, outline. */
    place: (id: number): { readonly x: number; readonly y: number; readonly z: number } | undefined => all.get(id),
    /** Who is drawn between camera and this spot and may cover it: the bodies themselves, no copies. */
    before(x: number, y: number, z: number, out: Bulk[]): number {
      let n = 0;
      for (const b of all.values()) if (b.top > b.y && inFront(b, x, y, z)) out[n++] = b;
      return n;
    },
    count: (): number => all.size,
    dispose(): void { for (const b of [...all.values()]) close(b); },
  };
}
const UP = new THREE.Vector3(0, 1, 0), ACROSS = new THREE.Vector3(1, 0, 0), HEAD = [0, 1.2, 0.2] as const, ORIGIN = [0, 0, 0] as const;
const UNKNOWN: MobLook = { model: '@foe' };
