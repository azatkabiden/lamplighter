import { piece } from '../format.ts';

/*
 * Проходы: вход и привалы. Любой из трёх может открыть 1-1, поэтому в каждом урок по пути:
 * костёр с чужим фонарём (start), место одного Шороха (lesson.foe), мостик на двоих (lesson.pair),
 * мишень на островке за ручьём и кусты с глазами (lesson.eyes). Стоянка отрезана ручьём, выход только через мостик.
 * Метки lesson.* читает лес (T52) в первом куске уровня 1-1.
 */
export const passages = [
  // Старое кострище на берегу: мостик на восток, мишень на островке в заводи.
  piece('forest', {
    id: 'forest.oldfire', role: 'passage', size: [32, 24], exits: 'n3 e2 s3',
    map: [
      '####.......~~~............######',
      '##.........~~~..............####',
      '...........~~~',
      '...........~~~',
      '...........~~~',
      '',
      '',
      '...........~~~',
      '........~~~~~~~~..............##',
      '###.....~~~..~~~............####',
      '######..~~~..~~~........########',
      '#########~~~~~~~........########',
    ],
    walls: ['23,9 24,10 2.4', '2.5,13 2.5,13 2'],
    spots: [
      'start 5,9', 'rest 22,16', 'decor 6,6 forest.deadfire', 'decor 7,7.5 forest.oldlantern', 'decor 3,5 forest.bedroll',
      'decor 9,12 lesson.foe', 'decor 12.5,12@0 forest.bridge', 'decor 12.5,12 lesson.pair',
      'prop 12,20 target solid r=0.5', 'zone 20,8 bush r=2 cover', 'decor 20,8 lesson.eyes',
      'decor 24.5,17 forest.stump', 'decor 17,3 29,12 forest.ferns',
    ],
    layouts: [
      ['chest 3,18.5', 'note 28,4', 'note 4,3'],
      ['chest 26,19', 'note 4,17', 'secret 28,4 sound', 'note 4,3'],
      ['chest 4,4', 'note 18,20', 'secret 3,17.5 tracks', 'track 6,13 5,16'],
    ],
  }),
  // Мельничный брод: стоянка на севере, мостик вниз, мишень на камне посреди разлива.
  piece('forest', {
    id: 'forest.ferry', role: 'passage', size: [24, 32], exits: 'w3 e3 s2',
    map: [
      '####................####',
      '##....................##',
      '',
      '',
      '',
      '...............~~~~~~~~~',
      '~~~~~~~~~~....~~~~...~~~',
      '~~~~~~~~~~....~~~~~~~~~~',
      '',
      '',
      '',
      '',
      '',
      '#......................#',
      '###..................###',
      '#####..............#####',
    ],
    walls: ['7,25 8,25 2.4', '16,4.5 17,5.5 2'],
    spots: [
      'start 6,6', 'rest 16,24', 'decor 4,4 forest.deadfire', 'decor 5.5,5 forest.oldlantern', 'decor 8,3 forest.bedroll',
      'decor 11,9 lesson.foe', 'decor 12,14@90 forest.bridge', 'decor 12,14 lesson.pair',
      'prop 19.5,13 target solid r=0.5', 'zone 5,21 bush r=2 cover', 'decor 5,21 lesson.eyes',
      'decor 20,3 forest.millstone', 'decor 2,18 21,28 forest.flowers',
    ],
    layouts: [
      ['chest 21,3', 'note 3,9'],
      ['chest 3,27', 'note 21,8', 'secret 2,3 tracks', 'track 12,6 8,5'],
      ['chest 19,27', 'note 3,3', 'secret 21,3 sound'],
    ],
  }),
  // Вырубка в излучине: ручей огибает стоянку углом, мишень в самом повороте.
  piece('forest', {
    id: 'forest.clearing', role: 'passage', size: [32, 32], exits: 'n3 e2 s2 w4',
    map: [
      '###.........~~~.........########',
      '#...........~~~...........######',
      '............~~~..............###',
      '',
      '',
      '............~~~',
      '............~~~',
      '............~~~',
      '............~~~',
      '...........~~~~~~~',
      '~~~~~~~~~~~~...~~~',
      '~~~~~~~~~~~~~~~~~~',
      '',
      '..............................##',
      '............................####',
      '.........................#######',
    ],
    walls: ['22,14 23,15 3'],
    spots: [
      'start 4.5,4', 'rest 25,24', 'decor 6,5 forest.deadfire', 'decor 7,6.5 forest.oldlantern', 'decor 3,8 forest.bedroll',
      'decor 8,9 lesson.foe', 'decor 13.5,8@0 forest.bridge', 'decor 13.5,8 lesson.pair',
      'prop 13.5,21 target solid r=0.5', 'zone 21,7 bush r=2.5 cover', 'decor 21,7 lesson.eyes',
      'decor 18,27 26,19 forest.stump', 'decor 3,16 forest.woodpile',
    ],
    layouts: [
      ['chest 3,17', 'note 27,5', 'note 4,27'],
      ['chest 28,28', 'note 4,13', 'secret 3,17 sound', 'note 4,27'],
      ['chest 8,2', 'note 4,27', 'note 3,18', 'secret 27.5,5 tracks', 'track 19,13 22,9'],
    ],
  }),
];
