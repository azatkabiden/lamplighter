import { piece } from '../format.ts';
import { roof, under } from './roofs.ts';

/** City passages: terminus, backyard, dovecote, gate, watchtower. Each has one big thing, light in two or three places, an empty middle. */
export const passages = [
  // Terminus: the last tram still stands by the awning with lamps lit. The rest is in shadow.
  piece('city', {
    id: 'city.terminus', role: 'passage', size: [32, 24], exits: 'w2 e1 s3',
    map: ['', '', '', '', '', '', '', '', '##....##', '##....##', '##....###', '##....###'],
    grounds: ['rail 10,11.15 15,1.7'],
    spots: [
      'start 6,8', 'rest 22,16.5',
      'block 17,12@90 city.tram-end w=6.4 d=2.8', 'decor 17,8.4@90 city.stop', 'decor 13.4,8 city.sign.key', 'decor 25.6,18.6@200 city.bench', 'prop 25,0.6@90 city.window r=0.5',
    ],
    layouts: [
      ['chest 29,20', 'note 4,22'],
      ['note 4,22', 'secret 29,21 tracks', 'track 23,15 27,18'],
      ['chest 12,21', 'secret 4,22 bush', 'door 4,18@90 w=4 bush'],
    ],
  }),
  // Backyard: one window still waits. The house is lit, a table and laundry before it; opposite a dark shed with a pump.
  piece('city', {
    id: 'city.backyard', role: 'passage', size: [24, 32], exits: 'w3 e2 n2',
    map: ['##.................#####', '##.................#####', '##', '', '', '', '', '', '', '', '', '', '##....##..........######', '......##..........######', '......##..........######', '......##..........######'],
    spots: [
      'start 5,12', 'rest 12,19.5', 'block 15,11.6@90 city.house.warm w=5 d=4',
      'decor 13.4,15.4@90 city.table', 'decor 18.6,16.2@60 city.laundry', 'decor 11.6,14.6 city.cat.sit',
      'decor 21.6,21.6 city.barrel', 'decor 19.6,22.8@250 city.pump', 'prop 2.4,4@0 21,23.6@270 city.window r=0.5',
    ],
    layouts: [
      ['chest 3,29', 'note 21,17'],
      ['chest 15,30', 'secret 3,29 lamp', 'door 4,25@90 w=4 lamp', 'deadlamp 10,27'],
      ['note 3,29', 'chest 15,30'],
    ],
  }),
  // Dovecote: a house on stilts mid roof, pigeons wait for the owner. A curb holds the edge, someone's yard below.
  piece('city', {
    id: 'city.dovecote', role: 'passage', size: [32, 32], exits: 'w2 e3 n3 s2',
    map: [
      '........................##....##',
      '........................##....##',
      '........................##....##',
      '',
      '', '', '', '', '', '', '', '',
      '................oooooooooooooooo',
      '................oooooooooooooooo',
      '................oooooooooooooooo',
      '................oooooooooooooooo',
    ],
    walls: ['low 16.4,23.6 31,23.6 0.6', 'low 15.6,24.5 15.6,31 0.6'],
    spots: [
      roof(1, 0, 0, 32, 12), roof(0, 0, 12, 32, 24), roof(0, 0, 24, 16, 32), ...under('20,28', '28,28@90'), 'start 6,7', 'rest 21,18.6',
      'block 15,13@90 city.loft w=3.6 d=3.2', 'decor 12.4,16.6 18,15.6 11.6,10.4 city.pigeons', 'block 27.4,13.6 city.chimney w=1.5 d=1.5', 'decor 18.4,10.4 city.cat.sit', 'decor 5,20.6@90 city.laundry.1', 'prop 26,6.4@90 city.window r=0.5',
    ],
    layouts: [
      ['chest 28,2', 'note 3,29'],
      ['chest 4,28', 'secret 28,2 lever', 'door 28,5@90 w=4 lever', 'lever 13,29', 'note 29,10'],
      ['note 28,2', 'chest 3,3'],
    ],
  }),
  // Gate: two round towers and a raised portcullis across the street. The climb in 5-3 starts from them.
  piece('city', {
    id: 'city.gatehouse', role: 'passage', size: [32, 24], exits: 'w2 e2 n3 s3',
    map: [
      '###########.................####',
      '###########...................##',
      '###########',
      '###',
      '', '', '', '',
      '###.......................######',
      '###########...............######',
      '###########...............######',
      '###########...............######',
    ],
    walls: ['12,1.4 12,6 1.8', '12,18 12,22.6 1.8'],
    spots: [
      'start 5,12', 'rest 23.5,16.5',
      'decor 12,12@0 city.gatehouse', 'block 12,8.25 12,15.75 city.unseen w=2.9 d=2.9',
      'decor 8.6,7.6 8.6,16.4 city.brazier', 'decor 24.4,20@0 city.laundry.1', 'decor 21,3.6@90 city.bench', 'prop 31.4,6.4@180 city.window r=0.5',
    ],
    layouts: [
      ['chest 29.6,8', 'note 2.6,14.2'],
      ['note 29.6,8', 'chest 2.4,14.4'],
      ['chest 29.6,8', 'secret 15.4,21.4 sound', 'note 2.6,14.2'],
    ],
  }),
  // Watchtower: a pillar with stairs around, fire on top. The road goes around it either way.
  piece('city', {
    id: 'city.landing', role: 'passage', size: [32, 32], exits: 'n2 e3 s3 w2',
    map: Array<string>(16).fill(''),
    spots: [
      'start 8,17', 'rest 23,23',
      'block 16,14 city.core w=5.6 d=5.6', 'decor 26.4,25@215 city.bench', 'decor 21.6,8.4 city.pigeons', 'decor 20.4,10@20 city.crates', 'prop 24,0.7@90 1,26@0 city.window r=0.5',
    ],
    layouts: [
      ['chest 29.5,3', 'note 3,29.5'],
      ['chest 3,29.5', 'note 29.5,3'],
      ['note 3,3', 'chest 29.5,29.5', 'secret 3,29 tracks', 'track 11,22 7,26'],
    ],
  }),
];
