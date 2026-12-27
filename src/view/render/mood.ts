// World light: cold and warm state. The renderer blends between them itself.
import * as THREE from 'three';

type Hex = THREE.ColorRepresentation;
type C3 = [number, number, number];
export type Mood = {
  /** 0 cold environment for highlights, 1 warm */
  warm: 0 | 1;
  /** shade: how visible shadow is on ground and water, 0..1; on props it's full */
  sun: { color: Hex; power: number; from: [number, number, number]; shade: number };
  sky: Hex; ground: Hex; hemi: number;
  haze: Hex; fog: number; exposure: number; env: number;
  grade: [number, number, number];
  /** glow colors by GLOW kinds, brightness above 1 gives a halo */
  glow: [Hex, number][];
  /** grass dark, light, blue-gray, yellow; ground dark, light; shore dark, light: linear */
  soil: [number, number, number][];
  rim: Record<'hero' | 'mob', [Hex, number]>;
  /** Optional, without it as in the forest. Linear colors. Water: depth, shallows, streaks, foam. */
  water?: [C3, C3, C3, C3];
  /** Moss on stone and wood: dark, light. */
  moss?: [C3, C3];
  /** Mushroom caps: bottom, top. In the cold world the top also glows. */
  mush?: [C3, C3];
};

const vec = (c: Hex, k = 1): THREE.Vector3 => { const q = new THREE.Color(c); return new THREE.Vector3(q.r, q.g, q.b).multiplyScalar(k); };
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Sky for highlights, same formula as ENV_GLSL. */
function sky(n: THREE.Vector3, w: number, fill = false): number[] {
  const z = [mix(0.1, 0.62, w), mix(0.16, 0.6, w), mix(0.42, 0.82, w)], h = [mix(0.16, 1.5, w), mix(0.26, 0.8, w), mix(0.55, 0.45, w)], g = [mix(0.03, 0.16, w), mix(0.04, 0.13, w), 0.08];
  const lobe = (x: number, y: number, zz: number, k: number): number => Math.exp(k * ((n.x * x + n.y * y + n.z * zz) / Math.hypot(x, y, zz) - 1));
  const a = lobe(-0.6, 0.75, -0.25, 26), b = lobe(0.7, 0.25, 0.75, mix(16, 20, w)), c = lobe(0.3, 0.7, 0.9, 30) * 1.4;
  const A = [mix(1.1, 6, w), mix(1.5, 3.4, w), mix(2.8, 1.6, w)], B = [5, 2.3, 0.8], C = [mix(0.4, 0.7, w), mix(0.7, 0.8, w), mix(1.6, 1.3, w)];
  return [0, 1, 2].map((i) => (n.y > 0 ? mix(h[i], z[i], n.y ** 0.55) : mix(h[i] * 0.35, g[i], (-n.y) ** 0.35)) + A[i] * a + C[i] * c + (fill ? B[i] * b : 0));
}

export type SkyLight = {
  /** warm sky patch in front: the most recognizable reflection, so computed as a separate light */
  fill: THREE.Vector3; shade: number;
  ambient: THREE.Vector3[]; sun: THREE.Vector3; dir: THREE.Vector3; haze: THREE.Vector3; fog: number; exposure: number; env: number;
  grade: THREE.Vector3; glow: THREE.Vector3[]; soil: THREE.Vector3[]; tone: THREE.Vector3[]; rim: Record<'hero' | 'mob', THREE.Vector4>;
};

/** Ambient light reduces to four vectors: common and along normal axes. */
export function skyLight(m: Mood): SkyLight {
  const ambient = Array.from({ length: 4 }, () => new THREE.Vector3()), N = 600, n = new THREE.Vector3();
  for (let i = 0; i < N; i++) {
    const y = 1 - (2 * (i + 0.5)) / N, r = Math.sqrt(1 - y * y), a = i * 2.39996;
    n.set(Math.cos(a) * r, y, Math.sin(a) * r);
    const c = new THREE.Vector3(...sky(n, m.warm)).multiplyScalar(m.env / N);
    ambient[0].add(c);
    ambient[1].addScaledVector(c, 2 * n.x);
    ambient[2].addScaledVector(c, 2 * n.y);
    ambient[3].addScaledVector(c, 2 * n.z);
  }
  const up = vec(m.sky, m.hemi / Math.PI / 2), low = vec(m.ground, m.hemi / Math.PI / 2);
  ambient[0].add(up).add(low);
  ambient[2].add(up).sub(low);
  const rim = ([c, k]: [Hex, number]): THREE.Vector4 => { const v = vec(c); return new THREE.Vector4(v.x, v.y, v.z, k); };
  // a spot exp(k(cos − 1)) gives irradiance 2π/k
  const fill = new THREE.Vector3(5, 2.3, 0.8).multiplyScalar((2 / mix(16, 20, m.warm)) * m.env);
  return {
    ambient, fill, shade: m.sun.shade, sun: vec(m.sun.color, m.sun.power / Math.PI), dir: new THREE.Vector3(...m.sun.from).normalize(), haze: vec(m.haze), fog: m.fog, exposure: m.exposure, env: m.env,
    grade: new THREE.Vector3(...m.grade), glow: m.glow.map(([c, k]) => vec(c, k)), soil: m.soil.map((s) => new THREE.Vector3(...s)), tone: [...(m.water ?? WATER[m.warm]), ...(m.moss ?? MOSS), ...(m.mush ?? MUSH[m.warm])].map((s) => new THREE.Vector3(...s)), rim: { hero: rim(m.rim.hero), mob: rim(m.rim.mob) },
  };
}

const WATER: [C3, C3, C3, C3][] = [
  [[0.004, 0.046, 0.042], [0.014, 0.15, 0.12], [0.05, 0.13, 0.15], [0.26, 0.4, 0.46]],
  [[0.075, 0.2, 0.25], [0.21, 0.41, 0.42], [0.72, 0.7, 0.55], [0.92, 0.88, 0.78]],
];
const MOSS: [C3, C3] = [[0.045, 0.12, 0.035], [0.27, 0.4, 0.09]];
const MUSH: [C3, C3][] = [[[0.02, 0.16, 0.38], [0.05, 0.62, 0.72]], [[0.26, 0.025, 0.03], [0.66, 0.1, 0.045]]];
const GRASS: [number, number, number][] = [[0.055, 0.17, 0.065], [0.16, 0.31, 0.075], [0.05, 0.19, 0.12], [0.3, 0.36, 0.08]];
const EARTH: [number, number, number][] = [[0.27, 0.165, 0.095], [0.44, 0.3, 0.175], [0.17, 0.115, 0.08], [0.3, 0.22, 0.15]];

/** Forest from the F2 reference. */
export const FOREST: { cold: Mood; warm: Mood } = {
  cold: {
    warm: 0, sun: { color: '#8fb0ff', power: 1.75, from: [-9, 15, -6], shade: 0.5 }, sky: '#5f7ce0', ground: '#25264e', hemi: 0.62, haze: '#17265a', fog: 0.0125, exposure: 1.12, env: 0.34, grade: [0.96, 0.99, 1.06],
    glow: [['#ffffff', 2.6], ['#a8fbff', 2.2], ['#1b2748', 0.6], ['#5b6fa8', 0.25], ['#8a8470', 0.25], ['#ffc46a', 9], ['#ff7a1c', 3], ['#9a6cff', 1.6]], soil: [...GRASS, ...EARTH],
    rim: { hero: ['#7fa8ff', 1.5], mob: ['#b4ccff', 1.6] },
  },
  warm: {
    warm: 1, sun: { color: '#ffc58c', power: 4.3, from: [-15, 11.5, -7], shade: 0.35 }, sky: '#c3c6f2', ground: '#7a5a70', hemi: 1.55, haze: '#e9a987', fog: 0.0105, exposure: 0.86, env: 0.35, grade: [1.03, 0.99, 0.94],
    glow: [['#ffffff', 2.6], ['#ffe9c8', 0.75], ['#ffab42', 3.2], ['#ffb04a', 9], ['#ffc46a', 9], ['#ffc46a', 9], ['#ff7a1c', 3], ['#9a6cff', 1.6]], soil: [...GRASS, ...EARTH],
    rim: { hero: ['#ffc890', 0.7], mob: ['#c4d2ff', 1.5] },
  },
};
