// Свечкодув: тощий, в балахоне, на голове колпак-гасильник из материала мира, в лапе шест с тремя бирюзовыми огоньками. Самый высокий и светлый в толпе: его видно первым.
import { at, bez, blade, cone, cut, define, disp, ell, fell, hex, limb, mirror, prism, simpler, ss, sub, torus, tube, U, V, type Part, type V3 } from '../../kit/index.ts';
import type { Defined } from '../../kit/define.ts';
import { arm, coat, eyes, FUR, furTone, leg, lock, matter, MAW, runes, skeletonOf, type Coat, type World } from './beast.ts';

const HIP: V3 = [0.13, 0.34, 0], FOOT: V3 = [0.15, 0.1, 0.04], SH: V3 = [0.22, 1.02, 0.02], EL: V3 = [0.42, 0.86, 0.14], HA: V3 = [0.46, 0.96, 0.38], HEAD: V3 = [0, 1.12, 0.06], POLE: V3 = [-0.46, 0.98, 0.43];
export const BONES = skeletonOf([['body', '', [0, 0.5, 0]], ['hem', 'body', [0, 0.5, 0]], ['head', 'body', HEAD], ['lips', 'head', [0, 1.17, 0.3]], ['hat', 'head', [0, 1.42, 0.02]], ['staff', 'body', POLE], ['cheek.L', 'head', [0.14, 1.18, 0.2]], ['arm.L', 'body', SH], ['fore.L', 'arm.L', EL], ['leg.L', 'body', HIP], ['foot.L', 'leg.L', FOOT]]);
const COAT: Coat = { core: [0, 0.75, 0], pads: [[0.23, 1.08, -0.05, 0.11], [-0.24, 1.07, -0.04, 0.12], [0.02, 1.0, -0.22, 0.12]], plates: [[0.12, 0.72, -0.27, 0.11], [-0.2, 0.55, -0.24, 0.11]], hang: [[0.27, 0.95, -0.02, 0.4], [-0.27, 0.95, -0.02, 0.42], [0.16, 0.92, -0.22, 0.44], [-0.14, 0.9, -0.23, 0.46]], scarf: { at: [0, 1.06, 0.04], r: [0.22, 0, 0.21], w: 0.06, tilt: 0.15 } };

const BODY = U(0.07, at(prism(0.5, 0.38, 0.27, 9, 0.05), [0, 0.13, 0]), at(prism(0.55, 0.28, 0.2, 9, 0.05, { ph: 0.6 }), [0, 0.56, -0.01]), at(fell(0.27, 0.16, 0.2, 16, 0.04, 5, 0.2, true), [0, 1.0, 0]));
function parts(world: World): Part[] {
  const look = matter(world);
  const folds = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((k) => { const a = k * 0.698 + 0.35, s = Math.sin(a), c = Math.cos(a), l = k % 2 ? 0.05 : 0.11; return blade([[s * 0.27, 0.62, c * 0.26], [s * 0.42, 0.34, c * 0.41], [s * 0.45, l, c * 0.44]], 0.13, 0.05, [0, 0.4, 0], 5, (t) => 0.45 + 0.55 * Math.sin(Math.PI * (0.1 + t * 0.62))); });
  const skull = U(0.045, at(fell(0.22, 0.22, 0.22, 20, 0.04, 6, 0.2, true), [0, 1.24, 0.06]), mirror(cone([0.04, 1.33, 0.25], [0.2, 1.38, 0.15], 0.042, 0.04)));
  // колпак: колокол с загнутым верхом и кольцом
  const bell = bez([[0, 1.4, -0.02], [0, 1.7, -0.05], [0, 1.88, -0.1], [0, 1.9, -0.32]], 6), hat = cut(0.02, U(0.03, tube(bell, [0.265, 0.21, 0.155, 0.11, 0.075, 0.05, 0.03], 0.03), at(torus(0.265, 0.045, 0.04), [0, 1.4, -0.01], [-0.16, 0, 0])), [[0, -1, 0.16, -1.345]]);
  const lamps: V3[] = [[-0.46, 1.86, 0.43], [-0.66, 1.72, 0.45], [-0.26, 1.72, 0.45]];
  return [
    { name: 'балахон', n: U(0.03, BODY, folds), asym: true, mat: 'fur', skin: (_x, y) => ['hem', 'body', ss(0.62, 0.32, y)], h: 0.0215, facets: 260, bev: 0.014, cull: false, col: (x, y, z) => V.mix(furTone(0.1, 1)(x, y), hex('#8d76b8'), ss(0.3, 0.05, y) * 0.55 + 0 * z) },
    { name: 'голова', n: sub(0.015, skull, mirror(at(ell(0.075, 0.055, 0.06), [0.105, 1.275, 0.265], [0.1, 0.38, 0.2]))), asym: true, mat: 'fur', bone: 'head', h: 0.0155, facets: 130, bev: 0.012, cull: 0.05, col: furTone(1.05, 1.4, '#6d5aa6', '#54468c') },
    { name: 'щёки', n: at(fell(0.105, 0.095, 0.1, 15, 0.03, 9, 0.2), [0.125, 1.17, 0.21]), mirror: true, mat: 'fur', col: '#8d76b8', h: 0.0145, facets: 40, bev: 0.01, cull: 0.04, bone: 'cheek.L' },
    { name: 'губы', n: sub(0.015, U(0.03, cone([0, 1.165, 0.22], [0, 1.17, 0.35], 0.085, 0.055), at(torus(0.05, 0.03, 0.03), [0, 1.17, 0.36], [1.571, 0, 0])), at(ell(0.035, 0.035, 0.09), [0, 1.17, 0.4])), asym: true, mat: 'skin', paint: () => [0, -1, -1], col: '#b8607f', h: 0.0105, tris: 220, cull: 0.03, bone: 'lips' },
    { name: 'нутро', n: at(ell(0.04, 0.04, 0.03), [0, 1.17, 0.33]), mat: 'plain', col: MAW, h: 0.0095, tris: 40, cull: false, bone: 'lips' },
    { ...eyes([0.105, 1.275, 0.245], [0.068, 0.05, 0.032], [0.1, 0.38, 0.2]), bone: 'head' },
    { ...look, name: 'колпак', n: disp(hat, (x, y, z) => 0.004 * Math.sin(y * 70 + Math.atan2(x, z) * 2), 0.006), asym: true, h: 0.0165, tris: 480, wear: 0.03, cull: 0.04, skin: (_x, y) => ['head', 'hat', 1 - ss(1.42, 1.6, y)] },
    { name: 'кольцо', n: at(torus(0.055, 0.019, 0.019), [0, 1.87, -0.38], [0, 0, 1.571]), asym: true, mat: 'metal', col: '#8a8498', h: 0.0085, tris: 110, wear: 0.012, bone: 'hat' },
    { name: 'шест', loose: true, n: U(0.012, limb([-0.46, 0.1, 0.45], [-0.46, 1.74, 0.42], 0.034, 0.03, 6, 0.012), tube(bez([[-0.68, 1.62, 0.45], [-0.66, 1.42, 0.43], [-0.26, 1.42, 0.43], [-0.24, 1.62, 0.45]], 8), 0.026)), asym: true, mat: 'wood', col: '#5f4636', h: 0.0135, tris: 260, wear: 0.02, bone: 'staff' },
    { name: 'воск', loose: true, n: U(0.01, lamps.flatMap(([x, y, z]) => [at(prism(0.17, 0.062, 0.05, 7, 0.015), [x, y - 0.18, z]), cone([x + 0.045, y - 0.05, z + 0.02], [x + 0.05, y - 0.16, z + 0.03], 0.022, 0.014)])), asym: true, mat: 'horn', col: '#ded3ea', h: 0.0115, tris: 220, wear: 0.012, cull: 0.02, bone: 'staff' },
    { name: 'огоньки', loose: true, n: U(0, lamps.map(([x, y, z]) => U(0.02, at(ell(0.045, 0.06, 0.045), [x, y + 0.045, z]), cone([x, y + 0.06, z], [x + 0.01, y + 0.17, z], 0.032, 0.004)))), asym: true, mat: 'plain', glow: 'eye', noAO: true, cull: false, h: 0.0115, tris: 170, bone: 'staff', col: (_x, y, _z) => V.mix([0.75, 1, 1], [0.03, 0.5, 0.8], ss(1.72, 1.98, y)) },
    { name: 'грива', n: U(0.005, [0.9, 1.5, 2.2, 2.9].map((a) => blade([[Math.sin(a) * 0.2, 1.3, Math.cos(a) * 0.18 + 0.05], [Math.sin(a) * 0.34, 1.2, Math.cos(a) * 0.32 + 0.03], [Math.sin(a) * 0.36, 1.0, Math.cos(a) * 0.36]], 0.085, 0.035, [0, 1.2, 0.05], 5, lock))), mirror: true, mat: 'fur', col: FUR.ear, h: 0.0165, facets: 90, bev: 0, cull: 0.02, bone: 'head' },
    ...arm(SH, EL, HA, [0.07, 0.055, 0.045], 0.95, [0, 1, -0.2]),
    ...leg(HIP, FOOT, 0.09, 0.07, 1.05),
  ];
}
export const svechkoduv = (world: World, elite = false): Defined => define({ kind: 'normal', size: [1.3, 2.03, 1.05], slack: 0.16, tris: 9000, bones: BONES, reach: 0.7, points: { mouth: [0, 1.17, 0.42], flame: [-0.46, 1.95, 0.43], chest: [0, 0.85, 0.1] }, options: { ground: 0, symmetric: true }, lods: 2, parts: (lod) => [...(lod ? simpler(parts(world), 0.4, ['когти ног', 'кольцо']).map((p) => (p.name === 'балахон' ? { ...p, bev: 0 } : p)) : parts(world)), ...coat(world, COAT, lod), ...(elite ? [runes(BODY, [0, 0.72, 0], { bone: 'body', w: 0.028, lod })] : [])] });
