// Arm inverse kinematics: the hand is already on the grip, find shoulder, elbow and forearm rotation within joint limits.
import { DEG, add, angle, clamp, cross, dot, len, lerp, mad, mirX, mul, norm, perp, sub } from './vec.js';
import { HAND } from './hand.js';
export const ARM = { upper: 0.32, fore: 0.25, clavicle: 0.055, rUpper: 0.1, rFore: 0.092, rCuff: 0.1, rHand: 0.1 };
// angles in degrees; hit: extreme strike point
export const LIMIT = { flex: 50, radial: 20, ulnar: 35, twist: 80, elbow: [35, 170], cross: { rest: [60, 120], wind: [60, 120], hit: [45, 135], end: [45, 135] }, gap: 0.003, dent: 0.002, tail: [0.05, 0.15] };
// hand relative to forearm: forearm rotation, flexion, deviation. Right arm; f forearm, u upper arm, X/Y/Z hand axes
export function wristAngles(f, u, X, Y, Z) {
  const t = perp(mul(u, -1), f), p = cross(t, f), M = [X, Y, Z].map((a) => [dot(a, f), dot(a, t), dot(a, p)]);
  // remove the shortest tilt f → X, the remainder around f is the forearm rotation
  const c = M[0][0], b = Math.hypot(M[0][1], M[0][2]), th = Math.acos(clamp(c, -1, 1)); let tw;
  { const ax = b > 1e-6 ? [0, -M[0][2] / b, M[0][1] / b] : [0, 0, 1], rot = (v) => { const s = Math.sin(-th), co = Math.cos(-th), k = dot(ax, v), w = cross(ax, v); return add(add(mul(v, co), mul(w, s)), mul(ax, k * (1 - co))); }, y = rot(M[1]); tw = Math.atan2(y[2], y[1]); }
  const ct = Math.cos(tw), st = Math.sin(tw), a = b > 1e-6 ? [M[0][1] / b, M[0][2] / b] : [0, 0], dv = a[0] * ct + a[1] * st, fl = -a[0] * st + a[1] * ct;
  return { twist: tw * DEG, flex: th * fl * DEG, dev: th * dv * DEG };
}
const over = (x, a, b) => Math.max(0, a - x, x - b);
export function violation(a, phase = 'rest', L = LIMIT) {
  const c = L.cross[phase]; return over(a.cross, ...c) + over(a.flex, -L.flex, L.flex) + over(a.dev, -L.ulnar, L.radial) + over(a.twist, -L.twist, L.twist) + over(a.elbow, ...L.elbow) + a.stretch * 300;
}
// o: side 'R'|'L', shoulder, at, axis, face, r, seat, turn, phase, body(x,y,z) distance to the body, pole where to pull the elbow, prev previous solution
export function solveArm(o) {
  const L = o.side === 'L', m = L ? mirX : (v) => v, S0 = m(o.shoulder), at = m(o.at), Y = norm(m(o.axis)), A = o.arm || ARM, body = o.body && (L ? (p) => o.body(-p[0], p[1], p[2]) : (p) => o.body(...p)), seat = o.seat || 0, pole = o.pole ? norm(m(o.pole)) : norm([-0.7, -0.75, -0.25]), phase = o.phase || 'rest';
  const X0 = perp(o.face ? m(o.face) : Math.abs(Y[2]) < 0.9 ? [0, 0, 1] : [0, -1, 0], Y), Z0 = cross(Y, X0), free = (o.turn ?? 180) >= 180;
  const at1 = (ph, ps) => {
    const X = add(mul(X0, Math.cos(ph)), mul(Z0, Math.sin(ph))), Z = cross(Y, X), W = mad(mad(at, X, -HAND.wrist - seat), Z, -(o.r + 0.027));
    // the clavicle brings the shoulder toward the target when the arm reaches far or up
    const v = sub(W, S0), far = clamp((len(v) - 0.36) / 0.2, 0, 1), S = mad(S0, norm(v), A.clavicle * far), D = sub(W, S), d = len(D), n = norm(D), dm = Math.sqrt(A.upper ** 2 + A.fore ** 2 - 2 * A.upper * A.fore * Math.cos(LIMIT.elbow[1] / DEG)), stretch = Math.max(0, d - dm), e = Math.min(d, dm);
    const ca = clamp((A.upper ** 2 + e * e - A.fore ** 2) / (2 * A.upper * e), -1, 1), h = A.upper * Math.sqrt(1 - ca * ca), q = perp(pole, n), w = cross(n, q), E = add(mad(S, n, A.upper * ca), add(mul(q, h * Math.cos(ps)), mul(w, h * Math.sin(ps)))), W1 = mad(S, n, e);
    const u = norm(sub(E, S)), f = norm(sub(W1, E)), a = wristAngles(f, u, X, Y, Z); a.elbow = 180 - angle(u, f); a.cross = angle(f, Y); a.stretch = stretch;
    let c = 4 * violation(a, phase) + 1.1 * (a.flex / 50) ** 2 + 0.9 * (a.dev / (a.dev > 0 ? 20 : 35)) ** 2 + 0.7 * (a.twist / 80) ** 2 + 0.35 * (1 - Math.cos(ps)) + (free ? 0 : 0.5 * (ph / 0.45) ** 2) + 2.5 * Math.max(0, E[1] - S[1] - 0.12);
    if (o.prev) c += 6 * len(sub(E, m(o.prev.elbow))) + 2 * (1 - dot(X, m(o.prev.X)));
    return { X, Y, Z, S, E, W: W1, f, u, a, c, ph, ps };
  };
  const hit = (s) => { if (!body) return 0; let k = 0; const p = (q, r) => { k += Math.max(0, r - body(q)); }; for (const t of [0.75, 1]) p(lerp(s.S, s.E, t), A.rUpper * 0.8); for (const t of [0.35, 0.7, 1]) p(lerp(s.E, s.W, t), A.rCuff * 0.95); p(at, A.rHand); p(mad(at, s.Y, 0.08), A.rHand * 0.8); p(mad(at, s.Y, -0.08), A.rHand * 0.8); return k; };
  const T = free ? Math.PI : (o.turn || 0) / DEG, np = free ? 48 : 9, list = [];
  for (let i = 0; i <= np; i++) for (let j = 0; j < 48; j++) list.push(at1(-T + (2 * T * i) / np, -Math.PI + (j / 48) * 2 * Math.PI));
  list.sort((a, b) => a.c - b.c); let best = null; const base = list[0].c;
  for (const s of list) { if (best && s.c > best.c) break; if (s.c > base + 400) break; s.c += 220 * hit(s); if (!best || s.c < best.c) best = s; }
  for (let st = 0.07, i = 0; i < 26; i++) { let ok = false; for (const [a, b] of [[st, 0], [-st, 0], [0, st], [0, -st], [st, st], [-st, -st]]) { const s = at1(clamp(best.ph + a, free ? -9 : -T, free ? 9 : T), best.ps + b); s.c += 220 * hit(s); if (s.c < best.c) { best = s; ok = true; } } if (!ok) st *= 0.6; }
  const b = best; return { side: L ? 'L' : 'R', shoulder: m(b.S), elbow: m(b.E), wrist: m(b.W), at: o.at, X: m(b.X), Y: m(b.Y), Z: m(b.Z), f: m(b.f), angles: b.a, turn: b.ph * DEG, hit: hit(b), cost: b.c, r: o.r, seat, phase };
}
