// Генератор референсов стиля: одна и та же сцена в трёх стилях, до и после зажжённого маяка.
// scene.html?s=A|B|C&l=0|1
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const Q = new URLSearchParams(location.search);
const S = Q.get('s') || 'A';
const LIT = Q.get('l') === '1';
const W = +(Q.get('w') || innerWidth), H = +(Q.get('h') || innerHeight), DPR = +(Q.get('dpr') || 2);

// ---------- случайность и шум ----------
let seed = 7;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const rr = (a, b) => a + (b - a) * rnd();
const pick = (a) => a[Math.floor(rnd() * a.length)];
const h2 = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const h3 = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
const noise = (x, y) => {
  const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j;
  const u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g);
  return (h2(i, j) * (1 - u) + h2(i + 1, j) * u) * (1 - v) + (h2(i, j + 1) * (1 - u) + h2(i + 1, j + 1) * u) * v;
};
const fbm = (x, y) => noise(x, y) * 0.55 + noise(x * 2.1, y * 2.1) * 0.3 + noise(x * 4.3, y * 4.3) * 0.15;
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;

// ---------- палитры ----------
const PAL = {
  A: { grass: ['#4b8050', '#6c9a52', '#3c7058'], path: ['#a58a68', '#8f7659'], rock: ['#7d8290', '#6a6f80', '#8d92a0'],
       pine: ['#2f6b58', '#3a7a5c', '#28595a', '#4b8458'], trunk: '#5a4032', wood: ['#8a5d3b', '#754c31', '#9c6c45'], bank: '#6d5a4b' },
  B: { grass: ['#7fae62', '#94bd6b', '#6a9f66'], path: ['#dcb98a', '#cfa877'], rock: ['#a9adba', '#959aab', '#bcc0ca'],
       pine: ['#4c9a78', '#5fae7f', '#3f8a80', '#77b877'], trunk: '#8a5f45', wood: ['#c08a58', '#a87347', '#d19d68'], bank: '#a88a6d' },
  C: { grass: ['#4a8566', '#5c9669', '#3f7864'], path: ['#d2a877', '#c79a68'], rock: ['#8a86a0', '#77738f', '#9b97ae'],
       pine: ['#1f5a5c', '#286a64', '#1a4a56', '#357a68'], trunk: '#4a2f3a', wood: ['#a5633f', '#8c4f37', '#b87549'], bank: '#6b5160' },
}[S];

// ---------- сборка геометрии ----------
const buckets = {};
const stack = [new THREE.Matrix4()];
const col = new THREE.Color();
function push(p = [0, 0, 0], r = [0, 0, 0], s = 1, fn) {
  const m = new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)),
    Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s, s, s));
  stack.push(stack.at(-1).clone().multiply(m)); fn(); stack.pop();
}
function add(geo, color, p = [0, 0, 0], r = [0, 0, 0], s = 1, o = {}) {
  let g = geo.index ? geo.toNonIndexed() : geo.clone();
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
  if (S === 'A' && !o.exact) {
    const a = g.attributes.position; g.computeBoundingSphere(); const amp = (o.jit ?? 0.07) * Math.min(g.boundingSphere.radius, 1.6);
    for (let i = 0; i < a.count; i++) {
      const x = a.getX(i), y = a.getY(i), z = a.getZ(i), k = (v) => Math.round(v * 50);
      const q = [h3(k(x), k(y), k(z)), h3(k(y) + 9, k(z), k(x)), h3(k(z), k(x) + 5, k(y))];
      a.setXYZ(i, x + (q[0] - 0.5) * amp * 2, y + (q[1] - 0.5) * amp * 2, z + (q[2] - 0.5) * amp * 2);
    }
    g.computeVertexNormals();
  }
  push(p, r, s, () => g.applyMatrix4(stack.at(-1)));
  if (o.b === 'grass') { const m = g.attributes.normal; for (let i = 0; i < m.count; i++) m.setXYZ(i, 0, 1, 0); }
  const n = g.attributes.position.count, c = new Float32Array(n * 3);
  col.set(color); const e = o.glow || 1; const base = [col.r * e, col.g * e, col.b * e];
  const pos = g.attributes.position; let t = 1;
  for (let i = 0; i < n; i++) {
    if (S !== 'C' && !o.glow && i % 3 === 0) t = 1 + (h3(pos.getX(i) * 3, pos.getY(i) * 3, pos.getZ(i) * 3) - 0.5) * (S === 'A' ? 0.2 : 0.03);
    c[i * 3] = base[0] * t; c[i * 3 + 1] = base[1] * t; c[i * 3 + 2] = base[2] * t;
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  (buckets[o.glow ? 'glow' : o.b || 'base'] ??= []).push(g);
}
const seg = { A: 7, B: 28, C: 14 }[S];
const box = (w, h, d, r = 0.12) => S === 'A' ? new THREE.BoxGeometry(w, h, d) : new RoundedBoxGeometry(w, h, d, S === 'B' ? 5 : 2, Math.min(w, h, d) * (S === 'B' ? Math.max(r * 2.6, 0.3) : r));
const cyl = (a, b, h, n = seg, open = false) => new THREE.CylinderGeometry(a, b, h, n, 1, open);
const ball = (r, d) => S === 'A' ? new THREE.IcosahedronGeometry(r, d ?? 1) : new THREE.SphereGeometry(r, seg + 6, seg);
const lathe = (pts, n = seg + 1) => { const g = new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(...p)), n); return g; };

// ---------- рельеф ----------
const pathX = (z) => -3.6 * ss(1, -7, z) + 0.9 * Math.sin(z * 0.42 + 0.6) * ss(-8, -2, z);
const streamZ = (x) => 4.4 + 0.28 * x + 0.75 * Math.sin(x * 0.55);
const streamD = (x, z) => Math.abs(z - streamZ(x)) / 1.05;
const pathD = (x, z) => z < -8 ? 9 : Math.abs(x - pathX(z));
const towerP = [-4.2, -7.6];
const height = (x, z) => {
  let h = (fbm(x * 0.35 + 9, z * 0.35) - 0.5) * 0.5;
  const rim = Math.max(ss(7.5, 15, Math.abs(x - 0.5)), ss(-10, -20, z));
  h += rim * ss(1.0, 4.2, streamD(x, z)) * (1.6 + fbm(x * 0.16, z * 0.16 + 4) * 3.6);
  h *= 1 - 0.85 * ss(1.8, 0.6, pathD(x, z));
  const t = Math.hypot(x - towerP[0], z - towerP[1]); h = mix(h, 0.35, ss(3.6, 2, t));
  h -= 1.05 * ss(1.55, 0.35, streamD(x, z));
  return h;
};

function ground() {
  const n = { A: 120, B: 420, C: 300 }[S];
  let g = new THREE.PlaneGeometry(84, 84, n, n); g.rotateX(-Math.PI / 2); g.translate(0, 0, -14);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), z = p.getZ(i);
    if (S === 'A') { x += (h2(x, z) - 0.5) * 0.45; z += (h2(z, x + 3) - 0.5) * 0.45; }
    p.setXYZ(i, x, height(x, z), z);
  }
  g = g.toNonIndexed(); g.deleteAttribute('uv'); g.computeVertexNormals();
  if (S !== 'A') { // гладкие нормали из функции высоты
    const q = g.attributes.position, m = g.attributes.normal, e = 0.08, v = new THREE.Vector3();
    for (let i = 0; i < q.count; i++) { const x = q.getX(i), z = q.getZ(i); v.set(height(x - e, z) - height(x + e, z), 2 * e, height(x, z - e) - height(x, z + e)).normalize(); m.setXYZ(i, v.x, v.y, v.z); }
  }
  const q = g.attributes.position, c = new Float32Array(q.count * 3), a = new THREE.Color(), b = new THREE.Color();
  for (let i = 0; i < q.count; i += 3) {
    for (let k = 0; k < 3; k++) {
      const at = S === 'A' ? null : i + k;
      const x = at === null ? (q.getX(i) + q.getX(i + 1) + q.getX(i + 2)) / 3 : q.getX(at), z = at === null ? (q.getZ(i) + q.getZ(i + 1) + q.getZ(i + 2)) / 3 : q.getZ(at);
      const f = fbm(x * 0.5, z * 0.5);
      a.set(PAL.grass[0]).lerp(b.set(PAL.grass[1]), ss(0.42, 0.62, f)).lerp(b.set(PAL.grass[2]), ss(0.45, 0.25, f));
      const edge = 1.05 + (fbm(x * 1.4, z * 1.4) - 0.5) * 1.1;
      b.set(PAL.path[0]).lerp(new THREE.Color(PAL.path[1]), fbm(x * 2, z * 2));
      a.lerp(b, S === 'C' ? +(pathD(x, z) < edge) : ss(edge + 0.18, edge - 0.18, pathD(x, z)));
      a.lerp(b, ss(2.9, 2.3, Math.hypot(x - towerP[0], z - towerP[1])));
      a.lerp(b.set(PAL.bank), ss(1.25, 0.95, streamD(x, z)));
      if (S === 'A') a.multiplyScalar(0.92 + h2(i, 3) * 0.16);
      c.set([a.r, a.g, a.b], (i + k) * 3);
    }
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  (buckets.ground ??= []).push(g);
}

// ---------- предметы ----------
function pine(x, z, s) {
  const c = pick(PAL.pine), y = height(x, z) - 0.1;
  push([x, y, z], [rr(-0.05, 0.05), rr(0, 6), rr(-0.05, 0.05)], s, () => {
    add(cyl(0.16, 0.24, 1.2), PAL.trunk, [0, 0.5, 0]);
    const n = 4;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1), r = mix(1.25, 0.5, t), h = mix(1.35, 1.15, t), yy = 0.75 + i * 0.72;
      const cc = '#' + new THREE.Color(c).offsetHSL(0.0, 0, (t - 0.5) * 0.07).getHexString();
      if (S === 'B') add(lathe([[0.001, 0], [r * 0.86, 0.0], [r, 0.1], [r * 0.97, 0.24], [r * 0.55, h * 0.62], [0.12, h * 1.02], [0.001, h * 1.05]]), cc, [0, yy, 0], [0, i, 0]);
      else if (S === 'C') {
        const g = new THREE.ConeGeometry(r, h, 18, 2), p = g.attributes.position;
        for (let k = 0; k < p.count; k++) if (p.getY(k) < -h / 2 + 0.01) { const an = Math.atan2(p.getZ(k), p.getX(k)), q = Math.hypot(p.getX(k), p.getZ(k)); if (q > 0.1) { const w = Math.round((an / Math.PI) * 9) % 2 ? 0.8 : 1.08; p.setX(k, p.getX(k) * w); p.setZ(k, p.getZ(k) * w); p.setY(k, p.getY(k) - (w > 1 ? 0.14 : -0.05)); } }
        g.computeVertexNormals(); add(g, cc, [0, yy + h / 2, 0], [0, i, 0]);
      } else add(new THREE.ConeGeometry(r, h, 7, 1), cc, [0, yy + h / 2, 0], [0, i * 1.3, 0], 1, { jit: 0.1 });
    }
  });
}
function rock(x, z, s, c = pick(PAL.rock)) {
  add(S === 'A' ? new THREE.DodecahedronGeometry(1, 0) : ball(1), c, [x, height(x, z) + s * 0.25, z], [rr(0, 3), rr(0, 3), 0], [s * rr(0.8, 1.2), s * rr(0.6, 0.8), s * rr(0.8, 1.2)], { jit: 0.14 });
}
function lamp(x, z, on) {
  const y = height(x, z);
  push([x, y, z], [0, rr(-0.5, 0.5), 0.04], 1, () => {
    add(box(0.34, 0.24, 0.34), PAL.rock[1], [0, 0.1, 0]);
    add(cyl(0.07, 0.1, 2.3), PAL.wood[1], [0, 1.2, 0]);
    add(box(0.75, 0.09, 0.09), PAL.wood[1], [0.26, 2.25, 0]);
    add(cyl(0.02, 0.02, 0.22, 5), '#3a3540', [0.55, 2.12, 0]);
    lantern([0.55, 1.82, 0], 1, on);
  });
}
function lantern(p, s, on) {
  push(p, [0, 0.3, 0], s, () => {
    add(cyl(0.05, 0.2, 0.13, 6), '#3c3743', [0, 0.23, 0]);
    add(cyl(0.18, 0.18, 0.05, 6), '#3c3743', [0, -0.17, 0]);
    add(cyl(0.12, 0.12, 0.3, 6), on ? '#ffb347' : '#4d5b80', [0, 0.01, 0], [0, 0, 0], 1, on ? { glow: 7 } : {});
    for (let i = 0; i < 4; i++) add(box(0.025, 0.36, 0.025), '#3c3743', [Math.cos(i * 1.571) * 0.15, 0.01, Math.sin(i * 1.571) * 0.15]);
  });
}
function tower() {
  push([towerP[0], 0.3, towerP[1]], [0, 0.35, 0], 0.98, () => {
    const R = PAL.rock, n = S === 'B' ? 12 : 8;
    for (let l = 0; l < 7; l++) {
      const r0 = mix(1.5, 0.98, l / 6), hh = 0.56;
      for (let i = 0; i < n; i++) {
        const a = ((i + (l % 2) * 0.5) / n) * Math.PI * 2, w = (2 * Math.PI * r0) / n;
        if (l < 3 && Math.abs(Math.atan2(Math.sin(a - 1.05), Math.cos(a - 1.05))) < 0.4) continue;
        add(box(w * 1.0, hh * 0.98, 0.42), R[(i * 7 + l * 3) % 3], [Math.sin(a) * r0, l * hh + 0.28, Math.cos(a) * r0], [-0.06, a, 0], 1, { jit: 0.05 });
      }
      add(cyl(r0 * 0.9, r0 * 0.93, hh, 12), '#3b3a4a', [0, l * hh + 0.28, 0]);
    }
    // дверь
    push([Math.sin(1.05) * 1.42, 0.75, Math.cos(1.05) * 1.42], [0, 1.05, 0], 1, () => {
      add(box(0.85, 1.45, 0.16), PAL.wood[1]); add(box(1.1, 0.2, 0.36), PAL.wood[0], [0, 0.82, 0]);
      for (const s of [-1, 1]) add(box(0.16, 1.6, 0.34), PAL.wood[0], [s * 0.5, 0, 0]);
      add(ball(0.06), '#e0b050', [0.25, 0, 0.12]);
    });
    // окно
    push([Math.sin(1.0) * 1.12, 2.7, Math.cos(1.0) * 1.12], [0, 1.0, 0], 1, () => { add(box(0.42, 0.55, 0.12), LIT ? '#ffb347' : '#2a3152', [0, 0, 0.12], [0, 0, 0], 1, LIT ? { glow: 4 } : {}); add(box(0.6, 0.12, 0.3), PAL.wood[0], [0, -0.34, 0.1]); });
    // галерея
    add(cyl(1.42, 1.15, 0.3, n), PAL.wood[1], [0, 4.05, 0]);
    for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283; add(box(0.09, 0.5, 0.09), PAL.wood[0], [Math.sin(a) * 1.32, 4.42, Math.cos(a) * 1.32]); }
    add(new THREE.TorusGeometry(1.32, 0.055, 6, 24), PAL.wood[0], [0, 4.66, 0], [Math.PI / 2, 0, 0], 1, { jit: 0.0 });
    // фонарь
    add(cyl(0.5, 0.62, 0.25, 8), '#4a4450', [0, 4.3, 0]);
    add(S === 'A' ? new THREE.OctahedronGeometry(0.46, 0) : ball(0.44), LIT ? '#ffa63d' : '#39456e', [0, 4.95, 0], [0, 0.4, 0], [1, 1.25, 1], LIT ? { glow: 11 } : {});
    for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283; add(box(0.08, 1.15, 0.08), '#4a4450', [Math.sin(a) * 0.64, 4.95, Math.cos(a) * 0.64]); }
    add(S === 'B' ? lathe([[0.001, 0], [1.0, 0], [1.05, 0.1], [0.6, 0.5], [0.1, 0.95], [0.001, 1]]) : new THREE.ConeGeometry(1.08, 0.95, 8), '#b5533c', [0, S === 'B' ? 5.5 : 5.97, 0]);
    add(ball(0.12), '#e0b050', [0, 6.52, 0]);
  });
}
function bridge() {
  const z = streamZ(pathX(4.4)), x = pathX(z);
  push([x, 0.16, z], [0, -0.12, 0], 1, () => {
    for (let i = -5; i <= 5; i++) add(box(2.0, 0.12, 0.34), pick(PAL.wood), [rr(-0.05, 0.05), 0.2 - i * i * 0.011, i * 0.37], [0, rr(-0.03, 0.03), 0]);
    for (const s of [-1, 1]) { for (const k of [-1.7, 0, 1.7]) add(box(0.16, 0.95, 0.16), PAL.wood[1], [s * 1.0, 0.42 - Math.abs(k) * 0.06, k]); add(box(0.1, 0.1, 3.7), PAL.wood[0], [s * 1.0, 0.78, 0]); }
  });
}
function ruins() {
  push([5.6, height(5.6, -4.6), -4.6], [0, -0.55, 0], 1, () => {
    for (const s of [-1, 1]) for (let i = 0; i < (s < 0 ? 5 : 4); i++) add(box(0.72, 0.58, 0.72), PAL.rock[(i + (s > 0 ? 1 : 0)) % 3], [s * 1.35 + rr(-0.04, 0.04), 0.28 + i * 0.57, rr(-0.04, 0.04)], [0, rr(-0.1, 0.1), 0], 1, { jit: 0.05 });
    for (let i = 0; i < 3; i++) { const a = mix(2.9, 1.55, i / 2); add(box(0.62, 0.62, 0.7), PAL.rock[i], [Math.cos(a) * 1.3, 2.95 + Math.sin(a) * 0.75, 0], [0, 0, a - 1.57], 1, { jit: 0.05 }); }
    for (let i = 0; i < 6; i++) add(box(0.7, 0.5, 0.6), pick(PAL.rock), [2.2 + (i % 4) * 0.72, 0.22 + Math.floor(i / 4) * 0.5, rr(-0.08, 0.08)], [0, rr(-0.1, 0.1), 0], 1, { jit: 0.05 });
    add(box(0.65, 0.5, 0.6), PAL.rock[0], [0.5, 0.2, 1.3], [0.3, 0.6, 0.2]); add(box(0.5, 0.45, 0.5), PAL.rock[2], [-0.4, 0.16, 1.9], [0.1, 1.2, 0.1]);
  });
}
function chest(x, z) {
  push([x, height(x, z) + 0.02, z], [0, -0.6, 0], 1.05, () => {
    add(box(0.95, 0.5, 0.62), PAL.wood[0], [0, 0.27, 0]);
    push([0, 0.52, -0.3], [-0.85, 0, 0], 1, () => { add(box(0.97, 0.22, 0.64), PAL.wood[2], [0, 0.1, 0.32]); for (const s of [-0.34, 0.34]) add(box(0.1, 0.25, 0.67), '#e0b050', [s, 0.1, 0.32]); });
    for (const s of [-0.34, 0.34]) add(box(0.1, 0.52, 0.65), '#e0b050', [s, 0.27, 0]);
    add(box(0.8, 0.06, 0.48), '#ffc14d', [0, 0.5, 0], [0, 0, 0], 1, { glow: 5 });
  });
}
function mushroom(x, z, s) {
  const y = height(x, z);
  push([x, y, z], [rr(-0.15, 0.15), 0, rr(-0.15, 0.15)], s, () => {
    add(cyl(0.07, 0.1, 0.42), '#d9d3c0', [0, 0.2, 0]);
    add(S === 'A' ? new THREE.ConeGeometry(0.3, 0.24, 7) : lathe([[0.001, 0], [0.26, 0], [0.31, 0.05], [0.24, 0.17], [0.1, 0.24], [0.001, 0.25]]), LIT ? '#e8734f' : '#2fa9c4', [0, S === 'A' ? 0.5 : 0.38, 0], [0, 0, 0], 1, { glow: LIT ? 0.8 : 0.55, jit: 0.04 });
    for (let i = 0; i < 5; i++) { const a = i * 1.9, q = i ? 0.17 : 0.02; add(ball(0.035, 0), LIT ? '#ffe2b0' : '#a8fbff', [Math.cos(a) * q, i ? 0.52 : 0.62, Math.sin(a) * q], [0, 0, 0], 1, { glow: LIT ? 1.2 : 3, exact: true }); }
  });
}
function hero(p, ry) {
  push([p[0], height(p[0], p[1]), p[1]], [0, ry, 0], 1.12, () => {
    const cloak = S === 'C' ? '#d2553f' : '#c9553d', hood = cloak, tunic = '#3f6f78', skin = '#f0bd92', lea = '#6b4430', steel = '#a9b1bf';
    for (const s of [-1, 1]) { add(box(0.24, 0.5, 0.26), '#4a3f4f', [s * 0.17, 0.36, s * 0.13], [s * -0.35, 0, 0]); add(box(0.28, 0.2, 0.42), lea, [s * 0.17, 0.1, s * 0.22 + 0.05]); }
    add(box(0.64, 0.62, 0.42, 0.2), tunic, [0, 0.86, 0]); add(box(0.67, 0.12, 0.46), lea, [0, 0.66, 0]); add(box(0.15, 0.15, 0.06), '#e0b050', [0, 0.66, 0.24]);
    // плащ
    const cape = new THREE.CylinderGeometry(0.33, 0.68, 1.05, S === 'A' ? 9 : 26, 3, true, Math.PI * 0.5, Math.PI);
    add(cape, cloak, [0, 0.72, -0.08], [0.22, 0, 0]); { const g = cape.clone().toNonIndexed(), a = g.attributes.position; for (let i = 0; i < a.count; i += 3) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i); a.setXYZ(i, a.getX(i + 1), a.getY(i + 1), a.getZ(i + 1)); a.setXYZ(i + 1, x, y, z); } g.computeVertexNormals(); add(g, '#7c3130', [0, 0.72, -0.07], [0.22, 0, 0], 0.97); }
    // голова в капюшоне
    add(box(0.5, 0.46, 0.46, 0.25), skin, [0, 1.42, 0.05]);
    for (const s of [-1, 1]) add(box(0.065, 0.11, 0.03), '#2a2230', [s * 0.115, 1.43, 0.287], [0, 0, 0], 1, { jit: 0 });
    add(box(0.62, 0.2, 0.56, 0.3), hood, [0, 1.69, -0.02], [-0.06, 0, 0]);
    for (const s of [-1, 1]) add(box(0.12, 0.54, 0.54, 0.3), hood, [s * 0.28, 1.46, -0.02], [0, 0, s * -0.05]);
    add(box(0.6, 0.56, 0.16, 0.3), hood, [0, 1.46, -0.26]);
    add(new THREE.ConeGeometry(0.2, 0.5, seg), hood, [0, 1.72, -0.4], [-2.0, 0, 0]);
    add(new THREE.TorusGeometry(0.29, 0.11, 7, S === 'A' ? 9 : 24), '#e8b04a', [0, 1.17, 0.02], [Math.PI / 2 + 0.1, 0, 0], [1, 0.9, 1], { jit: 0.03 });
    add(box(0.17, 0.5, 0.08), '#e8b04a', [0.2, 0.95, 0.28], [-0.15, 0, 0.12]);
    // левая рука с фонарём
    add(box(0.2, 0.52, 0.22), tunic, [0.5, 1.12, 0.14], [-1.1, 0, 0.75]); add(ball(0.13), lea, [0.7, 1.28, 0.36]);
    add(cyl(0.03, 0.03, 0.75, 6), PAL.wood[1], [0.78, 1.42, 0.55], [1.1, 0, -0.2]); lantern([0.88, 1.28, 0.9], 1.25, true);
    // правая рука с молотом
    if (LIT) {
      add(box(0.2, 0.55, 0.22), tunic, [-0.44, 0.92, 0.05], [-0.25, 0, -0.25]); add(ball(0.13), lea, [-0.52, 0.66, 0.14]);
      push([-0.56, 0.72, 0.2], [0.0, 0.3, 0.12], 1, () => hammer(steel));
    } else {
      add(box(0.2, 0.56, 0.22), tunic, [-0.5, 1.08, 0.2], [-1.45, 0, -0.5]); add(ball(0.14), lea, [-0.62, 1.05, 0.5]);
      push([-0.72, 1.0, 0.62], [1.35, 0.0, 0.85], 1, () => hammer(steel));
    }
  });
}
function hammer(steel) {
  add(cyl(0.05, 0.055, 1.4, 7), PAL.wood[1], [0, 0.15, 0]); add(box(0.68, 0.42, 0.42, 0.1), steel, [0, 0.88, 0]);
  add(box(0.12, 0.48, 0.48), '#e0b050', [0.25, 0.88, 0]); add(box(0.12, 0.48, 0.48), '#e0b050', [-0.25, 0.88, 0]);
  add(box(0.2, 0.2, 0.44), '#ff9a3d', [0, 0.88, 0], [0, 0, 0.78], 1, { glow: 4 });
}
const EYE = '#58e6ff';
function mobSmall(x, z, s, hop = 0) {
  push([x, height(x, z) + hop, z], [hop ? -0.25 : 0, Math.atan2(HP[0] - x, HP[1] - z), 0], s, () => {
    const c = '#3a3560', d = '#282447';
    add(S === 'A' ? new THREE.IcosahedronGeometry(0.46, 1) : ball(0.46), c, [0, 0.5, 0], [0, 0, 0], [1.05, 0.95, 0.95], { jit: 0.1 });
    for (const q of [-1, 1]) {
      add(new THREE.ConeGeometry(0.1, 0.42, seg), '#8f87a8', [q * 0.26, 0.98, -0.04], [-0.25, 0, q * -0.45]);
      add(box(0.13, 0.17, 0.05), EYE, [q * 0.17, 0.58, 0.42], [0, 0, q * 0.3], 1, { glow: 5, exact: true });
      add(box(0.15, 0.3, 0.17), d, [q * 0.2, 0.12, 0.04]); add(box(0.13, 0.36, 0.15), d, [q * 0.48, 0.5, 0.2], [-0.9, 0, q * 0.4]);
    }
    add(box(0.3, 0.06, 0.05), '#d6f7ff', [0, 0.36, 0.43], [0.1, 0, 0]);
  });
}
function mobBrute(x, z) {
  push([x, height(x, z), z], [0, Math.atan2(HP[0] - x, HP[1] - z), 0], 1.12, () => {
    const c = '#473f63', m = '#4d7a5c', d = '#332d4d';
    add(box(1.35, 1.25, 1.0, 0.25), c, [0, 1.25, 0], [0.18, 0, 0]); add(box(1.42, 0.3, 1.05, 0.3), m, [0, 1.88, -0.06], [0.18, 0, 0]);
    add(box(0.74, 0.6, 0.6, 0.25), c, [0, 1.75, 0.58]);
    for (const q of [-1, 1]) {
      add(box(0.15, 0.1, 0.05), EYE, [q * 0.18, 1.82, 0.9], [0, 0, q * 0.35], 1, { glow: 5, exact: true });
      add(box(0.46, 1.25, 0.5, 0.25), c, [q * 0.98, 1.05, 0.28], [-0.35, 0, q * 0.14]); add(box(0.62, 0.55, 0.62, 0.25), d, [q * 1.06, 0.42, 0.58]);
      add(box(0.46, 0.65, 0.5, 0.2), d, [q * 0.4, 0.33, -0.05]);
      add(cyl(0.05, 0.12, 0.7, 6), '#8a7a66', [q * 0.4, 2.25, 0.4], [0.2, 0, q * -0.6]); add(cyl(0.03, 0.06, 0.4, 6), '#8a7a66', [q * 0.68, 2.45, 0.45], [0, 0, q * 0.4]);
    }
    add(new THREE.OctahedronGeometry(0.2), '#7a5cff', [0, 1.25, 0.6], [0.1, 0, 0], [1, 1.3, 0.6], { glow: 5 });
  });
}
function fences() {
  for (const [x, z, r] of [[-3.1, 0.7, 1.45], [-3.7, -1.5, 1.2], [3.4, 1.6, 1.7]]) push([x, height(x, z), z], [0, r, 0], 1, () => {
    for (const k of [-0.85, 0.85]) add(box(0.17, 0.95, 0.17), PAL.wood[1], [k, 0.42, 0], [0, 0, rr(-0.08, 0.08)]);
    add(box(1.95, 0.13, 0.09), PAL.wood[0], [0, 0.68, 0.06], [0, 0, 0.05]); add(box(1.95, 0.13, 0.09), PAL.wood[2], [0, 0.36, 0.06], [0, 0, -0.04]);
  });
}

// ---------- наполнение сцены ----------
const HP = [0.5, -0.4];
ground(); tower(); bridge(); ruins(); fences(); chest(3.7, -2.3);
const trees = [];
for (let i = 0; i < 2600 && trees.length < 260; i++) {
  const x = rr(-30, 30), z = rr(-40, 9.5);
  if (Math.abs(x - 0.3) < 7.4 + (z > 3 ? 1.6 : 0) && z > -11) continue;
  if (Math.abs(x + 1) < 3 && z > -14) continue;
  if (streamD(x, z) < 1.7 || Math.hypot(x - towerP[0], z - towerP[1]) < 3.4 || Math.hypot(x - 5.6, z + 4.6) < 3.2) continue;
  if (trees.some((t) => Math.hypot(t[0] - x, t[1] - z) < 1.75)) continue;
  trees.push([x, z]); pine(x, z, rr(0.8, 1.35));
}
for (const [x, z, s] of [[-6.6, -4.2, 0.95], [-6.9, 0.4, 0.85], [7.2, 0.6, 0.9], [-1.2, -9.6, 0.9], [2.4, -9.2, 1.0]]) pine(x, z, s);
for (let i = 0; i < 70; i++) { const x = rr(-11, 11), z = rr(-13, 8); if (pathD(x, z) < 1.4 || Math.hypot(x - towerP[0], z - towerP[1]) < 2.6) continue; rock(x, z, rr(0.12, 0.42)); }
for (let i = 0; i < 46; i++) { const x = rr(-11, 11); rock(x, streamZ(x) + pick([-1, 1]) * rr(0.95, 1.4), rr(0.12, 0.34)); }
for (let i = 0; i < 26; i++) { const a = rr(0, 6.28), c = pick([[-5.6, 1.4], [6.3, 0.2], [2.2, -7.6], [-6.4, -4.6], [4.4, 2.2]]), x = c[0] + Math.cos(a) * rr(0.1, 1), z = c[1] + Math.sin(a) * rr(0.1, 0.8); if (streamD(x, z) > 1.4) mushroom(x, z, rr(0.55, 1.25)); }
for (let i = 0; i < 2400; i++) { // трава
  const x = rr(-14, 14), z = rr(-17, 9); if (pathD(x, z) < 1.25 || streamD(x, z) < 1.4 || Math.hypot(x - towerP[0], z - towerP[1]) < 2.4 || fbm(x * 0.6, z * 0.6 + 7) < 0.4) continue;
  const g = new THREE.ConeGeometry(0.045, rr(0.2, 0.42), 3); add(g, pick(S === 'B' ? ['#8cc06a', '#a5cc74'] : S === 'C' ? ['#6aa273', '#3e6f60'] : ['#76a058', '#5c8a55']), [x, height(x, z) + 0.12, z], [rr(-0.3, 0.3), rr(0, 3), rr(-0.3, 0.3)], 1, { exact: true, b: 'grass' });
}
for (let i = 0; i < 90; i++) { const x = rr(-8, 8), z = rr(-9, 6); if (pathD(x, z) < 1.3 || streamD(x, z) < 1.4 || Math.hypot(x - towerP[0], z - towerP[1]) < 2.4) continue; add(ball(0.055, 0), pick(['#f4d97a', '#e8e4f0', '#f08c74']), [x, height(x, z) + 0.26, z], [0, 0, 0], 1, { exact: true, b: 'grass' }); }
for (let z = -5.5; z < 2.6; z += 0.62) for (const o of [-0.45, 0.32]) { const x = pathX(z) + o + rr(-0.16, 0.16); add(cyl(1, 1, 0.12, S === 'A' ? 6 : seg), pick(PAL.rock), [x, height(x, z) + 0.02, z + rr(-0.15, 0.15)], [0, rr(0, 3), 0], [rr(0.22, 0.34), 1, rr(0.2, 0.3)], { jit: 0.02 }); }
lamp(-2.0, 2.4, LIT); lamp(2.3, -4.6, LIT); lamp(1.9, 6.0, LIT);
hero(HP, LIT ? -0.5 : 0.55);
if (!LIT) { mobSmall(-1.25, 1.0, 1.0); mobSmall(2.35, 0.75, 0.92, 0.45); mobSmall(-1.5, -1.9, 0.85); mobSmall(3.1, -0.9, 1.05); mobSmall(-0.1, -3.3, 0.9); mobBrute(1.75, -3.4); }

// ---------- материалы и рендер ----------
const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(DPR); renderer.setSize(W, H); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene();
const ramp = new THREE.DataTexture(new Uint8Array([70, 70, 150, 215, 255]), 5, 1, THREE.RedFormat); ramp.minFilter = ramp.magFilter = THREE.NearestFilter; ramp.needsUpdate = true;
const mat = (o = {}) => S === 'C' ? new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: ramp, ...o }) : new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: S === 'A', roughness: S === 'B' ? 0.52 : 0.88, metalness: 0, ...o });
for (const [k, l] of Object.entries(buckets)) {
  const g = mergeGeometries(l), m = new THREE.Mesh(g, k === 'glow' ? new THREE.MeshBasicMaterial({ vertexColors: true }) : k === 'grass' ? mat(S === 'C' ? {} : { flatShading: false }) : mat());
  m.castShadow = k !== 'glow' && k !== 'grass'; m.receiveShadow = k !== 'glow'; scene.add(m);
}
const L = LIT ? { bg: '#e9a987', key: '#ffc58c', ki: 4.0, kp: [-15, 11.5, -7], sky: '#c3c6f2', gr: '#7a5a70', hi: 1.7, fog: 0.014, lan: 8, exp: 0.84 }
              : { bg: '#24356e', key: '#8fb0ff', ki: 2.5, kp: [-9, 15, -8], sky: '#6480d6', gr: '#232850', hi: 1.45, fog: 0.02, lan: 25, exp: 1.04 };
if (S === 'C') { L.ki *= LIT ? 0.72 : 1.0; L.hi *= LIT ? 1.0 : 1.25; }
if (S === 'B') { L.ki *= 0.8; L.hi *= LIT ? 0.9 : 0.85; }
scene.background = new THREE.Color(L.bg); scene.fog = new THREE.FogExp2(L.bg, L.fog);
scene.add(new THREE.HemisphereLight(L.sky, L.gr, L.hi));
const key = new THREE.DirectionalLight(L.key, L.ki); key.position.set(...L.kp).multiplyScalar(2); key.castShadow = true; key.shadow.mapSize.set(4096, 4096);
Object.assign(key.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 1, far: 90 }); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.03; key.shadow.radius = S === 'B' ? 6 : S === 'A' ? 2.5 : 1; scene.add(key);
const pt = (c, i, d, p, sh) => { const l = new THREE.PointLight(c, i, d, 1.7); l.position.set(...p); if (sh) { l.castShadow = true; l.shadow.mapSize.set(1024, 1024); l.shadow.bias = -0.002; l.shadow.normalBias = 0.05; l.shadow.radius = 4; } scene.add(l); return l; };
const hl = LIT ? [0.75, 1.75, 1.25] : [2.0, 1.55, 0.75];
pt('#ffa65c', L.lan, 14, hl, true);
pt('#ffb03d', LIT ? 2.5 : 5, 4, [3.75, 1.1, -2.0]);
if (LIT) { pt('#ffa54e', 85, 24, [towerP[0], 5.9, towerP[1] + 0.2]); for (const [x, z] of [[-1.5, 2.5], [2.85, -4.5], [2.4, 6.1]]) pt('#ffa348', 13, 7, [x, 1.9, z + 0.15]); }
else { pt('#7a5cff', 9, 5, [1.5, 1.6, -2.4]); pt('#46d8e0', 5, 4, [-5.6, 0.7, 1.4]); pt('#46d8e0', 5, 4, [6.1, 0.7, 0.4]); }
const wg = new THREE.PlaneGeometry(84, 40, 1, 1); wg.rotateX(-Math.PI / 2);
const water = new THREE.Mesh(wg, S === 'C' ? new THREE.MeshToonMaterial({ color: LIT ? '#5fa3b8' : '#2f6d9a', gradientMap: ramp }) : new THREE.MeshStandardMaterial({ color: LIT ? '#4795a8' : '#23578a', roughness: 0.18, metalness: 0.1, emissive: LIT ? '#2b3a40' : '#0b2a50', emissiveIntensity: 0.6 })); water.position.set(0, -0.46, 4); water.receiveShadow = true; scene.add(water);

const cam = new THREE.PerspectiveCamera(36.5, W / H, 1, 120); cam.position.set(2.7, 14.2, 16); cam.lookAt(0.1, 1.45, -2.3); cam.updateMatrixWorld();

// нормали и глубина для контура, фокуса и эффектов
const PW = W * DPR, PH = H * DPR;
const nrt = new THREE.WebGLRenderTarget(PW, PH, { depthTexture: new THREE.DepthTexture(PW, PH, THREE.FloatType), type: THREE.HalfFloatType });
{ const nm = new THREE.MeshNormalMaterial({ flatShading: S === 'A', side: THREE.DoubleSide }); scene.overrideMaterial = nm; const b = scene.background; scene.background = null; renderer.setRenderTarget(nrt); renderer.setClearColor(0x8080ff, 1); renderer.clear(); renderer.render(scene, cam); scene.overrideMaterial = null; scene.background = b; renderer.setRenderTarget(null); }

// ---------- свечение и частицы ----------
const fx = new THREE.Scene();
const DU = { tDepth: { value: nrt.depthTexture }, res: { value: new THREE.Vector2(PW, PH) }, nf: { value: new THREE.Vector2(cam.near, cam.far) } };
const DF = 'uniform sampler2D tDepth;uniform vec2 res,nf;float lz(float d){return nf.x*nf.y/(nf.y-d*(nf.y-nf.x));}float soft(float k){return clamp((lz(texture2D(tDepth,gl_FragCoord.xy/res).x)-lz(gl_FragCoord.z))*k,0.,1.);}';
const fxMat = (o) => new THREE.ShaderMaterial({ uniforms: { ...DU }, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, vertexShader: 'attribute vec4 rgba;varying vec4 c;void main(){c=rgba;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec4 c;' + DF + 'void main(){gl_FragColor=vec4(c.rgb*c.a*soft(' + (o || '1.5') + '),1.);}' });
{ // частицы
  const P = [], C = [], Z = []; const c = new THREE.Color();
  const dot = (x, y, z, s, k, i) => { P.push(x, y, z); c.set(k); C.push(c.r * i, c.g * i, c.b * i); Z.push(s); };
  for (let i = 0; i < (LIT ? 190 : 90); i++) { const x = rr(-9, 9), z = rr(-11, 7); dot(x, height(x, z) + rr(0.3, 3.4), z, rr(0.05, 0.12), LIT ? pick(['#ffc56b', '#ffe0a0']) : pick(['#ffc56b', '#7fe9f2']), rr(1, 5)); }
  if (LIT) for (let i = 0; i < 90; i++) { const a = rr(0, 6.28), r = rr(0.2, 2.6) ** 1.1; dot(towerP[0] + Math.cos(a) * r, 5.4 + rr(-1, 2.2), towerP[1] + Math.sin(a) * r, rr(0.05, 0.13), '#ffb347', rr(3, 9)); }
  else for (let i = 0; i < 70; i++) { const a = rr(-0.6, 2.2), r = rr(0.05, 1.5); dot(-0.75 + Math.cos(a + 2.2) * r, 0.75 + rr(-0.35, 1.25) * r * 0.8, 0.85 + Math.sin(a) * r * 0.7, rr(0.05, 0.14), pick(['#ffb347', '#ff7a2e', '#fff0c0']), rr(4, 12)); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('sz', new THREE.Float32BufferAttribute(Z, 1));
  fx.add(new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { ...DU, k: { value: PH / (2 * Math.tan((cam.fov * Math.PI) / 360)) } }, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'attribute vec3 color;attribute float sz;uniform float k;varying vec3 c;void main(){c=color;vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=sz*k/-m.z*2.;}', fragmentShader: 'varying vec3 c;' + DF + 'void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(c*pow(max(1.-d,0.),2.2)*soft(4.),1.);}' })));
}
const fxMesh = (pos, rgba, idx, soft) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('rgba', new THREE.Float32BufferAttribute(rgba, 4)); g.setIndex(idx); fx.add(new THREE.Mesh(g, fxMat(soft))); };
if (!LIT) { // дуга удара молотом
  const P = [], C = [], I = [], n = 48, cx = HP[0], cz = HP[1];
  for (let i = 0; i <= n; i++) { const t = i / n, a = mix(-0.35, 2.75, t), y = mix(1.7, 0.8, t); for (let k = 0; k < 4; k++) { const r = [1.15, 1.6, 1.95, 2.05][k]; P.push(cx + Math.cos(a) * r, y, cz + Math.sin(a) * r); const e = t ** 1.8 * [0, 0.35, 1, 0][k]; C.push(3.4, 1.7, 0.55, e); } if (i < n) for (let k = 0; k < 3; k++) { const q = i * 4 + k; I.push(q, q + 1, q + 4, q + 1, q + 5, q + 4); } }
  fxMesh(P, C, I, '3.');
} else { // волна света от маяка и лучи
  const P = [], C = [], I = [], n = 128;
  for (let i = 0; i <= n; i++) { const a = (i / n) * 6.2832; for (let k = 0; k < 4; k++) { const r = [6.6, 8.6, 9.1, 9.35][k], x = towerP[0] + Math.cos(a) * r, z = towerP[1] + Math.sin(a) * r; P.push(x, height(x, z) + 0.12, z); C.push(1.4, 0.75, 0.3, [0, 0.16, 0.75, 0][k]); } if (i < n) for (let k = 0; k < 3; k++) { const q = i * 4 + k; I.push(q, q + 1, q + 4, q + 1, q + 5, q + 4); } }
  fxMesh(P, C, I, '8.');
  for (const [a, w, l] of [[0.3, 0.2, 26], [2.85, 0.17, 24]]) { const X = [], K = [], J = [], n = 24, m = 12; for (let k = 0; k <= m; k++) for (let i = 0; i <= n; i++) { const b = a + (i / n - 0.5) * w * 2, t = k / m, d = 0.5 + t * l, e = Math.sin((i / n) * Math.PI) ** 2 * (1 - t) ** 1.3 * 0.55; X.push(towerP[0] + Math.cos(b) * d, 5.2 - t * 1.2, towerP[1] + Math.sin(b) * d); K.push(1.5, 0.95, 0.5, e); if (k < m && i < n) { const q = k * (n + 1) + i; J.push(q, q + 1, q + n + 1, q + 1, q + n + 2, q + n + 1); } } fxMesh(X, K, J, '.5'); }
}

// ---------- постобработка ----------
const comp = new EffectComposer(renderer, new THREE.WebGLRenderTarget(PW, PH, { type: THREE.HalfFloatType, samples: 8 })); comp.setPixelRatio(1); comp.setSize(PW, PH);
comp.addPass(new RenderPass(scene, cam));
if (S !== 'C') { const ao = new GTAOPass(scene, cam, PW, PH); ao.updateGtaoMaterial({ radius: S === 'B' ? 1.1 : 0.8, distanceExponent: 1.4, thickness: 1.2, scale: 1.25, samples: 24 }); ao.blendIntensity = 0.95; comp.addPass(ao); }
const fp = new RenderPass(fx, cam); fp.clear = false; comp.addPass(fp);
const VS = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
if (S !== 'C') { // мягкий фокус
  const f = cam.position.distanceTo(new THREE.Vector3(HP[0], 0.9, HP[1]));
  const dof = new ShaderPass(new THREE.ShaderMaterial({ uniforms: { tDiffuse: { value: null }, ...DU, foc: { value: f }, amt: { value: (S === 'B' ? 3.0 : 0.8) * DPR }, asp: { value: W / H } }, vertexShader: VS, fragmentShader: 'varying vec2 u;uniform sampler2D tDiffuse;uniform float foc,amt;' + DF + `
    float coc(vec2 p){float z=lz(texture2D(tDepth,p).x);return clamp((abs(z-foc)-2.4)*amt*.42,0.,amt*4.6);}
    void main(){float c0=coc(u);vec3 s=texture2D(tDiffuse,u).rgb;float w=1.;for(int i=1;i<90;i++){float r=sqrt(float(i)/90.)*amt*4.6,a=float(i)*2.39996;vec2 p=u+vec2(cos(a),sin(a))*r/res;float c=min(coc(p),c0*1.6+.5);float k=smoothstep(r-1.5,r+1.5,c);s+=min(texture2D(tDiffuse,p).rgb,vec3(9.))*k;w+=k;}gl_FragColor=vec4(s/w,1.);}` })); comp.addPass(dof);
}
comp.addPass(new UnrealBloomPass(new THREE.Vector2(PW, PH), S === 'C' ? 0.34 : 0.42, 0.75, 1.0));
comp.addPass(new ShaderPass(new THREE.ShaderMaterial({ uniforms: { tDiffuse: { value: null }, tN: { value: nrt.texture }, ...DU, exp: { value: L.exp }, lit: { value: +LIT }, ink: { value: +(S === 'C') }, px: { value: DPR } }, vertexShader: VS, fragmentShader: 'varying vec2 u;uniform sampler2D tDiffuse,tN;uniform float exp,lit,ink,px;' + DF + `
  float hs(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
  float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+1.),f.x),f.y);}
  vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
  void main(){
    vec3 c=texture2D(tDiffuse,u).rgb*exp;
    if(ink>.5){vec2 w=(vec2(ns(u*res/px/26.),ns(u*res/px/26.+40.))-.5)*1.4;vec2 o=px*1.15/res,q=u+w*px/res;float z=lz(texture2D(tDepth,q).x);float ez=0.,en=0.;vec3 n=texture2D(tN,q).xyz;
      for(int i=0;i<4;i++){vec2 d=i==0?vec2(o.x,0):i==1?vec2(-o.x,0):i==2?vec2(0,o.y):vec2(0,-o.y);ez+=lz(texture2D(tDepth,q+d).x)-z;en+=distance(texture2D(tN,q+d).xyz,n);}
      float fade=smoothstep(44.,20.,z);float e=max(smoothstep(.16,.45,abs(ez)),smoothstep(.35,.9,en)*.75)*fade;c=mix(c,lit>.5?vec3(.10,.035,.05):vec3(.012,.012,.045),e*.92);}
    c=aces(c*.86);c=pow(c,vec3(1./2.2));
    float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,1.14);
    c=mix(c,c*(lit>.5?vec3(1.04,.99,.93):vec3(.95,.99,1.07)),.7);
    vec2 v=(u-.5)*vec2(1.05,1.);c*=1.-smoothstep(.28,.86,length(v))*.5;
    if(ink>.5)c*=.955+.09*ns(u*res/px/1.7)*ns(u*res/px/5.);
    c+=(hs(u*res)-.5)/255.;gl_FragColor=vec4(c,1.);}` })));
comp.render();
document.title = 'ready';
