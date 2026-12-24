// Проверка хвата по docs/GRIP.md в каждом кадре движений. Углы берутся из готовых костей, а не из решения рук, поэтому порча кисти видна.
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
/** Одно задание: какие движения подряд и как герой при этом идёт. until: с какой секунды начинается следующее, раньше конца это перебивка. */
export type Step = { act: string | null; touch: number; total: number; until?: number; vx?: number; vz?: number; turn?: number; dash?: number; /** Жест поверх движения и с какой секунды шага он начат; hurt: удар по герою в начале шага, [x, z, сила]. */ over?: string; at?: number; hurt?: readonly [number, number, number]; /** В начале шага выстрел или удар сменил оружие: семейство и вещи. */ swap?: { family: string; things: Things } };
export type Scene = { name: string; steps: Step[]; /** Кадров в секунду. */ fps?: number };
export type Problem = { scene: string; act: string; time: number; what: string; size: number };
export type Report = { frames: number; problems: Problem[]; /** Худшие числа по всем кадрам и где. */ worst: Record<string, number>; where: Record<string, string> };
/** weapon пуст у лука: он целиком в левой руке, offhand. */
export type Things = { weapon: Model | null; offhand?: Model | null; lantern: Model; body: Model; head: Model; /** Вещь жеста: склянка. */ item?: Model | null };

/** Допуски, м. Капсулы тоньше одежды, поэтому касание складок не считается входом. */
export const ALLOW = {
  body: 0.012, ground: 0.012, cloth: 0.05, slide: 0.004, floor: 0.03,
  /** Ладонь от оси рукояти. */ palm: 0.003, /** Кулак в голове и груди. */ fist: 0.012, /** Плащ поверх накидки, край накидки поверх шарфа. */ layer: 0.004, /** Тело снаружи плаща или накидки. */ kick: 0.01,
  /** Зазор и вход пальцев, мм. */ gap: [-2, 3],
  /** Взгляд: вверх и вниз от горизонта, градусы, стоя. */ look: [30, 60],
  /** Рывок локтя и кисти: насколько место отличается от продолжения прошлого движения, м за 1/60 с. В кувырке и при падении руки встречают землю, там предел свой. */ jerk: 0.13, tumble: 0.5,
  /** Середина дужки от ладони или от крюка: третьего места у фонаря нет. */ hold: 0.003,
  /** Рывок в осях мира, без пройденного пути: таз, грудь и голова, вещи. */ shake: 0.08, swing: 0.16,
  /** Наклон висящего на крюке фонаря от отвеса, градусы: спустя секунду покоя (качание затихло) и в среднем за сцену. */ still: 4, sway: 12,
} as const;
const NAMES = CAPSULES.map((c) => RIG.bones[c.a].name), DEG = 180 / Math.PI;
const FIST_R = 0.1;
/** Чаша кадила, м. */
const BOWL_R = 0.15;
const sub = (a: P3, b: P3): number[] => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a: P3, b: P3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = (a: P3): number[] => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, along = (a: P3, b: P3, k: number): number[] => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const segment = (x: number, y: number, z: number, a: P3, b: P3): number => { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], q = ((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / (dx * dx + dy * dy + dz * dz || 1), t = q < 0 ? 0 : q > 1 ? 1 : q, ex = x - a[0] - dx * t, ey = y - a[1] - dy * t, ez = z - a[2] - dz * t; return Math.sqrt(ex * ex + ey * ey + ez * ez); };
const points = (m: Model, every: number): Float32Array => { const p: number[] = []; for (const g of Object.values(rigid(m))) for (let i = 0; i < g.position.length; i += 4 * every) p.push(g.position[i] * UNIT, g.position[i + 1] * UNIT, g.position[i + 2] * UNIT); return Float32Array.from(p); };
const mirror = (p: P3, s: number): number[] => [p[0] * s, p[1], p[2]];

/** Кисть по костям кадра, в осях героя. */
export type Hand = { angles: Angles; palm: number[]; x: number[]; y: number[]; z: number[]; elbow: number[]; wrist: number[]; stretch: number };
export function handOf(h: Hero, n: 'L' | 'R'): Hand {
  const s = n === 'L' ? 1 : -1, w = h.world, I = RIG.index, pos = (b: string): number[] => { const t = I[`${b}.${n}`] * 12; return [w[t + 3], w[t + 7], w[t + 11]]; }, t = I[`hand.${n}`] * 12;
  const dir = (v: P3): number[] => [0, 4, 8].map((r) => w[t + r] * v[0] + w[t + r + 1] * v[1] + w[t + r + 2] * v[2]);
  const S = pos('arm'), E = pos('fore'), W = pos('hand'), f = unit(sub(W, E)), u = unit(sub(S, E)), x = dir(mirror(REST.X, s)), y = dir(mirror(REST.Y, s)), z = dir(mirror(REST.Z, s)), fy = dot(f, y), nn = sub(u, along([0, 0, 0], f, dot(u, f))), tt = sub(y, along([0, 0, 0], f, fy)), ac = (c: number): number => Math.acos(Math.max(-1, Math.min(1, c))) * DEG;
  return { palm: along(W, dir(sub(mirror(REST.grip, s), mirror(REST.wrist, s))), 1), x, y, z, elbow: E, wrist: W, stretch: Math.hypot(...sub(W, S)) / 0.53, angles: { grip: ac(fy), flex: Math.atan2(dot(f, z), dot(f, x)) * DEG, side: Math.asin(Math.max(-1, Math.min(1, fy))) * DEG, twist: ac(dot(unit(nn), unit(tt))), elbow: ac(dot(u, f)) } };
}
/** Точка в осях груди: рывок руки не должен смешиваться с вращением тела. */
const inChest = (h: Hero, p: P3): number[] => { const t = RIG.index.chest * 12, w = h.world, d = [p[0] - w[t + 3], p[1] - w[t + 7], p[2] - w[t + 11]]; return [0, 1, 2].map((k) => w[t + k] * d[0] + w[t + 4 + k] * d[1] + w[t + 8 + k] * d[2]); };
const axisY = (q: P3): number[] => [2 * (q[0] * q[1] - q[3] * q[2]), 1 - 2 * (q[0] ** 2 + q[2] ** 2), 2 * (q[1] * q[2] + q[3] * q[0])], axisX = (q: P3): number[] => [1 - 2 * (q[1] ** 2 + q[2] ** 2), 2 * (q[0] * q[1] + q[3] * q[2]), 2 * (q[0] * q[2] - q[3] * q[1])];

/** Листы ткани надетой модели. Накидка: полотно вокруг плеч на обеих руках. Плащ: полотно на костях плаща. Остальная ткань (скатки, обмотки, сюрко) слоями не считается. */
type Layers = { of: (x: number, y: number, z: number) => 'cape' | 'cloak' | null; /** Высота нижнего края накидки в эту сторону. */ hem: (x: number, z: number) => number };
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
/** Свободный край плаща, низ и бока: нога и сумка выходят из-под него честно, дыры там нет. */
const cloakEdge = (x: number, y: number, z: number): boolean => y < 0.25 || Math.atan2(Math.abs(x), z + 0.03) < 2.02 + 0.28 * (1 - Math.min(1, Math.max(0, (0.936 - y) / 0.322))) + 0.12;
/** Край накидки: кайма снизу, разрез спереди и ворот под шарфом. */
const capeEdge = (hem: Layers['hem']) => (x: number, y: number, z: number): boolean => y > 1.15 || y < hem(x, z) + 0.06 || (z > 0 && Math.abs(x) < 0.16);
/** Только те точки, что в покое под накидкой: наплечники и крылья лежат поверх неё честно. */
function under(c: Cloud, cape: Cloud): Cloud {
  const by = near(c, cape, 1, 0.12), ok = [...Array(c.count).keys()].filter((i) => { const j = by[i] * 3; return j < 0 || (c.p[i * 3] - cape.p[j]) * cape.pn[j] + (c.p[i * 3 + 1] - cape.p[j + 1]) * cape.pn[j + 1] + (c.p[i * 3 + 2] - cape.p[j + 2]) * cape.pn[j + 2] < 0; }), take = <T extends Float32Array | Uint8Array>(a: T, n: number): T => a.constructor === Uint8Array ? (Uint8Array.from(ok.flatMap((i) => [...a.subarray(i * n, i * n + n)])) as T) : (Float32Array.from(ok.flatMap((i) => [...a.subarray(i * n, i * n + n)])) as T);
  return { count: ok.length, p: take(c.p, 3), pn: take(c.pn, 3), bones: take(c.bones, 2), w: take(c.w, 1), at: new Float32Array(ok.length * 3), n: new Float32Array(ok.length * 3) };
}
const kept = new WeakMap<Things, ReturnType<typeof prepare>>();
function prepare(t: Things): { weapon: Float32Array; lantern: Float32Array; hang: [Cloud, string][]; cape: Cloud; top: Cloud; over: Int32Array; tail: Cloud; legs: Cloud; arms: Cloud; sheet: Cloud; sleeve: Cloud; onSleeve: Int32Array; hem: Cloud; edgeOf: (x: number, y: number, z: number) => boolean; solid: Cloud[]; fingers: Record<string, Cloud>; guards: [Guard | null, Guard]; offhand: Float32Array | null; offGuard: Guard | null; item: Float32Array | null; itemGuard: Guard | null } {
  const out = (v: { x: number; z: number; nx: number; nz: number }): boolean => v.x * v.nx + (v.z + 0.01) * v.nz > 0;
  const { of, hem } = layersOf(t.body), edgeOf = capeEdge(hem), isLayer = (v: { x: number; y: number; z: number; mat: number }, n: 'cape' | 'cloak'): boolean => (v.mat === MAT.cloth || v.mat === MAT.tunic) && of(v.x, v.y, v.z) === n, isCape = (v: { x: number; y: number; z: number; mat: number }): boolean => isLayer(v, 'cape');
  const cape = cloud(t.body, (v) => isCape(v) && out(v)), top = under(cloud(t.body, (v) => v.y > 0.8 && isLayer(v, 'cloak') && out(v)), cape);
  // ноги, сапоги и сумка против наружной стороны плаща; край не в счёт
  const legs = cloud(t.body, (v) => v.mat !== MAT.cloth && /^(thigh|shin|foot|bag)/.test(v.w >= 0.5 ? v.a : v.b), 4), sheet = cloud(t.body, (v) => v.y < 0.86 && isLayer(v, 'cloak') && out(v));
  // рукава и кафтан под накидкой
  const arms = under(cloud(t.body, (v) => v.mat === MAT.tunic && !of(v.x, v.y, v.z) && v.y > 0.8 && /^(spine|chest|clav|arm)/.test(v.w >= 0.5 ? v.a : v.b), 2), cape);
  // рукав у плеча: в покое целиком под накидкой
  const sleeve = under(cloud(t.body, (v) => v.mat === MAT.tunic && !of(v.x, v.y, v.z) && /^(clav|arm)/.test(v.a) && /^(clav|arm)/.test(v.b) && v.y > 0.97 && v.ny > 0.2 && Math.abs(v.x) > 0.12), cape);
  const fingers: Record<string, Cloud> = {};
  for (const n of ['L', 'R']) for (const f of ['fingers', 'tips', 'thumb', 'hand']) fingers[`${f}.${n}`] = cloud(t.body, (v) => (v.w >= 0.5 ? v.a : v.b) === `${f}.${n}`);
  return {
    weapon: t.weapon ? points(t.weapon, 5) : new Float32Array(0), lantern: points(t.lantern, 5), guards: [t.weapon && guard(t.weapon), guard(t.lantern)], offhand: t.offhand ? points(t.offhand, 5) : null, offGuard: t.offhand ? guard(t.offhand) : null, item: t.item ? points(t.item, 2) : null, itemGuard: t.item ? guard(t.item) : null, cape, top, legs, arms, sheet, over: near(top, cape, 4, 0.12), sleeve, onSleeve: near(sleeve, cape, 4, 0.12), fingers, edgeOf,
    hang: [[cloud(t.body, (v) => isCape(v) && !edgeOf(v.x, v.y, v.z), 3), 'накидка'], [cloud(t.body, (v) => isLayer(v, 'cloak') && v.y <= 0.8, 3), ''], [cloud(t.head, (v) => /^scarf/.test(v.w > 0.5 ? v.a : v.b), 3), 'шарф']],
    tail: cloud(t.head, (v) => /^scarf/.test(v.a) || /^scarf/.test(v.b)), hem: cloud(t.body, (v) => isCape(v) && v.z > 0.1 && Math.abs(v.x) < 0.36),
    solid: [cloud(t.body, (v) => v.mat !== MAT.cloth, 9), cloud(t.head, () => true, 9)],
  };
}
export function checkGrip(things: Things, scenes: readonly Scene[], setup: (h: Hero) => void = () => {}, /** Без ткани втрое быстрее: для подбора, не для сдачи. */ cloth = true): Report {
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
        flail = things.weapon && chained(things.weapon) ? new Flail() : null; bowlWas = null; delete trail['мир оружие'];
      }
      // жест живёт своими часами: движение под ним может кончиться и смениться
      if (st.over && t >= (st.at ?? 0) && t < (st.at ?? 0) + dt - 1e-9) over = { id: st.over, from: clock - dt, ...heroTiming(st.over) };
      if (over && clock - over.from > over.total) over = null;
      input.over = over && { id: over.id, t: clock - over.from, touch: over.touch, total: over.total };
      if (st.hurt && t === dt) h.hurt(...st.hurt);
      input.vx = st.vx ?? 0; input.vz = st.vz ?? 0; input.face += (st.turn ?? 0) * dt; input.x += input.vx * dt; input.z += input.vz * dt; input.dash = st.dash;
      input.act = st.act ? { id: st.act, t, touch: st.touch, total: st.total } : null;
      { const ready = SHOTS[things.weapon ? st.act?.split('.')[0] ?? '' : '']?.ready; h.loaded = !(toss && ready && t <= ready); }
      h.update(input, dt); flail?.update(h, input, dt); frames++;
      const s = h.state, act = over ? `${st.act ?? 'покой'} + ${over.id}` : st.act ?? 'покой', at = (): string => `${sc.name}: ${act} ${t.toFixed(3)}`, say = (what: string, size: number): void => { problems.push({ scene: sc.name, act, time: +t.toFixed(3), what, size }); }, note = (k: string, v: number): void => { if (!(v <= (worst[k] ?? -Infinity))) { worst[k] = v; where[k] = at(); } };
      const hit = s[C.hit] > 0.02, second = h.arms.both(), hung = h.hung, free = s[C.free], cap = h.body, [rx, ry, rz, sin, cos] = h.root;
      const local = (p: P3): number[] => { const x = p[0] - rx, z = p[2] - rz; return [x * cos - z * sin, p[1] - ry, x * sin + z * cos]; }, way = (p: P3): number[] => [p[0] * cos - p[2] * sin, p[1], p[0] * sin + p[2] * cos];
      if (!h.world.every(Number.isFinite)) { say('поза не число', 1); continue; }
      // ───── руки: пределы, ладонь на вещи, кулак мимо головы и груди, без рывков
      const right = handOf(h, 'R'), left = handOf(h, 'L'), onShaft = second > 0.98, onBail = !hung, rolling = free > 0.05 || s[C.roll] !== 0, W = local(h.weapon.at), dirW = way(axisY(h.weapon.turn)), L = local(h.lantern.at);
      const hand = (a: Hand, n: string, wide: boolean): void => {
        const g = a.angles;
        note(`${n}: сгиб`, Math.abs(g.flex)); note(`${n}: к мизинцу`, g.side); note(`${n}: к большому`, -g.side); note(`${n}: поворот`, g.twist); note(`${n}: хват от 90`, Math.abs(g.grip - 90)); note(`${n}: вылет`, a.stretch);
        if (!inside(g, wide, -0.1) || a.stretch > 1.001) say(`${n} рука: хват ${g.grip.toFixed(0)}, сгиб ${g.flex.toFixed(0)}, вбок ${g.side.toFixed(0)}, поворот ${g.twist.toFixed(0)}, локоть ${g.elbow.toFixed(0)}, вылет ${a.stretch.toFixed(2)}`, 1);
        let deep = 0, on = ''; for (let k = 0; k < 4; k++) { const d = CAPSULES[k].r + FIST_R - segment(a.palm[0], a.palm[1], a.palm[2], cap.at[k], cap.to[k]); if (d > deep) { deep = d; on = NAMES[k]; } }
        for (const p of [a.elbow, a.wrist]) { const d = CAPSULES[3].r + 0.06 - segment(p[0], p[1], p[2], cap.at[3], cap.to[3]); if (d > deep) { deep = d; on = 'head, предплечье'; } }
        note(`${n}: в теле, мм`, deep * 1000); if (deep > ALLOW.fist) say(`${n} рука в ${on} на ${(deep * 1000).toFixed(0)} мм`, deep);
        const T = (trail[n] ??= []); T.push([...inChest(h, a.elbow), ...inChest(h, a.palm)]); if (T.length > 3) T.shift();
        if (T.length === 3) for (const [o, what] of [[0, 'локоть'], [3, 'кисть']] as const) { const j = Math.hypot(...[0, 1, 2].map((k) => T[2][o + k] - 2 * T[1][o + k] + T[0][o + k])) / Math.max(1, dt * 60) ** 2; note(`${n}: рывок, ${what}, мм`, j * 1000); if (j > (rolling ? ALLOW.tumble : ALLOW.jerk)) say(`${n} рука: рывок, ${what} ${(j * 1000).toFixed(0)} мм`, j); }
      };
      hand(right, 'правая', hit); hand(left, 'левая', hit && second > 0.5);
      const palm = (a: Hand, n: string, at: P3, axis: P3, thin: number, what: string): void => {
        const d = sub(along(a.palm, a.z, -thin), at), off = Math.hypot(d[0], d[1], d[2]), skew = Math.acos(Math.min(1, Math.abs(dot(axis, a.y)))) * DEG;
        note(`${n}: ладонь от ${what}, мм`, off * 1000); note(`${n}: перекос на ${what}, °`, skew);
        if (off > ALLOW.palm || skew > 2) say(`${n} ладонь не на ${what}: ${(off * 1000).toFixed(0)} мм, ${skew.toFixed(0)}°`, off);
      };
      if (things.weapon) palm(right, 'правая', W, dirW, h.rightShape.thin, 'рукояти');
      if (offhand && h.armed) palm(left, 'левая', local(h.offhand.at), way(axisY(h.offhand.turn)), h.leftShape.thin, 'своём оружии');
      if (item && h.holding) palm(left, 'левая', local(h.offhand.at), way(axisY(h.offhand.turn)), 0, 'вещи жеста');
      if (h.holding && (h.armed || !hung)) say('в левой руке две вещи сразу', 1);
      // ───── фонарь: в ладони или на крюке, в каждом кадре без исключений
      const hips = RIG.index.hips * 12, hookAt = [0, 4, 8].map((c) => [0, 1, 2].reduce((a, k) => a + h.world[hips + c + k] * (HOOK[k] - RIG.rest[RIG.index.hips * 3 + k]), h.world[hips + c + 3])), fist = along(left.palm, left.z, -SHAPES.bail.thin), apart = Math.hypot(...sub(L, hung ? hookAt : fist));
      const flies = h.arms.lamp.fly[0] > 0; if (!flies) note('фонарь от ладони или крюка, мм', apart * 1000); if (apart > ALLOW.hold && !flies) say(`фонарь сам по себе: ${hung ? 'от крюка' : 'от ладони'} ${(apart * 1000).toFixed(0)} мм`, apart);
      // на крюке он висит: качнулся и затих, а не упёрся наискось. В кувырке и лёжа отвеса нет
      calm = !st.act && !over && !st.hurt && !st.turn && Math.hypot(input.vx, input.vz) === 0 ? calm + dt : 0;
      if (hung && !rolling) { const tilt = Math.acos(Math.min(1, axisY(h.lantern.turn)[1])) * DEG; tilts += tilt; hangs++; note('наклон фонаря на крюке, °', tilt); if (calm > 1) { note('наклон фонаря на крюке в покое, °', tilt); if (tilt > ALLOW.still) say(`фонарь на крюке наискось: в покое ${tilt.toFixed(0)}°`, tilt); } }
      if (Math.hypot(...sub(local(h.rack.at), hookAt)) > ALLOW.hold) say('крюк не на поясе', 1);
      // хозяин меняется между кадрами, и ладонь уже идёт дальше: место сверяется по кадру до этого
      const d0 = met; met = Math.hypot(...sub(fist, hookAt));
      if (hung !== was) { const d = Math.min(d0, met); was = hung; if (!flies) note('ладонь от крюка, когда фонарь меняет хозяина, мм', d * 1000); if (d > 0.006 && !flies) say(`фонарь сменил хозяина в ${(d * 1000).toFixed(0)} мм от крюка`, d); }
      // ───── рывки в осях мира: поворот корпуса рывком в осях груди не виден
      // удар, ускоренный в полтора раза, и рвёт в квадрат раз сильнее
      const fast = st.act ? Math.max(1, heroTiming(st.act).total / st.total) : 1;
      // взгляд, рванувший с места, честно дёргает и то, что вынесено на вытянутую руку
      const jolt = (0.7 * Math.abs((st.turn ?? 0) - spun) * dt) / Math.max(1, dt * 60) ** 2; spun = st.turn ?? 0;
      { const b = (n: string): number[] => { const t = RIG.index[n] * 12, x = h.world[t + 3], z = h.world[t + 11]; return [x * cos + z * sin, h.world[t + 7], z * cos - x * sin]; }, off = (p: P3): number[] => [p[0] - rx, p[1] - ry, p[2] - rz], H = RIG.index.head * 12, up = [0, 4, 8].map((c) => h.world[H + c + 3] + 0.29 * h.world[H + c + 1]), face = [up[0] * cos + up[2] * sin, up[1], up[2] * cos - up[0] * sin];
        for (const [n, p, top] of [['таз', b('hips'), ALLOW.shake], ['голова', face, ALLOW.shake], ['левое плечо', b('arm.L'), ALLOW.shake], ['фонарь', off(h.lantern.at), ALLOW.swing], ['оружие', off(offhand && !weapon.length ? h.offhand.at : h.weapon.at), ALLOW.swing]] as const) {
          const T = (trail['мир ' + n] ??= []); T.push(p); if (T.length > 3) T.shift(); if (T.length < 3) continue;
          const j = Math.hypot(...[0, 1, 2].map((k) => T[2][k] - 2 * T[1][k] + T[0][k])) / Math.max(1, dt * 60) ** 2, lim = rolling ? ALLOW.tumble : top * fast ** 2 + (top === ALLOW.swing ? jolt : 0);
          note(`${n}: рывок в мире, мм`, j * 1000); if (j > lim) say(`${n}: рывок в мире ${(j * 1000).toFixed(0)} мм`, j);
        } }
      if (onShaft) palm(left, 'левая', along(W, dirW, h.hold), dirW, 0, 'рукояти');
      if (onBail && !flies) palm(left, 'левая', L, way(axisX(h.lantern.turn)), SHAPES.bail.thin, 'дужке');
      // ───── пальцы в кадре: лежат на рукояти
      const touch = (n: 'L' | 'R', a: Hand, thin: number): void => {
        const c = along(a.palm, a.z, -thin), r = GRIP_R - thin;
        for (const f of ['fingers', 'tips', 'thumb', 'hand']) {
          const q = fingers[`${f}.${n}`]; pose(q, h.world); let gap = 9;
          for (let i = 0; i < q.count * 3; i += 3) { const x = q.at[i] - c[0], y = q.at[i + 1] - c[1], z = q.at[i + 2] - c[2], e = x * a.y[0] + y * a.y[1] + z * a.y[2]; if (e > 0.15 || e < -0.15) continue; const d = x * x + y * y + z * z - e * e; if (d < gap) gap = d; }
          const mm = (Math.sqrt(gap) - r) * 1000; note(`${f}.${n}: зазор, мм`, mm); note(`${f}.${n}: вход, мм`, -mm);
          if (mm < ALLOW.gap[0] || mm > ALLOW.gap[1]) say(`${f}.${n} от рукояти ${mm.toFixed(1)} мм`, Math.abs(mm) / 1000);
        }
      };
      if (things.weapon) touch('R', right, h.rightShape.thin); if (offhand && h.armed) touch('L', left, h.leftShape.thin); if (item && h.holding) touch('L', left, 0); if (onShaft) touch('L', left, 0); if (onBail) touch('L', left, SHAPES.bail.thin);
      // ───── голова: стоя смотрит вперёд, а не в небо
      { const b = RIG.index.head * 12, w = h.world, up = Math.asin(Math.max(-1, Math.min(1, w[b + 6]))) * DEG; if (free < 0.02) { note('взгляд вверх, °', up); note('взгляд вниз, °', -up); if (up > ALLOW.look[0] || -up > ALLOW.look[1]) say(`взгляд ${up.toFixed(0)}° от горизонта`, 1); } }
      // ───── вещи
      const thing = (name: string, pts: Float32Array, at: P3, q: P3, own: string): void => {
        let deep = 0, on = '', low = 9;
        if (!pts.length) return;
        const [x, y, z, w] = q;
        for (let i = 0; i < pts.length; i += 3) {
          const X = pts[i], Y = pts[i + 1], Z = pts[i + 2], a = 2 * (y * Z - z * Y), b = 2 * (z * X - x * Z), c = 2 * (x * Y - y * X), wx = at[0] + X + w * a + y * c - z * b - rx, wy = at[1] + Y + w * b + z * a - x * c - ry, wz = at[2] + Z + w * c + x * b - y * a - rz, mx = wx * cos - wz * sin, mz = wx * sin + wz * cos, far = X * X + Y * Y + Z * Z > 0.17 ** 2;
          if (wy < low) low = wy;
          for (let k = 0; k < CAPSULES.length; k++) { const n = NAMES[k]; if (!far && (n === `fore.${own}` || (onShaft && n === 'fore.L'))) continue; if (onShaft && n === 'fore.L' && Math.abs(Y - h.second) < 0.17) continue; const d = CAPSULES[k].r - segment(mx, wy, mz, cap.at[k], cap.to[k]); if (d > deep) { deep = d; on = n; } }
        }
        note(`${name} в теле, мм`, deep * 1000); note(`${name} в земле, мм`, -low * 1000);
        if (deep > ALLOW.body) say(`${name} сквозь ${on} на ${(deep * 1000).toFixed(0)} мм`, deep);
        if (-low > ALLOW.ground) say(`${name} в земле на ${(-low * 1000).toFixed(0)} мм`, -low);
      };
      // ───── цепь кадила: звенья и чаша мимо тела, кулака, фонаря и земли, звенья одной длины
      if (flail) {
        const o = flail.nodes.map(local), n = o.length - 1, d0 = axisY(h.lantern.turn), la = local(along(h.lantern.at, d0, -LAMP_BODY[0])), lb = local(along(h.lantern.at, d0, -LAMP_BODY[1]));
        for (let k = 0; k <= n; k++) for (const [e, r] of k === n ? [[0, BOWL_R]] : [[0, 0.012], [0.5, 0.012]]) {
          const p = k === n ? o[n] : along(o[k], sub(o[k + 1], o[k]), e), what = k === n ? 'чаша' : 'цепь'; let deep = 0, on = '';
          for (let c = 0; c < CAPSULES.length; c++) { const d = CAPSULES[c].r + r - segment(p[0], p[1], p[2], cap.at[c], cap.to[c]); if (d > deep) { deep = d; on = NAMES[c]; } }
          { const d = FIST_R - 0.015 + r - Math.hypot(...sub(p, right.palm)); if (d > deep) { deep = d; on = 'кулак'; } } { const d = LAMP_BODY[2] + r - segment(p[0], p[1], p[2], la, lb); if (d > deep) { deep = d; on = 'фонарь'; } }
          note(`${what} в теле, мм`, deep * 1000); note(`${what} в земле, мм`, (r - p[1]) * 1000);
          if (deep > ALLOW.body) say(`${what} сквозь ${on} на ${(deep * 1000).toFixed(0)} мм`, deep);
          if (r - p[1] > ALLOW.ground) say(`${what} в земле на ${((r - p[1]) * 1000).toFixed(0)} мм`, r - p[1]);
        }
        for (let k = 0; k < CHAIN.links; k++) { const l = Math.abs(Math.hypot(...sub(o[k + 1], o[k])) - CHAIN.step); if (l > 1e-3) say(`звено растянуто на ${(l * 1000).toFixed(0)} мм`, l); }
        if (bowlWas) { const v = Math.hypot(...sub(o[n], bowlWas)) / dt; note('чаша, м/с', v); if (v > 40) say(`чаша прыгнула: ${v.toFixed(0)} м/с`, v); } bowlWas = o[n];
      }
      if (!h.whole || h.loaded) thing('оружие', weapon, h.weapon.at, h.weapon.turn, 'R');
      if (offhand && h.armed) thing('вещь в левой руке', offhand, h.offhand.at, h.offhand.turn, 'L');
      if (item && h.holding) thing('вещь жеста', item, h.offhand.at, h.offhand.turn, 'L');
      thing('фонарь', lantern, h.lantern.at, h.lantern.turn, !hung || h.arms.lamp.n[0] > 0.5 ? 'L' : '');
      { const d = axisY(h.lantern.turn), a = along(h.lantern.at, d, -LAMP_BODY[0]), b = along(h.lantern.at, d, -LAMP_BODY[1]), [x, y, z, w] = h.weapon.turn, O = h.weapon.at; let deep = 0;
        for (let i = 0; i < weapon.length; i += 3) { const X = weapon[i], Y = weapon[i + 1], Z = weapon[i + 2], e = 2 * (y * Z - z * Y), f = 2 * (z * X - x * Z), g = 2 * (x * Y - y * X), q = LAMP_BODY[2] - segment(O[0] + X + w * e + y * g - z * f, O[1] + Y + w * f + z * e - x * g, O[2] + Z + w * g + x * f - y * e, a, b); if (q > deep) deep = q; }
        note('оружие в фонаре, мм', deep * 1000); if (deep > ALLOW.body) say(`оружие в фонаре на ${(deep * 1000).toFixed(0)} мм`, deep); }
      if (s[C.fling] < 0.01 && onBail && !flies && h.arms.lamp.n[0] === 0) { const tilt = Math.abs(Math.asin(axisX(h.lantern.turn)[1])) * DEG; note('наклон ручки фонаря, °', tilt); if (tilt > 3) say(`ручка фонаря наклонена на ${tilt.toFixed(1)}°`, tilt); }
      // ───── стопы: опорная точка неподвижна, нога дотягивается
      for (const n of ['L', 'R'] as const) {
        const f: Foot = h.feet[n], on = !f.up && free < 0.02;
        if (on && last.on[n]) { const d = Math.hypot(f.x - last[n][0], f.z - last[n][1]); note('скольжение стопы, мм/кадр', d * 1000); if (d > ALLOW.slide) say(`стопа скользит ${(d * 1000).toFixed(0)} мм за кадр`, d); }
        if (on) { ankle(A, f); const t = RIG.index[`foot.${n}`] * 12, w = h.world, g = local(A), d = Math.hypot(w[t + 3] - g[0], w[t + 7] - g[1], w[t + 11] - g[2]); note('нога не достаёт, мм', d * 1000); if (d > 0.012) say(`нога не достаёт до опоры на ${(d * 1000).toFixed(0)} мм`, d); }
        last[n] = [f.x, f.z, 0]; last.on[n] = on;
      }
      if (!cloth) continue;
      // ───── ткань: не в теле, не в земле, слои по порядку
      let inCloth = 0, part = '', low = 9, hemY = 9, lowHem = '', sunk = '';
      const boneAt = (c: Cloud, i: number): string => RIG.bones[c.bones[i * 2 + (c.w[i] > 0.5 ? 0 : 1)]].name;
      pose(cape, h.world, true); pose(top, h.world); pose(sleeve, h.world); pose(tail, h.world, true); pose(capeHem, h.world);
      for (const [c, name] of hang) { pose(c, h.world); for (let i = 0; i < c.count; i++) {
        const x = c.at[i * 3], y = c.at[i * 3 + 1], z = c.at[i * 3 + 2];
        if (y < hemY) { hemY = y; lowHem = name || boneAt(c, i); }
        for (let k = 0; k < CAPSULES.length; k++) { const d = CAPSULES[k].r - segment(x, y, z, cap.at[k], cap.to[k]); if (d > inCloth) { inCloth = d; part = `${NAMES[k]} (${name || boneAt(c, i)})`; } }
      } }
      for (const q of solid) { pose(q, h.world); for (let i = 0; i < q.count; i++) if (q.at[i * 3 + 1] < low) { low = q.at[i * 3 + 1]; sunk = boneAt(q, i); } }
      note('ткань в теле, мм', inCloth * 1000); note('тело в земле, мм', -low * 1000); note('ткань в земле, мм', -hemY * 1000);
      if (inCloth > ALLOW.cloth) say(`ткань в ${part} на ${(inCloth * 1000).toFixed(0)} мм`, inCloth);
      if (-low > ALLOW.floor) say(`${sunk} в земле на ${(-low * 1000).toFixed(0)} мм`, -low);
      if (-hemY > ALLOW.floor) say(`${lowHem} в земле на ${(-hemY * 1000).toFixed(0)} мм`, -hemY);
      // плащ под накидкой: точка плаща снаружи всех ближних точек накидки это дыра в накидке
      for (const [c, on, what] of [[top, above, 'плащ'], [sleeve, onSleeve, 'рукав']] as const) {
        let poke = 0, spots = 0;
        for (let i = 0; i < c.count; i++) { let d = 9; for (let e = 0; e < 4; e++) { const j = on[i * 4 + e]; if (j < 0) break; const q = (c.at[i * 3] - cape.at[j * 3]) * cape.n[j * 3] + (c.at[i * 3 + 1] - cape.at[j * 3 + 1]) * cape.n[j * 3 + 1] + (c.at[i * 3 + 2] - cape.at[j * 3 + 2]) * cape.n[j * 3 + 2]; if (q < d) d = q; } if (d < 9 && d > ALLOW.layer) spots++; if (d < 9 && d > poke) poke = d; }
        note(`${what} сквозь накидку, мм`, poke * 1000); if (poke > ALLOW.layer) say(`${what} сквозь накидку на ${(poke * 1000).toFixed(0)} мм, точек ${spots}`, poke);
      }
      // тело снаружи листа вплотную к нему: пробило его. Свободный край не в счёт, из-под него выходят честно
      pose(sheet, h.world, true);
      for (const [c, over_, loose, name] of [[legs, sheet, cloakEdge, 'плащ'], [arms, cape, edgeOf, 'накидку']] as const) {
        pose(c, h.world);
        let kick = 0, leg = '';
        for (let i = 0; i < c.count; i++) {
          const x = c.at[i * 3], y = c.at[i * 3 + 1], z = c.at[i * 3 + 2]; let best = 0.05 ** 2, j = -1;
          for (let k = 0; k < over_.count * 3; k += 3) { const a = x - over_.at[k], b = y - over_.at[k + 1], e = z - over_.at[k + 2], l = a * a + b * b + e * e; if (l < best) { best = l; j = k; } }
          if (j < 0 || loose(over_.p[j], over_.p[j + 1], over_.p[j + 2])) continue;
          const d = (x - over_.at[j]) * over_.n[j] + (y - over_.at[j + 1]) * over_.n[j + 1] + (z - over_.at[j + 2]) * over_.n[j + 2]; if (d > kick) { kick = d; leg = boneAt(c, i); }
        }
        note(`тело сквозь ${name}, мм`, kick * 1000); if (kick > ALLOW.kick) say(`${leg} сквозь ${name} на ${(kick * 1000).toFixed(0)} мм`, kick);
      }
      // край накидки перед концом шарфа
      let edge = 0;
      for (let i = 0; i < capeHem.count; i++) { const x = capeHem.at[i * 3], y = capeHem.at[i * 3 + 1], z = capeHem.at[i * 3 + 2]; let best = 0.03 ** 2, d = 0; for (let j = 0; j < tail.count; j++) { if (tail.n[j * 3 + 2] < 0.4) continue; const a = x - tail.at[j * 3], b = y - tail.at[j * 3 + 1], c = z - tail.at[j * 3 + 2], l = a * a + b * b; if (l < best && Math.abs(c) < 0.05) { best = l; d = l < 0.015 ** 2 ? a * tail.n[j * 3] + b * tail.n[j * 3 + 1] + c * tail.n[j * 3 + 2] : 0; } } if (d > edge) edge = d; }
      note('кайма сквозь шарф, мм', edge * 1000); if (edge > ALLOW.layer) say(`кайма накидки сквозь шарф на ${(edge * 1000).toFixed(0)} мм`, edge);
    }
    if (hangs > 8) { const mean = tilts / hangs; if (!(mean <= (worst['средний наклон фонаря на крюке, °'] ?? 0))) { worst['средний наклон фонаря на крюке, °'] = mean; where['средний наклон фонаря на крюке, °'] = sc.name; } if (mean > ALLOW.sway) problems.push({ scene: sc.name, act: 'вся сцена', time: 0, what: `фонарь на крюке наискось: в среднем ${mean.toFixed(0)}°`, size: mean }); }
  }
  return { frames, problems, worst, where };
}
/** Коротко: по каждому нарушению худший кадр. */
export function summary(r: Report): string[] {
  const by = new Map<string, Problem & { n: number }>();
  for (const p of r.problems) { const k = `${p.scene}|${p.act}|${p.what.replace(/-?\d+(\.\d+)?/g, '#')}`, o = by.get(k); if (!o) by.set(k, { ...p, n: 1 }); else { o.n++; if (p.size > o.size) Object.assign(o, p); } }
  return [...by.values()].map((p) => `${p.scene}: ${p.act} ${p.time} с, кадров ${p.n}: ${p.what}`);
}
/** То же по видам нарушений, без сцен: сколько кадров и худшее место. */
export function kinds(r: Report): string[] {
  const by = new Map<string, Problem & { n: number }>();
  for (const p of r.problems) { const k = p.what.replace(/-?\d+(\.\d+)?/g, '#').replace(/, точек #/, ''), o = by.get(k); if (!o) by.set(k, { ...p, n: 1 }); else { o.n++; if (p.size > o.size) Object.assign(o, p); } }
  return [...by.values()].sort((a, b) => b.n - a.n).map((p) => `${String(p.n).padStart(5)} кадров · ${p.what} · худший: ${p.scene}: ${p.act} ${p.time} с`);
}
