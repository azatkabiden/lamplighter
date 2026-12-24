// Общее для движений Угасших: сон, оглушение, появление и гибель у всех двуногих устроены одинаково, враг добавляет своё поверх.
import type { Bend, ClipDef, ClipKey, Paw } from '../../anim/clips.ts';

export type Clips = Readonly<Record<string, ClipDef>>;
/** Поза пары: левая как написано, правая отражением. */
export const both = (name: string, b: Bend): Record<string, Bend> => ({ [`${name}.L`]: b, [`${name}.R`]: [b[0], -b[1], -b[2], -(b[3] ?? 0), b[4] ?? 0, b[5] ?? 0, b[6] ?? 1] });
const NONE: Bend = [0, 0, 0];
/** Кости в покое: первый и последний ключ любого удара. */
export const calm = (...names: string[]): Record<string, Bend> => Object.assign({}, ...names.map((n) => (n.endsWith('*') ? both(n.slice(0, -1), NONE) : { [n]: NONE })));
/** Стопы и ладони обеих сторон. on: когда левая и правая стоят на земле в круге бега. */
export const paws = (bone: string, at: readonly (readonly [number, number, number])[], left?: readonly [number, number], right = left): Paw[] => [{ bone: `${bone}.L`, at, on: left }, { bone: `${bone}.R`, at: at.map((p): [number, number, number] => [-p[0], p[1], p[2]]), on: right }];
/** Точки подошвы под стопой leg() из models/mobs/common/beast.ts: место стопы и её размер. */
export const sole = (x: number, z: number, k = 1): [number, number, number][] => [[x, 0, z + 0.05 * k], [x + 0.06 * k, 0.01, z + 0.22 * k], [x - 0.03 * k, 0.01, z - 0.07 * k], [x + 0.11 * k, 0.01, z + 0.17 * k], [x - 0.1 * k, 0.01, z]];

/** Каких костей у врага нет, те из общих ключей выпадают. low: насколько приседает во сне, м; far: насколько отлетает, погибая, м; drop: насколько опустить погибшего, чтобы худой не висел над землёй, м. */
export function general(bones: readonly string[], o: { low: number; far: number; heavy?: boolean; drop?: number }): Clips {
  const have = new Set(bones), has = (k: Record<string, Bend | number>): ClipKey => Object.fromEntries(Object.entries(k).filter(([n]) => n === 'at' || have.has(n))) as ClipKey, { low, far, drop = 0 } = o;
  const curl = { ...both('leg', [0.15, 0, 0.1]), ...both('arm', [0.35, 0, -0.12]), ...both('fore', [-0.5, 0, -0.2]), ...both('ear', [0.35, 0, -0.45]) };
  return {
    // свернулся, посапывает, изредка дёргает лапой
    sleep: { loop: true, keys: [
      has({ at: 0, body: [0.24, 0, 0.05, 0, -low, 0, 0.9], head: [0.42, 0.12, 0.1], jaw: [0.06, 0, 0], ...curl }),
      has({ at: 0.42, body: [0.2, 0, 0.04, 0, -low * 0.88, 0, 0.98], head: [0.36, 0.12, 0.1], jaw: [0.18, 0, 0] }),
      has({ at: 0.5, 'arm.L': [0.2, 0, -0.05] }), has({ at: 0.56, 'arm.L': [0.35, 0, -0.12] }),
      has({ at: 0.8, body: [0.25, 0, 0.05, 0, -low * 1.02, 0, 0.89], head: [0.43, 0.12, 0.1], jaw: [0.05, 0, 0] }),
    ] },
    // шатается по кругу, лапы висят, голова болтается
    stun: { loop: true, keys: [0, 0.25, 0.5, 0.75].map((at) => { const a = at * 6.2832, s = Math.sin(a), c = Math.cos(a), k = o.heavy ? 0.7 : 1; return has({ at, body: [0.1 + 0.14 * k * c, 0.1 * s, 0.16 * k * s, 0.02 * s, -low * 0.35, 0, 0.95], head: [0.2 + 0.2 * s, 0.15 * c, 0.3 * c], jaw: [0.4, 0, 0], ...both('leg', [0, 0, 0.14]), 'arm.L': [0.1 + 0.2 * c, 0, 0.25 - 0.15 * s], 'arm.R': [0.1 - 0.2 * c, 0, -0.25 - 0.15 * s], ...both('fore', [-0.15, 0, 0]), ...both('ear', [0.2, 0, -0.35]), tuft: [0.2 * c, 0, 0.3 * s] }); }) },
    // вырастает из земли, встряхивается
    spawn: { fade: 0.01, keys: [
      has({ at: -1, body: [0.5, 0, 0, 0, -low * 2.6, 0, 0.55], head: [0.6, 0, 0], ...both('arm', [-0.9, 0, 0.3]), ...both('leg', [-0.4, 0, 0.2]) }),
      has({ at: -0.25, body: [-0.22, 0, 0, 0, low * 0.35, 0, 1.2], head: [-0.4, 0, 0], jaw: [0.6, 0, 0], ...both('arm', [-1.2, 0, 0.7]), ...both('fore', [-0.4, 0, 0]), ...both('leg', [0.1, 0, 0]) }),
      has({ at: 0.25, body: [0.16, 0.12, 0.06, 0, -low * 0.4, 0, 0.88], head: [0.2, -0.2, 0], jaw: [0.2, 0, 0], ...both('arm', [0.1, 0, 0.2]), ...both('fore', [0, 0, 0]) }),
      has({ at: 1, ...calm('body', 'head', 'jaw', 'arm*', 'fore*', 'leg*') }),
    ] },
    // отлетает назад и оседает на спину: дальше его рассыпает эффект
    death: { fade: 0.05, keys: [
      has({ at: -1, body: [-0.25, 0, 0, 0, 0.03, -0.05, 1.05], head: [-0.4, 0, 0], jaw: [0.5, 0, 0], ...both('arm', [-0.9, 0, 0.7]), ...both('leg', [-0.3, 0, 0.2]) }),
      has({ at: -0.35, body: [-0.7, 0.2, 0.14, 0, o.heavy ? 0.04 : 0.16, -far * 0.6, 1.08], head: [-0.6, 0.2, 0.2], jaw: [0.75, 0, 0], ...both('arm', [-1.7, 0, 0.9]), ...both('fore', [-0.5, 0, 0]), ...both('leg', [-0.8, 0, 0.3]), ...both('foot', [-0.2, 0, 0]), ...both('ear', [0.4, 0, 0.5]) }),
      has({ at: 0, body: [-1.3, 0.24, 0.22, 0, -low * 0.4 - drop, -far, 0.86], head: [-0.2, 0.3, 0.3], jaw: [0.4, 0, 0], ...both('arm', [-1.3, 0, 1.1]), ...both('leg', [-0.5, 0, 0.42]) }),
      has({ at: 0.35, body: [-1.4, 0.24, 0.2, 0, -low * 0.35 - drop, -far * 1.04, 0.96], head: [0.05, 0.3, 0.3] }),
      has({ at: 1, body: [-1.46, 0.24, 0.2, 0, -low * 0.6 - drop, -far * 1.04, 0.74], head: [0.1, 0.35, 0.35], jaw: [0.2, 0, 0], ...both('arm', [-1.1, 0, 1.25]), ...both('fore', [-0.2, 0, 0]), ...both('leg', [-0.3, 0, 0.48]) }),
    ] },
  };
}
/** Шаг на двух ногах: левая впереди в начале круга. swing размах ног, lift подъём таза, lean наклон. */
export const stride = (o: { swing: number; lift: number; lean: number; roll: number; arm?: number }): ClipKey[] => {
  const { swing: s, lift: l, lean, roll: r, arm: a = 0.4 } = o, step = (at: number, k: number): ClipKey[] => {
    const [A, B] = k > 0 ? ['L', 'R'] : ['R', 'L'], arm = (q: number, side: string): Bend => [q, 0, side === 'L' ? 0.12 : -0.12];
    return [
      { at, body: [lean, 0.12 * k, -r * k * 0.4, 0, -l * 0.5, 0, 0.95], [`leg.${A}`]: [-s, 0, 0], [`foot.${A}`]: [s * 0.4, 0, 0], [`leg.${B}`]: [s, 0, 0], [`foot.${B}`]: [s * 0.7, 0, 0], [`arm.${A}`]: arm(a, A), [`arm.${B}`]: arm(-a, B) },
      { at: at + 0.22, body: [lean + 0.05, 0, r * k, 0, l, 0, 1.04], [`leg.${A}`]: [0.05, 0, 0], [`foot.${A}`]: [0, 0, 0], [`leg.${B}`]: [-0.1, 0, 0, 0, l * 0.9, 0], [`foot.${B}`]: [0.5, 0, 0], [`arm.${A}`]: arm(0, A), [`arm.${B}`]: arm(0, B) },
    ];
  };
  return [...step(0, 1), ...step(0.5, -1)];
};
