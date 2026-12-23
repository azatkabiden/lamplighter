// Склянка зелья на время глотка. Держат за горло: ось Y вдоль него, ноль в середине хвата, радиус рукояти общий. Пузырь у мизинца, пробка у большого пальца.
import { GRIP_R } from '../../src/view/hero/rig.ts';
import { at, ball, cone, define, torus, U } from '../kit/index.ts';
import { K } from './palette.ts';

export default define({
  kind: 'weapon', size: [0.24, 0.52, 0.24], tris: 900, bones: [{ name: 'root', parent: -1, at: [0, 0, 0] }], points: { grip: [0, 0, 0] },
  parts: () => [[
    { name: 'горло', n: cone([0, -0.16, 0], [0, 0.13, 0], GRIP_R, GRIP_R), mat: 'leather', col: K.leaL, h: 0.012, tris: 200, wear: 0.012 },
    { name: 'венчик', n: U(0.006, at(torus(0.043, 0.014), [0, 0.135, 0]), at(torus(0.05, 0.012), [0, -0.14, 0])), mat: 'metal', col: K.gold, h: 0.01, tris: 220, wear: 0.012 },
    { name: 'пузырь', n: at(ball(0.115), [0, -0.245, 0]), mat: 'gem', col: '#c42a1c', h: 0.016, tris: 260 },
  ]],
});
