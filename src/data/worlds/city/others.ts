import { piece } from '../format.ts';
import { hall } from './hall.ts';

/** Forks: a through yard or the street around. */
export const forks = [
  // Arcade: a covered row straight or the street around the block.
  piece('city', {
    id: 'city.arcade', role: 'fork', size: [40, 24], exits: 'w2 e1 e3 n2',
    map: [
      '', '', '',
      '.........#########....######',
      '.........#########....######',
      '', '', '',
      '.........######....#########',
      '.........######....#########',
      '', '',
    ],
    spots: [
      'foe 6,5 17,3 28,3 13,13 25,13 33,18 8,21 20,22', 'foe 34,10 far',
      'block 15,11 32,15 city.pillar w=1.8 d=1.8',
      'prop 13,10.4@90 24,15.6@270 25,10.4@90 city.window r=0.5',
      'decor 20,8@90 city.laundry', 'decor 17,18@90 city.laundry.1', 'decor 8.2,8 city.sign.cup', 'decor 31,16 city.flower-cart', 'decor 3,3 36,22 city.tree', 'decor 19.5,4.8 city.cat.sit',
    ],
    layouts: [
      ['foe 20,13 33,6', 'chest 3,21', 'note 30,22'],
      ['foe 9,13 29,21', 'foe 21,3 far', 'chest 30.5,8', 'secret 3,21 sound', 'note 37,13'],
      ['foe 20,7.5 35,14', 'foe 4,18 far', 'chest 28,22.5', 'note 11,22'],
    ],
  }),
  // Embankment: canal in a corner, two bridges straight or along the bank past the clock turret.
  piece('city', {
    id: 'city.quay', role: 'fork', size: [32, 32], exits: 'w2 e3 n3 s2',
    map: [
      '', '', '',
      '..........................~~~~~~',
      '......................~~~~~~~~~~',
      '..................~~~~~~~~~~~~~~',
      '..............~~~~~~~~~~~~',
      '..............~~~~~~~~',
      '..........~~~~~~~~',
      '........~~~~~~~~',
      '......~~~~~~~~',
      '......~~~~~~',
      '....~~~~~~',
      '~~~~~~~~',
      '~~~~~~~~',
      '~~~~~~~~',
    ],
    grounds: ['floor 22,5 4,9', 'floor 9,14 13,4'],
    spots: [
      'foe 9,8 17,6 27,3 6,16 26,18 17,25 24,27 12,28', 'foe 29,29 far',
      'block 5,5 city.pillar w=1.8 d=1.8', 'block 21,21@90 city.house.0 w=5 d=4', 'prop 21,18.6@270 21,23.4@90 city.window r=0.5',
      'decor 12,12.5@40 city.bench', 'decor 3,20 city.tree', 'decor 29,22 city.tree', 'decor 14,22 city.barrel', 'decor 11,3 city.pigeons', 'decor 28,15.5 city.crates',
    ],
    layouts: [
      ['foe 22,3 14,26', 'chest 29,2.5', 'note 2.5,23'],
      ['foe 6,12 28,25', 'foe 3,18 far', 'chest 2.5,2.5', 'secret 29,3 tracks', 'track 21,4 25.5,4', 'note 16,30'],
      ['foe 18,28 13,5', 'foe 29,17 far', 'chest 26,30', 'note 14,3'],
    ],
  }),
];

/** Unique spots by level: tram (5-1), Clock Square (5-2), spiral tower (5-3). */
export const specials = [
  // 5-1: a tram across the whole block. Two meters free on each side of the track, on foot between houses is longer.
  piece('city', {
    id: 'city.tramline', role: 'special', size: [40, 32], exits: 'w1 e4 e1 s1',
    map: [
      '', '', '',
      '..........##########....######',
      '..........##########....######',
      '', '', '', '', '', '',
      '..........######....##########',
      '..........######....##########',
      '', '', '',
    ],
    grounds: ['rail 3,15.15 34,1.7'],
    spots: [
      'foe 8,4 20,3 32,4 4,22 9,28 20,29 33,28 35,21', 'foe 22,7 far',
      'platform 7,16 tram a w=6 d=2.8', 'path 33,16 a n=1', 'prop 5,19.6 35,12.4 city.tram-light r=0.5',
      'prop 15,10.4@90 27,10.4@90 13,21.6@270 25,21.6@270 city.window r=0.5',
      'decor 9,12@90 city.stop', 'decor 31,20@270 city.stop', 'decor 22,5@90 city.laundry', 'decor 18,27@90 city.laundry.1', 'decor 37,6.5 3,26 city.tree', 'decor 32,8.5 city.sign.boot', 'decor 8,23.5 city.barrel', 'decor 21,11.5 city.pigeons',
    ],
    layouts: [
      ['foe 24,29 6,9', 'chest 37,9', 'note 26,30.5', 'note 14,1.5'],
      ['foe 5,9 28,28', 'foe 26,3 far', 'chest 25,30.5', 'secret 37,8.5 sound', 'note 20,2'],
      ['foe 27,4 13,27', 'foe 34,24 far', 'chest 32,30', 'note 14,2'],
    ],
  }),
  // 5-2: a clock across the whole square. The hand's circle is empty, only neighboring quarters save you. A tower over the square.
  piece('city', {
    id: 'city.clock-square', role: 'special', size: [40, 32], exits: 'w2 e3 n4 s2',
    map: [
      '########...............',
      '########...............',
      '######',
      '', '', '', '', '', '', '', '', '', '',
      '..................................######',
      '................................########',
      '................................########',
    ],
    spots: [
      'foe 14,10 26,10 14,22 26,22 20,5 5,20 35,11 21,28', 'foe 36,20 far',
      'prop 20,16 city.hand r=0.6', 'decor 20,16 city.plaza', 'block 19,2.2@90 city.clocktower w=4 d=4',
      'prop 5,6.4@90 36,25.6@270 19,4.6@90 city.window r=0.5',
      'decor 30,7@225 9,25@45 city.bench', 'decor 32,3 6,28 city.tub', 'decor 36,5 3,26 city.tree', 'decor 29,27 11,6 city.pigeons',
    ],
    layouts: [
      ['foe 32,17 9,13', 'chest 37,2.5', 'note 3,29.5'],
      ['foe 8,18 31,10', 'foe 11,3 far', 'chest 4,29', 'secret 37.5,2.5 tracks', 'track 29,8 34,5.5', 'note 22,30'],
      ['foe 25,27 32,14', 'foe 4,23 far', 'chest 37,8', 'note 13,2'],
    ],
  }),
  // 5-3: the tower in plan: stairs in the middle, around them floors of former worlds, a frame on each. You go in a circle.
  // The gate closes the circle once all frames are out. Ignat waits on the stairs.
  piece('city', {
    id: 'city.tower', role: 'special', size: [40, 32], exits: 'w2 e3 n4 s2',
    map: Array<string>(16).fill(''),
    walls: ['1,16 2,16 2', '8,16 17.8,16 2', '22.2,16 33,16 2', '20,7 20,13.8 2', '20,18.2 20,25 2'],
    spots: [
      'foe 6,6 14,5 26,5 35,12 34,25 26,27 14,26 6,22', 'foe 36,5 far',
      'block 20,16 city.stairs w=4.6 d=4.6', 'prop 20,16 city.ignat r=0.4',
      'prop 11,13.8@270 city.portal.forest r=1.2', 'prop 29,13.8@270 city.portal.swamp r=1.2', 'prop 29,18.2@90 city.portal.mines r=1.2', 'prop 11,18.2@90 city.portal.pass r=1.2',
      'block 5,16@90 w=4 d=0.8 city.tower-gate', 'prop 18.6,10@180 21.4,22@0 city.window r=0.5',
      'decor 3,3 forest.shrooms', 'decor 37,3 swamp.cattails', 'decor 37,29 mines.gems', 'decor 3,29 pass.ice-lamp',
    ],
    layouts: [
      ['foe 10,8 30,23', 'chest 37.5,9', 'note 3,20'],
      ['foe 30,9 9,25', 'foe 3,26 far', 'chest 25,29.5', 'secret 3,19.5 sound', 'note 24,2'],
      ['foe 16,8 24,24', 'foe 37,22 far', 'chest 3,8', 'note 3,19.5'],
    ],
  }),
];

/** Guardian's yard and lantern hall. */
export const arenas = [
  // Blind yard: houses on all sides, all windows dark. Cover changes.
  piece('city', {
    id: 'city.court', role: 'arena', size: [32, 32], exits: 'w2 s3',
    map: [
      '################################',
      '######....................######',
      '####........................####',
      '####........................####',
      '............................####',
      '............................####',
      '............................####',
      '............................####',
      '####........................####',
      '####........................####',
      '####........................####',
      '####........................####',
      '####........................####',
      '######....................######',
      '########................########',
      '################........########',
    ],
    spots: [
      'boss 17,16', 'beacon 24,8', 'decor 17,16 city.mosaic',
      'prop 11,2.4@90 21,2.4@90 27.6,17@180 4.4,22@0 city.window r=0.5',
      'decor 7,5.5 city.pump', 'decor 26,25 city.tub', 'decor 8,24.5@45 city.bench',
    ],
    layouts: [
      ['block 10,10 22,22 city.pillar w=1.8 d=1.8'],
      ['block 10,22 23,13 city.pillar w=1.8 d=1.8'],
      ['block 11,9 11,22 city.pillar w=1.8 d=1.8'],
    ],
  }),
  hall,
];
