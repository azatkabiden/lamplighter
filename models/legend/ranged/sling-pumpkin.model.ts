// Pumpkineer: a pumpkin with a burning grin swings on a whip, under leaves instead of a cup.
import { at, ell, torus, tube, U } from '../../kit/index.ts';
import { brass, mass } from '../melee/deck.ts';
import { sling } from './deck.ts';
import { gourd } from './gourd.ts';

const LEAF = '#4f8f2f';
export default sling([0.28, 1.15, 0.27], { wood: '#5a4326', leather: '#3f6a2c', trim: brass }, { mat: 'leather', col: '#5d9136', wide: 0.017 }, [
  mass('leaves', U(0.006, at(ell(0.05, 0.022, 0.05), [0, -0.112, 0]), ...[0, 1, 2, 3, 4].map((i) => { const a = (i / 5) * Math.PI * 2 + 0.3; return at(ell(0.034, 0.0135, 0.062), [Math.sin(a) * 0.085, -0.09, Math.cos(a) * 0.085], [0.5, a, 0]); })), LEAF, 560, { mat: 'plain', h: 0.0075 }),
  { name: 'antennae', n: U(0.003, tube([[0.03, -0.12, 0], [0.09, -0.15, 0.03], [0.13, -0.12, 0.05], [0.115, -0.09, 0.04]], [0.01, 0.009, 0.008, 0.006], 0.003), tube([[-0.03, -0.12, 0], [-0.1, -0.15, -0.02], [-0.125, -0.115, -0.04]], [0.01, 0.009, 0.006], 0.003)), mat: 'plain', col: '#7fbf3f', h: 0.0075, tris: 180 },
  { name: 'ring', n: at(torus(0.03, 0.012), [0, -0.122, 0]), ...brass, h: 0.0085, tris: 130 },
], gourd(0.114));
