// Grip check per docs/GRIP.md in every motion frame. Angles come from finished bones, not the arm solution, so a broken wrist shows.
import { MAT, UNIT, type Model } from '../../src/view/render/model.ts';
import { CAPSULES, Hero, RIG, type HeroInput } from '../../src/view/hero/body.ts';
import { inside, type Angles } from '../../src/view/hero/arm.ts';
import { LAMP_BODY } from '../../src/view/hero/arms.ts';
import { guard, rigid, type Guard } from '../../src/view/hero/avoid.ts';
import { CHAIN, chained, Flail } from '../../src/view/hero/flail.ts';
import { SHOTS } from '../../src/view/hero/drive.ts';
import { take } from '../../src/view/hero/holds.ts';
import { HOOK } from '../../src/view/hero/lamp.ts';
import { SHAPES } from '../../src/view/hero/hands.ts';
import { ankle, type Foot } from '../../src/view/hero/feet.ts';
import { GRIP_R, REST } from '../../src/view/hero/rig.ts';
import { C } from '../../src/view/hero/track.ts';
import { heroTiming } from './timing.ts';
import { cloud, near, pose, type Cloud } from './skinned.ts';

type P3 = readonly number[] | Float64Array;
/** One task: which motions in a row and how the hero moves meanwhile. until: second the next one starts, before the end it's an interrupt. */
export type Step = { act: string | null; touch: number; total: number; until?: number; vx?: number; vz?: number; turn?: number; dash?: number; /** Gesture over the motion and the second of the step it starts; hurt: hit on the hero at step start, [x, z, strength]. */ over?: string; at?: number; hurt?: readonly [number, number, number]; /** At step start a shot or hit swapped the weapon: family and items. */ swap?: { family: string; things: Things } };
export type Scene = { name: string; steps: Step[]; /** Frames per second. */ fps?: number };
export type Problem = { scene: string; act: string; time: number; what: string; size: number };
export type Report = { frames: number; problems: Problem[]; /** Worst numbers across all frames and where. */ worst: Record<string, number>; where: Record<string, string> };
/** weapon empty for the bow: it is wholly in the left hand, offhand. */
export type Things = { weapon: Model | null; offhand?: Model | null; lantern: Model; body: Model; head: Model; /** Gesture item: flask. */ item?: Model | null };

/** Tolerances, m. Capsules are thinner than clothes, so touching folds doesn't count as penetration. */
export const ALLOW = {
  body: 0.012, ground: 0.012, cloth: 0.05, slide: 0.004, floor: 0.03,
  /** Palm from grip axis. */ palm: 0.003, /** Fist in head and chest. */ fist: 0.012, /** Cloak over cape, cape edge over scarf. */ layer: 0.004, /** Body outside cloak or cape. */ kick: 0.01,
  /** Finger gap and penetration, mm. */ gap: [-2, 3],
  /** Gaze: up and down from horizon, degrees, standing. */ look: [30, 60],
  /** Elbow and hand jerk: how far the place differs from the continuation of past motion, m per 1/60 s. In roll and fall arms meet the ground, own limit there. */ jerk: 0.13, tumble: 0.5,
  /** Bail middle from palm or hook: the lantern has no third place. */ hold: 0.003,
  /** Jerk in world axes, without distance traveled: hips, chest and head, items. */ shake: 0.08, swing: 0.16,
  /** Tilt of a lantern hanging on the hook from plumb, degrees: after a second of rest (swing died) and on average over the scene. */ still: 4, sway: 12,
} as const;
const NAMES = CAPSULES.map((c) => RIG.bones[c.a].name), DEG = 180 / Math.PI;
const FIST_R = 0.1;
/** Censer bowl, m. */
const BOWL_R = 0.15;
const sub = (a: P3, b: P3): number[] => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a: P3, b: P3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = (a: P3): number[] => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, along = (a: P3, b: P3, k: number): number[] => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const segment = (x: number, y: number, z: number, a: P3, b: P3): number => { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], q = ((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / (dx * dx + dy * dy + dz * dz || 1), t = q < 0 ? 0 : q > 1 ? 1 : q, ex = x - a[0] - dx * t, ey = y - a[1] - dy * t, ez = z - a[2] - dz * t; return Math.sqrt(ex * ex + ey * ey + ez * ez); };
const points = (m: Model, every: number): Float32Array => { const p: number[] = []; for (const g of Object.values(rigid(m))) for (let i = 0; i < g.position.length; i += 4 * every) p.push(g.position[i] * UNIT, g.position[i + 1] * UNIT, g.position[i + 2] * UNIT); return Float32Array.from(p); };
const mirror = (p: P3, s: number): number[] => [p[0] * s, p[1], p[2]];

/** Hand by frame bones, in hero axes. */
export type Hand = { angles: Angles; palm: number[]; x: number[]; y: number[]; z: number[]; elbow: number[]; wrist: number[]; stretch: number };
export function handOf(h: Hero, n: 'L' | 'R'): Hand {
  const s = n === 'L' ? 1 : -1, w = h.world, I = RIG.index, pos = (b: string): number[] => { const t = I[`${b}.${n}`] * 12; return [w[t + 3], w[t + 7], w[t + 11]]; }, t = I[`hand.${n}`] * 12;
  const dir = (v: P3): number[] => [0, 4, 8].map((r) => w[t + r] * v[0] + w[t + r + 1] * v[1] + w[t + r + 2] * v[2]);
  const S = pos('arm'), E = pos('fore'), W = pos('hand'), f = unit(sub(W, E)), u = unit(sub(S, E)), x = dir(mirror(REST.X, s)), y = dir(mirror(REST.Y, s)), z = dir(mirror(REST.Z, s)), fy = dot(f, y), nn = sub(u, along([0, 0, 0], f, dot(u, f))), tt = sub(y, along([0, 0, 0], f, fy)), ac = (c: number): number => Math.acos(Math.max(-1, Math.min(1, c))) * DEG;
  return { palm: along(W, dir(sub(mirror(REST.grip, s), mirror(REST.wrist, s))), 1), x, y, z, elbow: E, wrist: W, stretch: Math.hypot(...sub(W, S)) / 0.53, angles: { grip: ac(fy), flex: Math.atan2(dot(f, z), dot(f, x)) * DEG, side: Math.asin(Math.max(-1, Math.min(1, fy))) * DEG, twist: ac(dot(unit(nn), unit(tt))), elbow: ac(dot(u, f)) } };
}
/** Point in chest axes: arm jerk mustn't mix with body rotation. */
const inChest = (h: Hero, p: P3): number[] => { const t = RIG.index.chest * 12, w = h.world, d = [p[0] - w[t + 3], p[1] - w[t + 7], p[2] - w[t + 11]]; return [0, 1, 2].map((k) => w[t + k] * d[0] + w[t + 4 + k] * d[1] + w[t + 8 + k] * d[2]); };
const axisY = (q: P3): number[] => [2 * (q[0] * q[1] - q[3] * q[2]), 1 - 2 * (q[0] ** 2 + q[2] ** 2), 2 * (q[1] * q[2] + q[3] * q[0])], axisX = (q: P3): number[] => [1 - 2 * (q[1] ** 2 + q[2] ** 2), 2 * (q[0] * q[1] + q[3] * q[2]), 2 * (q[0] * q[2] - q[3] * q[1])];

/** Cloth sheets of the worn model. Cape: cloth around shoulders on both arms. Cloak: cloth on cloak bones. Other cloth (rolls, wraps, surcoat) doesn't count as layers. */
type Layers = { of: (x: number, y: number, z: number) => 'cape' | 'cloak' | null; /** Height of the cape's lower edge in this direction. */ hem: (x: number, z: number) => number };
const worn = new WeakMap<Model, Layers>(), SIDES = 48, side = (x: number, z: number): number => ((Math.round((Math.atan2(x, z) / Math.PI / 2) * SIDES) % SIDES) + SIDES) % SIDES;
const spot = (x: number, y: number, z: number): string => `${Math.round(x / UNIT)},${Math.round(y / UNIT)},${Math.round(z / UNIT)}`;
function layersOf(body: Model): Layers {
  const had = worn.get(body); if (had) return had;
  const kind = new Map<string, 'cape' | 'cloak'>(), low = new Float64Array(SIDES).fill(9);
  for (const g of Object.values(body.lods[0])) {
    const n = g.position.length / 4, up = Int32Array.from({ length: n }, (_, i) => i), seen = new Map<string, number>(), root = (i: number): number => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, sewn = (i: number): boolean => g.bake[i * 4 + 3] === MAT.cloth || g.bake[i * 4 + 3] === MAT.tunic;
    const key = (i: number): string => `${g.position[i * 4]},${g.position[i * 4 + 1]},${g.position[i * 4 + 2]}`;
    for (let i = 0; i < n; i++) if (sewn(i)) { const k = `${g.bake[i * 4 + 3]}|${key(i)}`, j = seen.get(k); if (j === undefined) seen.set(k, i); else up[root(i)] = root(j); }
    for (let t = 0; t < g.index.length; t += 3) for (const e of [1, 2]) up[root(g.index[t + e])] = root(g.index[t]);
    const sheets = new Map<number, number[]>();
    for (let i = 0; i < n; i++) if (sewn(i)) { const r = root(i), l = sheets.get(r); if (l) l.push(i); else sheets.set(r, [i]); }
    for (const list of sheets.values()) {
      const bones = new Set<string>(); let top = -9, wide = 0, back = 0, deep = 9;
      for (const i of list) { const s = g.skin!, y = g.position[i * 4 + 1] * UNIT; for (let e = 0; e < 2; e++) if (e ? s[i * 4 + 2] < 255 : s[i * 4 + 2] > 0) bones.add(RIG.bones[s[i * 4 + e]].name); top = Math.max(top, y); deep = Math.min(deep, y); wide = Math.max(wide, Math.abs(g.position[i * 4] * UNIT)); back = Math.min(back, g.position[i * 4 + 2] * UNIT); }
      const what = bones.has('cloak4') || bones.has('cloak3') ? 'cloak' : bones.has('arm.L') && bones.has('arm.R') && bones.has('chest') && !bones.has('spine') && top > 1.1 && deep > 0.6 && wide > 0.25 && back < -0.15 ? 'cape' : null;
      if (what) for (const i of list) { kind.set(key(i), what); if (what === 'cape') for (let e = -1; e < 2; e++) { const k = (side(g.position[i * 4], g.position[i * 4 + 2]) + e + SIDES) % SIDES; low[k] = Math.min(low[k], g.position[i * 4 + 1] * UNIT); } }
    }
  }
  const made: Layers = { of: (x, y, z) => kind.get(spot(x, y, z)) ?? null, hem: (x, z) => low[side(x, z)] };
  worn.set(body, made); return made;
}
/** Cloak free edge, bottom and sides: leg and bag legitimately emerge from under it, no hole there. */
const cloakEdge = (x: number, y: number, z: number): boolean => y < 0.25 || Math.atan2(Math.abs(x), z + 0.03) < 2.02 + 0.28 * (1 - Math.min(1, Math.max(0, (0.936 - y) / 0.322))) + 0.12;
/** Cape edge: hem at bottom, slit in front and collar under the scarf. */
const capeEdge = (hem: Layers['hem']) => (x: number, y: number, z: number): boolean => y > 1.15 || y < hem(x, z) + 0.06 || (z > 0 && Math.abs(x) < 0.16);
/** Only points under the cape at rest: pauldrons and wings legitimately lie over it. */
function under(c: Cloud, cape: Cloud): Cloud {
  const by = near(c, cape, 1, 0.12), ok = [...Array(c.count).keys()].filter((i) => { const j = by[i] * 3; return j < 0 || (c.p[i * 3] - cape.p[j]) * cape.pn[j] + (c.p[i * 3 + 1] - cape.p[j + 1]) * cape.pn[j + 1] + (c.p[i * 3 + 2] - cape.p[j + 2]) * cape.pn[j + 2] < 0; }), take = <T extends Float32Array | Uint8Array>(a: T, n: number): T => a.constructor === Uint8Array ? (Uint8Array.from(ok.flatMap((i) => [...a.subarray(i * n, i * n + n)])) as T) : (Float32Array.from(ok.flatMap((i) => [...a.subarray(i * n, i * n + n)])) as T);
  return { count: ok.length, p: take(c.p, 3), pn: take(c.pn, 3), bones: take(c.bones, 2), w: take(c.w, 1), at: new Float32Array(ok.length * 3), n: new Float32Array(ok.length * 3) };
}
const kept = new WeakMap<Things, ReturnType<typeof prepare>>();
function prepare(t: Things): { weapon: Float32Array; lantern: Float32Array; hang: [Cloud, string][]; cape: Cloud; top: Cloud; over: Int32Array; tail: Cloud; legs: Cloud; arms: Cloud; sheet: Cloud; sleeve: Cloud; onSleeve: Int32Array; hem: Cloud; edgeOf: (x: number, y: number, z: number) => boolean; solid: Cloud[]; fingers: Record<string, Cloud>; guards: [Guard | null, Guard]; offhand: Float32Array | null; offGuard: Guard | null; item: Float32Array | null; itemGuard: Guard | null } {
  const out = (v: { x: number; z: number; nx: number; nz: number }): boolean => v.x * v.nx + (v.z + 0.01) * v.nz > 0;
  const { of, hem } = layersOf(t.body), edgeOf = capeEdge(hem), isLayer = (v: { x: number; y: number; z: number; mat: number }, n: 'cape' | 'cloak'): boolean => (v.mat === MAT.cloth || v.mat === MAT.tunic) && of(v.x, v.y, v.z) === n, isCape = (v: { x: number; y: number; z: number; mat: number }): boolean => isLayer(v, 'cape');
  const cape = cloud(t.body, (v) => isCape(v) && out(v)), top = under(cloud(t.body, (v) => v.y > 0.8 && isLayer(v, 'cloak') && out(v)), cape);
  // legs, boots and bag against the outer side of the cloak; edge doesn't count
  const legs = cloud(t.body, (v) => v.mat !== MAT.cloth && /^(thigh|shin|foot|bag)/.test(v.w >= 0.5 ? v.a : v.b), 4), sheet = cloud(t.body, (v) => v.y < 0.86 && isLayer(v, 'cloak') && out(v));
  // sleeves and coat under the cape
  const arms = under(cloud(t.body, (v) => v.mat === MAT.tunic && !of(v.x, v.y, v.z) && v.y > 0.8 && /^(spine|chest|clav|arm)/.test(v.w >= 0.5 ? v.a : v.b), 2), cape);
  // sleeve at shoulder: wholly under the cape at rest
  const sleeve = under(cloud(t.body, (v) => v.mat === MAT.tunic && !of(v.x, v.y, v.z) && /^(clav|arm)/.test(v.a) && /^(clav|arm)/.test(v.b) && v.y > 0.97 && v.ny > 0.2 && Math.abs(v.x) > 0.12), cape);
  const fingers: Record<string, Cloud> = {};
  for (const n of ['L', 'R']) for (const f of ['fingers', 'tips', 'thumb', 'hand']) fingers[`${f}.${n}`] = cloud(t.body, (v) => (v.w >= 0.5 ? v.a : v.b) === `${f}.${n}`);
  return {
    weapon: t.weapon ? points(t.weapon, 5) : new Float32Array(0), lantern: points(t.lantern, 5), guards: [t.weapon && guard(t.weapon), guard(t.lantern)], offhand: t.offhand ? points(t.offhand, 5) : null, offGuard: t.offhand ? guard(t.offhand) : null, item: t.item ? points(t.item, 2) : null, itemGuard: t.item ? guard(t.item) : null, cape, top, legs, arms, sheet, over: near(top, cape, 4, 0.12), sleeve, onSleeve: near(sleeve, cape, 4, 0.12), fingers, edgeOf,
    hang: [[cloud(t.body, (v) => isCape(v) && !edgeOf(v.x, v.y, v.z), 3), 'cape'], [cloud(t.body, (v) => isLayer(v, 'cloak') && v.y <= 0.8, 3), ''], [cloud(t.head, (v) => /^scarf/.test(v.w > 0.5 ? v.a : v.b), 3), 'scarf']],
    tail: cloud(t.head, (v) => /^scarf/.test(v.a) || /^scarf/.test(v.b)), hem: cloud(t.body, (v) => isCape(v) && v.z > 0.1 && Math.abs(v.x) < 0.36),
    solid: [cloud(t.body, (v) => v.mat !== MAT.cloth, 9), cloud(t.head, () => true, 9)],
  };
}
export function checkGrip(things: Things, scenes: readonly Scene[], setup: (h: Hero) => void = () => {}, /** Without cloth three times faster: for tuning, not for delivery. */ cloth = true): Report {
  const known = (t: Things): ReturnType<typeof prepare> => { if (!kept.has(t)) kept.set(t, prepare(t)); return kept.get(t)!; }, first = things;
  let { weapon, offhand, offGuard, guards } = known(things);
  const { lantern, hang, cape, top, over: above, sleeve, onSleeve, legs, arms, sheet, tail, hem: capeHem, edgeOf, solid, fingers, item, itemGuard } = known(things), problems: Problem[] = [], worst: Record<string, number> = {}, where: Record<string, string> = {};
  let frames = 0;
  for (const sc of scenes) {
    const h = new Hero(), input: HeroInput = { x: 0, z: 0, face: 0, vx: 0, vz: 0, act: null }, dt = 1 / (sc.fps ?? 60), A = new Float64Array(3);
    things = first; ({ weapon, offhand, offGuard, guards } = known(things));
    [h.weaponGuard, h.lanternGuard] = guards; h.offhandGuard = offGuard; h.itemGuard = itemGuard;
    setup(h);
    let toss = false, flail = things.weapon && chained(things.weapon) ? new Flail() : null; let bowlWas: number[] | null = null;
    for (let i = 0; i < 40; i++) { h.update(input, 1 / 60); flail?.update(h, input, 1 / 60); }
    let was = h.hung, spun = 0, met = 0, calm = 0, tilts = 0, hangs = 0; const last = { L: [0, 0, 0], R: [0, 0, 0], on: { L: false, R: false } }, trail: Record<string, number[][]> = {};
    let over: { id: string; from: number; touch: number; total: number } | null = null, clock = 0;
    for (const st of sc.steps) for (let t = dt, dressed = false; t <= (st.until ?? st.total) + 1e-6; t += dt) {
      clock += dt;
      if (st.swap && !dressed) {
        dressed = true; things = st.swap.things; ({ weapon, offhand, offGuard, guards } = known(things)); [h.weaponGuard] = guards; h.offhandGuard = offGuard; take(h, st.swap.family); h.rush = true; h.whole = st.swap.family === 'disc'; toss = !!st.act?.endsWith('.shoot');
        flail = things.weapon && chained(things.weapon) ? new Flail() : null; bowlWas = null; delete trail['world weapon'];
      }
      // gesture lives on its own clock: motion under it may end and change
      if (st.over && t >= (st.at ?? 0) && t < (st.at ?? 0) + dt - 1e-9) over = { id: st.over, from: clock - dt, ...heroTiming(st.over) };
      if (over && clock - over.from > over.total) over = null;
      input.over = over && { id: over.id, t: clock - over.from, touch: over.touch, total: over.total };
      if (st.hurt && t === dt) h.hurt(...st.hurt);
      input.vx = st.vx ?? 0; input.vz = st.vz ?? 0; input.face += (st.turn ?? 0) * dt; input.x += input.vx * dt; input.z += input.vz * dt; input.dash = st.dash;
      input.act = st.act ? { id: st.act, t, touch: st.touch, total: st.total } : null;
      { const ready = SHOTS[things.weapon ? st.act?.split('.')[0] ?? '' : '']?.ready; h.loaded = !(toss && ready && t <= ready); }
      h.update(input, dt); flail?.update(h, input, dt); frames++;
      const s = h.state, act = over ? `${st.act ?? 'idle'} + ${over.id}` : st.act ?? 'idle', at = (): string => `${sc.name}: ${act} ${t.toFixed(3)}`, say = (what: string, size: number): void => { problems.push({ scene: sc.name, act, time: +t.toFixed(3), what, size }); }, note = (k: string, v: number): void => { if (!(v <= (worst[k] ?? -Infinity))) { worst[k] = v; where[k] = at(); } };
      const hit = s[C.hit] > 0.02, second = h.arms.both(), hung = h.hung, free = s[C.free], cap = h.body, [rx, ry, rz, sin, cos] = h.root;
      const local = (p: P3): number[] => { const x = p[0] - rx, z = p[2] - rz; return [x * cos - z * sin, p[1] - ry, x * sin + z * cos]; }, way = (p: P3): number[] => [p[0] * cos - p[2] * sin, p[1], p[0] * sin + p[2] * cos];
      if (!h.world.every(Number.isFinite)) { say('pose not a number', 1); continue; }
      // ───── arms: limits, palm on item, fist past head and chest, no jerks
      const right = handOf(h, 'R'), left = handOf(h, 'L'), onShaft = second > 0.98, onBail = !hung, rolling = free > 0.05 || s[C.roll] !== 0, W = local(h.weapon.at), dirW = way(axisY(h.weapon.turn)), L = local(h.lantern.at);
      const hand = (a: Hand, n: string, wide: boolean): void => {
        const g = a.angles;
        note(`${n}: bend`, Math.abs(g.flex)); note(`${n}: toward pinky`, g.side); note(`${n}: toward thumb`, -g.side); note(`${n}: turn`, g.twist); note(`${n}: grip off 90`, Math.abs(g.grip - 90)); note(`${n}: overhang`, a.stretch);
        if (!inside(g, wide, -0.1) || a.stretch > 1.001) say(`${n} arm: grip ${g.grip.toFixed(0)}, bend ${g.flex.toFixed(0)}, sideways ${g.side.toFixed(0)}, turn ${g.twist.toFixed(0)}, elbow ${g.elbow.toFixed(0)}, overhang ${a.stretch.toFixed(2)}`, 1);
        let deep = 0, on = ''; for (let k = 0; k < 4; k++) { const d = CAPSULES[k].r + FIST_R - segment(a.palm[0], a.palm[1], a.palm[2], cap.at[k], cap.to[k]); if (d > deep) { deep = d; on = NAMES[k]; } }
        for (const p of [a.elbow, a.wrist]) { const d = CAPSULES[3].r + 0.06 - segment(p[0], p[1], p[2], cap.at[3], cap.to[3]); if (d > deep) { deep = d; on = 'head, forearm'; } }
        note(`${n}: in the body, mm`, deep * 1000); if (deep > ALLOW.fist) say(`${n} arm in ${on} by ${(deep * 1000).toFixed(0)} mm`, deep);
        const T = (trail[n] ??= []); T.push([...inChest(h, a.elbow), ...inChest(h, a.palm)]); if (T.length > 3) T.shift();
        if (T.length === 3) for (const [o, what] of [[0, 'elbow'], [3, 'hand']] as const) { const j = Math.hypot(...[0, 1, 2].map((k) => T[2][o + k] - 2 * T[1][o + k] + T[0][o + k])) / Math.max(1, dt * 60) ** 2; note(`${n}: jerk, ${what}, mm`, j * 1000); if (j > (rolling ? ALLOW.tumble : ALLOW.jerk)) say(`${n} arm: jerk, ${what} ${(j * 1000).toFixed(0)} mm`, j); }
      };
      hand(right, 'right', hit); hand(left, 'left', hit && second > 0.5);
      const palm = (a: Hand, n: string, at: P3, axis: P3, thin: number, what: string): void => {
        const d = sub(along(a.palm, a.z, -thin), at), off = Math.hypot(d[0], d[1], d[2]), skew = Math.acos(Math.min(1, Math.abs(dot(axis, a.y)))) * DEG;
        note(`${n}: palm from ${what}, mm`, off * 1000); note(`${n}: skew by ${what}, °`, skew);
        if (off > ALLOW.palm || skew > 2) say(`${n} palm is not on ${what}: ${(off * 1000).toFixed(0)} mm, ${skew.toFixed(0)}°`, off);
      };
      if (things.weapon) palm(right, 'right', W, dirW, h.rightShape.thin, 'the hilt');
      if (offhand && h.armed) palm(left, 'left', local(h.offhand.at), way(axisY(h.offhand.turn)), h.leftShape.thin, 'own weapon');
      if (item && h.holding) palm(left, 'left', local(h.offhand.at), way(axisY(h.offhand.turn)), 0, 'gesture items');
      if (h.holding && (h.armed || !hung)) say('two items in the left hand at once', 1);
      // ───── lantern: in palm or on hook, every frame without exception
      const hips = RIG.index.hips * 12, hookAt = [0, 4, 8].map((c) => [0, 1, 2].reduce((a, k) => a + h.world[hips + c + k] * (HOOK[k] - RIG.rest[RIG.index.hips * 3 + k]), h.world[hips + c + 3])), fist = along(left.palm, left.z, -SHAPES.bail.thin), apart = Math.hypot(...sub(L, hung ? hookAt : fist));
      const flies = h.arms.lamp.fly[0] > 0; if (!flies) note('lantern from palm or hook, mm', apart * 1000); if (apart > ALLOW.hold && !flies) say(`lantern on its own: ${hung ? 'from the hook' : 'from the palm'} ${(apart * 1000).toFixed(0)} mm`, apart);
      // on the hook it hangs: swung and settled, not jammed at a slant. In roll and lying there's no plumb
      calm = !st.act && !over && !st.hurt && !st.turn && Math.hypot(input.vx, input.vz) === 0 ? calm + dt : 0;
      if (hung && !rolling) { const tilt = Math.acos(Math.min(1, axisY(h.lantern.turn)[1])) * DEG; tilts += tilt; hangs++; note('lantern tilt on the hook, °', tilt); if (calm > 1) { note('lantern tilt on the hook at rest, °', tilt); if (tilt > ALLOW.still) say(`lantern on the hook is askew: at rest ${tilt.toFixed(0)}°`, tilt); } }
      if (Math.hypot(...sub(local(h.rack.at), hookAt)) > ALLOW.hold) say('the hook is not on the belt', 1);
      // owner changes between frames, and the palm already goes on: place is checked against the previous frame
      const d0 = met; met = Math.hypot(...sub(fist, hookAt));
      if (hung !== was) { const d = Math.min(d0, met); was = hung; if (!flies) note('palm from the hook when the lantern changes hands, mm', d * 1000); if (d > 0.006 && !flies) say(`the lantern changed hands ${(d * 1000).toFixed(0)} mm from the hook`, d); }
      // ───── jerks in world axes: a torso jerk isn't visible in chest axes
      // a hit sped up 1.5× also jerks squared times stronger
      const fast = st.act ? Math.max(1, heroTiming(st.act).total / st.total) : 1;
      // a gaze darting from place legitimately jerks what's at arm's length too
      const jolt = (0.7 * Math.abs((st.turn ?? 0) - spun) * dt) / Math.max(1, dt * 60) ** 2; spun = st.turn ?? 0;
      { const b = (n: string): number[] => { const t = RIG.index[n] * 12, x = h.world[t + 3], z = h.world[t + 11]; return [x * cos + z * sin, h.world[t + 7], z * cos - x * sin]; }, off = (p: P3): number[] => [p[0] - rx, p[1] - ry, p[2] - rz], H = RIG.index.head * 12, up = [0, 4, 8].map((c) => h.world[H + c + 3] + 0.29 * h.world[H + c + 1]), face = [up[0] * cos + up[2] * sin, up[1], up[2] * cos - up[0] * sin];
        for (const [n, p, top] of [['pelvis', b('hips'), ALLOW.shake], ['head', face, ALLOW.shake], ['left shoulder', b('arm.L'), ALLOW.shake], ['lantern', off(h.lantern.at), ALLOW.swing], ['weapon', off(offhand && !weapon.length ? h.offhand.at : h.weapon.at), ALLOW.swing]] as const) {
          const T = (trail['world ' + n] ??= []); T.push(p); if (T.length > 3) T.shift(); if (T.length < 3) continue;
          const j = Math.hypot(...[0, 1, 2].map((k) => T[2][k] - 2 * T[1][k] + T[0][k])) / Math.max(1, dt * 60) ** 2, lim = rolling ? ALLOW.tumble : top * fast ** 2 + (top === ALLOW.swing ? jolt : 0);
          note(`${n}: jerk in the world, mm`, j * 1000); if (j > lim) say(`${n}: jerk in the world ${(j * 1000).toFixed(0)} mm`, j);
        } }
      if (onShaft) palm(left, 'left', along(W, dirW, h.hold), dirW, 0, 'the hilt');
      if (onBail && !flies) palm(left, 'left', L, way(axisX(h.lantern.turn)), SHAPES.bail.thin, 'the lantern handle');
      // ───── fingers in frame: lie on the grip
      const touch = (n: 'L' | 'R', a: Hand, thin: number): void => {
        const c = along(a.palm, a.z, -thin), r = GRIP_R - thin;
        for (const f of ['fingers', 'tips', 'thumb', 'hand']) {
          const q = fingers[`${f}.${n}`]; pose(q, h.world); let gap = 9;
          for (let i = 0; i < q.count * 3; i += 3) { const x = q.at[i] - c[0], y = q.at[i + 1] - c[1], z = q.at[i + 2] - c[2], e = x * a.y[0] + y * a.y[1] + z * a.y[2]; if (e > 0.15 || e < -0.15) continue; const d = x * x + y * y + z * z - e * e; if (d < gap) gap = d; }
          const mm = (Math.sqrt(gap) - r) * 1000; note(`${f}.${n}: gap, mm`, mm); note(`${f}.${n}: sink, mm`, -mm);
          if (mm < ALLOW.gap[0] || mm > ALLOW.gap[1]) say(`${f}.${n} from the hilt ${mm.toFixed(1)} mm`, Math.abs(mm) / 1000);
        }
      };
      if (things.weapon) touch('R', right, h.rightShape.thin); if (offhand && h.armed) touch('L', left, h.leftShape.thin); if (item && h.holding) touch('L', left, 0); if (onShaft) touch('L', left, 0); if (onBail) touch('L', left, SHAPES.bail.thin);
      // ───── head: standing looks forward, not at the sky
      { const b = RIG.index.head * 12, w = h.world, up = Math.asin(Math.max(-1, Math.min(1, w[b + 6]))) * DEG; if (free < 0.02) { note('look up, °', up); note('look down, °', -up); if (up > ALLOW.look[0] || -up > ALLOW.look[1]) say(`look ${up.toFixed(0)}° from the horizon`, 1); } }
      // ───── items
      const thing = (name: string, pts: Float32Array, at: P3, q: P3, own: string): void => {
        let deep = 0, on = '', low = 9;
        if (!pts.length) return;
        const [x, y, z, w] = q;
        for (let i = 0; i < pts.length; i += 3) {
          const X = pts[i], Y = pts[i + 1], Z = pts[i + 2], a = 2 * (y * Z - z * Y), b = 2 * (z * X - x * Z), c = 2 * (x * Y - y * X), wx = at[0] + X + w * a + y * c - z * b - rx, wy = at[1] + Y + w * b + z * a - x * c - ry, wz = at[2] + Z + w * c + x * b - y * a - rz, mx = wx * cos - wz * sin, mz = wx * sin + wz * cos, far = X * X + Y * Y + Z * Z > 0.17 ** 2;
          if (wy < low) low = wy;
          for (let k = 0; k < CAPSULES.length; k++) { const n = NAMES[k]; if (!far && (n === `fore.${own}` || (onShaft && n === 'fore.L'))) continue; if (onShaft && n === 'fore.L' && Math.abs(Y - h.second) < 0.17) continue; const d = CAPSULES[k].r - segment(mx, wy, mz, cap.at[k], cap.to[k]); if (d > deep) { deep = d; on = n; } }
        }
        note(`${name} in the body, mm`, deep * 1000); note(`${name} in the ground, mm`, -low * 1000);
        if (deep > ALLOW.body) say(`${name} through ${on} by ${(deep * 1000).toFixed(0)} mm`, deep);
        if (-low > ALLOW.ground) say(`${name} in the ground by ${(-low * 1000).toFixed(0)} mm`, -low);
      };
      // ───── censer chain: links and bowl clear of body, fist, lantern and ground, links of one length
      if (flail) {
        const o = flail.nodes.map(local), n = o.length - 1, d0 = axisY(h.lantern.turn), la = local(along(h.lantern.at, d0, -LAMP_BODY[0])), lb = local(along(h.lantern.at, d0, -LAMP_BODY[1]));
        for (let k = 0; k <= n; k++) for (const [e, r] of k === n ? [[0, BOWL_R]] : [[0, 0.012], [0.5, 0.012]]) {
          const p = k === n ? o[n] : along(o[k], sub(o[k + 1], o[k]), e), what = k === n ? 'bowl' : 'chain'; let deep = 0, on = '';
          for (let c = 0; c < CAPSULES.length; c++) { const d = CAPSULES[c].r + r - segment(p[0], p[1], p[2], cap.at[c], cap.to[c]); if (d > deep) { deep = d; on = NAMES[c]; } }
          { const d = FIST_R - 0.015 + r - Math.hypot(...sub(p, right.palm)); if (d > deep) { deep = d; on = 'fist'; } } { const d = LAMP_BODY[2] + r - segment(p[0], p[1], p[2], la, lb); if (d > deep) { deep = d; on = 'lantern'; } }
          note(`${what} in the body, mm`, deep * 1000); note(`${what} in the ground, mm`, (r - p[1]) * 1000);
          if (deep > ALLOW.body) say(`${what} through ${on} by ${(deep * 1000).toFixed(0)} mm`, deep);
          if (r - p[1] > ALLOW.ground) say(`${what} in the ground by ${((r - p[1]) * 1000).toFixed(0)} mm`, r - p[1]);
        }
        for (let k = 0; k < CHAIN.links; k++) { const l = Math.abs(Math.hypot(...sub(o[k + 1], o[k])) - CHAIN.step); if (l > 1e-3) say(`link stretched by ${(l * 1000).toFixed(0)} mm`, l); }
        if (bowlWas) { const v = Math.hypot(...sub(o[n], bowlWas)) / dt; note('bowl, m/s', v); if (v > 40) say(`the bowl jumped: ${v.toFixed(0)} m/s`, v); } bowlWas = o[n];
      }
      if (!h.whole || h.loaded) thing('weapon', weapon, h.weapon.at, h.weapon.turn, 'R');
      if (offhand && h.armed) thing('item in the left hand', offhand, h.offhand.at, h.offhand.turn, 'L');
      if (item && h.holding) thing('gesture item', item, h.offhand.at, h.offhand.turn, 'L');
      thing('lantern', lantern, h.lantern.at, h.lantern.turn, !hung || h.arms.lamp.n[0] > 0.5 ? 'L' : '');
      { const d = axisY(h.lantern.turn), a = along(h.lantern.at, d, -LAMP_BODY[0]), b = along(h.lantern.at, d, -LAMP_BODY[1]), [x, y, z, w] = h.weapon.turn, O = h.weapon.at; let deep = 0;
        for (let i = 0; i < weapon.length; i += 3) { const X = weapon[i], Y = weapon[i + 1], Z = weapon[i + 2], e = 2 * (y * Z - z * Y), f = 2 * (z * X - x * Z), g = 2 * (x * Y - y * X), q = LAMP_BODY[2] - segment(O[0] + X + w * e + y * g - z * f, O[1] + Y + w * f + z * e - x * g, O[2] + Z + w * g + x * f - y * e, a, b); if (q > deep) deep = q; }
        note('weapon in the lantern, mm', deep * 1000); if (deep > ALLOW.body) say(`weapon in the lantern by ${(deep * 1000).toFixed(0)} mm`, deep); }
      if (s[C.fling] < 0.01 && onBail && !flies && h.arms.lamp.n[0] === 0) { const tilt = Math.abs(Math.asin(axisX(h.lantern.turn)[1])) * DEG; note('lantern handle tilt, °', tilt); if (tilt > 3) say(`lantern handle tilted by ${tilt.toFixed(1)}°`, tilt); }
      // ───── feet: support point fixed, leg reaches
      for (const n of ['L', 'R'] as const) {
        const f: Foot = h.feet[n], on = !f.up && free < 0.02;
        if (on && last.on[n]) { const d = Math.hypot(f.x - last[n][0], f.z - last[n][1]); note('foot sliding, mm/frame', d * 1000); if (d > ALLOW.slide) say(`foot slides ${(d * 1000).toFixed(0)} mm per frame`, d); }
        if (on) { ankle(A, f); const t = RIG.index[`foot.${n}`] * 12, w = h.world, g = local(A), d = Math.hypot(w[t + 3] - g[0], w[t + 7] - g[1], w[t + 11] - g[2]); note('leg falls short, mm', d * 1000); if (d > 0.012) say(`leg falls short of the support by ${(d * 1000).toFixed(0)} mm`, d); }
        last[n] = [f.x, f.z, 0]; last.on[n] = on;
      }
      if (!cloth) continue;
      // ───── cloth: not in body or ground, layers in order
      let inCloth = 0, part = '', low = 9, hemY = 9, lowHem = '', sunk = '';
      const boneAt = (c: Cloud, i: number): string => RIG.bones[c.bones[i * 2 + (c.w[i] > 0.5 ? 0 : 1)]].name;
      pose(cape, h.world, true); pose(top, h.world); pose(sleeve, h.world); pose(tail, h.world, true); pose(capeHem, h.world);
      for (const [c, name] of hang) { pose(c, h.world); for (let i = 0; i < c.count; i++) {
        const x = c.at[i * 3], y = c.at[i * 3 + 1], z = c.at[i * 3 + 2];
        if (y < hemY) { hemY = y; lowHem = name || boneAt(c, i); }
        for (let k = 0; k < CAPSULES.length; k++) { const d = CAPSULES[k].r - segment(x, y, z, cap.at[k], cap.to[k]); if (d > inCloth) { inCloth = d; part = `${NAMES[k]} (${name || boneAt(c, i)})`; } }
      } }
      for (const q of solid) { pose(q, h.world); for (let i = 0; i < q.count; i++) if (q.at[i * 3 + 1] < low) { low = q.at[i * 3 + 1]; sunk = boneAt(q, i); } }
      note('fabric in the body, mm', inCloth * 1000); note('body in the ground, mm', -low * 1000); note('fabric in the ground, mm', -hemY * 1000);
      if (inCloth > ALLOW.cloth) say(`fabric in ${part} by ${(inCloth * 1000).toFixed(0)} mm`, inCloth);
      if (-low > ALLOW.floor) say(`${sunk} in the ground by ${(-low * 1000).toFixed(0)} mm`, -low);
      if (-hemY > ALLOW.floor) say(`${lowHem} in the ground by ${(-hemY * 1000).toFixed(0)} mm`, -hemY);
      // cloak under cape: a cloak point outside all near cape points is a hole in the cape
      for (const [c, on, what] of [[top, above, 'cloak'], [sleeve, onSleeve, 'sleeve']] as const) {
        let poke = 0, spots = 0;
        for (let i = 0; i < c.count; i++) { let d = 9; for (let e = 0; e < 4; e++) { const j = on[i * 4 + e]; if (j < 0) break; const q = (c.at[i * 3] - cape.at[j * 3]) * cape.n[j * 3] + (c.at[i * 3 + 1] - cape.at[j * 3 + 1]) * cape.n[j * 3 + 1] + (c.at[i * 3 + 2] - cape.at[j * 3 + 2]) * cape.n[j * 3 + 2]; if (q < d) d = q; } if (d < 9 && d > ALLOW.layer) spots++; if (d < 9 && d > poke) poke = d; }
        note(`${what} through the cape, mm`, poke * 1000); if (poke > ALLOW.layer) say(`${what} through the cape by ${(poke * 1000).toFixed(0)} mm, points ${spots}`, poke);
      }
      // body outside a sheet close to it: pierced it. Free edge doesn't count, things legitimately emerge from under it
      pose(sheet, h.world, true);
      for (const [c, over_, loose, name] of [[legs, sheet, cloakEdge, 'cloak'], [arms, cape, edgeOf, 'the cape']] as const) {
        pose(c, h.world);
        let kick = 0, leg = '';
        for (let i = 0; i < c.count; i++) {
          const x = c.at[i * 3], y = c.at[i * 3 + 1], z = c.at[i * 3 + 2]; let best = 0.05 ** 2, j = -1;
          for (let k = 0; k < over_.count * 3; k += 3) { const a = x - over_.at[k], b = y - over_.at[k + 1], e = z - over_.at[k + 2], l = a * a + b * b + e * e; if (l < best) { best = l; j = k; } }
          if (j < 0 || loose(over_.p[j], over_.p[j + 1], over_.p[j + 2])) continue;
          const d = (x - over_.at[j]) * over_.n[j] + (y - over_.at[j + 1]) * over_.n[j + 1] + (z - over_.at[j + 2]) * over_.n[j + 2]; if (d > kick) { kick = d; leg = boneAt(c, i); }
        }
        note(`body through ${name}, mm`, kick * 1000); if (kick > ALLOW.kick) say(`${leg} through ${name} by ${(kick * 1000).toFixed(0)} mm`, kick);
      }
      // cape edge before the scarf end
      let edge = 0;
      for (let i = 0; i < capeHem.count; i++) { const x = capeHem.at[i * 3], y = capeHem.at[i * 3 + 1], z = capeHem.at[i * 3 + 2]; let best = 0.03 ** 2, d = 0; for (let j = 0; j < tail.count; j++) { if (tail.n[j * 3 + 2] < 0.4) continue; const a = x - tail.at[j * 3], b = y - tail.at[j * 3 + 1], c = z - tail.at[j * 3 + 2], l = a * a + b * b; if (l < best && Math.abs(c) < 0.05) { best = l; d = l < 0.015 ** 2 ? a * tail.n[j * 3] + b * tail.n[j * 3 + 1] + c * tail.n[j * 3 + 2] : 0; } } if (d > edge) edge = d; }
      note('trim through the scarf, mm', edge * 1000); if (edge > ALLOW.layer) say(`cape trim through the scarf by ${(edge * 1000).toFixed(0)} mm`, edge);
    }
    if (hangs > 8) { const mean = tilts / hangs; if (!(mean <= (worst['average lantern tilt on the hook, °'] ?? 0))) { worst['average lantern tilt on the hook, °'] = mean; where['average lantern tilt on the hook, °'] = sc.name; } if (mean > ALLOW.sway) problems.push({ scene: sc.name, act: 'whole scene', time: 0, what: `lantern on the hook is askew: on average ${mean.toFixed(0)}°`, size: mean }); }
  }
  return { frames, problems, worst, where };
}
/** Short: worst frame for each violation. */
export function summary(r: Report): string[] {
  const by = new Map<string, Problem & { n: number }>();
  for (const p of r.problems) { const k = `${p.scene}|${p.act}|${p.what.replace(/-?\d+(\.\d+)?/g, '#')}`, o = by.get(k); if (!o) by.set(k, { ...p, n: 1 }); else { o.n++; if (p.size > o.size) Object.assign(o, p); } }
  return [...by.values()].map((p) => `${p.scene}: ${p.act} ${p.time} s, frames ${p.n}: ${p.what}`);
}
/** Same by violation kinds, without scenes: how many frames and worst spot. */
export function kinds(r: Report): string[] {
  const by = new Map<string, Problem & { n: number }>();
  for (const p of r.problems) { const k = p.what.replace(/-?\d+(\.\d+)?/g, '#').replace(/, points #/, ''), o = by.get(k); if (!o) by.set(k, { ...p, n: 1 }); else { o.n++; if (p.size > o.size) Object.assign(o, p); } }
  return [...by.values()].sort((a, b) => b.n - a.n).map((p) => `${String(p.n).padStart(5)} frames · ${p.what} · worst: ${p.scene}: ${p.act} ${p.time} s`);
}
