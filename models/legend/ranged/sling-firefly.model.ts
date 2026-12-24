// Светляк: на травяной плети в трёх медных лапках сидит светлячок величиной с кулак.
import { at, prism, torus, tube, U } from '../../kit/index.ts';
import { brass } from '../melee/deck.ts';
import { bug } from './bug.ts';
import { sling } from './deck.ts';

export default sling([0.3, 1.19, 0.26], { wood: '#3c4a3a', leather: '#355a4a', trim: brass }, { mat: 'plain', col: '#7ea044', wide: 0.017 }, [
  { name: 'лапки', n: U(0.006, at(prism(0.03, 0.045, 0.034, 10, 0.008), [0, -0.155, 0]), at(torus(0.05, 0.0105), [0, -0.145, 0]), ...[1, -1].map((s) => tube([[0, -0.15, s * 0.04], [0, -0.1, s * 0.1], [0, 0, s * 0.108], [0, 0.07, s * 0.085], [0, 0.085, s * 0.066]], [0.014, 0.013, 0.012, 0.01, 0.009], 0.005))), ...brass, h: 0.0075, tris: 760 },
], bug(0.15));
