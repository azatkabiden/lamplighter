import { piece } from '../format.ts';

/** Forks: old oak and gully. */
export const forks = [
  // Crossroads under the oak: four roads, a signpost and a knee-deep stream.
  piece('forest', {
    id: 'forest.crossroad', role: 'fork', size: [32, 32], exits: 'w2 n3 e3 s2',
    map: [
      '.........................#######',
      '..........................######',
      '########....................####',
      '..............................##',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      ',,,,,,,,,,......................',
      '.........,,,,,,,,,,,,,,.........',
      '......................,,,,,,,,,,',
      '########..............##########',
    ],
    walls: ['15,14 16,15 5.5', '24,8 26,11 2.4', '7,19 9,21 2.4'],
    spots: [
      'foe 9,9 22,5 27,15 22,23 9,27 4,16.5 16,22 16,7', 'foe 29,9 far',
      'decor 15.5,14.5 forest.oak', 'decor 19.5,18 forest.signpost', 'decor 4,23 28,28 forest.reeds', 'decor 27,3 forest.shrooms',
    ],
    layouts: [
      ['foe 12,20 25,19', 'chest 12,3', 'note 4,29', 'note 3,2'],
      ['foe 20,10 6,13', 'foe 28,26 far', 'secret 2,2 lamp', 'door 6.8,2 w=4 lamp', 'deadlamp 28,28', 'chest 24,3', 'note 12,29'],
      ['foe 10,15 24,27', 'foe 4,10 far', 'chest 5,28', 'chest 24,4', 'note 26,19', 'note 3,2'],
    ],
  }),
  // Gully: a chasm splits the glade into a tight top and wide bottom, a log thrown across the middle.
  piece('forest', {
    id: 'forest.ravine', role: 'fork', size: [40, 24], exits: 'w3 e1 e3 n2',
    map: [
      '########..........############',
      '########............########',
      '########',
      '',
      '',
      '........oooooooooo....oooooooo',
      '........oooooooooo....oooooooo',
      '',
      '',
      '',
      '',
      '',
    ],
    walls: ['14,18.5 15,19 2', '29,19 30,18.5 2.4'],
    spots: [
      'foe 6,8.5 16,6 30,7 36,11 6,18 20,19 34,19 25,16', 'foe 32,3 far',
      'decor 20,12@90 forest.log-bridge', 'decor 3,9 forest.roots', 'decor 37,23 forest.ferns', 'decor 11,23 forest.shrooms',
    ],
    layouts: [
      ['foe 12,5 29,21', 'chest 17,3', 'note 3,20'],
      ['foe 18,16 37,6', 'foe 14,3 far', 'chest 33,23', 'secret 3,21.5 tracks', 'track 12,16 9,20 6,21', 'note 34,2'],
      ['foe 29,4.5 10,19', 'foe 37,17 far', 'chest 9.5,6.5', 'note 24,22', 'note 5,21'],
    ],
  }),
];

/** Unique spots: one per level, in order. */
export const specials = [
  // 1-1: Zahar's cart tipped over in a stone bowl, barrels and ruts around.
  piece('forest', {
    id: 'forest.cart', role: 'special', size: [32, 32], exits: 'w3 e2 s2 n3',
    // Corners are rocks: no passing the cart by the side, every road leads through the middle of the bowl.
    map: [
      '########.................#######',
      '########.................#######',
      '########.................#######',
      '########.................#######',
      '########........................',
      '######',
      '', '', '', '', '', '',
      '######...................#######',
      '######...................#######',
      '#######..................#######',
      '#######..................#######',
    ],
    walls: ['8,11 9,9 12,7.5 2.6', '26,5 22,8 25,11 2.6', '24.5,21 22,24 26,27 2.6', '7.5,19 9,23 12,24.5 2.6', '9,23 6.5,27 2.6'],
    spots: [
      'foe 16,5 24,13 27,19 22,28 10,28 4,14 16,23 11,13', 'foe 28,21 far',
      'rescue 16,12.5', 'block 16,17@90 forest.cart w=4 d=2', 'decor 19.5,17 forest.wheel', 'decor 12,16.5 forest.barrel', 'decor 20,19 forest.sacks',
      'decor 5,19 10,18 forest.ruts', 'decor 5,13 23,29 forest.ferns',
    ],
    layouts: [
      ['foe 13,21 21,14', 'chest 29,9', 'note 3,23'],
      ['foe 19,9 5,13', 'foe 3,14 far', 'chest 23,30', 'note 29,9', 'secret 7,23 tracks', 'track 9,16 7,19 7,21.5'],
      ['foe 13,11 24,16', 'foe 22,4 far', 'chest 7,13', 'note 3,23'],
    ],
  }),
  // 1-2: Mushroom Hollow. Man-sized caps spring, spores heal; Galka's wagon in a web.
  piece('forest', {
    id: 'forest.mushrooms', role: 'special', size: [40, 32], exits: 'w2 e3 n3 s2',
    map: [
      '############...................#########',
      '########.............................###',
      '####',
      '##',
      '',
      '',
      '',
      '',
      '',
      '####...................,,,,,,,',
      '######...............,,,,,,,,,,,',
      '######...............,,,,,,,,,,,',
      '####...................,,,,,,,',
      '#',
      '###..................................###',
      '#######..........................#######',
    ],
    walls: ['34,7 35,9 3'],
    spots: [
      'prop 13,10 24,7 10.5,22 19,21 33,15 mushroom solid r=1.2', 'zone 17,9 8,25 33,26 spores r=2.5',
      'foe 8,9 16,5 29,6 34,22 30,27 17,27 6,17 21,16', 'foe 36,13 far',
      'rescue 27,11', 'block 27.5,15@90 forest.wagon w=5 d=3', 'decor 23.5,12 30,12 forest.web', 'decor 32,18 forest.crates',
      'decor 5,5 14,28 35,4 forest.shrooms',
    ],
    layouts: [
      ['foe 15,15 22,27', 'chest 36,28', 'note 4,27', 'note 37,5'],
      ['foe 12,17 30,20', 'foe 4,9 far', 'chest 5,28', 'note 35,3', 'secret 36,28 sound'],
      ['foe 18,13 36,19', 'foe 12,28 far', 'chest 34,3', 'note 9,7'],
    ],
  }),
  // 1-3: six watch fires in a ring, broken trunks and windfall.
  piece('forest', {
    id: 'forest.watchfires', role: 'special', size: [40, 32], exits: 'w2 e3 n4 s2',
    map: [
      '##########.......................#######',
      '#######............................#####',
      '#####................................###',
      '###...................................##',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '##...................................###',
      '####...............................#####',
      '######...........................#######',
      '#########.....................##########',
    ],
    walls: ['6,19 9,21 1.8', '30,10.5 33,8.5 1.8', 'low 17,15 23,17 1.6', '5,25 5,25 2.6', '29.5,25 29.5,25 2.4', '13,5 13,5 2'],
    spots: [
      'prop 29,16 24.5,23.5 15.5,23.5 11,16 15.5,8.5 24.5,8.5 watchfire solid r=0.6',
      'foe 20,12 20,21 6,7 32,21 5,16 35,13 20,4 20,28', 'foe 30,6 far',
      'decor 20,16 forest.stump', 'decor 7,28 33,4 forest.snags',
    ],
    layouts: [
      ['foe 26,19 14,13', 'chest 32,28', 'note 6,6'],
      ['foe 33,13 10,25', 'foe 4,13 far', 'chest 17,26', 'note 31,4', 'secret 32,27 sound'],
      ['foe 14,19 26,13', 'foe 30,29 far', 'chest 37,14', 'note 33,26'],
    ],
  }),
];

/** Arenas: first the guardian's, then Old Man Stump's. */
export const arenas = [
  // Old Bruin's den: an even bowl, stumps and bones on the edges.
  piece('forest', {
    id: 'forest.lair', role: 'arena', size: [32, 24], exits: 'w2 s3',
    map: [
      '##########............##########',
      '######....................######',
      '####........................####',
      '##............................##',
      '',
      '',
      '',
      '',
      '##............................##',
      '###..........................###',
      '#####......................#####',
      '########................########',
    ],
    spots: ['boss 19,11', 'beacon 27,12', 'decor 7,6 25,19 forest.stump', 'decor 24,4 forest.bones', 'decor 6,17 forest.shrooms'],
    layouts: [[], ['prop 14,6 trunk solid r=0.8'], ['prop 11,17 trunk solid r=0.8']],
  }),
  // Old Man Stump's glade: 26 m and four fallen trunks it crashes into.
  piece('forest', {
    id: 'forest.elder', role: 'arena', size: [40, 32], exits: 'w2 s3',
    map: [
      '############................############',
      '########........................########',
      '#####..............................#####',
      '###..................................###',
      '##....................................##',
      '', '', '', '', '',
      '#......................................#',
      '##....................................##',
      '###..................................###',
      '#####..............................#####',
      '########........................########',
      '###########...............##############',
    ],
    spots: [
      'boss 23,16', 'beacon 34,16', 'prop 15,9 29,9 15,23 29,23 trunk solid r=0.9',
      'decor 22,16 forest.roots', 'decor 6,9 6,23 forest.shrooms', 'decor 33,9 33,23 forest.ferns',
    ],
    layouts: [[]],
  }),
];
