import assert from 'node:assert/strict';
import { test } from 'node:test';
import { floorWorld } from '../../src/sim/level/build.ts';
import { specOf } from './bank.ts';

const list = (world: string): string[] => Array.from({ length: 300 }, (_, i) => specOf(i, world).level);
const floors = (levels: string[]): number[] => levels.filter((l) => l.startsWith('floor-')).map((l) => Number(l.slice(6)));

test('прогон одного мира берёт только его уровни и этажи', () => {
  const levels = list('swamp');
  assert.deepEqual([...new Set(levels.filter((l) => !l.startsWith('floor-')))].sort(), ['2-1', '2-2', '2-3']);
  // Все этажи этого мира, и обычные, и с боссом.
  const own = Array.from({ length: 60 }, (_, i) => i + 1).filter((f) => floorWorld(f).world === 'swamp');
  assert.deepEqual([...new Set(floors(levels))].sort((a, b) => a - b), own);
});

test('прогон пробных кусков проходит все уровни и все этажи', () => {
  const levels = list('sample');
  assert.equal(new Set(levels.filter((l) => !l.startsWith('floor-'))).size, 15);
  assert.equal(new Set(floors(levels)).size, 60);
});

test('незнакомый мир это ошибка', () => assert.throws(() => specOf(0, 'bog'), /Мира «bog» нет/));
