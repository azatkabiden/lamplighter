// Крюк за плечами: на нём висит фонарь, когда заняты обе руки. Ноль в точке подвеса, спина в сторону +Z.
import { define, at, ball, curve, fell, tube, U } from '../kit/index.ts';
import { K } from './palette.ts';

const ARC = curve([[0, -0.1, 0.36], [0, 0.03, 0.27], [0, 0.085, 0.12], [0, 0.05, 0.01], [0, -0.022, -0.012], [0, -0.03, 0.032]], 14);
export default define({
  kind: 'prop', tris: 700, size: [0.1, 0.22, 0.44], bones: [{ name: 'root', parent: -1, at: [0, 0, 0] }],
  parts: () => [[
    { name: 'дуга', n: tube(ARC, ARC.map((_, i) => 0.0165 - i * 0.0004)), mat: 'metal', col: K.brass, h: 0.0085, tris: 380, wear: 0.012 },
    { name: 'бляха', n: U(0.01, at(fell(0.05, 0.05, 0.024, 16, 0.01, 2, 0.1, true), [0, -0.1, 0.36]), at(ball(0.018), [0, -0.1, 0.335])), mat: 'metal', col: K.gold, h: 0.009, tris: 200, wear: 0.014 },
  ]],
});
