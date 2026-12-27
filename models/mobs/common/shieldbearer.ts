// Shieldbearer: stocky, hides behind a door shield, bull horns and eyes stick out. The shield is of the world's material.
import { at, cone, define, ell, fell, hex, limb, mirror, plank, simpler, sub, tint, U, V, rng, ss, type Part, type V3 } from '../../kit/index.ts';
import type { Defined } from '../../kit/define.ts';
import { arm, coat, eyes, FUR, furTone, horn, hornLook, leg, matter, MAW, runes, skeletonOf, teeth, tufts, type Coat, type World } from './beast.ts';

const HIP: V3 = [0.21, 0.4, -0.04], FOOT: V3 = [0.27, 0.1, -0.02], SH: V3 = [0.4, 0.86, -0.02], EL: V3 = [0.6, 0.66, 0.02], HA: V3 = [0.56, 0.46, 0.24], HEAD: V3 = [0, 1.02, 0.12];
export const BONES = skeletonOf([['body', '', [0, 0.5, 0]], ['head', 'body', HEAD], ['jaw', 'head', [0, 1.0, 0.18]], ['shield', 'body', [0.05, 0.66, 0.42]], ['arm.L', 'body', SH], ['fore.L', 'arm.L', EL], ['leg.L', 'body', HIP], ['foot.L', 'leg.L', FOOT]]);
const COAT: Coat = { core: [0, 0.7, -0.05], pads: [[0.36, 1.0, -0.12, 0.15], [-0.37, 0.99, -0.1, 0.16], [0.04, 1.04, -0.26, 0.14], [0.0, 1.38, 0.08, 0.11]], plates: [[0.2, 0.8, -0.42, 0.14], [-0.18, 0.74, -0.42, 0.13]], hang: [[0.4, 0.86, -0.2, 0.36], [-0.4, 0.86, -0.18, 0.34], [0.22, 0.8, -0.4, 0.34], [-0.2, 0.8, -0.4, 0.36], [0.02, 0.84, -0.44, 0.34]], scarf: { at: [0, 1.0, 0.04], r: [0.32, 0, 0.3], w: 0.07, tilt: 0.1 } };

/** Shield bulges outward: fanned planks, uneven top, the same five planks at every rank. */
function shield(world: World): Part[] {
  const R = rng(17), look = matter(world), out: Part[] = [], C: V3 = [0.05, 0, 0.62], bend = (x: number, z = 0): V3 => [C[0] + x, 0, C[2] - x * x * 0.42 + z];
  for (let i = -2; i <= 2; i++) {
    const x = i * 0.212, top = 1.13 - Math.abs(i) * 0.07 + R.r(-0.05, 0.04), low = 0.16 + Math.abs(i) * 0.06 + R.r(-0.03, 0.03), [px, , pz] = bend(x);
    out.push(plank([px, low, pz], [px * 1.02, top, pz - 0.02], 0.112, 0.045 + (i % 2 ? 0.008 : 0), { ...look, name: 'shield', z: [x * 0.84, 0, 1], col: tint(look.col, R, 0.16), tris: 110, k: 0.018, wear: 0.03, bone: 'shield', asym: true, seed: i * 2 + 5 }));
  }
  // two bands and a boss in the middle hold the planks together
  const iron = world === 'pass' ? '#6d86a8' : '#5d5a6b';
  for (const y of [0.38, 0.86]) out.push({ name: 'stripes', n: U(0, [-2, -1, 0, 1].map((k) => { const a = bend(k * 0.235 + 0.0, 0.045), b = bend((k + 1) * 0.235, 0.045); return limb([a[0], y, a[2]], [b[0], y, b[2]], 0.036, 0.036, 6, 0.012); })), mat: 'metal', col: iron, h: 0.0115, tris: 190, wear: 0.02, bone: 'shield', asym: true });
  out.push({ name: 'pinecone', n: U(0.01, at(fell(0.13, 0.13, 0.08, 13, 0.02, 3, 0.2, true), [C[0], 0.62, C[2] + 0.04]), cone([C[0], 0.62, C[2] + 0.08], [C[0], 0.62, C[2] + 0.25], 0.05, 0.008)), mat: 'metal', col: '#8a8498', h: 0.0135, tris: 130, wear: 0.02, bone: 'shield', asym: true });
  // bracket behind the shield: shows it is held in a paw
  out.push({ name: 'staple', n: limb([C[0], 0.62, 0.16], [C[0], 0.62, 0.62], 0.05, 0.05, 6, 0.01), mat: 'leather', col: '#4a3428', h: 0.0155, tris: 40, bone: 'shield', asym: true });
  return out;
}
const BODY = U(0.1, at(fell(0.42, 0.42, 0.36, 24, 0.06, 3, 0.25, true), [0, 0.66, -0.06]), at(fell(0.44, 0.24, 0.3, 20, 0.05, 6, 0.2, true), [0, 0.9, -0.06]));
function parts(world: World): Part[] {
  const skull = U(0.05, at(fell(0.29, 0.25, 0.27, 22, 0.045, 6, 0.2, true), [0, 1.18, 0.12]), mirror(cone([0.05, 1.24, 0.36], [0.27, 1.32, 0.22], 0.06, 0.055)), at(fell(0.19, 0.12, 0.14, 14, 0.03, 4, 0.2, true), [0, 1.08, 0.32]));
  const jaw = at(fell(0.21, 0.08, 0.17, 16, 0.03, 8, 0.2, true), [0, 0.95, 0.28]);
  return [
    { name: 'body', n: BODY, asym: true, mat: 'fur', bone: 'body', h: 0.021, facets: 190, bev: 0.015, cull: 0.07, col: (x, y, z) => V.mix(furTone(0.35, 1.05)(x, y), hex(FUR.pale), ss(0.16, 0.34, z) * 0.6) },
    { name: 'head', n: sub(0.02, skull, mirror(at(ell(0.09, 0.062, 0.07), [0.145, 1.2, 0.385], [0.1, 0.4, 0.36])), at(ell(0.17, 0.045, 0.14), [0, 1.005, 0.38])), asym: true, mat: 'fur', bone: 'head', h: 0.017, facets: 170, bev: 0.013, cull: 0.05, col: furTone(0.95, 1.4, '#4d4084', '#6a58a8') },
    { name: 'jaw', n: jaw, asym: true, mat: 'fur', bone: 'jaw', col: FUR.pale, h: 0.0165, facets: 56, bev: 0.012, cull: 0.04 },
    { name: 'maw', n: at(ell(0.17, 0.06, 0.14), [0, 1.0, 0.24]), mat: 'plain', col: MAW, h: 0.02, tris: 70, cull: false, bone: 'head' },
    { ...teeth([[0.04, 1.05, 0.43, 0.055], [0.105, 1.055, 0.41, 0.06]]), mirror: true, bone: 'head' },
    { ...teeth([[0.075, 0.99, 0.41, -0.07], [0.15, 0.985, 0.36, -0.14]]), mirror: true, bone: 'jaw' },
    { ...eyes([0.145, 1.2, 0.355], [0.08, 0.05, 0.036], [0.1, 0.4, 0.36]), bone: 'head' },
    { ...horn([[0.24, 1.32, 0.08], [0.52, 1.36, 0.06], [0.66, 1.5, 0.12], [0.6, 1.68, 0.24]], 0.088, { h: 0.0145, tris: 230 }), bone: 'head', ...hornLook(world) },
    { name: 'shreds', n: U(0.006, tufts([0, 0.72, -0.08], [0.4, 0.38, 0.34], 4, [[1.5, 0.35, 0.3, 0.12, 0], [1.5, -0.2, 0.28, 0.12, 0], [2.1, 0.5, 0.32, 0.13, 0.1], [2.05, -0.05, 0.32, 0.13, 0], [2.7, 0.3, 0.34, 0.13, 0.1], [2.6, -0.3, 0.3, 0.12, 0]])), mirror: true, mat: 'fur', col: furTone(0.3, 1.1, FUR.deep, '#5d4c9c'), h: 0.021, facets: 210, bev: 0, cull: 0.03, bone: 'body' },
    ...arm(SH, EL, HA, [0.13, 0.095, 0.08], 1.25),
    ...leg(HIP, FOOT, 0.17, 0.1, 1.35),
    ...shield(world),
  ];
}
export const shieldbearer = (world: World, elite = false): Defined => define({ kind: 'normal', size: [1.4, 1.68, 1.45], slack: 0.16, tris: 9000, bones: BONES, reach: 0.6, points: { mouth: [0, 1.0, 0.4], chest: [0, 0.75, 0.2] }, options: { ground: 0, symmetric: true }, lods: 2, parts: (lod) => [...(lod ? simpler(parts(world), 0.38, ['leg claws']) : parts(world)), ...coat(world, COAT, lod), ...(elite ? [runes(BODY, [0, 0.78, -0.06], { bone: 'body', w: 0.034, lod })] : [])] });
