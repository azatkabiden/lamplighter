// Spitter: a bloated toad sac on bow legs, lips drawn out into a tube, cheeks puff before a spit. From the camera known by the tube and the fan on the nape.
import { at, blade, cone, define, ell, fell, hex, mirror, simpler, ss, sub, tm, torus, tube, U, V, M, bez, type Part, type Skin, type V3 } from '../../kit/index.ts';
import type { Defined } from '../../kit/define.ts';
import { arm, chain, coat, eyes, FUR, furTone, HORN, horn, hornLook, leg, lock, MAW, runes, skeletonOf, teeth, tufts, type Coat, type World } from './beast.ts';

const HIP: V3 = [0.24, 0.4, -0.06], FOOT: V3 = [0.34, 0.1, 0.02], SH: V3 = [0.36, 0.62, 0.12], EL: V3 = [0.52, 0.5, 0.2], HA: V3 = [0.5, 0.38, 0.36], NECK: V3 = [0, 0.82, 0.12], SNOUT: V3 = [0, 0.86, 0.36], TIP: V3 = [0, 0.95, 0.78];
export const BONES = skeletonOf([['body', '', [0, 0.45, 0]], ['head', 'body', NECK], ['snout', 'head', SNOUT], ['sack', 'body', [0, 0.52, 0.3]], ['fan', 'head', [0, 1.02, -0.12]], ['tail', 'body', [0, 0.4, -0.38]], ['cheek.L', 'head', [0.2, 0.8, 0.28]], ['arm.L', 'body', SH], ['fore.L', 'arm.L', EL], ['leg.L', 'body', HIP], ['foot.L', 'leg.L', [0.34, 0.1, 0.02]]]);
const COAT: Coat = { core: [0, 0.55, -0.05], pads: [[0.24, 0.86, -0.2, 0.13], [-0.26, 0.84, -0.2, 0.14], [0.02, 0.9, -0.3, 0.12], [0.42, 0.66, -0.06, 0.11], [-0.42, 0.68, -0.04, 0.12]], plates: [[0.2, 0.68, -0.42, 0.13], [-0.2, 0.6, -0.44, 0.13]], hang: [[0.44, 0.64, -0.08, 0.3], [-0.45, 0.62, -0.05, 0.28], [0.32, 0.6, -0.34, 0.32], [-0.3, 0.58, -0.36, 0.3], [0.02, 0.6, -0.47, 0.3]], scarf: { at: [0, 0.68, 0.04], r: [0.35, 0, 0.34], w: 0.065, tilt: 0.15 } };

/** The head drives the top, the throat sac drives the front bottom. */
const bodySkin = (_x: number, y: number, z: number): Skin => (y > 0.66 ? ['head', 'body', ss(0.68, 0.86, y)] : ['sack', 'body', ss(0.12, 0.3, z) * ss(0.3, 0.42, y) * 0.9]);
const BODY = U(0.09, at(fell(0.43, 0.38, 0.42, 24, 0.06, 3, 0.25, true), [0, 0.52, -0.06]), at(fell(0.32, 0.24, 0.2, 18, 0.05, 5, 0.25, true), [0, 0.5, 0.26]), at(fell(0.32, 0.25, 0.31, 20, 0.05, 6, 0.2, true), [0, 0.92, 0.06]), mirror(cone([0.07, 1.03, 0.3], [0.27, 1.09, 0.16], 0.055, 0.05)));
function parts(world: World): Part[] {
  const line = bez([SNOUT, [0, 0.8, 0.55], TIP], 6), lips = U(0.02, tube(line, [0.17, 0.15, 0.125, 0.11, 0.105, 0.115, 0.14], 0.03), tm(torus(0.115, 0.055, 0.055), M.frame(TIP, V.sub(line[6], line[5]))));
  const hole = at(ell(0.1, 0.1, 0.2), V.add(TIP, [0, 0.01, 0.06]), [-0.35, 0, 0]);
  const fan: Part = { name: 'fan', n: U(0.004, [-0.95, -0.5, 0, 0.5, 0.95].map((a) => blade([[Math.sin(a) * 0.1, 1.02, -0.1], [Math.sin(a) * 0.26, 1.02 + Math.cos(a) * 0.24, -0.16], [Math.sin(a) * 0.42, 1.02 + Math.cos(a) * 0.42, -0.3]], 0.085, 0.035, [0, 0.8, 0.4], 5, lock))), asym: true, mat: 'fur', col: furTone(1.05, 1.4, FUR.ear, '#8d5fa8'), h: 0.0155, facets: 110, bev: 0, skin: chain('head', ['fan', [0, 1.04, -0.12], [0, 1.4, -0.25], 0.06]) };
  return [
    { name: 'body', n: sub(0.02, BODY, mirror(at(ell(0.1, 0.075, 0.07), [0.165, 0.99, 0.345], [0.2, 0.42, 0.3]))), asym: true, mat: 'fur', skin: bodySkin, h: 0.02, facets: 250, bev: 0.014, cull: 0.06, col: (x, y, z) => V.mix(furTone(0.3, 1.1)(x, y), hex('#a07fb8'), ss(0.24, 0.42, z) * ss(0.78, 0.55, y) * 0.85) },
    { name: 'cheeks', n: at(fell(0.15, 0.135, 0.15, 16, 0.04, 9, 0.2), [0.2, 0.82, 0.28]), mirror: true, mat: 'fur', col: '#7a5aa6', h: 0.0165, facets: 52, bev: 0.012, cull: 0.05, bone: 'cheek.L' },
    { name: 'lips', n: sub(0.03, lips, hole), mat: 'skin', asym: true, col: (_x, _y, z) => V.mix(hex('#6b4c9a'), hex(world === 'swamp' ? '#b8748a' : '#b8607f'), ss(0.5, 0.8, z)), paint: () => [0, -1, -1], h: 0.0135, tris: 640, cull: 0.04, skin: (_x, _y, z) => ['head', 'snout', 1 - ss(0.3, 0.46, z)] },
    { name: 'innards', n: at(ell(0.1, 0.1, 0.07), V.add(TIP, [0, -0.045, -0.1]), [-0.35, 0, 0]), mat: 'plain', col: MAW, h: 0.018, tris: 60, cull: false, bone: 'snout' },
    { ...teeth([0, 1, 2, 3, 4, 5].map((k) => { const a = k * 1.047 + 0.52, q = [Math.cos(a) * 0.1, 0.95 + Math.sin(a) * 0.1, 0.8 - Math.sin(a) * 0.03]; return [q[0], q[1], q[2], Math.sin(a) * 0.065]; })), asym: true, bone: 'snout', col: HORN },
    { ...eyes([0.165, 0.985, 0.325], [0.088, 0.058, 0.036], [0.2, 0.42, 0.3]), bone: 'head' },
    { ...horn([[0.2, 1.1, 0], [0.34, 1.16, 0.04], [0.42, 1.3, 0.14], [0.35, 1.38, 0.3]], 0.062), bone: 'head', ...hornLook(world) },
    fan,
    { name: 'shreds', n: U(0.006, tufts([0, 0.55, -0.06], [0.4, 0.34, 0.38], 4, [[1.35, 0.1, 0.25, 0.1, 0], [1.9, 0.45, 0.28, 0.115, 0.1], [2.05, -0.1, 0.28, 0.115, 0], [2.7, 0.3, 0.3, 0.12, 0.1], [2.6, -0.25, 0.28, 0.115, 0]])), mirror: true, mat: 'fur', col: furTone(0.3, 1, FUR.deep, '#5d4c9c'), h: 0.02, facets: 190, bev: 0, cull: 0.03, bone: 'body' },
    { name: 'tail', n: tube(bez([[0, 0.42, -0.38], [0, 0.36, -0.66], [0, 0.6, -0.78], [0, 0.72, -0.6]], 6), [0.12, 0.1, 0.08, 0.065, 0.05, 0.036, 0.015], 0.02), mat: 'fur', col: FUR.limb, h: 0.0155, tris: 150, cull: 0.04, skin: chain('body', ['tail', [0, 0.42, -0.36], [0, 0.4, -0.7], 0.08]) },
    ...arm(SH, EL, HA, [0.085, 0.062, 0.05], 0.9),
    ...leg(HIP, FOOT, 0.14, 0.075, 1.3),
  ];
}

export const spitter = (world: World, elite = false): Defined => define({ kind: 'normal', size: [1.25, 1.46, 1.75], slack: 0.16, tris: 9000, bones: BONES, reach: 0.6, points: { mouth: [0, 0.97, 0.86], chest: [0, 0.6, 0.1] }, options: { ground: 0, symmetric: true }, lods: 2, parts: (lod) => [...(lod ? simpler(parts(world), elite ? 0.37 : 0.4, ['leg claws']) : parts(world)), ...coat(world, COAT, lod), ...(elite ? [runes(BODY, [0, 0.62, -0.05], { bone: 'body', w: 0.03, lod })] : [])] });
