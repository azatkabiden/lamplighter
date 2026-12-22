// Герой A2 → формат сцены: грани как есть, к ним расстояния до рёбер, знак ребра, сглаженная нормаль и трассированное затенение.
import { hero, POSE } from './a2/hero.js';
import { clamp, V } from './core.js';
export const HM = { base: 20, cloth: 20, leather: 21, metal: 22, skin: 23, hair: 24, eye: 25, wood: 26, plain: 27 };
// ---------- затенение: дерево треугольников и пучок лучей ----------
function bvh(tr) {
  const n = tr.length / 9, id = Uint32Array.from({ length: n }, (_, i) => i), ce = new Float32Array(n * 3), nodes = [];
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) ce[i * 3 + k] = (tr[i * 9 + k] + tr[i * 9 + 3 + k] + tr[i * 9 + 6 + k]) / 3;
  const make = (a, b) => {
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = a; i < b; i++) for (let q = 0; q < 9; q++) { const v = tr[id[i] * 9 + q], k = q % 3; if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; }
    const me = nodes.length; nodes.push({ lo, hi, a, b, l: -1, r: -1 }); if (b - a <= 4) return me; const d = hi.map((v, k) => v - lo[k]), ax = d[0] > d[1] && d[0] > d[2] ? 0 : d[1] > d[2] ? 1 : 2; id.subarray(a, b).sort((x, y) => ce[x * 3 + ax] - ce[y * 3 + ax]); const m = (a + b) >> 1; nodes[me].l = make(a, m); nodes[me].r = make(m, b); return me;
  }; make(0, n);
  return (o, d, far) => { // ближайшее пересечение
    const iv = d.map((v) => 1 / (Math.abs(v) < 1e-9 ? 1e-9 : v)), st = [0]; let best = far;
    while (st.length) { const N = nodes[st.pop()]; let t0 = 0, t1 = best; for (let k = 0; k < 3; k++) { let a = (N.lo[k] - o[k]) * iv[k], b = (N.hi[k] - o[k]) * iv[k]; if (a > b) [a, b] = [b, a]; if (a > t0) t0 = a; if (b < t1) t1 = b; } if (t0 > t1) continue; if (N.l >= 0) { st.push(N.l, N.r); continue; }
      for (let i = N.a; i < N.b; i++) { const q = id[i] * 9, ax = tr[q], ay = tr[q + 1], az = tr[q + 2], e1x = tr[q + 3] - ax, e1y = tr[q + 4] - ay, e1z = tr[q + 5] - az, e2x = tr[q + 6] - ax, e2y = tr[q + 7] - ay, e2z = tr[q + 8] - az, px = d[1] * e2z - d[2] * e2y, py = d[2] * e2x - d[0] * e2z, pz = d[0] * e2y - d[1] * e2x, det = e1x * px + e1y * py + e1z * pz; if (Math.abs(det) < 1e-13) continue; const f = 1 / det, sx = o[0] - ax, sy = o[1] - ay, sz = o[2] - az, u = (sx * px + sy * py + sz * pz) * f; if (u < 0 || u > 1) continue; const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x, v = (d[0] * qx + d[1] * qy + d[2] * qz) * f; if (v < 0 || u + v > 1) continue; const t = (e2x * qx + e2y * qy + e2z * qz) * f; if (t > 1e-4 && t < best) best = t; } }
    return best; };
}
export function bakeHero(pose, o = {}) {
  const m = hero({ pose: POSE[pose] }), models = [m, m.lamp], solid = [], out = {}; let tris = 0;
  for (const M of models) for (const [k, B] of Object.entries(M.b)) if (!/glass|glow/.test(k)) for (const v of B.p) solid.push(v);
  const cast = bvh(Float32Array.from(solid)), NR = 72, FAR = 0.5, dirs = Array.from({ length: NR }, (_, i) => { const r = Math.sqrt((i + 0.5) / NR), a = i * 2.39996; return [Math.cos(a) * r, Math.sin(a) * r, Math.sqrt(1 - r * r)]; }), cache = new Map();
  const ao = (p, n) => {
    const key = p.concat(n).map((v) => Math.round(v * 2000)).join(); let r = cache.get(key); if (r !== undefined) return r;
    const t = V.norm(V.cross(n, Math.abs(n[1]) < 0.8 ? [0, 1, 0] : [1, 0, 0])), b = V.cross(n, t), q = V.add(p, V.mul(n, 0.005)); let s = 0;
    for (const d of dirs) { const w = [0, 1, 2].map((k) => t[k] * d[0] + b[k] * d[1] + n[k] * d[2]); let h = cast(q, w, FAR); if (w[1] < -0.02) h = Math.min(h, Math.max(0, q[1]) / -w[1]); s += h >= FAR ? 1 : (h / FAR) ** 0.8; }
    cache.set(key, (r = s / NR)); return r;
  };
  for (const M of models) for (const [k, B] of Object.entries(M.b)) {
    const n = B.p.length / 9; tris += n; const layer = /glass/.test(k) ? 'glass' : k === 'glow' ? 'hglow' : 'main';
    const g = (out[layer] ??= { pos: [], nor: [], col: [], bake: [], uvw: [], ed: [], es: [], sn: [] }), P = (t, c) => [B.p[t * 9 + c * 3], B.p[t * 9 + c * 3 + 1], B.p[t * 9 + c * 3 + 2]], q = (p) => p.map((v) => Math.round(v * 2e4)).join();
    const edge = new Map(), sm = new Map(), fn = [], ct = [], ks = [];
    for (let t = 0; t < n; t++) { const C = [0, 1, 2].map((c) => P(t, c)), N = [B.n[t * 9], B.n[t * 9 + 1], B.n[t * 9 + 2]], ar = V.len(V.cross(V.sub(C[1], C[0]), V.sub(C[2], C[0]))); fn.push(N); ct.push(V.mul(V.add(V.add(C[0], C[1]), C[2]), 1 / 3)); const K = C.map((p) => B.part[t] + '|' + q(p)); ks.push(K);
      for (let c = 0; c < 3; c++) { const a = K[(c + 1) % 3], b = K[(c + 2) % 3], e = a < b ? a + '_' + b : b + '_' + a; (edge.get(e) || edge.set(e, []).get(e)).push(t); const u = V.norm(V.sub(C[(c + 1) % 3], C[c])), w = V.norm(V.sub(C[(c + 2) % 3], C[c])), an = Math.acos(clamp(V.dot(u, w), -1, 1)) * (ar > 0 ? 1 : 0), s = sm.get(K[c]) || sm.set(K[c], [0, 0, 0]).get(K[c]); for (let j = 0; j < 3; j++) s[j] += N[j] * an; } }
    if (k === 'skin') { // румянец переходит плавно, а не пятнами по граням
      const vc = new Map(); for (let t = 0; t < n; t++) for (let c = 0; c < 3; c++) { const e = vc.get(ks[t][c]) || vc.set(ks[t][c], [0, 0, 0, 0]).get(ks[t][c]); for (let j = 0; j < 3; j++) e[j] += B.c[t * 9 + c * 3 + j]; e[3]++; }
      for (let t = 0; t < n; t++) for (let c = 0; c < 3; c++) { const e = vc.get(ks[t][c]); for (let j = 0; j < 3; j++) B.c[t * 9 + c * 3 + j] += (e[j] / e[3] - B.c[t * 9 + c * 3 + j]) * 0.85; }
    }
    for (let t = 0; t < n; t++) {
      const C = [0, 1, 2].map((c) => P(t, c)), N = fn[t], A2 = V.len(V.cross(V.sub(C[1], C[0]), V.sub(C[2], C[0]))), S = [0, 0, 0], L = [0, 1, 2].map((c) => V.len(V.sub(C[(c + 1) % 3], C[(c + 2) % 3])) || 1e-6), D = L.map((l) => A2 / l), inr = A2 / (L[0] + L[1] + L[2]);
      for (let c = 0; c < 3; c++) { const a = ks[t][(c + 1) % 3], b = ks[t][(c + 2) % 3], z = edge.get(a < b ? a + '_' + b : b + '_' + a).find((x) => x !== t); if (z === undefined || B.face[z] === B.face[t]) { D[c] = 9; continue; } const an = Math.acos(clamp(V.dot(N, fn[z]), -1, 1)), cx = V.dot(N, V.sub(ct[z], ct[t])) < 0; S[c] = an < 0.05 ? 0 : (cx ? 1 : -1) * clamp((an - 0.05) * 1.3); if (an < 0.02) D[c] = 9; }
      for (let c = 0; c < 3; c++) { let sn = V.norm(sm.get(ks[t][c])); if (V.dot(sn, N) < 0.1) sn = N; g.pos.push(...C[c]); g.nor.push(...N); g.col.push(B.c[t * 9 + c * 3], B.c[t * 9 + c * 3 + 1], B.c[t * 9 + c * 3 + 2]); g.bake.push(layer === 'main' ? ao(C[c], sn) : 1, inr, 0, HM[k] ?? 20); const u = C[c]; g.uvw.push(u[0], u[1], u[2]); const d = [9, 9, 9]; for (let j = 0; j < 3; j++) d[j] = D[j] === 9 ? 9 : j === c ? D[j] : 0; g.ed.push(...d); g.es.push(...S); g.sn.push(...sn); }
    }
  }
  return { groups: out, meta: { lamp: m.light, head: m.head, hit: m.hit, face: m.face, tris, check: m.check, hands: Object.fromEntries(Object.entries(m.sol.hands).map(([k, h]) => [k, { at: h.at, X: h.X, Y: h.Y, Z: h.Z, elbow: h.elbow, item: h.item.key }])) } };
}
