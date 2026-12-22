// Сборка поляны, свет, частицы, постобработка и съёмка.
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { V, TAU, Model, applyM, boxPlanes, chamfer, clamp, cmix, cmul, convex, fbm, h2, h3, mix, mtx, noise, pick, prismPlanes, reseed, rgb, rnd, rr, ss, stone, disc } from './core.js';
import { simplify } from './sdf.js';
import { C } from './props.js';
import * as AR from './arch.js';
import * as NA from './nature.js';
import { hero, POSE } from './hero.js';
import { brute, small } from './mobs.js';
import { materials } from './render.js';
import * as L1 from './layout.js';

// ---------- рельеф (та же долина, что в раунде 1) ----------
const TP = [-4.2, -7.6], WATER = -0.46, HP = [0.5, -0.4], RU = [5.6, -4.6], RUr = -0.55;
const pathX = (z) => -3.6 * ss(1, -7, z) + 0.9 * Math.sin(z * 0.42 + 0.6) * ss(-8, -2, z);
const streamZ = (x) => 4.4 + 0.28 * x + 0.75 * Math.sin(x * 0.55);
const streamD = (x, z) => Math.abs(z - streamZ(x)) / 1.05;
const pathD = (x, z) => { const a = z < -7.2 ? 9 : Math.abs(x - pathX(z)), t = Math.hypot(x - TP[0], z - TP[1]); return Math.min(a, Math.max(0, t - 1.6)); };
const edgeW = (x, z) => 1.08 + (fbm(x * 1.1 + 4, z * 1.1) - 0.5) * 0.9 + (noise(x * 3.7, z * 3.7) - 0.5) * 0.16;
const base = (x, z) => {
  let h = (fbm(x * 0.35 + 9, z * 0.35) - 0.5) * 0.5; const rim = Math.max(ss(7.5, 15, Math.abs(x - 0.5)), ss(-10, -20, z));
  h += rim * ss(1.0, 4.2, streamD(x, z)) * (1.6 + fbm(x * 0.16, z * 0.16 + 4) * 3.6);
  h *= 1 - 0.85 * ss(1.8, 0.6, pathD(x, z)); const t = Math.hypot(x - TP[0], z - TP[1]); h = mix(h, 0.35, ss(3.6, 2, t));
  const c = Math.cos(RUr), s = Math.sin(RUr), dx = x - RU[0], dz = z - RU[1], u = c * dx - s * dz, w = s * dx + c * dz; // площадка руин
  const near = ss(1.8, 0.7, Math.abs(w)) * ss(-3.4, -2.2, u) * ss(6, 4.6, u); return mix(h, base0, near);
};
let base0 = 0; base0 = (fbm(5.6 * 0.35 + 9, -4.6 * 0.35) - 0.5) * 0.5 + 0.02;
const height = (x, z) => {
  let h = base(x, z); const d = streamD(x, z);
  h -= 0.1 * ss(0.07, -0.07, pathD(x, z) - edgeW(x, z)) * ss(1.2, 1.7, d); // тропа утоплена, у травы бровка
  const lip = 1.36 + (noise(x * 1.6, z * 1.6 + 8) - 0.5) * 0.3;
  h -= 0.62 * ss(lip, lip - 0.3, d) + 0.42 * ss(lip - 0.28, 0.35, d);
  return h;
};
function ground(m) {
  const ax = (lo, a, b, hi, s) => { const r = []; let x = a, k = s; const L = []; while (x > lo) { k = Math.min(2.4, k * 1.22); x -= k; L.push(x); } r.push(...L.reverse()); for (x = a; x < b; x += s) r.push(x); k = s; while (x < hi) { r.push(x); k = Math.min(2.4, k * 1.22); x += k; } r.push(x); return r; };
  const X = ax(-44, -11, 11.5, 44, 0.115), Z = ax(-58, -11, 8.8, 26, 0.115), nx = X.length, nz = Z.length, P = new Float64Array(nx * nz * 3), F = [];
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = X[i], z = Z[j], q = (j * nx + i) * 3; P[q] = x; P[q + 1] = height(x, z) + (pathD(x, z) < 1 ? 0.03 : 0.09) * (noise(x * 1.9, z * 1.9) - 0.5); P[q + 2] = z; }
  for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1; if ((i + j) % 2) F.push(a, c, b, b, c, d); else F.push(a, c, d, a, d, b); }
  const g = simplify(P, F, { tris: 21000, tol: 0, len: 6e-5, abs: 0.05, maxLen: (x, z) => 1.05 + 0.35 * Math.max(0, Math.abs(x) - 11, -11 - z, z - 9) }); g.smooth = true;
  m.add(g, (p, n) => {
    const [x, y, z] = p, f = fbm(x * 0.5, z * 0.5), d = streamD(x, z), pd = pathD(x, z), e = edgeW(x, z);
    let c = cmix(cmix('#4b8050', '#74a052', ss(0.42, 0.62, f)), '#35705a', ss(0.45, 0.25, f)); c = cmul(c, 0.93 + 0.14 * h3(x, z, 2));
    const dirt = cmul(cmix('#a88d6b', '#8a7055', fbm(x * 1.7, z * 1.7 + 3)), 0.93 + 0.12 * h3(z, x, 5)), edge = '#6a5140';
    if (pd < e + 0.02) c = pd > e - 0.1 || n[1] < 0.86 ? cmix(edge, dirt, 0.25) : dirt; else if (n[1] < 0.72 && pd < e + 0.3) c = edge;
    if (d < 1.42) { const b = cmix(cmix('#6b5340', '#94795a', ss(-0.12, -0.3, y)), '#5b4b46', ss(WATER + 0.12, WATER - 0.05, y)); if (n[1] < 0.8 || y < WATER + 0.3) c = cmul(b, 0.92 + 0.16 * h3(x, y, z)); }
    return c;
  }, { b: 'ground', v: 0 });
}
function flagstones(m) { // плитняк: ячейки Вороного, поэтому камни не налезают друг на друга
  reseed(2101); const S = []; for (let z = -6.0; z < 2.35; z += 0.47) for (const o of [-0.58, 0, 0.58]) { const x = pathX(z) + o + rr(-0.13, 0.13), zz = z + rr(-0.13, 0.13) + (o ? 0 : 0.23); S.push([x, zz]); }
  for (const [x, z] of S) {
    if (pathD(x, z) > edgeW(x, z) - 0.16 || rnd() < 0.1) continue; const P = [], R = rr(0.24, 0.31), n = 9, a0 = rnd(); for (let i = 0; i < n; i++) { const a = a0 + (i / n) * TAU; P.push([Math.cos(a), 0, Math.sin(a), R * rr(0.88, 1.08)]); }
    for (const [u, w] of S) { const dx = u - x, dz = w - z, l = Math.hypot(dx, dz); if (l < 0.01 || l > 0.8) continue; P.push([dx / l, 0, dz / l, l / 2 - 0.022]); }
    const up = V.norm([rr(-0.05, 0.05), 1, rr(-0.05, 0.05)]); P.push([...up, 0.045, 'top'], [0, -1, 0, 0.16]); const c = cmul(cmix(pick(C.rock), '#9c8f86', rnd() * 0.6), rr(0.92, 1.1));
    m.add(chamfer(P, 0.024, { rough: 0.45, chips: rnd() < 0.3 ? 1 : 0 }), c, { p: [x, height(x, z) + rr(0.0, 0.02), z], v: 0.03 });
  }
}
function water(m, lit) {
  reseed(2201); const nx = 170, nz = 15, v = [], f = []; const X = (i) => mix(-30, 26, i / nx), Zf = (i, j) => streamZ(X(i)) + mix(-1.62, 1.62, j / nz);
  for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) { const x = X(i) + (j % 2 ? 0.16 : 0) + rr(-0.04, 0.04), z = streamZ(x) + mix(-1.62, 1.62, j / nz) + (j && j < nz ? rr(-0.03, 0.03) : 0); v.push([x, WATER + 0.028 * (noise(x * 2.2, z * 3.4) - 0.5) + 0.014 * Math.sin(x * 2.4 + z * 5), z]); }
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const a = i * (nz + 1) + j, b = a + nz + 1; if ((i + j) % 2) f.push([a, a + 1, b + 1], [a, b + 1, b]); else f.push([a, a + 1, b], [a + 1, b + 1, b]); }
  const deep = lit ? '#2f7f95' : '#1b4a86', shal = lit ? '#76c2bd' : '#3f8fc0';
  m.add({ v, f }, (p, n) => { const d = WATER - height(p[0], p[2]); return cmix(cmix(shal, deep, ss(0.02, 0.36, d)), lit ? '#a5dcd0' : '#5fb0d8', clamp((n[0] * 0.8 - n[2]) * 4) * 0.4); }, { b: 'water', v: 0.05 });
  // пена у берега и вторая тонкая линия
  const fo = lit ? '#f3efe2' : '#a9cdf0', shore = (x, s) => { let a = 0.3, b = 1.7; for (let i = 0; i < 14; i++) { const t = (a + b) / 2; height(x, streamZ(x) + s * t * 1.05) < WATER ? (a = t) : (b = t); } return streamZ(x) + s * a * 1.05; };
  for (const s of [-1, 1]) for (const [off, w0, gap, y, k] of [[-0.04, 0.19, 0.26, 0.022, 1], [0.24, 0.035, 0.62, 0.02, 0.8]]) {
    let row = []; const flush = () => { if (row.length > 2) { const V0 = [], F = []; row.forEach(([x, z, w], i) => { const e = i === 0 || i === row.length - 1 ? 0.15 : 1; V0.push([x, WATER + y, z], [x, WATER + y, z - s * w * e]); if (i) { const a = (i - 1) * 2; F.push(s > 0 ? [a, a + 2, a + 3, a + 1] : [a, a + 1, a + 3, a + 2]); } }); m.add({ v: V0, f: F.map((q) => q.slice().reverse()) }, cmul(fo, k), { b: 'foam', v: 0.06 }); } row = []; };
    for (let x = -13; x < 13; x += 0.17) { if (noise(x * 0.9 + s * 7 + off * 30, 4) < gap) { flush(); continue; } row.push([x, shore(x, s) - s * off - s * 0.03 * Math.sin(x * 3), w0 * (0.55 + 0.9 * noise(x * 2.7, s * 3))]); } flush();
  }
  // струи по течению
  for (let i = 0; i < 46; i++) { const x = rr(-12, 11), z = streamZ(x) + rr(-0.7, 0.7), l = rr(0.18, 0.5), w = rr(0.012, 0.03), sl = 0.28 + 0.41 * Math.cos(x * 0.55), d = V.norm([1, 0, sl]), q = [-d[2], 0, d[0]], c = [x, WATER + 0.03, z]; m.add({ v: [V.mad(c, d, -l), V.mad(c, q, w), V.mad(c, d, l), V.mad(c, q, -w)], f: [[0, 1, 2, 3]] }, cmul(fo, 0.75), { b: 'foam', v: 0.1 }); }
}
const ring = (m, x, z, r, lit) => { const n = 14, v = [], f = []; for (let i = 0; i < n; i++) { const a = (i / n) * TAU, k = r * rr(0.95, 1.06); v.push([x + Math.cos(a) * k, WATER + 0.027, z + Math.sin(a) * k], [x + Math.cos(a) * (k + rr(0.025, 0.06)), WATER + 0.027, z + Math.sin(a) * (k + 0.05)]); } for (let i = 0; i < n; i++) { if (i % 5 === 4) continue; const a = i * 2, b = ((i + 1) % n) * 2; f.push([a, b, b + 1, a + 1]); } m.add({ v, f }, lit ? '#f3efe2' : '#a9cdf0', { b: 'foam' }); };

// ---------- сцена ----------
function build(lit) {
  const scene = new THREE.Scene(), mats = materials({ lum: lit ? 0.3 : 0.75, shroom: lit ? 0.12 : 0.4 }); mats.foam = mats.leaf; let tris = 0; const inst = {}, count = {};
  const put = (geos, o = {}) => { for (const [k, g] of Object.entries(geos)) { const ms = o.M ? new THREE.InstancedMesh(g, mats[k], o.M.length) : new THREE.Mesh(g, mats[k]); if (o.M) { o.M.forEach((q, i) => ms.setMatrixAt(i, q)); if (o.C) o.C.forEach((q, i) => ms.setColorAt(i, new THREE.Color(...q))); ms.frustumCulled = false; } ms.castShadow = o.cast !== false && !/glow|glass|foam|ground|water|grass/.test(k); ms.receiveShadow = !/glow/.test(k); if (k === 'glass' || k === 'glassOn') ms.renderOrder = 2; ms.userData.noAO = /glow|glass/.test(k); scene.add(ms); tris += (g.attributes.position.count / 3) * (o.M ? o.M.length : 1); } };
  const add = (name, md, M, c, o = {}) => { (inst[name] ??= { md, M: [], C: [], o }).M.push(M); inst[name].C.push(c || [1, 1, 1]); };
  const S = new Model(); ground(S); flagstones(S);
  const W = new Model(); water(W, lit); put(W.geos(), { cast: false });
  S.at([TP[0], 0.3, TP[1]], [0, 0.62, 0], 0.98, () => AR.tower(S, lit));
  const bz = streamZ(pathX(4.4)), bx = pathX(bz); S.at([bx, 0.13, bz], [0, -0.12, 0], () => AR.bridge(S));
  { const c = Math.cos(-0.12), s = Math.sin(-0.12); const Q = new Model(); for (const a of [-1.115, 1.115]) for (const b of [-0.63, 0.63]) ring(Q, bx + a * c + b * s, bz - a * s + b * c, 0.13, lit); put(Q.geos(), { cast: false }); }
  { const c = Math.cos(RUr), s = Math.sin(RUr), y0 = base0 - 0.02; S.at([RU[0], y0, RU[1]], [0, RUr, 0], () => AR.ruins(S, (x, z) => height(RU[0] + c * x + s * z, RU[1] - s * x + c * z) - y0)); }
  const cp = [3.7, -2.3], cr = -0.6; { const c = Math.cos(cr), s = Math.sin(cr), y0 = height(...cp) - 0.015; S.at([cp[0], y0, cp[1]], [0, cr, 0], 1.05, () => AR.chest(S, (x, z) => (height(cp[0] + (c * x + s * z) * 1.05, cp[1] + (-s * x + c * z) * 1.05) - y0) / 1.05)); }
  [[-3.15, 0.2, 1.45], [-3.7, -1.5, 1.2], [3.4, 1.6, 1.7]].forEach(([x, z, r], i) => { const c = Math.cos(r), s = Math.sin(r), y0 = height(x, z); S.at([x, y0, z], [0, r, 0], () => AR.fence(S, i, (u, w) => height(x + c * u + s * w, z - s * u + c * w) - y0)); });
  const lampP = [[-2.15, 1.55, -2.2], [2.3, -4.6, -0.25], [1.95, 6.95, 0.35]]; lampP.forEach(([x, z, r], i) => S.at([x, height(x, z), z], [0, r, 0.02], () => AR.lamp(S, lit, i)));
  // камни
  reseed(2301); const busy = (x, z, r) => pathD(x, z) < edgeW(x, z) + r * 0.4 || Math.hypot(x - TP[0], z - TP[1]) < 2.2 + r || Math.hypot(x - cp[0], z - cp[1]) < 0.95 + r || lampP.some((l) => Math.hypot(l[0] - x, l[1] - z) < 0.35 + r) || Math.hypot(x - HP[0], z - HP[1]) < 1.6;
  const inRuin = (x, z, r) => { const c = Math.cos(RUr), s = Math.sin(RUr), dx = x - RU[0], dz = z - RU[1], u = c * dx - s * dz, w = s * dx + c * dz; return u > -2.1 - r && u < 5 + r && w > -0.7 - r && w < 2 + r; };
  const rocks = []; for (const [x, z, s] of L1.rock) { const shore = streamD(x, z) < 1.7; if ((!shore && busy(x, z, s)) || inRuin(x, z, s) || (Math.abs(x - bx) < 1.35 + s && Math.abs(z - bz) < 2.6) || rocks.some((r) => Math.hypot(r[0] - x, r[1] - z) < (r[2] + s) * 1.05)) continue; rocks.push([x, z, s]); S.at([x, height(x, z) + s * 0.2, z], () => NA.rock(S, s, s > 0.24 && rnd() < 0.75)); if (shore && height(x, z) < WATER + 0.05) ring(S, x, z, s * 1.1, lit); }
  for (let i = 0; i < 520; i++) { const x = rr(-11, 10.5), sd = pick([-1, 1]), z = streamZ(x) + sd * rr(0.98, 1.4), s = rr(0.035, 0.14) * (rnd() < 0.7 ? 0.7 : 1); if (Math.abs(x - bx) < 1.3) continue; S.add(convex(stone(s, s * 0.65, s, 9)), cmul(cmix(pick(C.rock), '#8c7a6c', rnd() * 0.5), rr(0.8, 1.1)), { p: [x, height(x, z) + s * 0.2, z], r: [0, rr(0, 3), 0], v: 0.05 }); }
  for (let i = 0; i < 130; i++) { const z = rr(-6.6, 2.4), e = pick([-1, 1]), x = pathX(z) + e * rr(0.75, 1.15), s = rr(0.025, 0.06); S.add(convex(stone(s, s * 0.65, s, 9)), cmul(pick(C.rock), rr(0.85, 1.1)), { p: [x, height(x, z) + s * 0.2, z], r: [0, rr(0, 3), 0], v: 0.05 }); }
  const lg = [7.0, 3.5]; S.at([lg[0], height(...lg) - 0.02, lg[1]], [0, -0.35, -0.03], 1.05, () => NA.log(S)); const st = [6.55, 1.75]; S.at([st[0], height(...st), st[1]], [0, 0.6, 0], 1.0, () => NA.stump(S));
  put(S.geos());
  // ели
  const keep = [], KP = [[-6.6, -4.2, 0.95], [-6.9, 0.4, 0.85], [8.9, 1.3, 0.9], [-1.2, -9.6, 0.9], [2.4, -9.2, 1.0]];
  for (const [x, z, s] of [...L1.pine.filter((p) => !KP.some((k) => k[0] === p[0] && k[1] === p[1]) && !(p[0] === 7.2 && p[1] === 0.6)), ...KP]) { if (inRuin(x, z, 1.0) || z > 9) continue; if (z > -0.2 && z < 8 && x > 6 && x < 9.4 && s > 1.1) continue; keep.push([x, z]); const far = z < -17 || Math.abs(x) > 15, k = Math.floor(h2(x, z) * 4), g = rr(0.88, 1.12); add('pine' + k + far, NA.pine(k, far), mtx([x, height(x, z) - 0.06, z], [rr(-0.04, 0.04), rr(0, TAU), rr(-0.04, 0.04)], [s, s * rr(0.95, 1.12), s]), [g * rr(0.94, 1.06), g, g * rr(0.92, 1.06)]); }
  // грибы на тех же местах
  const mu = []; for (const [x0, z0, s0] of [...L1.mush].sort((a, b) => b[2] - a[2])) { const s = Math.min(1, s0 * 0.86); let x = x0, z = z0, ok = false; for (let i = 0; i < 40 && !ok; i++) { ok = !mu.some((q) => Math.hypot(q[0] - x, q[1] - z) < 0.36 * (q[2] + s)) && !rocks.some((q) => Math.hypot(q[0] - x, q[1] - z) < q[2] + 0.2 * s); if (!ok) { const a = rnd() * TAU, r = 0.12 + i * 0.03; x = x0 + Math.cos(a) * r; z = z0 + Math.sin(a) * r; } } if (!ok || (Math.abs(x - 2.1) < 0.6 && z < -6.4) || busy(x, z, 0.1) || inRuin(x, z, 0)) continue; mu.push([x, z, s]); if (Math.hypot(x - lg[0], z - lg[1]) < 0.5) continue; add('mush', NA.mushroom(lit), mtx([x, height(x, z) - 0.01, z], [rr(-0.14, 0.14), rr(0, 6), rr(-0.14, 0.14)], s)); }
  // трава, цветы, папоротники, камыш
  reseed(2401); const free = (x, z, r = 0) => pathD(x, z) > edgeW(x, z) + r && streamD(x, z) > 1.4 + r && Math.hypot(x - TP[0], z - TP[1]) > 2.0 && !(Math.hypot(x - cp[0], z - cp[1]) < 0.62) && !rocks.some((q) => Math.hypot(q[0] - x, q[1] - z) < q[2] * 0.75);
  const gcol = (x, z) => { const f = fbm(x * 0.5, z * 0.5); return cmix(cmix('#5c9355', '#8fb95a', ss(0.42, 0.62, f)), '#3f8064', ss(0.45, 0.25, f)); };
  const gr = (x, z, s) => add('tuft' + Math.floor(rnd() * 3), NA.tuft(Math.floor(rnd() * 3)), mtx([x, height(x, z), z], [0, rr(0, TAU), 0], s), cmul(gcol(x, z), rr(0.9, 1.1)), { cast: false });
  for (let i = 0; i < 30000; i++) { const x = rr(-15, 15), z = rr(-18, 9.2), e = pathD(x, z) - edgeW(x, z), den = clamp((fbm(x * 0.6, z * 0.6 + 7) - 0.4) * 2.6) * 0.2 + (e < 0.3 ? 0.34 : 0) + (streamD(x, z) < 1.62 ? 0.7 : 0) + (rocks.some((q) => Math.hypot(q[0] - x, q[1] - z) < q[2] + 0.2) ? 0.42 : 0) + 0.025; if (rnd() > den || !free(x, z)) continue; gr(x, z, rr(0.7, 1.15) * (e < 0.25 ? 0.85 : 1)); }
  { const c = Math.cos(RUr), s = Math.sin(RUr); for (let i = 0; i < 170; i++) { const u = pick([-1.32, 1.32, 3.96]) + pick([-1, 1]) * rr(0.5, 0.68), w = rr(-0.7, 0.75), a = rnd() < 0.5; const p = a ? [u, w] : [pick([-1.32, 1.32, 3.96]) + rr(-0.6, 0.6), pick([-1, 1]) * rr(0.54, 0.7)]; gr(RU[0] + c * p[0] + s * p[1], RU[1] - s * p[0] + c * p[1], rr(0.6, 1)); } }
  for (const [x, z] of keep) if (Math.abs(x) < 13 && z > -16) for (let i = 0; i < 5; i++) { const a = rnd() * TAU, r = rr(0.3, 0.8), u = x + Math.cos(a) * r, w = z + Math.sin(a) * r; if (free(u, w)) gr(u, w, rr(0.6, 1)); }
  for (const l of lampP) for (let i = 0; i < 8; i++) { const a = rnd() * TAU; gr(l[0] + Math.cos(a) * 0.33, l[1] + Math.sin(a) * 0.33, rr(0.5, 0.8)); }
  for (let i = 0; i < 230; i++) { const c = [rr(-10, 10), rr(-12, 8)]; if (fbm(c[0] * 0.9, c[1] * 0.9 + 20) < 0.5) continue; const k = Math.floor(rnd() * 4); for (let j = 0; j < 2; j++) { const x = c[0] + rr(-0.4, 0.4), z = c[1] + rr(-0.4, 0.4); if (free(x, z, 0.05) && !inRuin(x, z, -0.3)) add('fl' + k, NA.flower(k), mtx([x, height(x, z), z], [0, rr(0, TAU), 0], rr(0.8, 1.25)), null, { cast: false }); } }
  const fernAt = [[-5.9, -3.2], [-6.0, -4.9], [-6.2, 1.1], [6.6, -0.2], [7.7, 1.4], [-1.9, -9.1], [1.7, -8.7], [3.2, -8.8], [3.6, -5.2], [4.1, -6.3], [-4.3, 2.35], [6.2, 2.4], [-5.8, 2.6], [5.2, 0.6], [-2.6, -4.4]];
  for (let i = 0; i < 120; i++) { const t = keep[Math.floor(rnd() * keep.length)]; if (Math.abs(t[0]) > 13 || t[1] < -16) continue; const a = rnd() * TAU; fernAt.push([t[0] + Math.cos(a) * rr(0.7, 1.2), t[1] + Math.sin(a) * rr(0.7, 1.2)]); }
  for (const [x, z] of fernAt) if (free(x, z, 0.15) && !inRuin(x, z, 0.1)) { const k = Math.floor(rnd() * 2); add('fern' + k, NA.fern(k), mtx([x, height(x, z) - 0.02, z], [0, rr(0, TAU), 0], rr(0.85, 1.3)), cmul([1, 1, 1], rr(0.85, 1.1))); }
  for (const [x, s] of [[-7.6, -1], [-7.1, -1], [-3.9, 1], [-3.4, 1], [-9.2, 1], [3.6, 1], [4.1, 1], [6.8, -1], [7.3, -1], [8.8, 1], [-5.6, -1]]) { const z = streamZ(x) + s * 1.18; add('reed', NA.reed(0), mtx([x, height(x, z) - 0.02, z], [0, rr(0, 6), 0], rr(0.75, 1.05))); }
  { const R = new Model(); for (let i = 0; i < 260; i++) { const t = keep[Math.floor(rnd() * keep.length)], x = i % 3 ? rr(-9, 9) : t[0] + rr(-1.3, 1.3), z = i % 3 ? rr(-11, 8) : t[1] + rr(-1.3, 1.3); if (Math.abs(x) > 12 || z < -14 || streamD(x, z) < 1.3 || Math.hypot(x - TP[0], z - TP[1]) < 2.2) continue; const h = height(x, z) + 0.015; if (Math.abs(height(x + 0.06, z) - height(x - 0.06, z)) > 0.04) continue; AR.leaf(R, [x, h + 0.012, z], [rr(-0.3, 0.3), 1, rr(-0.3, 0.3)], V.norm([rr(-1, 1), 0, rr(-1, 1)]), rr(0.06, 0.1), cmix(pick(['#b5713a', '#c99a4a', '#8f5a3a', '#7d8a45']), '#6a4a35', rnd() * 0.4)); } put(R.geos(), { cast: false }); }
  for (const q of Object.values(inst)) put(q.md.geos(), { M: q.M, C: q.C, cast: q.o.cast });
  // герой и Угасшие
  const pose = lit ? POSE.calm : POSE.fight, Hm = hero({ pose }), HM = mtx([HP[0], height(...HP) + 0.045, HP[1]], [0, lit ? -0.3 : 0.5, 0], 1.12);
  const one = (md, M, o = {}) => put(md.geos(), { M: [M], ...o }); one(Hm, HM); one(Hm.lamp, HM, { cast: false }); count.hero = Hm.tris + Hm.lamp.tris;
  if (!lit) { const face = (x, z) => Math.atan2(HP[0] - x, HP[1] - z); const mk = (x, z, s, hop, p, tw = 0) => mtx([x, height(x, z) + hop, z], new THREE.Quaternion().setFromEuler(new THREE.Euler(hop ? -0.18 : 0, face(x, z) + tw, 0, 'YXZ')), s); const A = [mk(-2.15, 0.25, 0.98, 0, 0), mk(-0.95, -1.45, 0.9, 0, 0, 0.12), mk(3.2, -0.62, 1.0, 0, 0, -0.1), mk(-0.35, -3.2, 0.9, 0, 0)], B = [mk(2.44, 2.1, 0.95, 0.42, 1, 0.12)]; put(small(0).geos(), { M: A }); put(small(1).geos(), { M: B }); one(brute(), mtx([1.75, height(1.75, -3.35), -3.35], [0, face(1.75, -3.35) * 0.55, 0], 1.12)); count.mob = small(0).tris; count.brute = brute().tris; }
  // ---------- свет ----------
  const L = lit ? { bg: '#e9a987', key: '#ffc58c', ki: 4.0, kp: [-15, 11.5, -7], sky: '#c3c6f2', gr: '#7a5a70', hi: 1.7, fog: 0.014, lan: 8 } : { bg: '#24356e', key: '#8fb0ff', ki: 2.7, kp: [-9, 15, -8], sky: '#6b86dc', gr: '#2a2a58', hi: 1.75, fog: 0.018, lan: 12 };
  scene.background = new THREE.Color(L.bg); scene.fog = new THREE.FogExp2(L.bg, L.fog); scene.add(new THREE.HemisphereLight(L.sky, L.gr, L.hi));
  const key = new THREE.DirectionalLight(L.key, L.ki); key.position.set(...L.kp).multiplyScalar(2); key.castShadow = true; key.shadow.mapSize.set(8192, 8192); Object.assign(key.shadow.camera, { left: -21, right: 21, top: 21, bottom: -21, near: 1, far: 90 }); key.shadow.bias = -0.0003; key.shadow.normalBias = 0.03; key.shadow.radius = 2.5; scene.add(key);
  const pt = (c, i, d, p, sh) => { const l = new THREE.PointLight(c, i, d, 1.7); l.position.set(...p); if (sh) { l.castShadow = true; l.shadow.mapSize.set(2048, 2048); l.shadow.bias = -0.001; l.shadow.normalBias = 0.05; l.shadow.radius = 3; l.shadow.camera.near = 0.1; } scene.add(l); return l; };
  const lp = applyM(HM, Hm.light), hh = applyM(HM, Hm.head); pt('#ffa65c', L.lan, 14, lp, true);
  pt('#ffb03d', lit ? 2 : 5, 4.5, [3.7, height(...cp) + 0.95, -2.2]);
  if (lit) { pt('#ffa54e', 85, 24, [TP[0], 5.3, TP[1]], true); for (const [x, z, r] of lampP) pt('#ffa348', 11, 7, [x + Math.cos(r) * 0.76, height(x, z) + 1.62, z - Math.sin(r) * 0.76 + 0.02]); }
  else { pt('#ff9a4a', 7, 5, V.add(hh, [-0.25, 0.35, 0.35])); pt('#7a5cff', 5, 5, [1.75, 1.5, -2.35]); pt('#46d8e0', 5, 4, [-5.6, 0.75, 1.6]); pt('#46d8e0', 5, 4, [6.1, 0.8, 0.6]); }
  return { scene, lit, lp, hh, count, tris, HM };
}

// ---------- эффекты ----------
const VS = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
const DF = 'uniform sampler2D tDepth;uniform vec2 res,nf;float lz(float d){return nf.x*nf.y/(nf.y-d*(nf.y-nf.x));}float soft(float k){return clamp((lz(texture2D(tDepth,gl_FragCoord.xy/res).x)-lz(gl_FragCoord.z))*k,0.,1.);}';
function effects(W, DU, S) {
  reseed(3001); const fx = new THREE.Scene(), { lit, lp, hh } = W;
  const mat = (o) => new THREE.ShaderMaterial({ uniforms: DU, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, vertexShader: 'attribute vec4 rgba;varying vec4 c;void main(){c=rgba;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec4 c;' + DF + 'void main(){gl_FragColor=vec4(c.rgb*c.a*soft(' + o + '),1.);}' });
  const mesh = (pos, rgba, idx, soft) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('rgba', new THREE.Float32BufferAttribute(rgba, 4)); g.setIndex(idx); fx.add(new THREE.Mesh(g, mat(soft))); };
  const P = [], K = [], Z = [], c = new THREE.Color(), dot = (x, y, z, s, k, i) => { P.push(x, y, z); c.set(k); K.push(c.r * i, c.g * i, c.b * i); Z.push(s); };
  for (let i = 0; i < (lit ? 120 : 75); i++) { const x = rr(-9, 9), z = rr(-11, 7); if (Math.hypot(x - HP[0], z - HP[1] - 0.8) < 1.9) continue; dot(x, height(x, z) + rr(0.3, 3.0), z, rr(0.04, 0.1), lit ? pick(['#ffc56b', '#ffe0a0']) : pick(['#ffc56b', '#7fe9f2', '#7fe9f2']), rr(1, 4)); }
  if (lit) for (let i = 0; i < 80; i++) { const a = rr(0, TAU), r = rr(0.2, 2.6); dot(TP[0] + Math.cos(a) * r, 5.6 + rr(-1, 2.2), TP[1] + Math.sin(a) * r, rr(0.05, 0.12), '#ffb347', rr(3, 9)); }
  else { for (let i = 0; i < 95; i++) { const a = rr(0, TAU), r = rr(0.05, 1.15) ** 1.2, up = rr(-0.25, 1.15); dot(hh[0] - 0.15 + Math.cos(a) * r, Math.max(0.08, hh[1] + up * r * 0.9), hh[2] + 0.12 + Math.sin(a) * r * 0.8, rr(0.04, 0.12) * (S.spark ?? 1), pick(['#ffb347', '#ff7a2e', '#fff0c0']), rr(4, 12) * (S.spark ?? 1)); } dot(hh[0] - 0.05, hh[1] - 0.12, hh[2] + 0.15, 0.7, '#ffb05a', 0.8); }
  dot(...lp, 0.75, '#ffa552', lit ? 0.35 : 0.4);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); g.setAttribute('sz', new THREE.Float32BufferAttribute(Z, 1));
  const pts = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: DU, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'attribute vec3 color;attribute float sz;uniform float k;varying vec3 c;void main(){c=color;vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=sz*k/-m.z*2.;c*=smoothstep(2.2,4.,-m.z);}', fragmentShader: 'varying vec3 c;' + DF + 'void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(c*pow(max(1.-d,0.),2.2)*soft(4.),1.);}' })); pts.frustumCulled = false; fx.add(pts);
  // гранёные искры: мелкие ромбы света
  { const V0 = [], C0 = [], I = []; const spark = (p, d, l, w, k) => { const q = V.norm(V.cross(d, [0.17, 0.72, 0.68])), o = V0.length / 3; for (const a of [V.mad(p, d, -l), V.mad(p, q, w), V.mad(p, d, l), V.mad(p, q, -w)]) V0.push(...a); for (let i = 0; i < 4; i++) C0.push(...k, 1); I.push(o, o + 1, o + 2, o, o + 2, o + 3); };
    if (!lit) for (let i = 0; i < (S.nsp ?? 46); i++) { const a = rr(0, TAU), e = rr(-0.1, 1.2), d = V.norm([Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)]), r = rr(0.25, 1.05); spark(V.add(V.mad(hh, d, r), [-0.1, 0, 0.1]), d, rr(0.05, 0.16), rr(0.008, 0.018), pick([[7, 3.4, 1], [9, 6, 2.6], [6, 2, 0.6]])); }
    if (V0.length) mesh(V0, C0, I, '6.'); }
  if (!lit) { // дуга удара: от замаха справа к бойку
    const cx = HP[0], cz = HP[1], aE = Math.atan2(hh[2] - cz, hh[0] - cx), P = [], C = [], I = [], n = 56, R0 = Math.hypot(hh[0] - cx, hh[2] - cz); for (let i = 0; i <= n; i++) { const t = i / n, a = aE - 2.5 * (1 - t), y = mix(1.75, hh[1] + 0.1, t ** 0.8); for (let k = 0; k < 4; k++) { const r = R0 + [-0.75, -0.2, 0.24, 0.36][k]; P.push(cx + Math.cos(a) * r, y + [0.05, 0.02, 0, 0][k], cz + Math.sin(a) * r); C.push(3.2, 1.5, 0.45, (S.arc ?? 1) * t ** 1.7 * [0, 0.3, 1.1, 0][k]); } if (i < n) for (let k = 0; k < 3; k++) { const q = i * 4 + k; I.push(q, q + 1, q + 4, q + 1, q + 5, q + 4); } } mesh(P, C, I, '3.');
  } else { // волна света и лучи
    const P = [], C = [], I = [], n = 220; for (let i = 0; i <= n; i++) { const a = (i / n) * TAU; for (let k = 0; k < 4; k++) { const r = [6.2, 8.7, 9.15, 9.3][k], x = TP[0] + Math.cos(a) * r, z = TP[1] + Math.sin(a) * r; P.push(x, Math.max(height(x, z), WATER) + 0.1, z); C.push(1.4, 0.75, 0.3, [0, 0.14, 0.5, 0][k]); } if (i < n) for (let k = 0; k < 3; k++) { const q = i * 4 + k; I.push(q, q + 1, q + 4, q + 1, q + 5, q + 4); } } mesh(P, C, I, '7.');
    for (const [a, w, l] of [[0.3, 0.19, 26], [2.85, 0.16, 24]]) { const X = [], K = [], J = [], n = 28, m = 14; for (let k = 0; k <= m; k++) for (let i = 0; i <= n; i++) { const b = a + (i / n - 0.5) * w * 2, t = k / m, d = 0.62 + t * l, e = Math.sin((i / n) * Math.PI) ** 2 * (1 - t) ** 1.3 * 0.5; X.push(TP[0] + Math.cos(b) * d, 5.2 - t * 1.2, TP[1] + Math.sin(b) * d); K.push(1.5, 0.95, 0.5, e); if (k < m && i < n) { const q = k * (n + 1) + i; J.push(q, q + 1, q + n + 1, q + 1, q + n + 2, q + n + 1); } } mesh(X, K, J, '.5'); }
  }
  return fx;
}

// ---------- камеры ----------
const SHOTS = {
  0: { lit: 0, pos: [2.7, 14.2, 16], at: [0.1, 1.45, -2.3], fov: 36.5, dof: 0.8, dead: 3.2, exp: 1.08 },
  1: { lit: 1, pos: [2.7, 14.2, 16], at: [0.1, 1.45, -2.3], fov: 36.5, dof: 0.8, dead: 3.2, exp: 0.84 },
  hero: { lit: 0, arc: 0.2, spark: 0.5, nsp: 24, pos: [0.95, 2.6, 4.7], at: [0.0, 1.06, -0.4], fov: 27.5, dof: 1.2, dead: 1.7, exp: 1.12, focus: [0.6, 1.5, -0.4] },
  ruins: { lit: 1, pos: [3.4, 4.3, 5.6], at: [5.15, 1.45, -3.7], fov: 33, dof: 1.1, dead: 2.2, exp: 0.84, focus: [4.6, 1, -3.2] },
};
export async function shoot({ renderer, W, H, DPR, Q, send, log }) {
  const names = (Q.get('shots') || '0,hero,1,ruins').split(','), worlds = {}, PW = W * DPR, PH = H * DPR; renderer.shadowMap.autoUpdate = false;
  for (const name of names) {
    const s = { ...SHOTS[name] }; if (Q.get('pos')) s.pos = Q.get('pos').split('_').map(Number); if (Q.get('at')) s.at = Q.get('at').split('_').map(Number); if (Q.get('fov')) s.fov = +Q.get('fov');
    if (!worlds[s.lit]) { const t = performance.now(); worlds[s.lit] = build(!!s.lit); const w = worlds[s.lit]; await log(`${s.lit ? 'после маяка' : 'бой'}: сборка ${((performance.now() - t) / 1000).toFixed(1)} с, треугольников ${Math.round(w.tris).toLocaleString('ru')}, герой ${w.count.hero}, моб ${w.count.mob || '-'}, громила ${w.count.brute || '-'}`); }
    const w = worlds[s.lit], { scene } = w, cam = new THREE.PerspectiveCamera(s.fov, W / H, 0.5, 120); cam.position.set(...s.pos); cam.lookAt(...s.at); cam.updateMatrixWorld();
    const nrt = new THREE.WebGLRenderTarget(PW, PH, { depthTexture: new THREE.DepthTexture(PW, PH, THREE.FloatType), type: THREE.HalfFloatType });
    { const hid = []; scene.traverse((o) => { if (o.isMesh && /glass/.test(Object.keys({}).join()) ) hid.push(o); }); const nm = new THREE.MeshNormalMaterial({ side: THREE.DoubleSide }), b = scene.background; scene.overrideMaterial = nm; scene.background = null; renderer.setRenderTarget(nrt); renderer.setClearColor(0x8080ff, 1); renderer.clear(); renderer.shadowMap.needsUpdate = true; renderer.render(scene, cam); scene.overrideMaterial = null; scene.background = b; renderer.setRenderTarget(null); }
    const DU = { tDepth: { value: nrt.depthTexture }, res: { value: new THREE.Vector2(PW, PH) }, nf: { value: new THREE.Vector2(cam.near, cam.far) }, k: { value: PH / (2 * Math.tan((cam.fov * Math.PI) / 360)) } };
    const fx = effects(w, DU, s), comp = new EffectComposer(renderer, new THREE.WebGLRenderTarget(PW, PH, { type: THREE.HalfFloatType, samples: 4 })); comp.setPixelRatio(1); comp.setSize(PW, PH);
    comp.addPass(new RenderPass(scene, cam));
    const ao = new GTAOPass(scene, cam, PW, PH); ao.updateGtaoMaterial({ radius: 0.45, distanceExponent: 1.3, thickness: 0.8, scale: 1.25, samples: 24 }); ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 4, radiusExponent: 1, rings: 2, samples: 16 }); ao.blendIntensity = 0.95; comp.addPass(ao);
    const fp = new RenderPass(fx, cam); fp.clear = false; comp.addPass(fp);
    const f = cam.position.clone().sub(new THREE.Vector3(...(s.focus || [HP[0], 0.9, HP[1]]))).dot(cam.getWorldDirection(new THREE.Vector3())) * -1;
    comp.addPass(new ShaderPass(new THREE.ShaderMaterial({ uniforms: { tDiffuse: { value: null }, ...DU, foc: { value: f }, amt: { value: s.dof * DPR * (H / 1080) }, dead: { value: s.dead } }, vertexShader: VS, fragmentShader: 'varying vec2 u;uniform sampler2D tDiffuse;uniform float foc,amt,dead;' + DF + `
      float coc(vec2 p){float z=lz(texture2D(tDepth,p).x);return clamp((abs(z-foc)-dead)*amt*.42,0.,amt*4.6);}
      void main(){float c0=coc(u);vec3 s=texture2D(tDiffuse,u).rgb;float w=1.;for(int i=1;i<90;i++){float r=sqrt(float(i)/90.)*amt*4.6,a=float(i)*2.39996;vec2 p=u+vec2(cos(a),sin(a))*r/res;float c=min(coc(p),c0*1.6+.5);float k=smoothstep(r-1.5,r+1.5,c);s+=min(texture2D(tDiffuse,p).rgb,vec3(9.))*k;w+=k;}gl_FragColor=vec4(s/w,1.);}` })));
    comp.addPass(new UnrealBloomPass(new THREE.Vector2(PW, PH), 0.34, 0.7, 1.0));
    comp.addPass(new ShaderPass(new THREE.ShaderMaterial({ uniforms: { tDiffuse: { value: null }, ...DU, exp: { value: s.exp }, lit: { value: s.lit } }, vertexShader: VS, fragmentShader: 'varying vec2 u;uniform sampler2D tDiffuse;uniform float exp,lit;uniform vec2 res;' + `
      float hs(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
      vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
      void main(){vec3 c=texture2D(tDiffuse,u).rgb*exp;c=aces(c*.86);c=pow(c,vec3(1./2.2));float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,1.14);
        c=mix(c,c*(lit>.5?vec3(1.04,.99,.93):vec3(.95,.99,1.07)),.7);vec2 v=(u-.5)*vec2(1.05,1.);c*=1.-smoothstep(.28,.86,length(v))*.42;c+=(hs(u*res)-.5)/255.;gl_FragColor=vec4(c,1.);}` })));
    comp.render(); await send(name); comp.dispose(); nrt.dispose();
  }
}
