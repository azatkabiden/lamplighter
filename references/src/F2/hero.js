// Герой F2: пропорции и обаяние A2, мягкая лепка, вышивка, вязка, тёплая кожа.
import { V, M, node, at, tm, mirror, U, sub, isect, cut, offset, disp, ball, ell, box, poly, fell, cone, tube, bez, prism, torus, smax, smin, mix, clamp, ss, hex, rng, noise3 } from './core.js';
import { sheet, rope, curve, join, xform, mirrorX } from './sheet.js';
import { solveArm, angles, legal } from './grip.js';
import { K, basis, fist, hammer, lantern } from './kit.js';
const TAU = 6.28318, lerp = V.mix, grad = (F, p, e = 0.004) => V.norm([F(p[0] + e, p[1], p[2]) - F(p[0] - e, p[1], p[2]), F(p[0], p[1] + e, p[2]) - F(p[0], p[1] - e, p[2]), F(p[0], p[1], p[2] + e) - F(p[0], p[1], p[2] - e)]);
const vmix = (a, b, t) => { const A = hex(a), B = hex(b); t = clamp(t); return A.map((v, i) => mix(v, B[i], t)); };
export function hero(P) {
  const p = [], add = (n, o) => p.push({ n, ...o }), mesh = (m, o) => p.push({ mesh: m, ...o });
  const B = M.mul(M.euler([0, 0.7 + (P.drop || 0), 0], P.torso), M.euler([0, -0.7, 0])), H = M.mul(B, M.euler([0, 1.435, 0.035], P.head)), T = (q) => M.pt(B, q);
  const inB = (n, o) => add(tm(n, B), { X: B, ...o }), inH = (n, o) => add(tm(n, H), { X: H, loc: 1, ...o }), mB = (m, o) => mesh(xform(m, B, M.pt), o), mH = (m, o) => mesh(xform(m, H, M.pt), o);

  // ---------- лицо: гладкая симметричная лепка ----------
  const eC = [0.1, 0.0, 0.153], eR = [0.071, 0.08, 0.04], EY = 0.3, ec = Math.cos(EY), es = Math.sin(EY); // глаз развёрнут наружу и лежит по форме лица
  const eL = (x, y, z) => { const a = x - eC[0], b = z - eC[2]; return [a * ec - b * es, y - eC[1], a * es + b * ec]; }, eW = (X, Y, Z) => [eC[0] + X * ec + Z * es, eC[1] + Y, eC[2] - X * es + Z * ec];
  const eN = (g, r) => node((x, y, z) => g(...eL(x, y, z)), eC, r), el3 = (X, Y, Z, a, b, c) => { const k0 = Math.hypot(X / a, Y / b, Z / c), k1 = Math.hypot(X / (a * a), Y / (b * b), Z / (c * c)); return k1 < 1e-6 ? -c : (k0 * (k0 - 1)) / k1; };
  let face = U(0.1, at(ell(0.219, 0.25, 0.207), [0, 0.02, -0.005]), at(ell(0.17, 0.135, 0.158), [0, -0.105, 0.035]), mirror(at(ell(0.066, 0.054, 0.056), [0.108, -0.08, 0.136])));
  face = U(0.09, face, at(ell(0.05, 0.036, 0.046), [0, -0.202, 0.114]));                              // подбородок
  face = sub(0.075, face, mirror(eN((X, Y, Z) => el3(X, Y - 0.008, Z - 0.053, 0.066, 0.07, 0.028), 0.1)));     // мягкая глазница
  face = U(0.032, face, cone([0, 0.0, 0.186], [0, -0.03, 0.199], 0.01, 0.013), at(ell(0.02, 0.016, 0.019), [0, -0.046, 0.2125]));   // нос пуговкой
  face = U(0.03, face, at(ell(0.028, 0.008, 0.01), [0, -0.153, 0.19]));
  const lashY = (x) => 0.05 - P.lid - 0.55 * Math.max(0, -x - 0.034) - 0.5 * Math.max(0, x - 0.036) - x * x * 1.3 + P.angry * x;
  const lid = eN((X, Y, Z) => smax(el3(X, Y, Z, eR[0] + 0.01, eR[1] + 0.012, eR[2] + 0.009), lashY(X) - Y, 0.004), 0.095);
  const low = eN((X, Y, Z) => smax(el3(X, Y, Z, eR[0] + 0.008, eR[1] + 0.008, eR[2] + 0.005), Y + 0.064 - P.squint - X * X * 2.4, 0.004), 0.095);
  face = U(0.012, face, mirror(lid), mirror(low));
  inH(U(0.05, face, cone([0, -0.14, -0.02], [0, -0.34, -0.04], 0.1, 0.11)), { name: 'лицо', id: 5 + P.smile, mat: 'skin', col: K.skin, h: 0.0076, tris: 3300, wear: 0.03, nsm: 0.034, nk: 0.8 });
  // глаза: один слой, радужка и блики в росписи
  for (const s of [-1, 1]) { const m = { pos: [], uvw: [], idx: [], nor: [], ed: [], cv: [], ao: [] }, R = 4, S = 20, mx = (q) => [q[0] * s, q[1], q[2]], n0 = [es, 0, ec]; const ad = (u, v) => { const w = Math.sqrt(Math.max(0, 1 - u * u - v * v)), X = u * s; m.pos.push(...mx(eW(X * eR[0], v * eR[1], w * eR[2]))); const g = eW(X / eR[0] + 0, v / eR[1], w / eR[2]), gn = V.sub(g, eC); m.nor.push(...mx(V.norm(V.mix(V.norm(gn), n0, 0.5)))); m.uvw.push(u - P.gaze[0] + s * 0.05, v - P.gaze[1], v); m.ed.push(0); m.cv.push(0); m.ao.push(1); }; ad(0, 0); for (let r = 1; r <= R; r++) for (let j = 0; j < S; j++) { const a = (j / S) * TAU, q = Math.sin((r / R) * 1.5708); ad(Math.cos(a) * q, Math.sin(a) * q); } for (let j = 0; j < S; j++) { m.idx.push(0, 1 + j, 1 + ((j + 1) % S)); for (let r = 0; r < R - 1; r++) { const a = 1 + r * S + j, b = 1 + r * S + ((j + 1) % S); m.idx.push(a, a + S, b + S, a, b + S, b); } } mH(m, { name: 'глаза', mat: 'eye', col: '#ffffff' }); }
  const onEye = (x, y, k) => { const u = x / eR[0], v = y / eR[1]; return eW(x, y, (eR[2] + k) * Math.sqrt(Math.max(0.02, 1 - u * u * 0.8 - v * v * 0.8)) + k * 0.4); };
  { const L = []; for (let i = 0; i <= 10; i++) { const x = mix(-0.056, 0.064, i / 10); L.push(onEye(x, lashY(x) + 0.003, 0.0135)); } L.push(V.add(L[10], [0.0115, 0.0045, -0.014])); const m = rope(L, 5, (t, a) => { const w = 0.002 + 0.0068 * Math.sin(Math.min(1, t * 0.84 + 0.14) * Math.PI) ** 0.8; return [Math.cos(a) * w * 0.8, Math.sin(a) * w]; }, { up: [0, 1, 0.2] }); for (const q of [m, mirrorX(m)]) mH(q, { name: 'ресницы', mat: 'plain', col: '#2a1716' }); }
  { const b = P.brow, m = rope(curve([[0.036, 0.113 + b[0], 0.196], [0.07, 0.13 + mix(b[0], b[1], 0.35), 0.2], [0.114, 0.137 + mix(b[0], b[1], 0.7), 0.184], [0.155, 0.122 + b[1], 0.153], [0.176, 0.103 + b[1], 0.13]], 8), 6, (t, a) => { const w = 0.0125 * Math.sin(Math.min(0.97, t * 0.87 + 0.1) * Math.PI) ** 0.75 + 0.0012; return [Math.cos(a) * w * 0.55, Math.sin(a) * w]; }, { up: [0, 1, 0], z: 0.3 }); for (const q of [m, mirrorX(m)]) mH(q, { name: 'брови', mat: 'hair', col: '#5c3020' }); }

  // ---------- волосы: мягкие крупные пряди ----------
  // прядь чёлки лежит на лбу: от корня под кромкой капюшона к острому кончику, глубину даёт форма головы
  const onHead = (x, y, k) => [x, y, 0.207 * Math.sqrt(Math.max(0.03, 1 - (x / 0.219) ** 2 - ((y - 0.02) / 0.25) ** 2)) - 0.005 + k], bang = (a, b, bow = 0.016) => [0, 0.3, 0.62, 1].map((t) => { const e = t ** 1.5; return onHead(mix(a[0], b[0], e), mix(a[1], b[1], t), 0.016 + bow * Math.sin(t * 2.6)); });
  const lock = (Q, w, th, o = {}) => { const c = curve(Q, 9); return rope(c, 8, (t, a) => { const k = (0.45 + 0.55 * Math.sin(Math.min(1, t * 1.25 + 0.1) * Math.PI * 0.6)) * (t > 0.45 ? Math.max(0, 1 - (t - 0.45) / 0.55) ** 0.72 : 1) + 0.015, ca = Math.cos(a), sa = Math.sin(a); return [ca * w * k, sa * th * k * (1 + 0.35 * Math.cos(a * 2 - Math.PI) * 0)]; }, { up: (t, q) => V.norm(V.sub(q, [0, 0.02, -0.02])), u0: o.u || 0, v0: o.v || 0, curv: 1.6 }); };
  const HL = [ // чёлка с пробором, острые кончики, длинные пряди у щёк
    [bang([-0.115, 0.185], [-0.193, -0.01]), 0.05, 0.02], [bang([-0.075, 0.21], [-0.158, 0.062]), 0.05, 0.021], [bang([-0.03, 0.225], [-0.108, 0.088]), 0.05, 0.022, 0.02], [bang([0.015, 0.23], [-0.05, 0.108], 0.021), 0.046, 0.022], [[[-0.14, 0.2, 0.03], [-0.218, 0.08, 0.1], [-0.224, -0.05, 0.108], [-0.202, -0.15, 0.128]], 0.034, 0.017],
    [bang([0.135, 0.175], [0.196, -0.005]), 0.048, 0.02], [bang([0.105, 0.2], [0.162, 0.07]), 0.048, 0.021], [bang([0.07, 0.22], [0.112, 0.1]), 0.046, 0.021], [bang([0.045, 0.23], [0.04, 0.128], 0.019), 0.042, 0.02], [[[0.13, 0.22, 0.03], [0.22, 0.11, 0.1], [0.226, -0.03, 0.112], [0.202, -0.14, 0.13]], 0.034, 0.017]];
  mH(join(...HL.map(([q, w, th], i) => lock(q, w, th, { u: i * 0.31, v: i * 0.17 }))), { name: 'волосы', mat: 'hair', col: (x, y, z, ny) => vmix(K.hair, '#8a4a2c', 0.35 + ny * 0.4) });
  inH(cut(0.01, at(ell(0.236, 0.268, 0.24), [0, 0.02, -0.03]), [[0, -0.45, 0.89, 0.075]]), { mat: 'hair', col: '#33190f', h: 0.02, tris: 160, wear: 0.03, cull: 0.004 });

  // ---------- капюшон ----------
  const zc = (y) => 0.156 - 0.14 * y - 0.07 * ss(-0.03, -0.2, y);
  const fold = (x, y, z) => { const a = Math.atan2(y + 0.02, Math.abs(x) + 1e-5), s = ss(0.1, -0.06, z) * ss(-0.5, -0.2, z); return s * (0.013 * Math.sin(a * 5.2 + z * 7 + 0.6) + 0.007 * Math.sin(a * 9 - z * 16 + x * 6)); };
  const hOut = U(0.1, at(ell(0.278, 0.312, 0.29), [0, 0.03, -0.045]), cone([0, 0.235, -0.13], [0, 0.245, -0.33], 0.142, 0.085), cone([0, 0.245, -0.33], [0.035, 0.12, -0.47], 0.085, 0.045), cone([0.035, 0.12, -0.47], [0.05, -0.02, -0.5], 0.045, 0.022), cone([0, -0.19, -0.04], [0, -0.3, -0.04], 0.228, 0.2));
  const seam = node((x, y, z) => { const d = Math.abs(x - 0.035 * ss(-0.33, -0.47, z)); return d; }, [0, 0, 0], 1);
  const hShell = disp(hOut, (x, y, z) => fold(x, y, z) + 0.0055 * Math.exp(-((seam.f(x, y, z) / 0.007) ** 2)) * ss(0.12, 0.05, z) , 0.03);
  const hIn = U(0.05, at(ell(0.238, 0.283, 0.257), [0, 0.012, -0.03]), cone([0, -0.2, -0.02], [0, -0.42, -0.02], 0.192, 0.172)), hOpen = node((x, y, z) => Math.max((Math.hypot(x / 0.22, (y + 0.02) / 0.258) - 1) * 0.22, -z), [0, 0, 0.3], 0.5), hCut = node((x, y, z) => Math.min((0.14 * y + 0.99 * z - 0.156 + 0.07 * ss(-0.03, -0.2, y)), 9), [0, 0, 0], 2);
  let hood = isect(0.008, sub(0.012, hShell, hIn, hOpen), hCut);
  const rim = node((x, y, z) => { const q = (Math.hypot(x / 0.238, (y + 0.02) / 0.279) - 1) * 0.25, u = Math.abs(q) - 0.02, w = Math.abs(z - zc(y) + 0.016) - 0.018; return Math.hypot(Math.max(u, 0), Math.max(w, 0)) + Math.min(Math.max(u, w), 0) - 0.0125; }, [0, 0, 0.1], 0.42);
  hood = cut(0.01, U(0.016, hood, rim), [[0, -1, 0, 0.235]]); hood.lip = 1.3;
  inH(hood, { name: 'капюшон', mat: 'hood', col: K.cloak, h: 0.0115, tris: 4200, wear: 0.03, nsm: 0.012, nk: 0.5, cull: 0.03 });
  { // кисточка на хвостике
    const tp = [0.052, -0.045, -0.5], m = []; for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; m.push(rope([V.add(tp, [0, -0.012, 0]), V.add(tp, [Math.cos(a) * 0.022, -0.05, Math.sin(a) * 0.022]), V.add(tp, [Math.cos(a) * 0.026, -0.1, Math.sin(a) * 0.026])], 5, (t, q) => { const w = [0.012, 0.014, 0.006][Math.round(t * 2)]; return [Math.cos(q) * w, Math.sin(q) * w]; }, { up: [0, 0.01, 1] })); }
    mH(join(...m), { mat: 'knit', col: K.scarf }); inH(at(ell(0.026, 0.022, 0.026), tp), { mat: 'metal', col: K.gold, h: 0.0085, tris: 90, wear: 0.012 }); }

  // ---------- туника ----------
  const chest = U(0.09, at(ell(0.225, 0.2, 0.16), [0, 1.0, 0]), cone([-0.17, 1.075, -0.005], [0.17, 1.075, -0.005], 0.1, 0.1), at(ell(0.202, 0.17, 0.153), [0, 0.78, 0]));
  const skR = (x, y, z, q) => { const a = Math.atan2(x, z), t = clamp((0.75 - y) / 0.27); return mix(0.2, 0.315, t ** 0.55) + (0.02 * Math.sin(a * 7 + 0.9 * Math.sin(a * 2 + 1)) + 0.007 * Math.sin(a * 12 + 2)) * ss(0.72, 0.5, y) - q; };
  const skirt = node((x, y, z) => { const R = Math.hypot(x, z * 1.17); return smax(smax(smax((R - skR(x, y, z, 0)) * 0.8, y - 0.76, 0.02), 0.478 - y, 0.012), -smax((R - skR(x, y, z, 0.022)) * 0.8, y - 0.6, 0.02), 0.008); }, [0, 0.62, 0], 0.42); skirt.lip = 1.3;
  const tun = U(0.03, chest, skirt), bodyF = tm(tun, B);
  const solidSk = node((x, y, z) => smax((Math.hypot(x, z * 1.17) - skR(x, y, z, 0)) * 0.8, Math.abs(y - 0.62) - 0.14, 0.01), [0, 0.62, 0], 0.4), tunS = U(0.03, chest, solidSk);
  inB(tun, { name: 'туника', mat: 'cyl', loc: 1, uvw: (x, y, z) => { const q = M.inv(B, x, y, z); return [q[0], q[1] - 0.478, q[2] * 1.17]; }, col: K.tunic, h: 0.0145, tris: 1500, wear: 0.035, nsm: 0.01, cull: 0.03 });
  const front = (x, y, k = 0, z = 0.5) => { for (let i = 0; i < 60; i++) { const d = tunS.f(x, y, z) - k; if (d < 0.0006) break; z -= d * 0.8; } return [x, y, z]; };
  const band = (o, a, b, k = 0.007) => { const F = tunS.f; return node((x, y, z) => smax(Math.abs(F(x, y, z) - o * 0.5) - o * 0.5, Math.abs(y * a[1] + x * a[0] + z * a[2] - b[0]) - b[1], k), [0, 0.9, 0], 0.46); };
  inB(band(0.024, [0, 1, 0], [0.742, 0.04]), { name: 'пояс', mat: 'lstitch', uvw: (x, y, z) => { const q = M.inv(B, x, y, z); return [q[0] + q[2], 0.04 - Math.abs(q[1] - 0.742), 0]; }, col: K.lea, h: 0.0115, tris: 420, wear: 0.014 });
  const sd = V.norm([0.73, 1, 0]); inB(cut(0.01, band(0.02, sd, [0.863, 0.026]), [[0, -1, 0, -0.76]]), { name: 'ремень', mat: 'lstitch', uvw: (x, y, z) => { const q = M.inv(B, x, y, z); return [q[0] * sd[1] - q[1] * sd[0], 0.026 - Math.abs(q[0] * sd[0] + q[1] * sd[1] - 0.863), 0]; }, col: K.leaD, h: 0.0105, tris: 360, wear: 0.012 });
  const pl = node((x, y, z) => smax(smax(Math.abs(tunS.f(x, y, z) - 0.004) - 0.006, Math.abs(x) - 0.026, 0.005), Math.abs(y - 0.93) - 0.15, 0.005), [0, 0.93, 0.15], 0.18); inB(cut(0.004, pl, [[0, 0, -1, -0.05]]), { mat: 'cyl', uvw: (x, y, z) => { const q = M.inv(B, x, y, z); return [q[0], 0.3, q[2]]; }, col: K.sleeve, h: 0.0095, tris: 130, wear: 0.012 });
  for (const y of [0.83, 0.9, 0.97]) { const q = front(0, y, 0.014); inB(at(ell(0.0145, 0.0145, 0.008), q), { mat: 'metal', col: K.gold, h: 0.0068, tris: 50, wear: 0.009 }); }
  { const q = front(0, 0.742, 0.03), z = q[2]; inB(U(0.004, sub(0.006, at(box(0.066, 0.058, 0.012, 0.022), [0, 0.742, z]), at(box(0.041, 0.035, 0.05, 0.012), [0, 0.742, z])), at(box(0.036, 0.009, 0.008, 0.005), [0.012, 0.742, z + 0.009]), ...[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => at(ball(0.0135), [a * 0.055, 0.742 + b * 0.047, z + 0.006]))), { name: 'пряжка', mat: 'metal', col: K.gold, h: 0.0068, tris: 420, wear: 0.01 }); }
  // сумка на бедре: клапан, ремешки, застёжка
  { const X = M.mul(B, M.euler([0.285, 0.6, 0.05], [0.02, 1.2, 0.07])), I = (n, o) => add(tm(n, X), { X, ...o }), pp = (a, k, r) => poly(a.map((q) => { const l = Math.hypot(q[0], q[1], q[2]); return [q[0], q[1], q[2], q[3] * l]; }), k, r);
    I(pp([[1, 0.05, 0, 0.108], [-1, 0.05, 0, 0.108], [0, 1, 0, 0.09], [0, -1, 0, 0.105], [0, 0.16, 1, 0.055], [0, 0, -1, 0.045], [1, -1, 0.2, 0.13], [-1, -1, 0.2, 0.13]], 0.039, 0.18), { name: 'сумка', mat: 'leather', col: K.lea, h: 0.0108, tris: 210, wear: 0.022 });
    const fl = isect(0.008, offset(pp([[1, 0.05, 0, 0.108], [-1, 0.05, 0, 0.108], [0, 1, 0, 0.09], [0, -1, 0, 0.105], [0, 0.16, 1, 0.055], [0, 0, -1, 0.045]], 0.039, 0.18), 0.012), node((x, y, z) => smax(-0.028 + 6.5 * x * x * - y - 0.012, -z - 0.03, 0.01), [0, 0.05, 0.03], 0.2));
    I(fl, { name: 'сумка', mat: 'lstitch', uvw: (x, y, z) => { const q = M.inv(X, x, y, z); return [q[0], q[1] + 0.04 - 6.5 * q[0] * q[0], 1]; }, col: K.leaL, h: 0.0092, tris: 330, wear: 0.016 });
    I(U(0.004, at(ell(0.021, 0.021, 0.009), [0, -0.012, 0.074]), at(torus(0.021, 0.005, 0.005), [0, -0.012, 0.074], [1.5708, 0, 0])), { mat: 'metal', col: K.gold, h: 0.0066, tris: 130, wear: 0.009 }); }
  // склянка с углём и кошель
  { const X = M.mul(B, M.euler([-0.235, 0.63, 0.125], [0.1, -0.9, 0.06])), I = (n, o) => add(tm(n, X), { X, ...o }); I(U(0.012, at(fell(0.062, 0.062, 0.05, 16, 0.03, 5), [0, -0.01, 0]), at(ell(0.034, 0.018, 0.03), [0, 0.066, 0])), { mat: 'leather', col: '#8a5836', h: 0.0098, tris: 190, wear: 0.02 }); I(at(torus(0.036, 0.0085, 0.0085), [0, 0.045, 0]), { mat: 'leather', col: K.scarf, h: 0.0078, tris: 110, wear: 0.01 }); }

  // ---------- ноги и сапоги ----------
  const legs = [], boots = [];
  for (const [s, L] of [[-1, P.legR], [1, P.legL]]) {
    const hip = V.add(T([s * 0.1, 0.66, 0]), [0, -0.05, 0]), { knee, ankle, yaw } = L, top = lerp(ankle, knee, 0.62), dir = V.norm(V.sub(knee, ankle));
    const lf = disp(tube([hip, knee, lerp(knee, ankle, 0.75)], [0.088, 0.098, 0.086], 1, 0.03), (x, y, z) => 0.0085 * Math.sin(y * 44 + x * 14 + s * 2) + 0.005 * Math.sin(y * 27 - z * 21), 0.014); legs.push(lf);
    add(lf, { name: 'штаны', mat: 'cyl', uvw: (x, y, z) => [x, 0.5 + y, z], col: K.pants, h: 0.0145, tris: 330, wear: 0.03, cull: 0.02 });
    const X = M.euler([ankle[0], 0, ankle[2]], [0, yaw, 0]), foot = tm(poly([[0, -1, 0, -0.03], [1, 0.12, 0.05, 0.1], [-1, 0.12, 0.05, 0.1], [0, 0.35, -1, 0.125], [0, 0.62, 0.78, 0.226], [0, 1, 0, 0.21], [0.6, 0.1, 0.8, 0.222], [-0.6, 0.1, 0.8, 0.222], [0, 0.1, 1, 0.245], [0.6, 0.75, 0.25, 0.185], [-0.6, 0.75, 0.25, 0.185]].map((q) => { const l = Math.hypot(q[0], q[1], q[2]); return [q[0], q[1], q[2], q[3] * l]; }), 0.05, 0.3, [0, 0.1, 0.05]), X);
    const shaft = disp(cone(V.add(ankle, [0, -0.01, 0]), top, 0.092, 0.108), (x, y, z) => 0.0065 * Math.sin(y * 58 + z * 20) + 0.004 * Math.sin(y * 31 + x * 30), 0.012), bf = U(0.045, foot, shaft); boots.push(bf);
    add(bf, { X, name: 'сапоги', mat: 'leather', col: K.lea, h: 0.0125, tris: 560, wear: 0.022, cull: 0.02 });
    const so = poly([[0, 1, 0, 0.04], [0, -1, 0, 0], [0, 0, -1, 0.135], [1, 0, 0.06, 0.108], [-1, 0, 0.06, 0.108], [0, 0, 1, 0.252], [0.75, 0, 1, 0.21 * 1.25], [-0.75, 0, 1, 0.21 * 1.25]], 0.014, 0.29, [0, 0.02, 0.05]); add(tm(sub(0.008, so, at(box(0.2, 0.012, 0.028, 0.01), [0, 0, -0.01])), X), { X, name: 'подошва', mat: 'leather', col: K.sole, h: 0.0115, tris: 150, wear: 0.014 });
    // рант со стежками, ремень через подъём
    const fl = tm(foot, { m: [X.m[0], X.m[3], X.m[6], X.m[1], X.m[4], X.m[7], X.m[2], X.m[5], X.m[8]], t: M.inv(X, 0, 0, 0), s: 1 }), stp = node((x, y, z) => smax(Math.abs(fl.f(x, y, z) - 0.007) - 0.0075, Math.abs(z * 0.9 - y * 0.42 - 0.03) - 0.02, 0.006), [0, 0.13, 0.08], 0.2);
    add(tm(cut(0.006, stp, [[0, -1, 0, -0.045]]), X), { X, name: 'ремешки', mat: 'leather', col: K.leaD, h: 0.0098, tris: 190, wear: 0.012 });
    let by = 0.26; for (let i = 0; i < 50; i++) { const d = fl.f(s * 0.055, by, (0.03 + by * 0.42) / 0.9); if (d < 0.016) break; by -= d * 0.6; } add(tm(at(sub(0.004, box(0.028, 0.009, 0.026, 0.009), box(0.014, 0.05, 0.013, 0.005)), [s * 0.055, by, (0.03 + by * 0.42) / 0.9], [0.45, 0, -s * 0.5]), X), { X, name: 'ремешки', mat: 'metal', col: K.gold, h: 0.0068, tris: 110, wear: 0.01 });
    const cX = M.frame(top, dir), cuff = sub(0.01, node((x, y, z) => { const r = Math.hypot(x, z), t = clamp((y + 0.045) / 0.115), R = 0.119 + 0.026 * t ** 0.7 + 0.004 * Math.sin(Math.atan2(x, z) * 5 + 1); return smax((r - R) * 0.95, Math.abs(y - 0.012) - 0.055, 0.018); }, [0, 0.01, 0], 0.17), at(cone([0, 0.03, 0], [0, 0.2, 0], 0.104, 0.12), [0, 0, 0]));
    add(tm(cuff, cX), { X: cX, name: 'отвороты', mat: 'bcuff', loc: 1, col: K.leaL, h: 0.0112, tris: 330, wear: 0.018 });
  }

  // ---------- руки ----------
  const arms = [], hands = [], rep = {}, cuffs = [];
  for (const s of [-1, 1]) {
    const A = s < 0 ? P.armR : P.armL, sh = T(V.add([s * 0.225, 1.075, 0], A.sh || [0, 0, 0])), so = solveArm(sh, A, s), h = so.h, X = basis(h.X, h.Y, h.Z, h.G), wr = h.W, el = so.E, e2 = lerp(el, wr, 0.55);
    rep[s < 0 ? 'правая' : 'левая'] = { ...so, ok: legal(so, A.hit), S: sh };
    cuffs.push(cone(V.add(wr, V.mul(so.f, 0.02)), V.add(wr, V.mul(so.f, -0.07)), 0.1, 0.126));
    const cy = V.norm(V.sub(h.Y, V.mul(so.f, V.dot(h.Y, so.f)))), cz0 = V.cross(so.f, cy), cz = V.dot(cz0, h.Z) < 0 ? V.mul(cz0, -1) : cz0, CX = basis(so.f, cy, cz, V.add(wr, V.add(V.mul(so.f, 0.215), V.mul(cz, 0.075)))); // крага сидит на предплечье, сгиб в запястье
    const f = disp(tube([sh, lerp(sh, el, 0.55), el, e2, wr], [0.112, 0.108, 0.104, 0.098, 0.07], 1, 0.035), (x, y, z) => { const t = Math.hypot(x - el[0], y - el[1], z - el[2]); return 0.0105 * Math.sin(t * 50 + x * 9) * ss(0.24, 0.05, t) + 0.004 * Math.sin(x * 26 + y * 22 + z * 17); }, 0.016); arms.push(f);
    add(f, { name: 'рукава', mat: 'cyl', uvw: (x, y, z) => [x, 0.5 + y, z], col: K.sleeve, h: 0.0135, tris: 540, wear: 0.03, nsm: 0.01, cull: 0.02 });
    add(tm(fist(A.rh), X), { X, name: 'перчатки', mat: 'leather', col: '#8d5832', h: 0.0084, tris: 1250, wear: 0.0065 });
    const cf = node((x, y, z) => { const q = Math.hypot(y / 1.06, z + 0.075), t = clamp((-x - 0.125) / 0.137), R = 0.077 + 0.032 * t ** 1.3; return smax(q - R, Math.abs(x + 0.195) - 0.07, 0.01); }, [-0.195, 0, -0.075], 0.14), ho = node((x, y, z) => Math.hypot(y / 1.06, z + 0.075) - 0.05 - 0.044 * clamp((-x - 0.19) / 0.07), [-0.26, 0, -0.075], 0.14), roll = node((x, y, z) => Math.hypot(Math.hypot(y / 1.06, z + 0.075) - 0.101, x + 0.258) - 0.0125, [-0.258, 0, -0.075], 0.13);
    add(tm(sub(0.008, cf, cut(0, ho, [[1, 0, 0, -0.19]])), CX), { X: CX, name: 'краги', mat: 'gcuff', loc: 1, col: K.lea, h: 0.0105, tris: 330, wear: 0.016 });
    add(tm(roll, CX), { X: CX, name: 'краги', mat: 'leather', col: K.leaL, h: 0.0092, tris: 240, wear: 0.012 });
    add(tm(node((x, y, z) => smax(Math.abs(Math.hypot(y / 1.06, z + 0.075) - 0.083) - 0.0075, Math.abs(x + 0.148) - 0.012, 0.005), [-0.148, 0, -0.075], 0.12), CX), { X: CX, name: 'краги', mat: 'leather', col: K.leaD, h: 0.0086, tris: 170, wear: 0.01 });
    hands.push(X);
  }

  // ---------- накидка и плащ: полотнища лежат на теле ----------
  const tb = tm(tunS, B), body = U(0.06, tb, ...arms, ...cuffs), press = (F, gap) => (q) => { for (let i = 0; i < 6; i++) { const d = F(...q); if (d >= gap) break; q = V.add(q, V.mul(grad(F, q, 0.012), gap - d + 0.001)); } return q; };
  // ткань сначала выносится наружу и вверх, потом сдвиг сглаживается по полотну: складки мягкие, тело не протыкает
  const drape = (fn, F, gap, nu, nv, vm, dirY) => { const W = nu + 1, G = [], O = [], A = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const g = fn(i / nu, vm(j / nv)), o = T([0, 1, 0]), d = V.norm([g[0] - o[0], 0, g[2] - o[2]]), dir = V.norm([d[0], dirY, d[2]]); let q = [g[0], g[1], g[2]], m = 0; for (let k = 0; k < 40; k++) { const e = F(...q); if (e >= gap) break; const st = Math.max(0.006, (gap - e) * 0.7); q = V.add(q, V.mul(dir, st)); m += st; if (m > 0.4) break; } G.push(g); O.push(V.sub(q, g)); A.push(g[3]); }
    for (let it = 0; it < 7; it++) { const N = O.map((o, a) => { const i = a % W, j = (a / W) | 0; let s = [0, 0, 0], n = 0; for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = i + u, y = j + v; if (x < 0 || y < 0 || x > nu || y > nv) continue; s = V.add(s, O[x + y * W]); n++; } return V.mix(o, V.mul(s, 1 / n), 0.6); }); const ps = press(F, gap); N.forEach((o, a) => { const g = G[a], q = ps(V.add([g[0], g[1], g[2]], o)); O[a] = V.sub(q, g); }); }
    return (u, v) => { const i = Math.round(u * nu), j = Math.round(v * nv), a = i + j * W, g = G[a]; return [g[0] + O[a][0], g[1] + O[a][1], g[2] + O[a][2], A[a]]; }; };
  const W = P.wind;
  const capeF = (u, v) => { const a = mix(0.27, TAU - 0.27, u), w = Math.sin(a * 6 + 0.9 * Math.sin(a * 2.1 + 0.4)) * 0.72 + 0.38 * Math.sin(a * 11 + 1.7), k = 0.021 * w * ss(0.1, 1, v), Rx = mix(0.15, 0.45, ss(0, 0.75, v) * 0.8 + v * 0.2) + k, Rz = mix(0.14, 0.335, v) + k, y = 1.185 - 0.02 * ss(0, 0.35, v) - 0.27 * v * v - 0.05 * v + (0.011 * w + 0.05 * Math.exp(-((Math.min(a, TAU - a) / 0.42) ** 2))) * v * v; const q = T([Math.sin(a) * Rx, y, Math.cos(a) * Rz - 0.01]); return [...q, 1 - 0.42 * clamp(0.3 - w * 0.7) * ss(0.2, 1, v)]; };
  mesh(sheet(drape(capeF, body.f, 0.03, 54, 9, (v) => v ** 0.8, 0.55), 54, 9, { hem: 0.0105, hemN: 4, curv: 1.6 }), { tag: 'накидка', name: 'накидка', mat: 'cloth', layer: 'cloth', col: K.cloak });
  const cloakF = (u, v) => { const a0 = mix(2.3, 1.62, ss(0.2, 0.55, v)), a = mix(a0, TAU - a0, u), g = v ** 1.25, w = Math.sin(u * TAU * 4.5 + 0.8 * Math.sin(u * 9 + 1)) * 0.8 + 0.25 * Math.sin(u * TAU * 8 + 2), k = 0.05 * g * w, Rx = mix(0.27, 0.52, g) + k, Rz = mix(0.17, 0.4, g) + k, y = 1.12 - 0.92 * v + 0.012 * w * g, e = v * v; let q = T([Math.sin(a) * Rx, 1.12, Math.cos(a) * Rz - 0.03]); q = [q[0] + W[0] * e + 0.04 * Math.sin(v * 5 + u * 7) * e, y + W[1] * e, q[2] + W[2] * e]; q[1] = Math.max(q[1], 0.05); return [...q, 1 - 0.5 * clamp(0.35 - w * 0.7) * ss(0.1, 0.8, v)]; };
  mesh(sheet(drape(cloakF, ((F, y0) => (x, y, z) => F(x, y, z) + 0.03 * ss(y0 - 0.12, y0, y))(U(0.07, tb, ...arms, ...cuffs, ...legs, ...boots).f, T([0, 1.03, 0])[1]), 0.034, 40, 12, (v) => v, 0), 40, 12, { hem: 0.0115, hemN: 4, curv: 1.8 }), { name: 'плащ', mat: 'cloth', layer: 'cloth', col: K.cloak });
  { const sh = offset(body, 0.045), g = cut(0.02, sh, [[0, -1, 0, -T([0, 0.93, 0])[1]], [0, 1, 0, T([0, 1.06, 0])[1]]]); p.push({ n: g, ghost: 1, tag: 'накидка' }); } // тень накидки

  // ---------- шарф: вязаные витки, узел, концы с бахромой ----------
  const loop = (y, R, r, tl, ph, sq = 1) => { const c = []; for (let i = 0; i <= 40; i++) { const a = (i / 40) * TAU; c.push([Math.sin(a) * R, y + Math.cos(a) * -tl * R + 0.006 * Math.sin(a * 3 + ph), 0.022 + Math.cos(a) * R * 0.95]); } return rope(c, 13, (t, a) => { const A = t * TAU, f = 0.011 * Math.sin(a * 3 + A * 2 + ph) + 0.006 * Math.sin(a * 2 - A * 5 + ph * 2) + 0.006 * Math.sin(A * 7 + a + ph), q = r + f; return [Math.cos(a) * q * sq, Math.sin(a) * q * 1.12, 1 - 0.45 * clamp(-f * 60)]; }, { closed: true, up: [0, 1, 0], curv: 1.5 }); };
  mB(loop(1.142, 0.212, 0.07, 0.16, 0.6), { tag: 'l0', name: 'шарф', mat: 'knit', col: K.scarf }); mB(loop(1.212, 0.196, 0.056, 0.13, 2.6, 0.95), { tag: 'l1', name: 'шарф', mat: 'knit', col: K.scarf });
  for (const [y, R, r, tl] of [[1.142, 0.212, 0.066, 0.16], [1.212, 0.196, 0.053, 0.13]]) p.push({ tag: R === 0.212 ? 'l0' : 'l1', n: tm(at(torus(R, r, r), [0, y, 0.022], [tl, 0, 0]), B), ghost: 1 });
  const kn = curve([[0.05, 1.18, 0.235], [0.088, 1.165, 0.288], [0.135, 1.135, 0.288], [0.165, 1.09, 0.24]], 8); mB(rope(kn, 12, (t, a) => { const w = 0.05 + 0.014 * Math.sin(t * Math.PI) + 0.005 * Math.sin(a * 3); return [Math.cos(a) * w * 0.86, Math.sin(a) * w * 0.6, 1]; }, { up: [0, 0.3, 1], curv: 1.5 }), { name: 'шарф', mat: 'knit', col: K.scarf });
  const wd = P.scarfWind, stripe = (L) => (x, y, z, ny, i) => hex(K.scarf);
  for (const [Q, w, sd] of [[[[0.112, 1.13, 0.268], [0.148, 1.02, 0.285], [0.168 + wd[0] * 0.4, 0.9, 0.282 + wd[1] * 0.4], [0.2 + wd[0], 0.765, 0.31 + wd[1]]], 0.062, 1], [[[0.088, 1.13, 0.268], [0.08, 1.04, 0.28], [0.066 + wd[0] * 0.3, 0.96, 0.27 + wd[1] * 0.3], [0.072 + wd[0] * 0.7, 0.86, 0.285 + wd[1] * 0.6]], 0.054, 2]]) {
    const c = curve(Q, 10), up = V.norm([0.25, 0, 1]), m = rope(c, 12, (t, a) => { const ca = Math.cos(a), sa = Math.sin(a), ww = w * mix(0.62, 1.08, ss(0, 0.45, t)), th = 0.0125 + 0.005 * (1 - t); const x = Math.sign(ca) * Math.abs(ca) ** 0.55 * ww; return [x, Math.sign(sa) * Math.abs(sa) ** 0.6 * th + 0.016 * Math.cos((x / ww) * 2.6 + sd) * (1 - t * 0.35)]; }, { up, curv: 1.2, z: sd }); const LL = m.uvw.filter((_, i) => i % 3 === 1).reduce((a, b) => Math.max(a, b), 0); for (let i = 0; i < m.uvw.length; i += 3) m.uvw[i + 2] = LL - m.uvw[i + 1] + 0.001; // расстояние до конца: полосы
    { const b0 = m.pos.length / 3, e = m.pos.length / 3 - 13; for (let j = 1; j < 12; j++) m.idx.push(e, e + j, e + j + 1); } mB(m, { name: 'шарф', mat: 'knit', col: K.scarf });
    const e = c.at(-1), D = V.norm(V.sub(e, c.at(-2))), S = V.norm(V.cross(D, up)), fr = []; for (let i = 0; i < 7; i++) { const x = (i - 3) / 3 * w * 0.98, b = V.add(V.add(e, V.mul(S, x)), V.mul(up, 0.016 * Math.cos((x / w) * 2.6 + sd) * 0.6)), L = 0.075 + 0.014 * Math.sin(i * 2.7 + sd); fr.push(rope([V.add(b, V.mul(D, -0.006)), V.add(b, V.mul(D, 0.012)), V.add(b, V.add(V.mul(D, L * 0.55), V.mul(S, 0.004 * Math.sin(i * 3)))), V.add(b, V.add(V.mul(D, L), V.mul(up, -0.008)))], 5, (t, a) => { const q = [0.0075, 0.0105, 0.0098, 0.0035][t < 0.1 ? 0 : t < 0.4 ? 1 : t < 0.9 ? 2 : 3]; return [Math.cos(a) * q, Math.sin(a) * q]; }, { up })); }
    mB(join(...fr), { name: 'бахрома', mat: 'knit', col: K.scarf2 });
  }

  // ---------- фонарь и молот ----------
  const A = P.armL, y = V.norm(P.lantern), LX = M.mul(M.frame(A.grip, y, A.dir), M.euler([0, 0, 0], [0, Math.PI / 2, 0], 1)); p.push(...lantern(LX, 1.05));
  const R = P.armR, HX = M.frame(R.grip, R.dir, P.hz); p.push(...hammer(HX, P.hl[0], P.hl[1], P.hs));
  if (process.env.GRIP) report(P, rep, { tb, arms, legs, boots, HX, LX, hoodF: tm(hood, H), cape: p.filter((q) => q.mesh && ['накидка', 'плащ'].includes(q.name)) });
  return { parts: p, lamp: M.pt(LX, [0, -0.6, 0]), head: M.pt(HX, [0, P.hl[0], 0]), face: M.pt(H, [0, 0, 0.1]) };
}
// отчёт по правилам хвата: углы, длины, зазоры, пересечения вещей с телом и тканью
function report(P, rep, g) {
  const n = (v) => Math.round(v), mm = (v) => (v * 1000).toFixed(1) + ' мм';
  for (const [k, r] of Object.entries(rep)) console.log(P.name, k + ':', 'хват ' + n(r.grip) + '°, сгиб ' + n(r.flex) + '°, отклонение ' + n(r.dev) + '°, поворот ' + n(r.pron) + '°, локоть ' + n(r.elbow) + '°, плечо ' + V.len(V.sub(r.E, r.S)).toFixed(3) + ', предплечье ' + V.len(V.sub(r.h.W, r.E)).toFixed(3), r.ok ? 'в пределах' : 'НАРУШЕНИЕ');
  for (const [k, rh, r0] of [['молот', P.armR.rh, 0.0457], ['дужка', P.armL.rh, 0.0205]]) { const f = fist(rh).f; let gap = -1, pen = 1; for (let i = 0; i < 4; i++) for (let a = 40; a <= 190; a += 6) { const y = -0.098 + i * 0.0605, q = a / 57.2958, d = f(Math.sin(q) * r0, y, -Math.cos(q) * r0); gap = Math.max(gap, d); pen = Math.min(pen, d); } console.log(P.name, k + ': наибольший зазор под пальцами ' + mm(Math.max(0, gap)) + ', вход ' + mm(Math.max(0, -pen))); }
  const near = (pts, r) => { const o = { тело: 9, 'рука пр.': 9, 'рука лев.': 9, ноги: 9, капюшон: 9, ткань: 9 }; for (const q of pts) { const u = (k, d) => (o[k] = Math.min(o[k], d - (q[3] ?? r))); u('тело', g.tb.f(q[0], q[1], q[2])); u('рука пр.', g.arms[0].f(q[0], q[1], q[2])); u('рука лев.', g.arms[1].f(q[0], q[1], q[2])); for (const l of [...g.legs, ...g.boots]) u('ноги', l.f(q[0], q[1], q[2])); u('капюшон', g.hoodF.f(q[0], q[1], q[2])); for (const c of g.cape) { const m = c.mesh, at = (i, k) => m.pos[m.idx[i] * 3 + k]; for (let i = 0; i < m.idx.length; i += 3) for (const [a, b, e] of [[1, 0, 0], [0.5, 0.5, 0], [0, 0.5, 0.5], [0.5, 0, 0.5], [0.33, 0.33, 0.34]]) u('ткань', Math.hypot(...[0, 1, 2].map((k) => at(i, k) * a + at(i + 1, k) * b + at(i + 2, k) * e - q[k]))); } } return Object.entries(o).map(([k, v]) => k + ' ' + (v * 100).toFixed(1)).join(', '); };
  const [H, L] = P.hl, hs = P.hs, sh = [], hd = [], la = []; for (let t = -L - 0.09; t < H - 0.2; t += 0.02) sh.push([...M.pt(g.HX, [0, t, 0]), 0.045]); for (let x = -0.4; x <= 0.401; x += 0.05) for (let a = 0; a < 8; a++) hd.push([...M.pt(g.HX, [x * hs, H + 0.2 * hs * Math.sin(a * 0.785), 0.2 * hs * Math.cos(a * 0.785)]), 0.005]);
  for (const [y, r] of [[-0.2, 0.05], [-0.27, 0.12], [-0.35, 0.225], [-0.5, 0.16], [-0.62, 0.16], [-0.73, 0.2]]) for (let a = 0; a < 12; a++) la.push([...M.pt(g.LX, [r * 1.05 * Math.cos(a * 0.5236), y * 1.05, r * 1.05 * Math.sin(a * 0.5236)]), 0.003]);
  console.log(P.name, 'рукоять, см до:', near(sh)); console.log(P.name, 'боёк, см до:', near(hd)); console.log(P.name, 'фонарь, см до:', near(la), '| низ', (M.pt(g.LX, [0, -0.745 * 1.05, 0])[1] * 100).toFixed(0), 'см от земли'); console.log(P.name, 'за кулаком рукояти', ((L + 0.095 - 0.132) * 100).toFixed(0), 'см');
}
export const POSES = {
  // удар: корпус вложен и развёрнут, рука почти прямая, рукоять поперёк ладони, фонарь отведён для равновесия
  fight: { name: 'бой', torso: [0.28, 0.12, 0.08], drop: -0.08, head: [-0.24, 0.1, -0.06], gaze: [-0.06, -0.02], lid: 0.002, squint: 0.004, angry: 0.07, brow: [-0.017, 0.002], smile: 0.12,
    legL: { knee: [0.25, 0.36, 0.3], ankle: [0.28, 0.13, 0.24], yaw: 0.25 }, legR: { knee: [-0.22, 0.33, -0.06], ankle: [-0.31, 0.13, -0.3], yaw: -0.55 },
    armR: { grip: [-0.92, 0.72, 0.32], dir: [0.33, -0.17, 0.93], rh: 0.0465, hit: true }, armL: { grip: [0.73, 1.33, 0.27], dir: [-0.78, 0, 0.62], rh: 0.021 },
    hl: [0.68, 0.19], hs: 0.92, hz: [0, 1, 0], lantern: [0, 1, 0], wind: [0.28, 0.12, -0.42], scarfWind: [0.12, 0.08] },
  // покой: молот лежит на плече, вес на корпусе, фонарь висит в согнутых пальцах
  calm: { name: 'покой', torso: [0.02, 0.06, -0.03], drop: 0, head: [-0.08, 0.16, 0.05], gaze: [0, 0.02], lid: -0.002, squint: 0.012, angry: 0, brow: [0.014, 0.004], smile: 0.58,
    legL: { knee: [0.13, 0.36, 0.05], ankle: [0.15, 0.13, 0.03], yaw: 0.3 }, legR: { knee: [-0.13, 0.36, 0.03], ankle: [-0.15, 0.13, -0.03], yaw: -0.35 },
    armR: { sh: [-0.01, 0.048, 0.02], grip: [-0.298, 1.1, 0.285], dir: [-0.29, 0.67, -0.7], rh: 0.0465 }, armL: { grip: [0.62, 0.97, 0.34], dir: [-0.97, 0, 0.26], rh: 0.021 },
    hl: [0.72, 0.19], hs: 0.92, hz: [1, 0, 0], lantern: [0, 1, 0], wind: [0.1, 0.03, -0.12], scarfWind: [0.02, 0.02] },
};
