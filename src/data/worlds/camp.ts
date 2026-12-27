import { piece } from './format.ts';

/** Camp glade 40 × 30. Mark stage: from which stage the spot exists, till: until which. While there is no forge and wagon, their owners sit by the fire. */
export const camp = piece('forest', {
  id: 'camp', role: 'special', size: [40, 30], exits: '',
  map: [
    '####..............................######',
    '##....................................##',
    '#......................................#',
    '........................................',
    '........................................',
    '........................................',
    '........................................',
    '........................................',
    '........................................',
    '........................................',
    '........................................',
    '........................................',
    '#......................................#',
    '##....................................##',
    '####................................####',
  ],
  grounds: ['shallow 9.5,-2 3,20 face=12', 'shallow 6,16 3,16 face=18'],
  spots: [
    'start 20,20@-90', 'prop 20,16 camp.fire solid r=0.8 light=10', 'decor 17,17.5 logs', 'decor 23,17.5 logs',
    'block 14.5,21.5@90 camp.tent w=4 d=3', 'prop 17.5,22 camp.chest solid r=0.6', 'prop 24.5,12 camp.board solid r=0.6', 'block 24.5,10.6@90 camp.shelter w=4 d=1',
    'block 31,8@90 camp.forge w=6 d=4 stage=1', 'npc 21.4,14.4 zahar till=0', 'npc 30,11.5 zahar stage=1', 'prop 33,11.5 camp.anvil solid r=0.5 stage=1',
    'block 33.5,18@0 camp.wagon w=5 d=3 stage=1', 'npc 23,17.3 galka till=0', 'npc 31,18 galka stage=1',
    'prop 25,24.5 camp.dummy solid r=0.5 stage=1', 'npc 22.5,18.5 cat stage=1 cinder',
    'block 5,7@0 camp.greenhouse w=6 d=4 stage=2', 'npc 8,8 mint', 'npc 16.9,7.2 cat stage=2 foam', 'decor 11,10.5 bridge stage=2',
    'block 19.5,3.5@90 camp.workshop w=6 d=4 stage=3', 'npc 19.5,7 spark',
    'block 36,3.5@90 camp.tower w=3 d=3 stage=4', 'npc 35.2,6.6 tikhon', 'prop 36.5,7 camp.trials solid r=0.6 stage=4', 'block 36,25@90 camp.hill w=5 d=4 stage=4', 'npc 32.5,24 cat stage=4 snowdrift', 'block 13.4,16.2 camp.cabin w=2.6 d=1.8 stage=4',
    'prop 3.3,22.4 camp.abyss r=2 stage=5', 'npc 5.8,19.4 ignat stage=5', 'npc 16.4,13.8 cat stage=5 candle',
    'decor 20,16 square stage=5', 'decor 20,16 evening.0', 'decor 20,16 evening.1 stage=1', 'decor 20,16 evening.2 stage=2', 'decor 20,16 evening.3 stage=3', 'decor 20,16 evening.4 stage=4', 'decor 20,16 evening.5 stage=5', 'decor 27,7 lights stage=1', 'decor 14,9 crystals stage=3', 'decor 17,11 paths stage=3',
    'decor 26,3 place=flags', 'decor 3.5,16 place=swing', 'decor 22,22 place=bench', 'decor 15,26 place=pond', 'decor 28,14 place=flowerbed', 'decor 12,3 place=kite',
    'decor 13,12 place=birdhouse', 'decor 29,27 place=snowman', 'decor 37,14 place=scarecrow', 'decor 20,26 place=fountain', 'decor 20,10 place=garland', 'decor 9,26 place=statue',
    // until bought the spot is marked with pegs
    'decor 15,26 lot free=pond', 'decor 20,26 lot free=fountain',
  ].map((l) => l.replace('place=', 'decor.')),
  layouts: [[]],
});
