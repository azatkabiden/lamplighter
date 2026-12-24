// Тело деда: что он сейчас делает, кувырок, накладки фаз и корни под кулаком.
import * as THREE from 'three';
import { Mob, type MobAct, type MobKind } from '../../anim/clips.ts';
import { ease } from '../../anim/vec.ts';
import type { Bone } from '../../render/model.ts';
import type { Copy, Foe, Frame, Kit, MobLook, Own, Thing, ThingLook } from '../../stage/types.ts';
import { stumpKind } from './moves.ts';

const B = 'boss/stump/', DEATH = 5, CHANGE = 3.2, MOVE = 0.7, DASH = 1.1;
/** Лёжа катится вокруг своей середины: высота середины и радиус обода. */
const MIDDLE = 1.45, RIM = 1.5;
const UP = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3(1, 0, 0), Z = new THREE.Vector3(0, 0, 1);
const q1 = new THREE.Quaternion(), v1 = new THREE.Vector3(), m1 = new THREE.Matrix4();
const kinds = new WeakMap<readonly Bone[], MobKind>();
const kindOf = (kit: Kit): MobKind => { const { bones } = kit.model(B + 'stump'); let k = kinds.get(bones!); if (!k) kinds.set(bones!, (k = stumpKind(bones!))); return k; };

/** Накладка в осях деда едет за его макушкой и чуть больше её: кора тянется, а трещины не тонут. grow растит от спила. */
function wear(over: Copy, body: Copy, mob: Mob, grow = 1): void {
  const s = mob.kind.skeleton, bone = s.index.top, r = bone * 12, k = bone * 3, w = mob.world, a = over.actor;
  const size = 1.02 * Math.max(1, Math.hypot(w[r + 1], w[r + 5], w[r + 9])) * grow;
  m1.set(w[r], w[r + 1], w[r + 2], 0, w[r + 4], w[r + 5], w[r + 6], 0, w[r + 8], w[r + 9], w[r + 10], 0, 0, 0, 0, 1);
  q1.setFromRotationMatrix(m1).normalize();
  v1.set(-s.rest[k] * size, 1.25 * (1 - grow) - s.rest[k + 1] * size, -s.rest[k + 2] * size).applyQuaternion(q1);
  a.position.set(w[r + 3] + v1.x, w[r + 7] + v1.y, w[r + 11] + v1.z).applyQuaternion(body.actor.turn).add(body.actor.position);
  a.turn.copy(body.actor.turn).multiply(q1);
  a.scale = size; a.visible = body.actor.visible; a.flash = body.actor.flash;
}

/** Корень лезет из земли. out: 0 спрятан, 1 весь снаружи. */
export function stick(c: Copy, x: number, y: number, z: number, turn: number, out: number, size: number): void {
  const a = c.actor;
  a.visible = out > 0.02;
  if (!a.visible) return;
  a.scale = size; a.position.set(x, y - 1.3 * size * (1 - out), z); a.turn.setFromAxisAngle(UP, turn);
}

const FIST = 9;
function alive(kit: Kit, first: Foe, twin: boolean): Own<Foe> {
  const body = kit.copy(B + 'stump', 'mob'), mob = new Mob(kindOf(kit), first.id), act: MobAct = { id: '', t: 0, touch: 1, total: 1 };
  const layers = ['', 'cracks', 'fire'].map((n) => (n ? kit.copy(B + n, 'prop') : null)), spark = twin ? null : kit.copy(B + 'spark', 'prop'), roots = twin ? [] : Array.from({ length: FIST }, () => kit.copy(B + 'root', 'prop'));
  let gone = 0, tip = 0, side = 1, angle = 0, px = first.x, pz = first.z, step = 0, puff = 0, burn = 0, called = -9, callFor = 0, slammed = -9, sx = 0, sz = 0, mark = -1, burst = -1;
  const go = (id: string, t: number, touch: number, total: number): MobAct => { act.id = id; act.t = t; act.touch = touch; act.total = total; return act; };
  const round = (id: string, f: Frame): MobAct => go(id, f.clock, 3.4, 6.8);

  function choose(a: Foe, f: Frame): MobAct | null {
    const d = a.data, q = a.action, age = f.time - (twin ? a.bornAt : d.wakeAt ?? -99);
    if (gone) return go('death', gone, 1.6, DEATH);
    if (!twin && age < d.wake) return d.wake > 1 ? go('wake', age, 1.75, d.wake) : go('rouse', age, d.wake * 0.5, d.wake);
    if (f.time - (twin ? a.bornAt : d.movedAt ?? -99) < MOVE) return go('rouse', f.time - (twin ? a.bornAt : d.movedAt), MOVE * 0.5, MOVE);
    if (!twin && f.time - (d.changeAt ?? -99) < CHANGE) return go('change', f.time - d.changeAt, CHANGE * 0.5, CHANGE);
    if (q) return go(q.id, q.t, q.windup, q.total);
    for (const s of a.statuses) if (s.id === 'stun' || s.id === 'frozen') return go('stun', f.clock, 0.9, 1.8);
    if (d.bound > f.time) return round('bound', f);
    if (f.time - called < callFor) return go('call', f.time - called, callFor * 0.3, callFor);
    return null;
  }

  // среди тёмной травы его должно быть видно первым
  body.actor.tint.setScalar(1.35);
  return {
    death: twin ? 0.05 : DEATH,
    cue(name, time) { if (name === 'call') { called = mark; callFor = Math.max(1.2, time); } },
    flinch(dx, dz, force) { mob.flinch(dx, dz, Math.PI / 2 - first.face, force * 0.45); },
    update(a, at, f) {
      first = a; mark = f.time;
      const { data: d, action: q } = a, was = burst;
      if (a.dead) gone += f.dt;
      const now = choose(a, f), A = body.actor, phase = twin ? d.phase ?? 0 : (d.phase ?? 0) - (f.time - (d.changeAt ?? -99) < CHANGE * 0.48 ? 1 : 0);
      mob.update(at.x, at.z, at.turn, now, f.dt);
      mob.write(body.bones, A.row);
      A.visible = !(twin && gone) && !a.hidden; A.flash = at.flash ?? 0;

      // ── кувырок: валится набок и катится, как бревно
      const rolling = !gone && q?.id === 'stump.roll' && q.t > q.windup - 0.14 && q.t < q.windup + DASH && !q.data.stopped, way = Math.hypot(at.x - px, at.z - pz);
      px = at.x; pz = at.z;
      tip += ((rolling ? 1 : 0) - tip) * ease(rolling ? 13 : 9, f.dt);
      if (rolling) angle += Math.min(way, 2) / RIM; else { angle %= Math.PI * 2; angle += ((angle > Math.PI ? Math.PI * 2 : 0) - angle) * ease(9, f.dt); }
      // спилом к камере: дна не видно
      if (tip < 0.05) side = Math.sin(at.turn) >= 0 ? 1 : -1;
      A.turn.setFromAxisAngle(UP, at.turn);
      A.position.set(at.x, at.y, at.z);
      if (tip > 0.01) {
        A.turn.multiply(q1.setFromAxisAngle(X, angle)).multiply(q1.setFromAxisAngle(Z, side * tip * Math.PI * 0.5));
        v1.set(0, MIDDLE, 0).applyQuaternion(A.turn);
        A.position.y += MIDDLE + 0.12 * tip * Math.abs(Math.sin(angle * 2.5)); A.position.sub(v1);
      }

      // ── облик фазы
      layers.forEach((c, i) => { if (!c) return; const on = !gone && i === Math.min(2, phase); if (on) { wear(c, body, mob); c.actor.tint.setScalar(1 + 0.3 * Math.sin(f.clock * (i === 2 ? 9 : 4))); } c.actor.visible = on && A.visible; });
      if (spark) { const on = !gone && phase < 2 && f.time - (d.movedAt ?? -999) < 900; if (on) { wear(spark, body, mob); spark.actor.tint.setScalar(1.1 + 0.4 * Math.sin(f.clock * 7) * Math.sin(f.clock * 3.1)); } spark.actor.visible = on && A.visible; }

      // ── пыль из-под корней, искры из дупла
      if (rolling && q.t > q.windup && f.time - puff > 0.07) { puff = f.time; kit.fx.play('stump.trail', at.x, at.z, { face: a.face }); }
      if (mob.walk > 0.5 && !now && Math.floor(mob.phase * 2) !== step) { step = Math.floor(mob.phase * 2); kit.fx.play('stump.step', at.x, at.z); }
      if (phase >= 2 && !gone && f.time - burn > 0.13) { burn = f.time; kit.fx.play('stump.burn', at.x, at.z, { y: tip > 0.5 ? 1.4 : 2.9 }); }

      // ── вехи длинных сцен
      burst = now && (now.id === 'wake' || now.id === 'change' || now.id === 'rouse' || now.id === 'death') ? (now.t >= now.touch ? 2 : 1) : 0;
      if (burst === 1 && was !== 1 && now!.id !== 'change' && now!.id !== 'death') kit.fx.play('stump.rise', at.x, at.z);
      if (burst === 2 && was === 1) kit.fx.play(`stump.${now!.id === 'wake' ? 'roar' : now!.id === 'rouse' ? 'land' : now!.id === 'death' ? 'sit' : 'burst'}`, at.x, at.z, { face: a.face });

      // ── кулак ушёл в землю, а вышел под героем
      if (q?.id === 'stump.fist' && q.t >= q.windup && f.time - slammed > 1) { slammed = f.time; sx = q.x; sz = q.z; }
      const since = f.time - slammed;
      if (since < 1.2) roots.forEach((c, i) => {
        const w = i * 2.4, r = i ? 0.75 + 0.36 * i : 0, t = since - r * 0.02;
        stick(c, sx + Math.sin(w) * r, at.y, sz + Math.cos(w) * r, w + Math.PI, t < 0 ? 0 : t < 0.09 ? (t / 0.09) * 1.12 : t < 0.55 ? 1 + 0.12 * Math.exp(-(t - 0.09) * 12) : Math.max(0, 1 - (t - 0.55) / 0.3), i ? 1.35 - 0.07 * i : 2.1);
      }); else for (const c of roots) c.actor.visible = false;
    },
    free() { body.free(); spark?.free(); for (const c of [...layers, ...roots]) c?.free(); },
  };
}
const USES = ['cracks', 'fire', 'spark', 'root'].map((n) => B + n);
export const stump: MobLook = { model: B + 'stump', uses: USES, tall: 3.5, lamp: { at: [0, 1.6, 2.5], color: '#5fe9f2', power: 5, range: 6 }, make: (kit, a) => alive(kit, a, false) };
export const twin: MobLook = { ...stump, make: (kit, a) => alive(kit, a, true) };

/** Добрый дед: спит на месте боя, на темени берёзка. */
export const asleep: ThingLook = {
  uses: [B + 'stump', B + 'bloom'],
  lamp: { at: [0, 3.6, 0.6], color: '#ffc66e', power: 9, range: 7 },
  make(kit, t: Thing): Own<Thing> {
    const body = kit.copy(B + 'stump', 'mob'), top = kit.copy(B + 'bloom', 'prop'), mob = new Mob(kindOf(kit), t.id), act: MobAct = { id: 'kind', t: 0, touch: 3.4, total: 6.8 };
    // часы те же, что у гибели (f.dt): при другой скорости игры тело и сон сменятся ровно
    let snore = 0, age = NaN;
    return {
      update(it, at, f) {
        const a = body.actor;
        age = Number.isNaN(age) ? (f.time - it.since > 1 ? 9 : 0.05 - DEATH) : age + f.dt;
        a.visible = age > 0; top.actor.visible = false;
        if (age <= 0) return;
        // дыхание начинается с выдоха: ровно с той позы, на которой кончилась гибель
        act.t = 3.4 + age; mob.update(at.x, at.z, at.turn, act, f.dt); mob.write(body.bones, a.row);
        a.position.set(at.x, at.y, at.z); a.turn.setFromAxisAngle(UP, at.turn);
        a.tint.setScalar(1.35);
        const g = Math.min(1, age / 2.6);
        wear(top, body, mob, Math.max(0.01, 1 + 1.9 * (g - 1) ** 3 + 0.9 * (g - 1) ** 2));
        if (f.time - snore > 3.4) { snore = f.time; kit.fx.play('stump.snore', at.x + Math.sin(at.turn) * 1.5, at.z + Math.cos(at.turn) * 1.5); }
      },
      free() { body.free(); top.free(); },
    };
  },
};
