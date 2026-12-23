// Крюк на поясе у левого бедра: на нём висит фонарь, когда заняты обе руки. Ноль в точке подвеса, оси как у таза в покое.
// Развилка с двумя зубцами: дужка ложится на них по бокам от кулака, поэтому рука вешает и снимает фонарь, не касаясь металла.
import { HOOK, HOOK_DIR } from '../../src/view/hero/lamp.ts';
import { at, ball, curve, define, fell, tube, U, V, type V3 } from '../kit/index.ts';
import { K } from './palette.ts';

const local = (p: V3): V3 => V.sub(p, [HOOK[0], HOOK[1], HOOK[2]]), D: V3 = [HOOK_DIR[0], 0, HOOK_DIR[2]], OUT: V3 = [-D[2] * -1, 0, -D[0]];
/** Корень на поясе над сумкой, развилка под дужкой. */
const ROOT = local([0.2, 0.745, 0.115]), NECK: V3 = [-OUT[0] * 0.05, -0.1, -OUT[2] * 0.05];
const stem = curve([ROOT, V.add(ROOT, [0.075, -0.01, 0.07]), V.add(NECK, [-0.05, -0.035, -0.06]), NECK], 12);
/** Зубец: от шейки вбок, под дужку и вверх перед ней. */
const prong = (s: number): V3[] => { const side = (k: number, y: number, o: number): V3 => [D[0] * k * s + OUT[0] * o, y, D[2] * k * s + OUT[2] * o]; return curve([NECK, side(0.075, -0.1, -0.045), side(0.137, -0.062, -0.03), side(0.141, -0.034, 0.002), side(0.141, -0.012, 0.03)], 12); };
const arms = [prong(1), prong(-1)];
export default define({
  kind: 'prop', tris: 1000, size: [0.54, 0.17, 0.33], bones: [{ name: 'root', parent: -1, at: [0, 0, 0] }],
  parts: () => [[
    { name: 'стебель', n: U(0.01, tube(stem, stem.map((_, i) => 0.0185 - i * 0.0003)), at(ball(0.026), NECK)), mat: 'metal', col: K.brass, h: 0.0085, tris: 330, wear: 0.012, asym: true },
    { name: 'развилка', n: U(0.014, ...arms.map((a) => tube(a, a.map((_, i) => 0.0145 - i * 0.0003))), ...arms.map((a) => at(ball(0.0165), a[a.length - 1]))), mat: 'metal', col: K.brass, h: 0.0076, tris: 440, wear: 0.012, asym: true },
    { name: 'бляха', n: at(fell(0.045, 0.045, 0.022, 14, 0.01, 2, 0.1, true), V.add(ROOT, [0.004, 0, 0.004]), [0, 1.05, 0]), mat: 'metal', col: K.gold, h: 0.009, tris: 170, wear: 0.014, asym: true },
  ]],
});
