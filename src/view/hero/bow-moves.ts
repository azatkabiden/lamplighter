// Bow: left hand brings it forward, right lays on the string and draws to the cheek. The released hand goes back, the bow lowers.
import { HOLDS } from './holds.ts';
import { addMoves, like } from './moves.ts';

const B = HOLDS.bow.base, STEP = { L: [0.2, 0.24, 0.1], R: [-0.24, -0.22, -0.7] } as const;
addMoves(B, {
  'bow.0': { fade: 0.12, keys: [
    { at: -1 },
    { at: -0.7, hips: [0, -0.02, 0], lean: [0.04, -0.3, 0], head: [-0.06, 0.32, 0], right: { at: [-0.05, 1.09, 0.47], dir: [-0.1, 0.94, -0.34] }, left: { at: [-0.19, 1.03, 0.75], dir: [-0.21, 0.97, 0.11] }, stand: STEP, hit: 1 },
    { at: -0.15, hips: [0, -0.04, -0.02], hipTurn: [0, -0.2, 0], lean: [0, -0.52, 0], head: [-0.04, 0.68, 0], right: { at: [-0.28, 1.1, 0.13], dir: [0.48, 0.68, -0.55] }, left: { at: [-0.25, 0.97, 0.74], dir: [-0.08, 1, -0.01] } },
    { at: 0, right: { at: [-0.31, 1.14, 0.09], dir: [0.42, 0.7, -0.57] }, left: { at: [-0.3, 1.02, 0.73], dir: [0.02, 1, -0.01] } },
    { at: 1 },
  ] },
  'bow.shoot': { fade: 0.06, keys: [
    { at: -1, hips: [0, -0.03, -0.01], hipTurn: [0, -0.15, 0], lean: [0, -0.42, 0], head: [-0.04, 0.55, 0], right: { at: [-0.21, 1.1, 0.24], dir: [0.75, 0.34, -0.57] }, left: { at: [-0.33, 1.04, 0.72], dir: [0.16, 0.96, 0.22] }, stand: STEP, hit: 1 },
    { at: 0, right: { at: [-0.32, 1.13, 0.1], dir: [0.42, 0.7, -0.57] }, left: { at: [-0.28, 0.9, 0.73], dir: [-0.21, 0.98, -0.06] } },
    { at: 0.3, lean: [0, -0.36, 0], head: [-0.05, 0.46, 0], right: { at: [-0.38, 1, 0.16], dir: [0.1, 0.91, -0.4] }, left: { at: [-0.15, 0.87, 0.76], dir: [0.02, 0.99, -0.13] } },
    { ...B, at: 1 },
  ] },
  // in a roll the bow is at the side, across the path: so its ends reach neither ground nor legs
  'bow.dodge': like('dodge', B, { 0: { right: { at: [-0.294, 0.661, 0.322], dir: [-0.319, 0.948, 0] }, left: { at: [0.397, 0.482, 0.141], dir: [0.988, -0.093, 0.124] } }, 1: { right: { at: [-0.392, 0.448, 0.392], dir: [-0.304, 0.911, 0.279] }, left: { at: [0.278, 0.566, 0.311], dir: [-0.856, -0.422, 0.299] } }, 4: { right: { at: [-0.32, 0.62, 0.37], dir: [-0.02, 0.888, 0.459] }, left: { at: [0.48, 0.6, 0.67], dir: [-0.499, 0.809, 0.31] } } }, { arms: 0.12 }),
  'bow.down': like('down', B, { 0: { right: { at: [-0.48, 0.84, 0.4], dir: [-0.271, 0.963, -0.01], face: [0, 0, 1] }, left: { at: [0.471, 0.682, 0.416], dir: [-0.242, 0.937, 0.25] } }, 1: { right: { at: [-0.54, 0.32, 0], dir: [-0.589, 0.808, -0.03], face: [0, 0, 1] }, left: { at: [0.635, 0.789, -0.038], dir: [-0.676, 0.578, 0.458] } }, 3: { right: { at: [-0.38, 0.56, 0.42], dir: [-0.312, 0.945, 0.101], face: [0, 0, 1] }, left: { at: [0.425, 0.829, 0.84], dir: [-0.412, 0.893, 0.182] } } }),
  'bow.fall': like('fall', B, { 0: { right: { at: [-0.48, 0.84, 0.45], dir: [-0.271, 0.963, 0], face: [0, 0, 1] }, left: { at: [0.498, 1.012, 0.533], dir: [-0.479, 0.782, 0.399] } }, 1: { right: { at: [-0.5, 0.42, 0.55], dir: [-0.507, 0.862, 0], face: [0, 0, 1] }, left: { at: [0.681, 0.947, 0.674], dir: [-0.745, 0.378, 0.549] } }, 3: { right: { at: [-0.38, 0.56, 0.42], dir: [-0.312, 0.945, 0.101], face: [0, 0, 1] }, left: { at: [0.294, 0.913, 0.757], dir: [-0.397, 0.916, -0.061] } } }),
}, HOLDS.bow.second);
