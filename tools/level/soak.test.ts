import assert from 'node:assert/strict';
import { test } from 'node:test';
import { floorWorld } from '../../src/sim/level/build.ts';
import { specOf } from './bank.ts';

const list = (world: string): string[] => Array.from({ length: 300 }, (_, i) => specOf(i, world).level);
const floors = (levels: string[]): number[] => levels.filter((l) => l.startsWith('floor-')).map((l) => Number(l.slice(6)));

test('a one-world run takes only its levels and floors', () => {
  const levels = list('swamp');
  assert.deepEqual([...new Set(levels.filter((l) => !l.startsWith('floor-')))].sort(), ['2-1', '2-2', '2-3']);
  // All floors of this world, normal and boss.
  const own = Array.from({ length: 60 }, (_, i) => i + 1).filter((f) => floorWorld(f).world === 'swamp');
  assert.deepEqual([...new Set(floors(levels))].sort((a, b) => a - b), own);
});

test('a sample pieces run covers all levels and all floors', () => {
  const levels = list('sample');
  assert.equal(new Set(levels.filter((l) => !l.startsWith('floor-'))).size, 15);
  assert.equal(new Set(floors(levels)).size, 60);
});

test('unknown world is an error', () => assert.throws(() => specOf(0, 'bog'), /No world “bog”/));
