// Готовые сетки: полотнища ткани, пряди, вязаные жгуты. Координаты росписи в метрах, без искажений.
import { V, clamp, mix, bez } from './core.js';
export function finish(m) { // нормали по весу граней, склейка одинаковых точек, выпуклость и вогнутость
  const n = m.pos.length / 3, key = new Map(), id = new Int32Array(n), rep = []; for (let i = 0; i < n; i++) { const k = [0, 1, 2].map((q) => Math.round(m.pos[i * 3 + q] * 2e4)).join(); let g = key.get(k); if (g === undefined) { key.set(k, (g = rep.length)); rep.push(i); } id[i] = g; }
  const N = new Float64Array(rep.length * 3), P = (i) => [m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]], C = new Float64Array(rep.length), W = new Float64Array(rep.length);
  for (let t = 0; t < m.idx.length; t += 3) { const a = P(m.idx[t]), b = P(m.idx[t + 1]), c = P(m.idx[t + 2]), q = V.cross(V.sub(b, a), V.sub(c, a)); for (let k = 0; k < 3; k++) { const g = id[m.idx[t + k]]; N[g * 3] += q[0]; N[g * 3 + 1] += q[1]; N[g * 3 + 2] += q[2]; } }
  for (let g = 0; g < rep.length; g++) { const v = V.norm([N[g * 3], N[g * 3 + 1], N[g * 3 + 2]]); N.set(v, g * 3); }
  for (let t = 0; t < m.idx.length; t += 3) for (let k = 0; k < 3; k++) { const a = m.idx[t + k], b = m.idx[t + (k + 1) % 3], d = V.sub(P(b), P(a)), l = V.len(d); if (l < 1e-6) continue; for (const [u, s] of [[id[a], 1], [id[b], -1]]) { C[u] += (s * (d[0] * N[u * 3] + d[1] * N[u * 3 + 1] + d[2] * N[u * 3 + 2])) / l; W[u]++; } }
  m.nor = []; m.ed = []; m.cv = []; const k = m.curv ?? 2.4; for (let i = 0; i < n; i++) { const g = id[i], c = W[g] ? C[g] / W[g] : 0; m.nor.push(N[g * 3], N[g * 3 + 1], N[g * 3 + 2]); m.ed.push(clamp(-c * k - 0.05)); m.cv.push(clamp(c * k)); } return m;
}
// полотнище: fn(u,v) → точка [x,y,z,затенение]; кромки по u=0, u=1 и v=1 подвёрнуты валиком
export function sheet(fn, nu, nv, o = {}) {
  const m = { pos: [], uvw: [], ao: [], idx: [], curv: o.curv }, W = nu + 1, G = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) G.push(fn(i / nu, o.vmap ? o.vmap(j / nv) : j / nv));
  const at = (i, j) => G[i + j * W], D = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), Lu = [0]; for (let i = 1; i <= nu; i++) Lu.push(Lu[i - 1] + D(at(i, nv), at(i - 1, nv)));
  for (let j = 0; j <= nv; j++) { const row = [0]; for (let i = 1; i <= nu; i++) row.push(row[i - 1] + D(at(i, j), at(i - 1, j))); for (let i = 0; i <= nu; i++) { let dv = 0; for (let k = j; k < nv; k++) dv += D(at(i, k), at(i, k + 1)); const p = at(i, j); m.pos.push(p[0], p[1], p[2]); m.ao.push(p[3] ?? 1); m.uvw.push(Lu[i], dv, o.closed || o.side === false ? 9 : Math.min(row[i], row[nu] - row[i])); } }
  const fl = o.flip; for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = i + j * W, b = a + 1, c = a + W, d = c + 1; const q = (i + j) & 1 ? [a, c, b, b, c, d] : [a, c, d, a, d, b]; fl ? m.idx.push(q[0], q[2], q[1], q[3], q[5], q[4]) : m.idx.push(...q); }
  finish(m); const r = o.hem ?? 0.011; if (r) { // валик подгиба
    const path = []; if (!o.closed && o.side !== false) for (let j = 0; j < nv; j++) path.push([0, j]); for (let i = 0; i <= nu; i++) path.push([i, nv]); if (!o.closed && o.side !== false) for (let j = nv - 1; j >= 0; j--) path.push([nu, j]);
    const S = o.hemN || 5, b0 = m.pos.length / 3, cen = path.map(([i, j]) => at(i, j)), len = [0]; for (let k = 1; k < path.length; k++) len.push(len[k - 1] + D(cen[k], cen[k - 1]));
    const pos = [], nor = [], n0 = m.pos.length / 3; path.forEach(([i, j], k) => { const g = i + j * W, N = [m.nor[g * 3], m.nor[g * 3 + 1], m.nor[g * 3 + 2]], T = V.norm(V.sub(cen[Math.min(k + 1, cen.length - 1)], cen[Math.max(0, k - 1)])), B = V.norm(V.cross(T, N)); for (let q = 0; q <= S; q++) { const a = (q / S) * 6.28318, d = V.add(V.mul(N, Math.cos(a)), V.mul(B, Math.sin(a))), p = V.add(cen[k], V.mul(d, r)); m.pos.push(...p); m.nor.push(...d); m.uvw.push(len[k], 0.0065 + 0.004 * Math.cos(a), 9); m.ao.push(1); m.ed.push(0.25); m.cv.push(0); } if (k) for (let q = 0; q < S; q++) { const a = b0 + (k - 1) * (S + 1) + q, b = a + S + 1; m.idx.push(a, a + 1, b + 1, a, b + 1, b); } });
  }
  return m;
}
// жгут вдоль точек: sec(t, угол) → [вбок, вверх]; up задаёт верх сечения
export function rope(P, S, sec, o = {}) {
  const n = P.length, m = { pos: [], uvw: [], ao: [], idx: [], curv: o.curv ?? 1.2 }, L = [0]; for (let i = 1; i < n; i++) L.push(L[i - 1] + V.len(V.sub(P[i], P[i - 1])));
  for (let i = 0; i < n; i++) { const t = L[i] / L[n - 1], a = o.closed ? P[(i - 1 + n - 1) % (n - 1)] : P[Math.max(0, i - 1)], b = o.closed ? P[(i + 1) % (n - 1)] : P[Math.min(n - 1, i + 1)], T = V.norm(V.sub(b, a)), up = typeof o.up === 'function' ? o.up(t, P[i]) : o.up || [0, 1, 0], s = V.norm(V.cross(T, up)), u = V.cross(s, T); let w = 0, prev = null;
    for (let j = 0; j <= S; j++) { const an = (j / S) * 6.28318, [x, y, sh] = sec(t, an, i), p = V.add(P[i], V.add(V.mul(s, x), V.mul(u, y))); if (prev) w += V.len(V.sub(p, prev)); prev = p; m.pos.push(...p); m.uvw.push(w + (o.u0 || 0), L[i] + (o.v0 || 0), o.z ?? 0); m.ao.push(sh ?? 1); }
    if (i) for (let j = 0; j < S; j++) { const a0 = (i - 1) * (S + 1) + j, b0 = a0 + S + 1; m.idx.push(a0, b0 + 1, a0 + 1, a0, b0, b0 + 1); } }
  return finish(m);
}
export const curve = (P, n) => { const o = []; for (let i = 0; i <= n; i++) { const f = (i / n) * (P.length - 1), k = Math.min(P.length - 2, Math.floor(f)), t = f - k, a = P[Math.max(0, k - 1)], b = P[k], c = P[k + 1], d = P[Math.min(P.length - 1, k + 2)]; o.push([0, 1, 2].map((q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t ** 3))); } return o; };
export const join = (...ms) => { const o = { pos: [], nor: [], uvw: [], ao: [], ed: [], cv: [], idx: [] }; for (const m of ms) { const b = o.pos.length / 3; for (const k of ['pos', 'nor', 'uvw', 'ao', 'ed', 'cv']) for (const v of m[k]) o[k].push(v); for (const t of m.idx) o.idx.push(b + t); } return o; };
export const xform = (m, X, pt) => { const n = m.pos.length / 3, a = X.m; for (let i = 0; i < n; i++) { const p = pt(X, [m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]]), q = [m.nor[i * 3], m.nor[i * 3 + 1], m.nor[i * 3 + 2]]; for (let k = 0; k < 3; k++) { m.pos[i * 3 + k] = p[k]; m.nor[i * 3 + k] = a[k * 3] * q[0] + a[k * 3 + 1] * q[1] + a[k * 3 + 2] * q[2]; } } return m; };
export const mirrorX = (m) => { const o = { ...m, pos: m.pos.map((v, i) => (i % 3 ? v : -v)), nor: m.nor.map((v, i) => (i % 3 ? v : -v)), idx: [] }; for (let t = 0; t < m.idx.length; t += 3) o.idx.push(m.idx[t], m.idx[t + 2], m.idx[t + 1]); return o; };
