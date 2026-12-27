// F2 hero colors and the axes of the hero's parts.
import { REST, TOE, ANKLE, FACE } from '../../src/view/hero/rig.ts';
import { M, type Frame } from '../kit/index.ts';

export const K = { cloak: '#c4402e', tunic: '#2f6f7c', sleeve: '#4a8d97', skin: '#f3bd95', hair: '#5a2f22', scarf: '#efb13c', scarf2: '#f3dfae', lea: '#7b4a2c', leaD: '#54301f', leaL: '#a06a3c', glove: '#8d5832', pants: '#54465f', sole: '#33231f', gold: '#dba23d', brass: '#c98f3c', steel: '#8b95a8', iron: '#47434f', wood: '#7b4d30', bone: '#e9dfc4' };
export const HEAD: Frame = M.euler([...FACE]);
/** Left hand: grip along Y through zero. */
export const HAND: Frame = M.axes(REST.X, REST.Y, REST.Z, REST.grip);
export const FOOT: Frame = M.euler([ANKLE[0], 0, ANKLE[2]], [0, TOE, 0]);
