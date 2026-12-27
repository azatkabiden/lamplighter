import { piece } from '../format.ts';

/** Pass and city spots for test worlds: mechanics are seen and checked on them until there are real pieces. One per level. */
const EMPTY = ['', '', '', '', '', '', '', '', '', '', '', '', '', '', '', ''];

export const passPlaces = [
  // Car over the chasm. The way around the edges is longer. On the far side Tikhon's cabin.
  piece('pass', {
    id: 'pass.sample.gondola', role: 'special', size: [40, 32], exits: 'w1 e4 e1 s1',
    map: ['', '', '', '........oooooooooooooooooooooooo', '........oooooooooooooooooooooooo', '........oooooooooooooooooooooooo', '........oooooooooooooooooooooooo', '........oooooooooooooooooooooooo', '........oooooooooooooooooooooooo', '', '', '', '', '', '', ''],
    spots: [
      'foe 12,3 22,3 32,3 4,21 10,23 17,24 28,23 26,29', 'platform 5.5,12 gondola a w=4 d=4', 'path 34.5,12 a n=1',
      'prop 37,18 pass.rescue solid r=1.5', 'rescue 37,22', 'prop 3,7 14,21 30,20 pass.brazier solid r=0.7', 'prop 20,21 pass.vane r=0.3',
    ],
    layouts: [['foe 35,26 far', 'chest 5,29', 'note 4,26'], ['foe 5,26 far', 'chest 5,29', 'note 28,4'], ['foe 34,27 far', 'chest 18,29', 'note 36,27']],
  }),
  // Slope top to bottom, shelters in a checkerboard, way around on the left.
  piece('pass', {
    id: 'pass.sample.slope', role: 'special', size: [40, 32], exits: 'w1 e4 w4 n3',
    map: EMPTY,
    walls: ['9,6 9,22 2'],
    spots: [
      'foe 5,7 5,15 5,23 12,26 25,29 33,28 36,4 17,3', 'prop 24,2@90 pass.avalanche w=24 run=25', 'prop 4,11 14,29 pass.brazier solid r=0.7', 'prop 5,20 37,29 pass.vane r=0.3',
      'block 18,8@90 30,8@90 24,14@90 17,20@90 31,20@90 w=4.4 d=2 pass.refuge',
    ],
    layouts: [['foe 20,29 far', 'chest 37,2.5', 'note 3,28'], ['foe 36,29 far', 'chest 3,29', 'note 3,10'], ['foe 5,28 far', 'chest 20,29.5', 'note 37,3']],
  }),
  // Mirror hall: telescope on the left, a door at bottom right closes the short way through the wall.
  piece('pass', {
    id: 'pass.sample.mirrors', role: 'special', size: [40, 32], exits: 'w2 e3 n4 s2',
    map: EMPTY,
    walls: ['28,7 28,17 2', '28,24 28,26 2', '10,19 18,19 1.6'],
    grounds: ['ice 12,21 14,6'],
    spots: [
      'foe 6,5 14,4 34,6 5,26 15,28 34,27 33,14 23,28', 'prop 5,15 pass.telescope solid r=1', 'prop 16,14 16,6 24,9 pass.mirror solid r=0.8', 'block 28,20.5 w=5 d=0.8 pass.ice-door',
      'prop 9,24 34,20 pass.brazier solid r=0.7', 'prop 22,4 pass.vane r=0.3',
    ],
    layouts: [['foe 24,28 far', 'chest 36,3', 'note 4,29'], ['foe 33,4 far', 'chest 4,29', 'note 36,3'], ['foe 20,29 far', 'chest 4,4', 'note 36,29']],
  }),
];

export const cityPlaces = [
  // Tram across the whole block.
  piece('city', {
    id: 'city.sample.tram', role: 'special', size: [40, 32], exits: 'w1 e4 e1 s1',
    map: EMPTY,
    grounds: ['rail 3,15.15 34,1.7'],
    walls: ['12,8 28,8 3', '12,24 28,24 3'],
    spots: [
      'foe 8,4 20,4 32,4 4,22 9,28 20,29 33,28 35,21', 'platform 7,16 tram a w=6 d=2.8', 'path 33,16 a n=1', 'prop 5,19.5 35,12.5 city.tram-light r=0.5',
      'prop 16,10@90 24,22@270 city.window r=0.5',
    ],
    layouts: [['foe 24,29 far', 'chest 37,8', 'note 3,29'], ['foe 5,9 far', 'chest 12,29.5', 'note 20,3'], ['foe 26,4 far', 'chest 36,28', 'note 14,4']],
  }),
  // Square: the 8 m clock circle is clear, cover and windows at the edges.
  piece('city', {
    id: 'city.sample.clock', role: 'special', size: [40, 32], exits: 'w2 e3 n4 s2',
    map: EMPTY,
    walls: ['2,2 9,2 4', '31,30 38,30 4'],
    spots: ['foe 14,10 26,10 14,22 26,22 20,6 5,24 35,8 20,27', 'prop 20,16 city.hand r=0.6', 'decor 20,16 city.plaza', 'prop 5.5,4.4@90 34.5,27.6@270 city.window r=0.5'],
    layouts: [['foe 33,17 far', 'chest 36,3', 'note 4,29'], ['foe 7,12 far', 'chest 4,29', 'note 36,3'], ['foe 26,28 far', 'chest 37,22', 'note 4,9']],
  }),
  // Four frames in a circle, the gate opens a way through the middle of the wall.
  piece('city', {
    id: 'city.sample.tower', role: 'special', size: [40, 32], exits: 'w2 e3 n4 s2',
    map: EMPTY,
    walls: ['29,6 29,12 2', '29,20 29,26 2'],
    spots: [
      'foe 5,5 14,15 34,6 5,26 15,29 34,27 33,15 23,29', 'prop 10,4@90 city.portal.forest r=1.2', 'prop 21,4@90 city.portal.swamp r=1.2', 'prop 21,28@270 city.portal.mines r=1.2', 'prop 10,28@270 city.portal.pass r=1.2',
      'block 29,16 w=6 d=0.8 city.tower-gate', 'prop 27.7,9@180 27.7,23@180 city.window r=0.5',
    ],
    layouts: [['foe 34,22 far', 'chest 37,10', 'note 4,29'], ['foe 34,20 far', 'chest 4,29', 'note 37,10'], ['foe 26,3 far', 'chest 3,3', 'note 37,10']],
  }),
];
