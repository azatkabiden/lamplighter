// Летучка: порхает рывками, уши ходят отдельно. Пике: взмывает, складывает крылья и проносится насквозь; на свету мечется.
import { mobKind, type Bend, type ClipKey, type MobKind } from '../../anim/clips.ts';
import { skeleton } from '../../anim/skeleton.ts';
import type { Bone } from '../../render/model.ts';
import { both, calm, type Clips } from '../common/moves.ts';

const REST = { ...calm('body', 'jaw', 'ear*', 'leg*'), ...both('wing1', [0, 0, 0.1]), ...both('wing2', [0, 0, -0.1]) };
/** Взмах: phase круга, amp размах. Кончик отстаёт от плеча, тело качается против крыльев. */
const flap = (phase: number, amp: number): Record<string, Bend> => { const s = Math.sin(phase), c = Math.sin(phase - 1); return { ...both('wing1', [0, 0, 0.1 + amp * s]), ...both('wing2', [0, 0, -0.1 + amp * 0.9 * c]) }; };
const flutter = (n: number, flaps: number, amp: number, f: (at: number, beat: number) => Record<string, Bend>): ClipKey[] => Array.from({ length: n }, (_, i) => { const at = i / n, p = at * flaps * 6.2832; return { at, ...flap(p, amp), ...f(at, Math.sin(p - 0.6)) } as ClipKey; });
const GROUND = -0.72;
export const LETUCHKA: Clips = {
  idle: { loop: true, keys: flutter(24, 4, 0.75, (at, b) => ({ body: [-0.1, 0.12 * Math.sin(at * 6.2832), 0.05 * Math.sin(at * 6.2832 + 1), 0, -0.07 * b + 0.05 * Math.sin(at * 6.2832), 0, 1 - 0.03 * b], jaw: [0.1 + 0.08 * b, 0, 0], ...both('ear', [0.1 * b, 0, 0.12 * Math.sin(at * 12.566)]), ...both('leg', [0.3 - 0.2 * b, 0, 0]) })) },
  run: { loop: true, keys: flutter(18, 3, 0.95, (at, b) => ({ body: [0.35, 0, 0.12 * Math.sin(at * 6.2832), 0, -0.09 * b, 0], jaw: [0.15 + 0.1 * b, 0, 0], ...both('ear', [-0.5 + 0.15 * b, 0, 0.1]), ...both('leg', [0.9, 0, 0]) })) },
  stun: { loop: true, keys: flutter(16, 2, 0.4, (at, b) => ({ body: [0.3 * Math.sin(at * 6.2832), 0.4 * Math.cos(at * 6.2832), 0.35 * Math.sin(at * 6.2832), 0, -0.45 - 0.05 * b, 0], jaw: [0.5, 0, 0], ...both('ear', [0.3, 0, -0.5]), ...both('leg', [0, 0, 0.2]) })) },
  // спит на земле, завернувшись в крылья
  sleep: { loop: true, keys: [0, 0.45].map((at, i) => ({ at, body: [0.1, 0, 0, 0, GROUND, 0, i ? 1.03 : 0.96], jaw: [i ? 0.12 : 0.02, 0, 0], ...both('ear', [0.3, 0, -0.6 + i * 0.08]), ...both('wing1', [0, -1.1, -0.5]), ...both('wing2', [0, -1.3, -0.3]), ...both('leg', [-0.4, 0, 0.1]) })) },
  spawn: { fade: 0.01, keys: [{ at: -1, body: [0, 0, 0, 0, GROUND - 0.4, 0, 0.6], ...both('wing1', [0, -1.1, -0.5]), ...both('wing2', [0, -1.3, -0.3]) }, { at: -0.2, body: [-0.3, 0, 0, 0, 0.2, 0, 1.15], jaw: [0.6, 0, 0], ...both('ear', [0, 0, 0.3]), ...both('wing1', [0, 0, 0.9]), ...both('wing2', [0, 0, 0.5]) }, { at: 0.2, ...both('wing1', [0, 0, -0.6]), ...both('wing2', [0, 0, -0.6]) }, { at: 1, ...REST }] },
  'letuchka.dive': { fade: 0.06, keys: [
    { at: -1, ...REST },
    { at: -0.62, body: [-0.5, 0, 0, 0, 0.3, -0.15], jaw: [0.5, 0, 0], ...both('ear', [0, 0, 0.35]), ...both('wing1', [0, 0, 0.9]), ...both('wing2', [0, 0, 0.5]), ...both('leg', [-0.4, 0, 0.1]) },
    { at: -0.34, body: [-0.6, 0, 0, 0, 0.42, -0.24, 0.94], jaw: [0.75, 0, 0], ...both('wing1', [0, 0.2, 1.05]), ...both('wing2', [0, 0.1, 0.75]) },
    // рывок уже идёт: крылья прижаты, тело стрелой
    { at: -0.16, body: [0.6, 0, 0, 0, -0.1, 0, 1.1], jaw: [0.9, 0, 0], ...both('ear', [-1, 0, -0.2]), ...both('wing1', [0, 0.75, 0.15]), ...both('wing2', [0, 0.8, -0.2]), ...both('leg', [1.2, 0, 0]) },
    { at: 0, body: [0.35, 0, 0, 0, -0.42, 0.1, 1.05], jaw: [-0.1, 0, 0], ...both('ear', [-1.1, 0, -0.1]), ...both('wing1', [0, 0.95, 0.5]), ...both('wing2', [0, 0.9, 0.2]) },
    { at: 0.4, body: [-0.35, 0, 0, 0, 0, 0], jaw: [0.2, 0, 0], ...both('ear', [0.2, 0, 0.1]), ...both('wing1', [0, 0, -0.5]), ...both('wing2', [0, 0, -0.5]), ...both('leg', [0, 0, 0]) },
    { at: 0.7, body: [-0.15, 0, 0, 0, 0.08, 0], ...both('wing1', [0, 0, 0.7]), ...both('wing2', [0, 0, 0.3]) },
    { at: 1, ...REST },
  ] },
  // ослепла: кувыркается, закрывается крылом
  panic: { fade: 0.08, keys: Array.from({ length: 31 }, (_, i): ClipKey => { const at = -1 + (i * 2) / 30, a = i * 0.9; return i < 30 ? { at, ...flap(i * 2.1, 0.9), body: [0.5 * Math.sin(a), 0.7 * Math.sin(a * 0.7), 0.6 * Math.cos(a * 0.9), 0.14 * Math.sin(a * 1.3), 0.12 * Math.cos(a * 1.1), 0], jaw: [0.6, 0, 0], ...both('ear', [0.2, 0, -0.6 + 0.3 * Math.sin(i * 2)]), ...both('leg', [0.5 * Math.sin(i * 2.4), 0, 0.2]) } : { at: 1, ...REST }; }) },
  // камнем вниз, крылья накрывают
  death: { fade: 0.04, keys: [
    { at: -1, body: [-0.4, 0, 0, 0, 0.05, 0], jaw: [0.8, 0, 0], ...both('wing1', [0, 0, 0.8]), ...both('wing2', [0, 0, 0.6]) },
    { at: -0.4, body: [-1.6, 0.5, 0.5, 0, 0.1, -0.2], jaw: [0.9, 0, 0], ...both('ear', [0.4, 0, 0.4]), ...both('wing1', [0, 0, 1.2]), ...both('wing2', [0, 0, 0.9]), ...both('leg', [-0.6, 0, 0.3]) },
    { at: 0, body: [-2.7, 0.6, 0.3, 0, GROUND + 0.08, -0.35, 0.85], jaw: [0.5, 0, 0], ...both('wing1', [0, 0, 0.35]), ...both('wing2', [0, 0, 0.35]) },
    { at: 0.25, body: [-2.9, 0.6, 0.2, 0, GROUND + 0.16, -0.38, 1], ...both('wing1', [0, 0, 0.1]), ...both('wing2', [0, 0, 0.2]) },
    { at: 1, body: [-3, 0.6, 0.15, 0, GROUND + 0.06, -0.38, 0.86], jaw: [0.2, 0, 0], ...both('wing1', [0, 0, -0.05]), ...both('wing2', [0, 0, 0.05]), ...both('leg', [-0.2, 0, 0.4]) },
  ] },
};
export const letuchkaKind = (bones: readonly Bone[]): MobKind => mobKind(skeleton(bones), LETUCHKA, { stride: 2.2, breath: 1.5 });
