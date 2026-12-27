// Grip: the hand takes a point on the grip, inverse kinematics solves the elbow, limits from docs/GRIP.md.
import { V, clamp } from './core.js';
export const ARM = { up: 0.29, fore: 0.24 }, WR = [-0.215, 0, -0.075], DEG = 180 / Math.PI;
export const LIM = { rest: [60, 120], hit: [45, 135], flex: 50, radial: 20, ulnar: 35, pron: 80, elbow: [35, 170] };
const perp = (v, n) => V.norm(V.sub(v, V.mul(n, V.dot(v, n)))), ang = (a, b) => Math.acos(clamp(V.dot(V.norm(a), V.norm(b)), -1, 1)) * DEG;
// hand axes: X from wrist to fingers, Y along the grip to the working end (thumb side), -Z back of the hand
export const hand = (G, d, psi, side) => { const a = perp(Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [0, 0, 1], d), b = V.cross(d, a), X = V.add(V.mul(a, Math.cos(psi)), V.mul(b, Math.sin(psi))), c = V.cross(X, d), Z = side < 0 ? V.mul(c, -1) : c; return { X, Y: d, Z, G, W: V.add(G, V.add(V.mul(X, WR[0]), V.mul(Z, WR[2]))) }; };
export function angles(S, E, h) {
  const f = V.norm(V.sub(h.W, E)), u = V.sub(S, E), fx = V.dot(f, h.X), fy = V.dot(f, h.Y), fz = V.dot(f, h.Z), n = perp(u, f), y = perp(h.Y, f);
  return { grip: ang(f, h.Y), flex: Math.atan2(fz, fx) * DEG, dev: Math.asin(clamp(fy, -1, 1)) * DEG, pron: ang(n, y), elbow: ang(u, V.mul(f, 1)), f }; // dev > 0: toward the little finger, < 0: toward the thumb
}
export const cost = (a, hit) => { const L = hit ? LIM.hit : LIM.rest, o = (x, m) => Math.max(0, x - m) ** 2 * 3; return (a.flex / 28) ** 2 + (a.dev > 0 ? a.dev / 30 : a.dev / 16) ** 2 + (a.pron / 60) ** 2 + o(L[0] + 2, a.grip) + o(a.grip, L[1] - 2) + o(Math.abs(a.flex), LIM.flex - 4) + o(a.dev, LIM.ulnar - 2) + o(-a.dev, LIM.radial - 2) + o(a.pron, LIM.pron - 4) + o(a.elbow, LIM.elbow[1] - 6) + o(LIM.elbow[0] + 10, a.elbow); };
export function solveArm(S, A, side, n = 60) { // A: grip, dir, hit, pole
  const d = V.norm(A.dir), po = V.norm(A.pole || [side * 0.55, -0.75, -0.45]); let best = null;
  const go = (psi, phi) => { const h = hand(A.grip, d, psi, side), v = V.sub(h.W, S), D = V.len(v); if (D > ARM.up + ARM.fore - 1e-3 || D < 0.08) return; const e = V.mul(v, 1 / D), q = (ARM.up ** 2 - ARM.fore ** 2 + D * D) / (2 * D), r = Math.sqrt(Math.max(0, ARM.up ** 2 - q * q)), a = perp(po, e), b = V.cross(e, a), E = V.add(S, V.add(V.mul(e, q), V.add(V.mul(a, r * Math.cos(phi)), V.mul(b, r * Math.sin(phi))))), an = angles(S, E, h), c = cost(an, A.hit) + 1.2 * (1 - Math.cos(phi)) + 40 * Math.max(0, -side * (E[0] - S[0]) - 0.02); if (!best || c < best.c) best = { c, h, E, psi, phi, ...an }; };
  for (let i = 0; i < n; i++) for (let j = -8; j <= 8; j++) go((i / n) * 6.28318, j * 0.16);
  if (!best) throw new Error('the hand does not reach the grip'); for (let k = 0, s = 0.06; k < 12; k++, s *= 0.7) { const { psi, phi } = best; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) go(psi + a * s, phi + b * s); }
  return best;
}
export const legal = (a, hit) => { const L = hit ? LIM.hit : LIM.rest; return a.grip >= L[0] && a.grip <= L[1] && Math.abs(a.flex) <= LIM.flex && a.dev <= LIM.ulnar && a.dev >= -LIM.radial && a.pron <= LIM.pron && a.elbow >= LIM.elbow[0] && a.elbow <= LIM.elbow[1]; };
