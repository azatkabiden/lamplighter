// Sporeling: a walking mushroom with a sac belly. Before a cloud the belly and cap swell, spots glow.
import type { Defined } from '../../kit/define.ts';
import { at, cone, cut, define, disp, ell, fell, hex, M, mirror, node, ss, sub, tm, U, V, type Part, type V3 } from '../../kit/index.ts';
import { arm, eyes, far, furTone, leg, MAW, skeletonOf, teeth, TONGUE, runes } from '../common/beast.ts';

const HIP: V3 = [0.15, 0.24, 0], FOOT: V3 = [0.18, 0.1, 0.02], SH: V3 = [0.25, 0.46, 0.06], EL: V3 = [0.4, 0.38, 0.12], HA: V3 = [0.42, 0.3, 0.26], CAP: V3 = [0, 0.73, -0.05];
export const BONES = skeletonOf([['body', '', [0, 0.32, 0]], ['belly', 'body', [0, 0.36, 0]], ['cap', 'body', CAP], ['jaw', 'body', [0, 0.38, 0.12]], ['arm.L', 'body', SH], ['fore.L', 'arm.L', EL], ['leg.L', 'body', HIP], ['foot.L', 'leg.L', FOOT]]);
/** Cap spots: angle, from the crown, size. */
const SPOTS = [[0.35, 0.42, 0.1], [2.2, 0.5, 0.09], [4.1, 0.45, 0.105], [1.25, 0.95, 0.085], [3.1, 1.0, 0.09], [5.2, 0.98, 0.095], [6.15, 1.12, 0.06], [0.75, 1.2, 0.055], [2.45, 1.2, 0.06], [4.4, 1.2, 0.06]] as const;
const DOME: V3 = [0.52, 0.42, 0.5], TILT = M.euler(CAP, [-0.24, 0, 0]);

function parts(): Part[] {
  const stalk = U(0.06, at(fell(0.3, 0.27, 0.29, 22, 0.05, 3, 0.25, true), [0, 0.36, 0]), at(fell(0.24, 0.24, 0.23, 18, 0.05, 6, 0.2, true), [0, 0.58, 0.01]));
  const dome = cut(0.05, disp(at(ell(...(DOME as [number, number, number])), [0, 0, 0]), (x, _y, z) => 0.012 * Math.sin(Math.atan2(x, z) * 7) * ss(0.05, 0.3, Math.hypot(x, z)), 0.014), [[0, -1, 0, 0.06]]);
  const gills = node((x, y, z) => { const r = Math.hypot(x, z); return Math.max(r - 0.43, Math.abs(y + 0.03 + r * 0.02) - 0.04 - 0.005 * Math.cos(Math.atan2(x, z) * 14)); }, [0, -0.03, 0], 0.47);
  return [
    { name: 'body', n: sub(0.018, stalk, mirror(at(ell(0.078, 0.06, 0.06), [0.108, 0.575, 0.235], [0, 0.4, 0.3])), at(ell(0.14, 0.055, 0.12), [0, 0.42, 0.27])), asym: true, mat: 'fur', h: 0.0165, facets: 210, bev: 0.012, cull: 0.05, skin: (_x, y, z) => ['belly', 'body', ss(0.52, 0.36, y) * (1 - 0.35 * ss(0.2, 0.3, z) * ss(0.34, 0.42, y))], col: (x, y, z) => V.mix(furTone(0.15, 0.75)(x, y), hex('#a07fb8'), ss(0.12, 0.28, z) * ss(0.42, 0.28, y) * 0.8) },
    { name: 'maw', n: at(ell(0.125, 0.05, 0.1), [0, 0.425, 0.16]), mat: 'plain', col: MAW, h: 0.017, tris: 60, cull: false, bone: 'body' },
    { name: 'tongue', n: at(fell(0.06, 0.024, 0.08, 12, 0.015, 3, 0.25, true), [0, 0.395, 0.24], [0.35, 0, 0]), mat: 'skin', paint: () => [0, -1, -1], col: TONGUE, h: 0.0115, tris: 60, bone: 'jaw' },
    { ...teeth([[0.03, 0.46, 0.27, 0.045], [0.085, 0.462, 0.25, 0.06]], { h: 0.0088 }), mirror: true, bone: 'body' },
    { ...teeth([[0.055, 0.385, 0.262, -0.05]], { h: 0.0088 }), mirror: true, bone: 'jaw' },
    { ...eyes([0.108, 0.575, 0.213], [0.068, 0.05, 0.034], [0, 0.4, 0.3]), bone: 'body' },
    { name: 'cap', n: tm(dome, TILT), asym: true, mat: 'skin', paint: () => [0, -1, -1], bone: 'cap', h: 0.0195, tris: 620, wear: 0.03, cull: 0.06, col: (x, y, z) => V.mix(hex('#4d2a66'), hex('#a8468c'), ss(0.66, 1.05, y) + 0 * (x + z)) },
    { name: 'platelets', n: tm(gills, TILT), asym: true, mat: 'horn', bone: 'cap', h: 0.0145, tris: 360, col: '#cdb8dc', wear: 0.01, cull: 0.05 },
    { name: 'blotches', n: U(0, SPOTS.map(([a, e, r]) => { const d: V3 = [Math.sin(a) * Math.sin(e), Math.cos(e), Math.cos(a) * Math.sin(e)]; return tm(fell(r, 0.05, r, 10, 0.042, 4), M.mul(TILT, M.frame([d[0] * DOME[0] * 0.98, d[1] * DOME[1] * 0.98, d[2] * DOME[2] * 0.98], [d[0] / DOME[0], d[1] / DOME[1], d[2] / DOME[2]]))); })), asym: true, mat: 'plain', glow: 'spot', noAO: true, bone: 'cap', col: '#43d9e6', h: 0.0095, tris: 480, cull: 0.02 },
    { name: 'little horns', n: cone([0.2, 1.02, 0.16], [0.36, 1.3, 0.24], 0.062, 0.008), mirror: true, mat: 'horn', bone: 'cap', col: (_x, y) => V.mix(hex('#7b6c8c'), hex('#e4d6b8'), ss(1.02, 1.25, y)), h: 0.0125, tris: 90, wear: 0.02 },
    ...arm(SH, EL, HA, [0.062, 0.05, 0.044], 0.8),
    ...leg(HIP, FOOT, 0.1, 0.066, 1),
  ];
}
export const sporeling = (elite = false): Defined => define({ kind: 'small', size: [1.07, 1.3, 1.02], slack: 0.12, tris: 6500, bones: BONES, reach: 0.6, points: { mouth: [0, 0.42, 0.3], chest: [0, 0.45, 0] }, options: { ground: 0, symmetric: true }, lods: 2, parts: (lod) => [...(lod ? far(parts(), elite ? 0.37 : 0.4, ['leg claws']) : parts()), ...(elite ? [runes(tm(ell(...(DOME as [number, number, number])), TILT), [0, 0.8, -0.05], { bone: 'cap', w: 0.028, lod, tris: lod ? 190 : 280 })] : [])] });
export default sporeling();
