// Герой: гранёная лепка, лицо строго симметрично.
import { V, M, node, at, tm, mirror, flip, U, sub, isect, cut, offset, disp, ball, ell, box, poly, fell, cone, tube, bez, prism, limb, torus, smax, smin, mix, clamp, ss, hex, rng, noise3 } from './core.js';
import { C, tw, foldShell, blade, fist, hammer, lantern } from './gear.js';
const TAU = 6.28318, I = M.id();
export function hero(pose) {
  const p = [], add = (n, o) => p.push({ n, ...o });
  const UP = M.euler(pose.up.p, pose.up.r), HD = M.mul(UP, M.euler([0, 1.545, 0.035], pose.head)), u = (q) => M.pt(UP, q);
  const inU = (n, o) => add(tm(n, UP), { X: UP, ...o }), inH = (n, o) => add(tm(n, HD), { X: HD, seed: 0, ...o });

  // ---------- голова ----------
  const EY = [0.089, -0.004, 0.148], ER = 0.0625;
  let face = U(0.045, at(fell(0.212, 0.235, 0.222, 26, 0.05, 3, 0.2, true), [0, 0.035, -0.012]), at(fell(0.178, 0.17, 0.17, 20, 0.05, 6, 0.2, true), [0, -0.09, 0.03]), at(fell(0.084, 0.05, 0.058, 14, 0.03, 4, 0.2, true), [0, -0.208, 0.108]), mirror(at(fell(0.066, 0.056, 0.05, 14, 0.03, 2), [0.1, -0.062, 0.136])));
  face = U(0.022, face, mirror(cone([0.035, 0.074, 0.196], [0.135, 0.07, 0.142], 0.019, 0.017)));
  face = sub(0.028, face, mirror(at(ell(0.064, 0.05, 0.05), [0.091, -0.004, 0.214])));
  const nose = U(0.016, tube([[0, 0.05, 0.192], [0, -0.012, 0.222], [0, -0.05, 0.25]], [0.013, 0.018, 0.026], 1, 0.01), mirror(at(ell(0.017, 0.015, 0.02), [0.022, -0.06, 0.227])));
  face = U(0.018, face, cut(0.012, nose, [V.norm([0, -1, 0.25]).concat(0.133), V.norm([0, 0.52, 1]).concat(0.205)]));
  const lidUp = node((x, y, z) => { const X = x - EY[0], Y = y - EY[1], Z = z - EY[2]; return smax(Math.hypot(X, Y, Z) - ER - 0.007, 0.037 - pose.lid - Y - Math.max(0, X) * 0.02 - X * X * 5 + X * pose.angry, 0.004); }, EY, ER + 0.02);
  const lidLo = node((x, y, z) => { const X = x - EY[0], Y = y - EY[1], Z = z - EY[2]; return smax(Math.hypot(X, Y, Z) - ER - 0.0055, Y + 0.036 - X * X * 2.2, 0.004); }, EY, ER + 0.02);
  face = U(0.01, face, mirror(lidUp), mirror(lidLo));
  const my = -0.137, sm = pose.smile, mz = (x) => 0.2 - x * x * 5.2;
  if (pose.mouth === 'open') {
    face = U(0.016, face, mirror(tube([[0, my + 0.018, 0.206], [0.03, my + 0.014, 0.2], [0.052, my + 0.002 + sm, 0.182]], [0.011, 0.01, 0.007], 1, 0.004)), mirror(tube([[0, my - 0.03, 0.198], [0.028, my - 0.027, 0.192], [0.05, my - 0.004 + sm, 0.18]], [0.013, 0.012, 0.007], 1, 0.004)));
    face = sub(0.006, face, at(ell(0.043, 0.019, 0.06), [0, my - 0.005 + sm * 0.5, 0.205]));
  } else {
    face = U(0.035, face, at(ell(0.066, 0.034, 0.03), [0, my - 0.002, 0.168]));
    face = U(0.014, face, at(ell(0.036, 0.0125, 0.014), [0, my - 0.0165, 0.189]), at(ell(0.03, 0.009, 0.012), [0, my + 0.013, 0.193]));
    face = sub(0.009, face, mirror(tube([[0, my - 0.001, 0.203], [0.03, my + sm * 0.3, 0.196], [0.052, my + sm * 0.95, 0.186], [0.064, my + sm * 1.5, 0.174]], [0.0085, 0.008, 0.007, 0.005])));
  }
  face = sub(0.012, face, at(cone([0, -0.083, 0.247], [0, -0.108, 0.226], 0.005, 0.007)));
  inH(U(0.04, face, limb([0, -0.12, -0.03], [0, -0.38, -0.06], 0.1, 0.105, 8)), { mat: 'skin', col: C.skin, h: 0.0085, tris: 3000, wear: 0.022, name: 'лицо', uvw: (x, y, z) => { const q = M.inv(HD, x, y, z); return [q[0], q[1] - sm * 1.5 * Math.min(1.6, (q[0] / 0.064) ** 2) * ss(-0.21, -0.17, q[1]) * ss(-0.08, -0.115, q[1]), q[2]]; } });
  if (pose.mouth === 'open') inH(at(box(0.036, 0.007, 0.012, 0.006), [0, my + 0.009, 0.176]), { mat: 'plain', col: '#f3ead8', h: 0.006, tris: 90 });
  const g = pose.gaze, GZ = V.norm([g[0], g[1], 1]);
  for (const s of [-1, 1]) { const X = M.mul(HD, M.frame([EY[0] * s, EY[1], EY[2]], V.norm(V.cross(GZ, V.cross([0, 1, 0], GZ))), GZ)); add(tm(ball(ER), X), { mat: 'eye', col: '#ffffff', h: 0.01, tris: 170, cull: 0.012, uvw: (x, y, z) => { const q = M.inv(X, x, y, z); return [q[0] / ER, q[1] / ER, q[2] / ER]; } }); }
  // ресницы и брови
  const lash = []; for (let i = 0; i <= 8; i++) { const x = mix(-0.05, 0.053, i / 8), y = 0.0362 - pose.lid - x * x * 5 + x * pose.angry - Math.max(0, x) * 0.02, r = ER + 0.0078; lash.push([EY[0] + x, EY[1] + y, EY[2] + Math.sqrt(Math.max(0.0001, r * r - x * x - y * y))]); } lash.push([lash[8][0] + 0.008, lash[8][1] + 0.004, lash[8][2] - 0.012]);
  inH(mirror(tube(lash, [0.003, 0.005, 0.0062, 0.0068, 0.007, 0.007, 0.0068, 0.0066, 0.006, 0.003], 1, 0.002)), { mat: 'plain', col: '#2a1512', h: 0.0065, tris: 220 });
  const by = pose.brow; inH(mirror(blade([[0.024, 0.078 + by[0], 0.206], [0.09, 0.114 + (by[0] + by[1]) / 2, 0.214], [0.155, 0.076 + by[1], 0.13]], 0.0155, 0.0125, [0, 0, 0], 12, (t) => 0.55 + 0.45 * Math.sin(Math.PI * (0.25 + 0.75 * t)))), { mat: 'hair', col: '#4a2817', h: 0.0065, tris: 200, wear: 0.012 });
  // ---------- волосы: рубленые пряди ----------
  const O = [0, 0, 0], K = [ // корень, изгиб, кончик, ширина
    [[0.055, 0.258, 0.1], [-0.02, 0.262, 0.268], [-0.118, 0.098, 0.2], 0.05], [[0.095, 0.245, 0.1], [0.075, 0.262, 0.274], [-0.035, 0.118, 0.238], 0.046], [[0.125, 0.225, 0.1], [0.15, 0.24, 0.245], [0.062, 0.106, 0.224], 0.044], [[0.145, 0.2, 0.09], [0.208, 0.19, 0.195], [0.142, 0.075, 0.178], 0.04],
    [[0.0, 0.258, 0.1], [-0.105, 0.258, 0.24], [-0.172, 0.055, 0.15], 0.05], [[-0.09, 0.235, 0.1], [-0.196, 0.18, 0.17], [-0.194, -0.02, 0.118], 0.042], [[0.165, 0.17, 0.08], [0.226, 0.09, 0.14], [0.19, -0.05, 0.12], 0.036], [[0.18, 0.06, 0.06], [0.22, -0.03, 0.12], [0.182, -0.13, 0.11], 0.03], [[-0.18, 0.06, 0.06], [-0.22, -0.03, 0.12], [-0.182, -0.13, 0.11], 0.03]];
  const inner = U(0, at(ell(0.262, 0.292, 0.282), [0, 0.02, -0.03]), node((x, y, z) => 0.16 - z, [0, 0, 0.5], 0.36));
  inH(U(0.004, K.map((l) => isect(0.004, blade([l[0], l[1], l[2]], l[3], 0.026, O), inner))), { mat: 'hair', col: C.hair, h: 0.0085, tris: 1300, wear: 0.016, name: 'волосы', cull: 0.004 });
  inH(cut(0.01, at(fell(0.217, 0.24, 0.223, 20, 0.04, 9), [0, 0.042, -0.018]), [[0, -0.493, 0.87, 0.0927], [0, 0, -1, 0.05]]), { mat: 'hair', col: '#3a1f16', h: 0.016, tris: 150, wear: 0.02, cull: 0.004 });

  // ---------- капюшон с пелериной ----------
  const op = node((x, y, z) => smax((Math.hypot(x / 0.212, (y + 0.012) / 0.262) - 1) * 0.21, 0.03 - z, 0.01), [0, 0, 0.3], 0.5);
  const hOut = U(0.09, at(fell(0.312, 0.333, 0.33, 24, 0.03, 5, 0.22, true), [0, 0.03, -0.045]), tube([[0, 0.23, -0.15], [0.0, 0.225, -0.33], [0.01, 0.1, -0.46], [0.03, -0.02, -0.5]], [0.13, 0.1, 0.06, 0.018], 1, 0.03));
  const hood = tm(sub(0.014, hOut, at(ell(0.26, 0.288, 0.28), [0, 0.018, -0.03]), op), HD);
  const mantO = { y0: 1.36, y1: 1.03, r0: 0.165, r1: 0.4, sx: 1, sz: 0.8, n: 8, amp: [0.004, 0.026], th: 0.017, ph: 0.6, pow: 1.05, hem: (a) => 0.02 * Math.cos(a * 2) + 0.012 * tw(a * 9 + 0.6) };
  const caps = [[1, pose.elL], [-1, pose.elR]].map(([q, el]) => { const a = [q * 0.205, 1.185, 0], b = V.add(a, V.mul(V.norm(V.sub(el, a)), 0.155)); return { n: tm(limb(a, b, 0.13, 0.137, 9, 0.02), UP), a, b }; }); const mn = tm(foldShell(mantO), UP), mant = U(0.03, mn, caps.map((c) => c.n)); mant.lip = 1.5; 
  const mFace = (x, y, z) => { const q = M.inv(UP, x, y, z), a = Math.atan2(q[0], q[2] / 0.8); for (const c of caps) if (c.n.f(x, y, z) < mn.f(x, y, z)) return [a * 0.4, V.dot(V.sub(c.b, q), V.norm(V.sub(c.b, c.a))) + 0.004, 9]; return [a * 0.4, q[1] - 1.03 - mantO.hem(a), 9]; };
  const cav = [tm(op, HD), tm(at(ell(0.26, 0.288, 0.28), [0, 0.018, -0.03]), HD)];
  const mantle = sub(0.02, mant, ...cav); mantle.lip = 1.5;
  add(mantle, { name: 'пелерина', mat: 'cloth', col: C.cloak, h: 0.0125, facets: 210, bev: 0.013, uvw: mFace, wrap: TAU * 0.4, cull: 0.03 });
  add(U(0.03, hood, sub(0.02, tm(limb([0, 1.2, -0.03], [0, 1.4, -0.02], 0.2, 0.2, 9), UP), ...cav)), { name: 'капюшон', mat: 'cloth', col: C.cloak, h: 0.0125, facets: 330, bev: 0.013, soft: 0.1, cull: 0.05, wrap: TAU * 0.3, uvw: (x, y, z) => { const q = M.inv(HD, x, y, z); return [Math.atan2(q[1], q[2] + 0.045) * 0.3, 0.088 + Math.asin(clamp(q[0] / 0.33, -1, 1)) * 0.33, 9]; } });
  const rim = []; for (let i = 0; i <= 30; i++) { const a = (i / 30) * TAU, x = 0.214 * Math.sin(a), y = 0.264 * Math.cos(a) - 0.012, q = 1 - (x / 0.305) ** 2 - ((y - 0.03) / 0.325) ** 2; rim.push([x, y, -0.045 + 0.315 * Math.sqrt(Math.max(0.12, q)) - 0.006]); }
  inH(tube(rim, 0.021, 1, 0.006), { mat: 'cloth', col: '#e2a63c', h: 0.0105, tris: 560, wear: 0.02, uvw: (x, y, z) => { const q = M.inv(HD, x, y, z); return [Math.atan2(q[0], q[1]) * 0.25, 5 + q[2], 9]; } });

  // ---------- шарф ----------
  const loop = (R, y, r, tx, tz, ph) => at(disp(node((x, y, z) => { const q = Math.hypot(x, z * 1.08) - R; return (Math.hypot(q / r, y / (r * 1.12)) - 1) * r * 0.86; }, [0, 0, 0], R + r * 1.3), (x, y, z) => { const a = Math.atan2(x, z), f = Math.atan2(y, Math.hypot(x, z) - R); return 0.0095 * tw(f * 3 + a * 2 + ph) + 0.003 * tw(a * 7 + f * 2 + ph); }, 0.013), [0, y, 0.015], [tx, 0, tz]);
  const ribbon = (pts, w, t, X0) => { const c = []; for (let i = 0; i < pts.length - 1; i++) { const d = V.sub(pts[i + 1], pts[i]); c.push(tm(at(box(mix(w[0], w[1], (i + 0.5) / pts.length), V.len(d) / 2 + 0.008, t, 0.012), [0, V.len(d) / 2, 0]), M.frame(pts[i], d, X0))); } return U(0.02, c); };
  const kn = [0.12, 1.2, 0.262];
  inU(U(0.012, loop(0.2, 1.292, 0.058, 0.2, 0.06, 0), loop(0.235, 1.232, 0.057, 0.2, -0.1, 2), at(fell(0.064, 0.058, 0.05, 12, 0.012, 7), kn)), { mat: 'cloth', col: C.scarf, h: 0.0115, tris: 1500, wear: 0.02, wrap: TAU * 0.2, name: 'шарф', uvw: (x, y, z) => { const q = M.inv(UP, x, y, z); return [Math.atan2(q[0], q[2]) * 0.2, 0.5 + q[1], 9]; } });
  for (const T of pose.tails) { const pts = bez(T, 6), e = pts[6], d = V.norm(V.sub(pts[6], pts[5])), XF = M.frame(e, d, [0.1, 0, 1]), fr = []; for (let i = -2; i <= 2; i++) fr.push(tm(cone([i * 0.024, -0.005, 0], [i * 0.028, 0.05, 0.004 * i], 0.011, 0.006), XF)); inU(U(0.004, ribbon(pts, [0.045, 0.066], 0.0135, [0.1, 0, 1]), fr), { mat: 'cloth', col: C.scarf, h: 0.0095, facets: 60, bev: 0.007, soft: 0.3, name: 'концы шарфа', uvw: (x, y, z) => { const q = M.inv(UP, x, y, z); return [q[0], 0.5 + V.len(V.sub(q, e)), 9]; } }); }

  // ---------- туловище ----------
  const tor = U(0.06, at(prism(0.52, 0.2, 0.232, 9, 0.05, { sz: 0.72, bulge: 0.012 }), [0, 0.7, 0]), mirror(at(fell(0.1, 0.09, 0.1, 14, 0.03, 3), [0.19, 1.16, 0])));
  inU(tor, { mat: 'cloth', col: C.tunic, h: 0.016, facets: 50, bev: 0.014, wrap: TAU * 0.2, uvw: (x, y, z) => { const q = M.inv(UP, x, y, z); return [Math.atan2(q[0], q[2]) * 0.2, 0.5 + q[1], 9]; } });
  const sk = { y0: 0.84, y1: 0.5, r0: 0.205, r1: 0.335, sx: 1, sz: 0.86, n: 7, amp: [0.004, 0.03], th: 0.014, ph: 1.1, hem: (a) => 0.018 * tw(a * 7 + 1.1) - 0.035 * Math.exp(-((a / 0.35) ** 2)) };
  let skirt = foldShell(sk); const slit = node((x, y, z) => Math.abs(x) - (0.76 - y) * 0.16, [0, 0.5, 0.4], 0.6); skirt = sub(0.012, skirt, cut(0, slit, [[0, 0, -1, -0.05], [0, 1, 0, 0.74]])); skirt.lip = 1.5;
  const SK = M.mul(I, M.euler([UP.t[0] * 0.5, UP.t[1] * 0.3, 0], [UP ? pose.up.r[0] * 0.5 : 0, pose.up.r[1] * 0.5, 0]));
  add(tm(skirt, SK), { mat: 'cloth', col: C.tunic, h: 0.013, facets: 120, bev: 0.012, wrap: TAU * 0.3, name: 'подол', uvw: (x, y, z) => { const q = M.inv(SK, x, y, z), a = Math.atan2(q[0], q[2] / 0.86); return [a * 0.3, q[1] - 0.5 - sk.hem(a), 9]; } }); p.at(-1).n.lip = 1.5;
  const band = (o, a, b, k = 0.008) => { const F = tor.f; return node((x, y, z) => smax(Math.abs(F(x, y, z) - o * 0.5) - o * 0.5, Math.abs(y * a[1] + x * a[0] + z * a[2] - b[0]) - b[1], k), [0, 0.95, 0], 0.46); };
  inU(band(0.026, [0, 1, 0], [0.815, 0.042]), { mat: 'leather', col: C.leather2, h: 0.0115, tris: 300, wear: 0.016 });
  inU(cut(0.01, band(0.021, V.norm([0.72, 1, 0]), [0.835, 0.026]), [[0, -1, 0, -0.8]]), { mat: 'leather', col: C.leather, h: 0.0105, tris: 240, wear: 0.014 });
  // пряжка
  const bz = 0.176; inU(U(0.006, sub(0.006, at(box(0.06, 0.055, 0.014, 0.018), [0, 0.815, bz]), at(box(0.034, 0.03, 0.05, 0.012), [0, 0.815, bz])), at(box(0.008, 0.034, 0.009, 0.006), [0.006, 0.815, bz + 0.012], [0, 0, 1.4])), { mat: 'metal', col: C.gold, h: 0.0075, tris: 200, wear: 0.012 });
  // поясные подсумки и сумка на боку
  const pouch = (P0, r, w, hh, d, col) => { const X = M.mul(UP, M.euler(P0, r)); add(tm(at(poly([[1, 0.12, 0, w], [-1, 0.12, 0, w], [0, 1, 0, hh], [0, -1, 0, hh], [0, 0.1, 1, d], [0, 0, -1, d], [1, -1, 0, (w + hh) * 1.25], [-1, -1, 0, (w + hh) * 1.25]], 0.025, Math.hypot(w, hh, d) * 1.2), [0, 0, 0]), X), { X, mat: 'leather', col, h: 0.0105, tris: 140, wear: 0.02 }); add(tm(U(0.01, at(box(w * 1.08, hh * 0.46, 0.012, 0.012), [0, hh * 0.5, d + 0.006], [-0.1, 0, 0]), at(box(w * 1.08, 0.012, d * 1.05, 0.012), [0, hh + 0.006, 0])), X), { X, mat: 'leather', col: C.leather2, h: 0.009, tris: 110, wear: 0.014 }); add(tm(at(fell(0.016, 0.016, 0.012, 10, 0.005, 1), [0, hh * 0.2, d + 0.026]), X), { X, mat: 'metal', col: C.gold, h: 0.007, tris: 36, wear: 0.01 }); };
  pouch([0.17, 0.735, 0.145], [0, 0.72, 0], 0.056, 0.062, 0.036, C.leather); pouch([-0.165, 0.745, 0.15], [0, -0.72, 0], 0.046, 0.05, 0.03, '#8a5a35'); pouch([0.285, 0.68, -0.03], [0, 1.5, 0.12], 0.11, 0.1, 0.05, '#80502f');

  // ---------- плащ ----------
  const cp = pose.cape, capeO = { y0: 1.2, y1: 0.2, r0: 0.2, r1: 0.62, sx: 1.02, sz: 0.92, n: 6, amp: [0.008, 0.06], th: 0.02, ph: 0.4, bend: (t) => cp.b * t * t, pow: 1, hem: (a) => 0.05 * tw(a * 3.5 + 0.6) + 0.02 * tw(a * 7 + 1) };
  const cb = cp.w, cap0 = foldShell(capeO), cF = cap0.f, sway = cp.s; let cape = node((x, y, z) => { const t = clamp((1.2 - y) / 1); x -= sway * t * t; const a = Math.atan2(x, -(z - cp.b * t * t)); return smax(cF(x, y, z), (Math.abs(a) - mix(1.2, cb, t)) * Math.max(0.1, Math.hypot(x, z)) * 0.8, 0.012); }, [sway * 0.4, 0.7, cp.b * 0.4 - 0.12], 0.98); cape = tm(cape, UP); cape.lip = 2.2;
  add(cape, { mat: 'cloth', col: (x, y, z, ny) => { const q = M.inv(UP, x, y, z), t = clamp((1.2 - q[1]) / 1), X = q[0] - sway * t * t, Z = q[2] - cp.b * t * t; const r = Math.hypot(X / 1.02, Z / 0.92), a = Math.atan2(X / 1.02, Z / 0.92), f = tw(a * 6 + 0.4 + Math.sin(a * 2.3 + 0.4) * 0.9) + 0.35 * tw(a * 3 + 1.3); return hex(r > mix(0.2, 0.62, t) + f * mix(0.008, 0.06, t) ? C.cloak : '#6e2430'); }, h: 0.0135, facets: 200, bev: 0.013, name: 'плащ', cull: 0.02, uvw: (x, y, z) => { const q = M.inv(UP, x, y, z), t = clamp((1.2 - q[1]) / 1), X = q[0] - sway * t * t, Z = q[2] - cp.b * t * t, a = Math.atan2(X, -Z), aa = Math.atan2(X / 1.02, Z / 0.92), e = (mix(1.2, cb, t) - Math.abs(a)) * Math.hypot(X, Z); return [a * 0.5, q[1] - 0.2 - capeO.hem(aa), e]; } });

  // ---------- ноги ----------
  for (const [s, F, yaw] of [[1, pose.legL, pose.yawL], [-1, pose.legR, pose.yawR]]) {
    const hip = V.add(V.mul(UP.t, 0.6), [s * 0.105, 0.74, 0]), foot = [F[0], F[1], F[2]], an = V.add(foot, [0, 0.13, -0.03]), kn = V.add(V.mix(hip, an, 0.52), F[3] || [0, 0, 0.07]);
    const tr = U(0.04, limb(hip, kn, 0.118, 0.094, 8, 0.03, { bulge: 0.012 }), limb(kn, V.mix(kn, an, 0.6), 0.092, 0.088, 8, 0.03, { bulge: 0.016 }), at(fell(0.092, 0.075, 0.095, 14, 0.03, 4), kn));
    add(disp(tr, (x, y, z) => 0.012 * tw(y * 46 + x * 18 + z * 9), 0.014), { mat: 'cloth', col: '#51445a', h: 0.015, facets: 100, bev: 0.01, name: 'штаны', uvw: (x, y, z) => [x + z, 0.5 + y, 9] });
    const X = M.euler(foot, [F[4] || 0, yaw, 0]), sh = V.sub(M.inv(X, ...V.mix(an, kn, 0.62)), [0, 0, 0]);
    const shaft = limb([0, 0.1, -0.03], sh, 0.083, 0.106, 8, 0.02, { bulge: -0.006 });
    const ft = poly([[0, 1, 0.42, 0.158], [0, 0.42, 1, 0.198], [0, -1, 0, -0.028], [0, 0, -1, 0.115], [1, 0.28, 0.1, 0.092], [-1, 0.28, 0.1, 0.092], [0.6, 0.1, 1, 0.225], [-0.6, 0.1, 1, 0.225], [0.8, 0.9, 0.2, 0.142], [-0.8, 0.9, 0.2, 0.142], [0, 0.3, -1, 0.125]], 0.03, 0.27, [0, 0.07, 0.04]);
    add(tm(disp(U(0.035, shaft, ft), (x, y, z) => 0.005 * tw(y * 95 + z * 40) * ss(0.24, 0.15, y) * ss(0.07, 0.1, y), 0.006), X), { X, mat: 'leather', col: C.leather, h: 0.0125, tris: 420, wear: 0.022, name: 'сапоги' });
    const sole = poly([[0, 1, 0, 0.036], [0, -1, 0, 0], [0, 0, -1, 0.125], [1, 0, 0.08, 0.1], [-1, 0, 0.08, 0.1], [0, 0, 1, 0.232], [0.75, 0, 1, 0.236], [-0.75, 0, 1, 0.236]], 0.014, 0.27, [0, 0.02, 0.04]); add(tm(sub(0.008, sole, at(box(0.2, 0.012, 0.03, 0.01), [0, 0, 0.0])), X), { X, mat: 'leather', col: '#35241f', h: 0.0115, tris: 130, wear: 0.014 });
    const cf = M.mul(X, M.frame(sh, V.sub(sh, [0, 0.1, -0.03]))); add(tm(sub(0.01, at(prism(0.1, 0.108, 0.132, 8, 0.018), [0, -0.075, 0]), at(prism(0.2, 0.085, 0.112, 8, 0.01), [0, -0.01, 0])), cf), { X: cf, mat: 'leather', col: '#96653d', h: 0.0115, tris: 230, wear: 0.02 });
    const st = [0, 0.155, 0.0]; add(tm(at(torus(0.1, 0.012, 0.02, 0.008), V.mix([0, 0.1, -0.03], sh, 0.32), [0.12, 0, 0]), X), { X, mat: 'leather', col: C.leather2, h: 0.0095, tris: 130, wear: 0.012 }); add(tm(at(sub(0.004, box(0.024, 0.024, 0.009, 0.008), box(0.012, 0.012, 0.03, 0.004)), V.add(V.mix([0, 0.1, -0.03], sh, 0.32), [s * 0.1, 0, 0.032]), [0, s * 1.25, 0]), X), { X, mat: 'metal', col: C.gold, h: 0.007, tris: 80, wear: 0.01 });
  }

  // ---------- руки ----------
  const arm = (s, G, axis, el, rh, left) => { // G: хват, axis: ось рукояти
    const sh = [s * 0.225, 1.17, 0], fd = V.norm(V.sub(G, el)), HX = M.mul(UP, M.frame(G, axis, fd)), wr = M.inv(UP, ...M.pt(HX, [(left ? 1 : -1) * 0.028, -0.004, -(rh + 0.075)])), cu = V.mix(wr, el, 0.42);
    const sl = U(0.035, limb(sh, el, 0.098, 0.086, 8, 0.03, { bulge: 0.01 }), limb(el, V.mix(el, wr, 0.8), 0.088, 0.066, 8, 0.03), at(fell(0.088, 0.088, 0.088, 14, 0.03, 6), el));
    const ax = V.norm(V.sub(el, sh)); inU(disp(sl, (x, y, z) => 0.012 * tw((x * ax[0] + y * ax[1] + z * ax[2]) * 44 + 9 * noise3(x * 6, y * 6, z * 6)), 0.012), { mat: 'cloth', col: C.tunic, h: 0.013, facets: 118, bev: 0.009, name: 'рукава', uvw: (x, y, z) => { const q = M.inv(UP, x, y, z); return [q[0] + q[2], 0.5 + q[1], 9]; } });
    const CX = M.mul(UP, M.frame(wr, V.sub(cu, wr))), cl = V.len(V.sub(cu, wr)); // крага
    add(tm(sub(0.008, prism(cl, 0.058, 0.094, 8, 0.014), at(prism(cl, 0.05, 0.08, 8, 0.01), [0, 0.03, 0])), CX), { X: CX, mat: 'leather', col: '#96653d', h: 0.0105, tris: 220, wear: 0.018 });
    add(tm(at(torus(0.0745, 0.01, 0.014, 0.006), [0, cl * 0.4, 0]), CX), { X: CX, mat: 'leather', col: C.leather2, h: 0.0085, tris: 120, wear: 0.01 }); add(tm(at(torus(0.092, 0.011, 0.012, 0.006), [0, cl * 0.95, 0]), CX), { X: CX, mat: 'leather', col: C.leather2, h: 0.0085, tris: 130, wear: 0.01 });
    add(tm(U(0.02, fist(rh, left), limb([(left ? 1 : -1) * 0.022, 0, -(rh + 0.03)], [(left ? 1 : -1) * 0.028, -0.004, -(rh + 0.11)], 0.052, 0.05, 8, 0.02, { z: [0, 1, 0] })), HX), { X: HX, mat: 'leather', col: C.leather, h: 0.0085, tris: 1150, wear: 0.014, name: 'кисти' });
    return HX;
  };
  const HR = arm(-1, pose.gripR, pose.axisR, pose.elR, 0.043, false); p.push(...hammer(M.mul(HR, M.euler([0, pose.slide || 0, 0], [0, pose.rollR || 0, 0])), { H: pose.H ?? 0.66, L: pose.Lh ?? 0.42 }));
  const HL = arm(1, pose.gripL, pose.axisL, pose.elL, 0.024, true);
  // дужка фонаря: деревянная ручка в кулаке, проволока вниз к кольцу
  add(tm(at(prism(0.27, 0.0245, 0.0245, 8, 0.008), [0, -0.135, 0]), HL), { X: HL, mat: 'wood', col: C.wood, h: 0.0085, tris: 90, wear: 0.012 });
  const e1 = M.pt(HL, [0, 0.142, 0]), e2 = M.pt(HL, [0, -0.142, 0]), mid = V.mix(e1, e2, 0.5), top = [mid[0] + pose.swing[0], mid[1] - 0.2, mid[2] + pose.swing[1]];
  for (const e of [e1, e2]) add(at(fell(0.026, 0.026, 0.026, 12, 0.008, 2), e), { mat: 'metal', col: C.brass, h: 0.0085, tris: 50, wear: 0.012 });
  add(U(0, ...[e1, e2].map((e) => tube(bez([e, V.add(V.mix(e, top, 0.35), V.mul(V.sub(e, mid), 0.55)), V.add(top, [0, 0.02, 0])], 6), 0.0085, 1, 0))), { mat: 'metal', col: C.dark, h: 0.0072, tris: 260, wear: 0.008 });
  p.push(...lantern(M.euler(V.add(top, [0, 0.012, 0]), [pose.swing[1] * 0.8, 0.5, -pose.swing[0] * 0.8]), 1.12));
  return { parts: p, lamp: V.add(top, [0, -0.36, 0]) };
}
export const POSES = {
  fight: { up: { p: [0, -0.02, 0.0], r: [0.1, -0.12, 0.05] }, head: [-0.3, 0.12, -0.03], gaze: [-0.12, 0.02], lid: 0.005, angry: 0.13, brow: [-0.014, 0.006], smile: -0.003, mouth: 'closed',
    legL: [0.25, 0, 0.27, [0.03, 0.02, 0.1]], yawL: 0.35, legR: [-0.24, 0, -0.26, [-0.03, 0.02, 0.1], 0], yawR: -0.45,
    gripR: [-0.52, 0.97, 0.42], axisR: [-0.86, -0.12, 0.42], elR: [-0.45, 0.99, 0.08], rollR: 0.0, slide: 0,
    gripL: [0.56, 1.3, 0.36], axisL: [0.8, 0.1, -0.5], elL: [0.45, 1.0, 0.12], swing: [0.07, 0.03],
    cape: { b: -0.24, s: 0.16, w: 1.35 }, tails: [[[0.13, 1.19, 0.27], [0.24, 1.12, 0.36], [0.3, 1.0, 0.3], [0.36, 0.93, 0.34]], [[0.1, 1.18, 0.28], [0.09, 1.06, 0.36], [0.09, 0.94, 0.33], [0.13, 0.82, 0.32]]] },
  calm: { up: { p: [0, 0, 0], r: [-0.02, 0.05, 0] }, head: [-0.24, 0.1, 0.03], gaze: [0.0, 0.08], lid: -0.004, angry: 0, brow: [0.012, 0.01], smile: 0.016, mouth: 'closed',
    legL: [0.17, 0, 0.1, [0.01, 0, 0.05]], yawL: 0.35, legR: [-0.17, 0, -0.04, [-0.01, 0, 0.05]], yawR: -0.35,
    gripR: [-0.42, 1.08, 0.24], axisR: [-0.35, 0.92, -0.18], elR: [-0.42, 0.88, -0.04], rollR: 1.1, slide: 0,
    gripL: [0.5, 1.14, 0.42], axisL: [0.85, 0.05, -0.45], elL: [0.43, 0.9, 0.1], swing: [0.0, 0.0],
    cape: { b: -0.12, s: 0.08, w: 1.4 }, tails: [[[0.14, 1.19, 0.27], [0.18, 1.1, 0.36], [0.17, 0.95, 0.31], [0.21, 0.83, 0.3]], [[0.09, 1.18, 0.28], [0.08, 1.05, 0.35], [0.07, 0.98, 0.31], [0.07, 0.9, 0.3]]] },
};
