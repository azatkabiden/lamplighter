import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Draft } from './format.ts';
import { piece } from './format.ts';
import { sample, sampleOf } from './sample/index.ts';
import { validatePiece, validateWorld } from './validate.ts';

/** A valid passage that is spoiled one thing at a time. */
const base: Draft = {
  id: 'forest.probe', role: 'passage', size: [24, 24], exits: 'w2 e2', map: Array<string>(12).fill(''),
  spots: ['start 8,12', 'rest 16,16'], layouts: [['chest 12,5']],
};
const errors = (o: Partial<Draft>): string => validatePiece(piece('forest', { ...base, ...o })).join('\n');

test('trial pieces are valid, the world set is complete', () => {
  // The test set has three passages, not five: enough for generator and tests.
  assert.deepEqual(validateWorld('forest', sample), ['forest: pieces passage 3, but 5 needed']);
  assert.equal(errors({}), '');
});

test('a typo in the drawing names the row and character', () => {
  const draw = (map: string[], o: Partial<Draft> = {}) => () => piece('forest', { ...base, map, ...o });
  assert.throws(draw(['']), /probe: the drawing has 1 rows, but depth 24 m needs 12/);
  assert.throws(draw(['', '..x', ...Array<string>(10).fill('')]), /row 2: unknown character “x”/);
  assert.throws(draw(['.'.repeat(25), ...Array<string>(11).fill('')]), /row 1 is 25 long/);
  assert.throws(draw(base.map, { exits: 'q1' }), /exit “q1”/);
  assert.throws(draw(base.map, { walls: ['5,5 6;6 1'] }), /point “6;6”/);
  assert.throws(draw(base.map, { layouts: [['chest']] }), /“chest”: at least one x,z point/);
});

test('a piece error says where and what to fix', () => {
  const cases: [Partial<Draft>, RegExp][] = [
    [{ exits: 'w2' }, /exits 1, but role passage needs from 2/],
    [{ exits: 'w2 e5' }, /exit 2 .* not in the middle of an 8 m cell/],
    [{ exits: 'w2 e2:9' }, /is 9 wide, but 4 to 7 m/],
    [{ walls: ['-2,5 4,5 1'] }, /sticks out past the piece edge/],
    [{ walls: ['12,0 12,24 1'] }, /no 3 m wide road from exit 1 to exit 2/],
    [{ walls: ['22,9 22,15 1.5'] }, /exit 2 \(e\) is blocked/],
    [{ walls: ['12,1 12,8.5 1', '12,11.5 12,17 1'] }, /slit at .*Widen it to 3 m or close it/],
    // A 2.8 m niche, chest in the middle: 0.9 m slits at the sides.
    [{ walls: ['8.1,1 8.1,8 1', '11.9,1 11.9,8 1', '8.1,1 11.9,1 1'], layouts: [['chest 10,5']] }, /pocket at .* behind chest 10,5: the hero can squeeze in, but foes can't reach/],
    [{ layouts: [['chest 12,5', 'casket 5,5']] }, /unknown spot kind “casket”/],
    [{ layouts: [['chest 30,5']] }, /chest 30,5 is outside the piece/],
    [{ spots: ['start 8,12'] }, /needs one rest spot/],
    [{ layouts: [['secret 12,5']] }, /a kind tag is required/],
    [{ layouts: [['secret 12,5 lever']] }, /no spot lever/],
    [{ layouts: [['secret 12,5 bush', 'door 12,8 bush']] }, /reachable without the door/],
    [{ layouts: [['lever 12,5']] }, /lever 12,5: needs secret “lever”/],
    [{ layouts: [['door 12,5 w=4 bush']] }, /door only comes together with secret/],
    [{ layouts: [['secret 12,5 sound', 'track 12,8']] }, /track 12,8: needs secret “tracks”/],
    [{ id: 'probe' }, /id starts with the world name: forest/],
    [{ grounds: ['bog 4,4 3,3'] }, /unknown ground “bog”/],
    [{ layouts: [['platform 5,5 raft a w=4 d=4']] }, /platform 5,5: not a single path stop with tag “a”/],
    [{ layouts: [['platform 5,5 raft a', 'path 9,5 b n=1']] }, /platform 5,5: not .*“a”[^]*path 9,5: no platform with tag “b”/],
    [{ layouts: [['rescue 12,5']] }, /rescue 12,5: only happens in role special/],
    [{ layouts: [['boss 12,5']] }, /boss 12,5: only happens in role arena/],
    [{ role: 'fork', exits: 'w2 e2 n2' }, /start 8,12: only happens in role passage/],
    [{ layouts: [['foe 12,5 fast']] }, /foe 12,5: unknown tag “fast”, there is only far/],
    [{ layouts: [['prop 12,5 r=1']] }, /prop 12,5: the first tag must be a kind/],
    [{ layouts: [['lamp 5,5']], walls: ['3,5 8,5 2'] }, /lamp 5,5 stands in a wall/],
    [{ layouts: [['block 12,5 house w=0']] }, /block 12,5: w must be greater than zero/],
    [{ layouts: [['block 12,12 house w=24 d=3']] }, /no 3 m wide road from exit 1 to exit 2/],
    [{ layouts: [['block 6,5 house w=5 d=4', 'foe 6,5']] }, /foe 6,5: the foe is cramped/],
    [{ layouts: [['block 1,5@90 house w=8 d=2']] }, /block 1,5 sticks out past the piece edge/],
    [{ role: 'fight', layouts: [[], [], []] }, /foe spots 0, at least 8 needed/],
    [{ role: 'fight' }, /layouts 1, but a combat piece has 3/],
  ];
  for (const [o, want] of cases) assert.match(errors(o), want);
});

test('long dead end without a reward is found, with a reward forgiven', () => {
  const o: Partial<Draft> = { size: [40, 32], exits: 'w1 s1', map: Array<string>(16).fill(''), walls: ['10,0 10,24 1', '15,8 15,32 1', '15,8 34,8 1'], spots: ['start 4,8', 'rest 4,16'] };
  assert.match(errors({ ...o, layouts: [[]] }), /dead end at .* without a reward: put a chest, note or secret nearby/);
  const [, x, z] = /dead end at ([\d.]+),([\d.]+)/.exec(errors({ ...o, layouts: [[]] }))!;
  assert.doesNotMatch(errors({ ...o, layouts: [[`note ${x},${z}`]] }), /dead end/);
});

test('not enough pieces in the world set', () => {
  const text = validateWorld('swamp', [...sampleOf('swamp').slice(1, 9), ...sample.slice(9)]).join('\n');
  assert.match(text, /swamp: pieces fight 8, but 9 needed/);
  assert.match(text, /world forest, but it lies in swamp/);
});
