import { piece } from '../format.ts';

/** Marsh and mine spots for test worlds: mechanics are seen and checked on them until there are real pieces. One per level. */
export const swampPlaces = [
  // Raft across the pool, Mint's boat on the far side. The way by the shore is longer.
  piece('swamp', {
    id: 'swamp.sample.raft', role: 'special', size: [40, 32], exits: 'w1 e4 e1 s1',
    map: ['', '', '', '........~~~~~~~~~~~~~~~~~~~~~~~~', '.......~~~~~~~~~~~~~~~~~~~~~~~~~~', '.......~~~~~~~~~~~~~~~~~~~~~~~~~~', '.......~~~~~~~~~~~~~~~~~~~~~~~~~~', '........~~~~~~~~~~~~~~~~~~~~~~~~', '..........~~~~~~~~~~~~~~~~~~~~~', '............~~~~~~~~~~~~~~~~~', '', '', '', '', '#', ''],
    walls: ['20,25 22,26 3'],
    spots: [
      'foe 12,3 22,3 32,3 4,17 8,23 17,22 28,23 26,28', 'platform 5,11 raft a w=4 d=4', 'path 34.5,11 a n=1',
      'prop 37,14 swamp.rescue solid r=1.2', 'rescue 37,17', 'prop 12,26 14.5,27 17,28 swamp.gas r=0.6',
    ],
    layouts: [['foe 35,24 far', 'chest 5,29', 'note 4,20'], ['foe 5,20 far', 'chest 5,29', 'note 28,4'], ['foe 34,26 far', 'chest 18,29', 'note 36,21']],
  }),
  // Three bells around a chapel. The first opens the road along the bottom, the other two others.
  piece('swamp', {
    id: 'swamp.sample.bells', role: 'special', size: [40, 32], exits: 'w2 e3 n4 s2',
    map: ['', '', '', '', '..........~~~~~~~~~~~~~~~~~~~~', '..........~~~~~~~~~~~~~~~~~~~~', '..........~~~~~~~~~~~~~~~~~~~~', '..........~~~~~~~~~~~~~~~~~~~~', '..........~~~~~~~~~~~~~~~~~~~~', '..........~~~~~~~~~~~~~~~~~~~~', '..........~~~~~~~~~~~~~~~~~~~~', '', '', '', '', ''],
    grounds: ['floor 10,13.5 20,3 level=-1.9', 'floor 13.5,8 3,14 level=-2.9', 'floor 23.5,8 3,14 level=-3.9'],
    spots: ['foe 6,6 20,5 34,6 6,25 20,28 34,25 5,10 35,20', 'prop 6,15 20,25 34,12 swamp.bell solid r=0.8', 'prop 34,28 36.5,28 swamp.gas r=0.6'],
    layouts: [['foe 28,26 far', 'chest 36,3', 'note 4,28'], ['foe 12,26 far', 'chest 4,28', 'note 36,3'], ['foe 28,4 far', 'chest 4,4', 'note 36,22']],
  }),
  // Night pool: a ford of steps, the swarm waits by the shore.
  piece('swamp', {
    id: 'swamp.sample.ford', role: 'special', size: [40, 32], exits: 'w2 e3 n1 s4',
    map: ['', '', '', '..........~~~~~~~~~~~~~~~~~~~~', '..........~~~~~~~~~~~~~~~~~~~~', '..........~~~~~~~~~~~~~~~~~~~~', '..........~~~~~~~~~~~~~~~~~~~~', '..........,,,,,,,,,,,,~~~~~~~~', '..........,,,,,,,,,,,,~~~~~~~~', '..........~~~~~~~~,,,,,,,,,,,,', '..........~~~~~~~~,,,,,,,,,,,,', '..........~~~~~~~~~~~~~~~~~~~~', '', '', '', ''],
    spots: ['foe 6,5 20,3 34,5 6,25 20,27 34,26 5,20 35,12', 'prop 8,16 swamp.fireflies r=1.2', 'decor 12,16 16,16 20,17 20,20 24,20 28,20 swamp.ford', 'prop 13,27 15.5,28 swamp.gas r=0.6'],
    layouts: [['foe 28,27 far', 'chest 36,3', 'note 4,28'], ['foe 12,3 far', 'chest 4,29', 'note 36,3'], ['foe 28,4 far', 'chest 24,29', 'note 36,8']],
  }),
];

export const minesPlaces = [
  // Cage over a shaft: two decks in the middle and a far edge. Spark's cage is stuck there too.
  piece('mines', {
    id: 'mines.sample.shaft', role: 'special', size: [40, 32], exits: 'w1 e4 e1 s1',
    map: ['', '', '', '........oooooooooooooooooooooooo', '........ooooo....ooooooo....oooo', '........ooooo....ooooooo....oooo', '........oooooooooooooooooooooooo', '........oooooooooooooooooooooooo', '........oooooooooooooooooooooooo', '', '', '', '', '', '', ''],
    spots: ['foe 12,3 22,3 32,3 4,21 10,23 17,24 28,23 26,29', 'platform 5.5,14 cage a w=4 d=4', 'path 15,14 a n=1', 'path 26,14 a n=2', 'path 34.5,14 a n=3', 'prop 37,18 mines.rescue solid r=1.3', 'rescue 37,21', 'prop 3,9 20,20 30,20 mines.crystal solid r=0.8'],
    layouts: [['foe 35,25 far', 'chest 5,29', 'note 4,26'], ['foe 5,25 far', 'chest 5,29', 'note 28,4'], ['foe 34,27 far', 'chest 18,29', 'note 36,24']],
  }),
  // Singing Vein: a wall splits the hall, the song opens a way in the middle, ways around at the edges.
  piece('mines', {
    id: 'mines.sample.choir', role: 'special', size: [40, 32], exits: 'w2 e3 n4 s2',
    map: ['', '', '', '', '', '', '', '', '', '', '', '', '', '', '', ''],
    walls: ['20,6 20,13 2', '20,18 20,26 2'],
    spots: ['foe 6,6 13,5 34,6 6,25 14,27 34,25 28,15 33,20', 'prop 9,13 mines.singer.0 solid r=0.6', 'prop 12,11 mines.singer.1 solid r=0.6', 'prop 15,13 mines.singer.2 solid r=0.6', 'prop 12,19 mines.singer.3 solid r=0.6', 'block 20,15.5 w=4 d=1.2 mines.song-gate', 'prop 25,9 27,23 mines.crystal solid r=0.8'],
    layouts: [['foe 28,26 far', 'chest 36,3', 'note 4,28'], ['foe 28,4 far', 'chest 4,29', 'note 36,3'], ['foe 26,28 far', 'chest 4,4', 'note 36,28']],
  }),
  // Face: rails across the hall, the switch sends the minecart into a rockfall mid wall.
  piece('mines', {
    id: 'mines.sample.rails', role: 'special', size: [40, 32], exits: 'w2 e3 n4 s2',
    map: ['', '', '', '', '', '', '', '', '', '', '', '', '', '', '', ''],
    grounds: ['rail 3,19.15 32,1.7', 'rail 23.15,9 1.7,10.5'],
    walls: ['6,8 21,8 2', '27,8 33,8 2'],
    spots: ['foe 6,4 14,4 34,4 6,26 15,26 34,26 12,14 31,14', 'prop 5,20 mines.cart.ore solid r=0.9', 'prop 5,23 mines.signal r=0.3', 'prop 24,20 mines.fork', 'prop 21,23 mines.switch r=0.4', 'prop 24,8 mines.cavein solid r=2.3', 'prop 10,12 32,23 mines.crystal solid r=0.8'],
    layouts: [['foe 26,27 far', 'chest 36,2', 'note 4,29'], ['foe 28,3 far', 'chest 4,29', 'note 37,28'], ['foe 20,28 far', 'chest 2.5,3', 'note 37,28']],
  }),
];
