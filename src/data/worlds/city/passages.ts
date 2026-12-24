import { piece } from '../format.ts';
import { roof } from './roofs.ts';

/** Проходы города: конечная остановка, задний двор, чердачная тропа. */
export const passages = [
  // Конечная: рельсы делают петлю вокруг вазона, под навесом горит лампа.
  piece('city', {
    id: 'city.terminus', role: 'passage', size: [32, 24], exits: 'w2 e1 s3',
    map: ['', '', '', '', '', '', '', '', '##....##', '##....##', '##....###', '##....###'],
    grounds: ['rail 12,15.15 13,1.7'],
    spots: [
      'start 6,8', 'rest 22,10',
      'decor 15,12.5@90 city.stop', 'decor 19,7 city.sign.key', 'decor 26,11@200 city.bench', 'decor 11,16@180 city.barrel', 'decor 26,16@180 city.crates', 'decor 13,4 city.tree', 'decor 24,20 city.pigeons', 'prop 25,0.6@90 city.window r=0.5',
    ],
    layouts: [
      ['chest 29,20', 'note 4,22'],
      ['note 4,22', 'secret 29,21 tracks', 'track 23,15 27,18'],
      ['chest 12,21', 'secret 4,22 bush', 'door 4,18@90 w=4 bush'],
    ],
  }),
  // Задний двор: домик в углу, садик за стенкой, колонка, бельё и погасший фонарь у чужого сарая.
  piece('city', {
    id: 'city.backyard', role: 'passage', size: [24, 32], exits: 'w3 e2 n2',
    map: ['##.................#####', '##.................#####', '##', '', '', '', '', '', '', '', '', '', '##....##..........######', '......##..........######', '......##..........######', '......##..........######'],
    walls: ['low 10.5,9.5 15.5,9.5 1', 'low 8.5,15.5 8.5,18 1'],
    spots: [
      'start 5,12', 'rest 14,17', 'block 21.4,5.6@90 city.house.1 w=5 d=4',
      'decor 18.8,9.5@90 city.laundry', 'decor 4.5,20@90 city.laundry.1', 'decor 11,23 city.pump', 'decor 20,20@200 city.bench', 'decor 16,4.5 city.tree', 'decor 11,14 city.table', 'decor 16,28 city.crates',
      'decor 12,7.6@90 city.flower-cart', 'decor 14.5,8 7,16.5 city.tub', 'decor 7,5 city.barrel', 'decor 22,16 city.sign.boot', 'decor 13,25.5 city.pigeons', 'decor 10.8,10.8 city.cat.sleep', 'decor 21,23.7 city.cat.sit',
      'prop 2.4,4@0 21,23.6@270 city.window r=0.5',
    ],
    layouts: [
      ['chest 3,29', 'note 21,17'],
      ['chest 15,30', 'secret 3,29 lamp', 'door 4,25@90 w=4 lamp', 'deadlamp 10,27'],
      ['note 3,29', 'chest 15,30'],
    ],
  }),
  // Чердачная тропа: вся на крыше, бортик держит край над провалом двора. Рычаг у трубы открывает кладовку голубятни.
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
      roof(1, 0, 0, 32, 12), roof(0, 0, 12, 32, 24), roof(0, 0, 24, 16, 32), 'start 6,7', 'rest 21,18',
      'block 13,17 city.chimney w=1.5 d=1.5', 'decor 27,14 city.pigeons', 'decor 26,22 14,22 city.pigeons', 'decor 18,21@90 city.laundry', 'decor 29,22.5 city.cat.sleep', 'decor 4,18@90 city.laundry.1', 'decor 14,6@90 city.bench', 'decor 3,11.5 10,24 city.tub', 'decor 11.8,18.6 city.cat.sit', 'decor 19,2 city.crates', 'prop 26,6.4@90 city.window r=0.5',
    ],
    layouts: [
      ['chest 28,2', 'note 3,29'],
      ['chest 4,28', 'secret 28,2 lever', 'door 28,5@90 w=4 lever', 'lever 13,29', 'note 29,10'],
      ['note 28,2', 'chest 3,3'],
    ],
  }),
];
