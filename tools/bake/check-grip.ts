// Проверка хвата по docs/GRIP.md в каждом кадре движений: углы рук, вещи не проходят сквозь тело и землю, стопы не скользят, ткань не внутри тела.
import { MAT, UNIT, type Model } from '../../src/view/render/model.ts';
import { CAPSULES, Hero, RIG, type HeroInput } from '../../src/view/hero/body.ts';
import { inside, type Arm } from '../../src/view/hero/arm.ts';
import { guard } from '../../src/view/hero/avoid.ts';
import { ankle, type Foot } from '../../src/view/hero/feet.ts';
import { C } from '../../src/view/hero/track.ts';
import type { Vec } from '../../src/view/anim/vec.ts';

/** Одно задание: какие движения подряд и как герой при этом идёт. at: с какой секунды начинается следующее, раньше конца это перебивка. */
export type Step = { act: string | null; touch: number; total: number; until?: number; vx?: number; vz?: number; turn?: number };
export type Scene = { name: string; steps: Step[] };
export type Problem = { scene: string; act: string; time: number; what: string; size: number };
export type Report = { frames: number; problems: Problem[]; /** Худшие числа по всем кадрам. */ worst: Record<string, number> };
export type Things = { weapon: Model; lantern: Model; body: Model; head: Model };

/** Допуски, м. Лёжа и на коленях плащ лежит между телом и землёй, это не ошибка. Капсулы тоньше одежды, поэтому касание складок не считается входом. */
export const ALLOW = { body: 0.012, ground: 0.012, cloth: 0.05, slide: 0.004, floor: 0.03, /** Сразу после перебивки, с: кисть может выйти из пределов на 20°, пока поза переливается. */ blend: 0.085 } as const;
const HOLDS: Record<'R' | 'L', readonly string[]> = { R: ['fore.R'], L: ['fore.L'] };
const NAMES = CAPSULES.map((c) => RIG.bones[c.a].name);

const points = (m: Model, every: number, only?: (mat: number) => boolean): { p: Float32Array; skin: Uint8Array } => {
  const p: number[] = [], k: number[] = [];
  for (const g of Object.values(m.lods[0])) for (let i = 0; i < g.position.length / 4; i += every) { if (only && !only(g.bake[i * 4 + 3])) continue; p.push(g.position[i * 4] * UNIT, g.position[i * 4 + 1] * UNIT, g.position[i * 4 + 2] * UNIT); if (g.skin) k.push(g.skin[i * 4], g.skin[i * 4 + 1], g.skin[i * 4 + 2]); }
  return { p: Float32Array.from(p), skin: Uint8Array.from(k) };
};
/** Свободная ткань: то, что висит на костях плаща и шарфа. Рукава и штаны сидят на теле. */
const loose = (q: { p: Float32Array; skin: Uint8Array }): { p: Float32Array; skin: Uint8Array } => {
  const p: number[] = [], k: number[] = [];
  for (let i = 0; i < q.p.length; i += 3) if (/^(cloak|scarf)/.test(RIG.bones[q.skin[i + 2] > 127 ? q.skin[i] : q.skin[i + 1]].name)) { p.push(...q.p.subarray(i, i + 3)); k.push(...q.skin.subarray(i, i + 3)); }
  return { p: Float32Array.from(p), skin: Uint8Array.from(k) };
};
const segment = (x: number, y: number, z: number, a: Vec, b: Vec): number => { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / (dx * dx + dy * dy + dz * dz || 1))); return Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t, z - a[2] - dz * t); };

export function checkGrip(things: Things, scenes: readonly Scene[], setup: (h: Hero) => void = () => {}): Report {
  const weapon = points(things.weapon, 5), lantern = points(things.lantern, 5), cloth = loose(points(things.body, 7, (m) => m === MAT.cloth)), solid = [points(things.body, 9, (m) => m !== MAT.cloth), points(things.head, 9)], problems: Problem[] = [], worst: Record<string, number> = {};
  let frames = 0;
  const note = (k: string, v: number): void => { worst[k] = Math.max(worst[k] ?? -Infinity, v); };
  for (const sc of scenes) {
    const h = new Hero(), input: HeroInput = { x: 0, z: 0, face: 0, vx: 0, vz: 0, act: null }, dt = 1 / 60, A = [0, 0, 0];
    h.weaponGuard = guard(things.weapon); h.lanternGuard = guard(things.lantern);
    setup(h);
    for (let i = 0; i < 40; i++) h.update(input, dt);

    const last = { L: [0, 0, 0], R: [0, 0, 0], on: { L: false, R: false } };
    let cut = false; // прошлое движение перебито на середине
    for (const st of sc.steps) { for (let t = dt; t <= (st.until ?? st.total) + 1e-6; t += dt) {
      input.vx = st.vx ?? 0; input.vz = st.vz ?? 0; input.face += (st.turn ?? 0) * dt; input.x += input.vx * dt; input.z += input.vz * dt;
      input.act = st.act ? { id: st.act, t, touch: st.touch, total: st.total } : null;
      h.update(input, dt); frames++;
      const say = (what: string, size: number): void => { problems.push({ scene: sc.name, act: st.act ?? 'покой', time: +t.toFixed(3), what, size }); }, s = h.state, hit = s[C.hit] > 0.02, second = s[C.second], hook = s[C.hook];
      // ───── руки
      const hand = (a: Arm, n: string): void => {
        const g = a.angles;
        note(`${n}: сгиб`, Math.abs(g.flex)); note(`${n}: к мизинцу`, g.side); note(`${n}: к большому`, -g.side); note(`${n}: поворот`, g.twist); note(`${n}: хват от 90`, Math.abs(g.grip - 90)); note(`${n}: вылет`, a.stretch);
        if (!inside(g, hit, cut && t < ALLOW.blend ? -20 : 0) || a.stretch > 1.001) say(`${n} рука: хват ${g.grip.toFixed(0)}, сгиб ${g.flex.toFixed(0)}, вбок ${g.side.toFixed(0)}, поворот ${g.twist.toFixed(0)}, локоть ${g.elbow.toFixed(0)}, вылет ${a.stretch.toFixed(2)}`, 1);
      };
      hand(h.right, 'правая');
      if (second > 0.98 || hook < 0.02) hand(h.left, 'левая'); // между крюком и рукоятью кисть пуста
      // ───── вещи
      const cap = h.body, [rx, ry, rz, sin, cos] = h.root;
      const thing = (name: string, pts: Float32Array, at: Vec, q: number[], skip: readonly string[]): void => {
        let deep = 0, where = '', low = 9;
        const [x, y, z, w] = q;
        for (let i = 0; i < pts.length; i += 3) {
          const X = pts[i], Y = pts[i + 1], Z = pts[i + 2], a = 2 * (y * Z - z * Y), b = 2 * (z * X - x * Z), c = 2 * (x * Y - y * X), wx = at[0] + X + w * a + y * c - z * b, wy = at[1] + Y + w * b + z * a - x * c, wz = at[2] + Z + w * c + x * b - y * a;
          low = Math.min(low, wy);
          const mx = (wx - rx) * cos - (wz - rz) * sin, my = wy - ry, mz = (wx - rx) * sin + (wz - rz) * cos;
          for (let k = 0; k < CAPSULES.length; k++) { if (skip.includes(NAMES[k])) continue; const d = CAPSULES[k].r - segment(mx, my, mz, cap.at[k], cap.to[k]); if (d > deep) { deep = d; where = NAMES[k]; } }
        }
        note(`${name} в теле, мм`, deep * 1000); note(`${name} в земле, мм`, -low * 1000);
        if (deep > ALLOW.body) say(`${name} сквозь ${where} на ${(deep * 1000).toFixed(0)} мм`, deep);
        if (-low > ALLOW.ground) say(`${name} в земле на ${(-low * 1000).toFixed(0)} мм`, -low);
      };
      thing('оружие', weapon.p, h.weapon.at, h.weapon.turn, second > 0.5 ? [...HOLDS.R, ...HOLDS.L] : HOLDS.R);
      if (hook < 0.02 || hook > 0.98) thing('фонарь', lantern.p, h.lantern.at, h.lantern.turn, HOLDS.L);
      // фонарь и оружие друг о друга
      { const q = h.lantern.turn, dx = 2 * (q[0] * q[1] - q[3] * q[2]), dy = 1 - 2 * (q[0] ** 2 + q[2] ** 2), dz = 2 * (q[1] * q[2] + q[3] * q[0]), L = h.lantern.at, a = [L[0] - dx * 0.36, L[1] - dy * 0.36, L[2] - dz * 0.36], b = [L[0] - dx * 0.7, L[1] - dy * 0.7, L[2] - dz * 0.7], [x, y, z, w] = h.weapon.turn, W = h.weapon.at; let deep = 0;
        for (let i = 0; i < weapon.p.length; i += 3) { const X = weapon.p[i], Y = weapon.p[i + 1], Z = weapon.p[i + 2], e = 2 * (y * Z - z * Y), f = 2 * (z * X - x * Z), g = 2 * (x * Y - y * X); deep = Math.max(deep, 0.17 - segment(W[0] + X + w * e + y * g - z * f, W[1] + Y + w * f + z * e - x * g, W[2] + Z + w * g + x * f - y * e, a, b)); }
        note('оружие в фонаре, мм', deep * 1000); if (deep > ALLOW.body) say(`оружие в фонаре на ${(deep * 1000).toFixed(0)} мм`, deep); }
      if (s[C.fling] < 0.01 && hook < 0.02) { const q = h.lantern.turn, tilt = Math.abs(Math.asin(2 * (q[0] * q[1] + q[3] * q[2]))) * 57.3; note('наклон ручки фонаря, °', tilt); if (tilt > 3) say(`ручка фонаря наклонена на ${tilt.toFixed(1)}°`, tilt); }
      // ───── ткань и пол
      const skinned = (q: { p: Float32Array; skin: Uint8Array }, each: (x: number, y: number, z: number, bone: string) => void): void => {
        const w = h.world, R = RIG.rest;
        for (let i = 0; i < q.p.length; i += 3) { let X = 0, Y = 0, Z = 0; const k = q.skin[i + 2] / 255; for (const [b, m] of [[q.skin[i], k], [q.skin[i + 1], 1 - k]]) { if (m <= 0) continue; const t = b * 12, a = q.p[i] - R[b * 3], c = q.p[i + 1] - R[b * 3 + 1], d = q.p[i + 2] - R[b * 3 + 2]; X += m * (w[t] * a + w[t + 1] * c + w[t + 2] * d + w[t + 3]); Y += m * (w[t + 4] * a + w[t + 5] * c + w[t + 6] * d + w[t + 7]); Z += m * (w[t + 8] * a + w[t + 9] * c + w[t + 10] * d + w[t + 11]); } each(X, Y, Z, RIG.bones[k > 0.5 ? q.skin[i] : q.skin[i + 1]].name); }
      };
      let inCloth = 0, part = '', low = 9, hem = 9, tail = '', sunk = '';
      skinned(cloth, (x, y, z, b) => { if (y < hem) { hem = y; tail = b; } for (let k = 0; k < CAPSULES.length; k++) { const d = CAPSULES[k].r - segment(x, y, z, cap.at[k], cap.to[k]); if (d > inCloth) { inCloth = d; part = `${NAMES[k]} (${b})`; } } });
      for (const q of solid) skinned(q, (_x, y, _z, b) => { if (y < low) { low = y; sunk = b; } });
      note('ткань в теле, мм', inCloth * 1000); note('тело в земле, мм', -low * 1000); note('ткань в земле, мм', -hem * 1000);
      if (s[C.free] < 0.2 && inCloth > ALLOW.cloth) say(`ткань в ${part} на ${(inCloth * 1000).toFixed(0)} мм`, inCloth);
      if (-low > ALLOW.floor && !(s[C.free] > 0.2 && /^(hood|scarf)/.test(sunk))) say(`${sunk} в земле на ${(-low * 1000).toFixed(0)} мм`, -low);
      if (s[C.free] < 0.2 && -hem > ALLOW.floor) say(`${tail} в земле на ${(-hem * 1000).toFixed(0)} мм`, -hem);
      // ───── стопы: опорная точка неподвижна, нога дотягивается
      for (const n of ['L', 'R'] as const) {
        const f: Foot = h.feet[n], on = !f.up && s[C.free] < 0.02;
        if (on && last.on[n]) { const d = Math.hypot(f.x - last[n][0], f.z - last[n][1]); note('скольжение стопы, мм/кадр', d * 1000); if (d > ALLOW.slide) say(`стопа скользит ${(d * 1000).toFixed(0)} мм за кадр`, d); }
        if (on) { ankle(A, f); const t = RIG.index[`foot.${n}`] * 12, w = h.world, gx = w[t + 3] * cos + w[t + 11] * sin + rx, gy = w[t + 7] + ry, gz = -w[t + 3] * sin + w[t + 11] * cos + rz, d = Math.hypot(gx - A[0], gy - A[1], gz - A[2]); note('нога не достаёт, мм', d * 1000); if (d > 0.012) say(`нога не достаёт до опоры на ${(d * 1000).toFixed(0)} мм`, d); }
        last[n] = [f.x, f.z, 0]; last.on[n] = on;
      }
    }
    cut = st.until !== undefined; }
  }
  return { frames, problems, worst };
}
/** Коротко: по каждому нарушению худший кадр. */
export function summary(r: Report): string[] {
  const by = new Map<string, Problem & { n: number }>();
  for (const p of r.problems) { const k = `${p.scene}|${p.act}|${p.what.replace(/-?\d+(\.\d+)?/g, '#')}`, o = by.get(k); if (!o) by.set(k, { ...p, n: 1 }); else { o.n++; if (p.size > o.size) Object.assign(o, p); } }
  return [...by.values()].map((p) => `${p.scene}: ${p.act} ${p.time} с, кадров ${p.n}: ${p.what}`);
}
