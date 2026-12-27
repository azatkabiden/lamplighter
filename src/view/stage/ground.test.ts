import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { GameMap } from '../../core/types.ts';
import { makeShores } from '../world/shores.ts';
import { makeLand } from './ground.ts';
import { makePlan } from './plan.ts';

/** Chasm 10 × 12 m with a 4 m wide bridge across. */
function chasm(deck: boolean) {
  const rect = (kind: string, hw: number, hd: number) => ({ kind, x: 0, z: 0, hw, hd, face: 0, level: 0 });
  const map = { bounds: { x0: -20, z0: -20, x1: 20, z1: 20 }, pieces: [], walls: [], spots: [], grounds: [rect('pit', 5, 6), ...(deck ? [rect('floor', 5, 2)] : [])] } as unknown as GameMap;
  return makeLand(makePlan(map), makeShores(map), map.grounds);
}

test('a bridge over a chasm is level with the edges, the ground under it goes down', () => {
  const land = chasm(true), low = Math.min(...land.tiles.flatMap((t) => [...t.group.position].filter((_, i) => i % 4 === 1)));
  for (let x = -5; x <= 5; x += 0.25) for (const z of [-1.9, -1, 0, 1, 1.9]) {
    assert.ok(land.height(x, z) > -0.3, `plank at (${x}, ${z}) at height ${land.height(x, z)}`);
    assert.ok(land.walk(x, z) > -0.3, `feet at (${x}, ${z}) at height ${land.walk(x, z)}`);
  }
  assert.ok(land.height(0, 4) < -5 && land.walk(0, 4) < -5, 'a chasm next to the bridge');
  assert.equal(low, Math.min(...chasm(false).tiles.flatMap((t) => [...t.group.position].filter((_, i) => i % 4 === 1))));
  assert.ok(chasm(false).height(0, 0) < -5, 'without the bridge a chasm in the middle too');
});

test('at the tower the ground past the edge drops along the map, the piece floor stays flat', () => {
  const map = { bounds: { x0: -8, z0: -40, x1: 8, z1: 40 }, pieces: [-32, 0, 32].map((z) => ({ x: 0, z, w: 16, d: z ? 16 : 48, quarter: 0 })), walls: [], spots: [], grounds: [{ kind: 'road', x: 0, z: 0, hw: 8, hd: 40, face: 0, level: 0 }] } as unknown as GameMap;
  const plan = makePlan(map, 46), land = makeLand(plan, makeShores(map), map.grounds, { fall: (way) => 4 + 10 * way });
  const from = land.height(-30, -32), to = land.height(-30, 32);
  assert.ok(from < -3, `already high above the city at the start: ${from}`);
  assert.ok(to < from - 3, `the city is lower by the end: ${from} and ${to}`);
  for (let z = -36; z <= 36; z += 4) assert.ok(Math.abs(land.height(0, z)) < 0.4, `floor at (0, ${z}) at height ${land.height(0, z)}`);
});

test('ragged edge: chasm in strips without seams, ground outside in place, snow inside no farther than promised, edge not straight', () => {
  const g = { kind: 'pit' as const, x: 0, z: 0, hw: 6, hd: 4, face: 0, level: 0 }, map = { bounds: { x0: -20, z0: -20, x1: 20, z1: 20 }, walls: [], grounds: [{ ...g, x: -3, hw: 3 }, { ...g, x: 3, z: -2, hw: 3, hd: 2 }, { ...g, x: 3, z: 2, hw: 3, hd: 2 }], spots: [], pieces: [{ x: 0, z: 0, w: 40, d: 40, quarter: 0 }] } as unknown as Parameters<typeof makePlan>[0], rag = 0.55;
  const land = makeLand(makePlan(map), makeShores(map), map.grounds, { ragged: rag }), edge: number[] = [];
  for (let x = -12; x <= 12; x += 0.5) for (let z = -10; z <= 10; z += 0.5) {
    const inside = Math.min(6 - Math.abs(x), 4 - Math.abs(z)), y = land.height(x, z);
    if (inside <= 0 && inside > -4) assert.ok(y > -0.15 && y < 0.35, `outside ${x},${z}: ${y}`);
    // at a rounded corner there's a bit more snow
    if (inside >= rag + 1) assert.ok(y < -1, `inside ${x},${z}: ${y}`);
  }
  for (let x = -4; x <= 4; x += 0.25) { let z = 4.5; while (land.height(x, z) > -0.5) z -= 0.05; edge.push(z); }
  assert.ok(Math.max(...edge) - Math.min(...edge) > 0.15 && Math.min(...edge) > 4 - rag - 0.7, `${Math.min(...edge)}…${Math.max(...edge)}`);
});

test('round hall on the tower: ground drops along an arc, entry and neighbor piece intact', () => {
  const rect = (kind: string, x: number, z: number, hw: number, hd: number) => ({ kind, x, z, hw, hd, face: 0, level: 0 });
  const map = { bounds: { x0: -52, z0: -16, x1: 20, z1: 16 }, pieces: [{ x: -36, z: 0, w: 32, d: 32, quarter: 0 }, { x: 0, z: 0, w: 40, d: 32, quarter: 0 }], walls: [], spots: [{ kind: 'exit', x: -20, z: 0, tags: ['room=1', 'in'] }, { kind: 'beacon', x: 6, z: 0, tags: ['room=1'] }], grounds: [rect('road', -30, 0, 16, 2), rect('pit', -18, -12, 2, 4), rect('pit', 18, 0, 2, 16)] } as unknown as GameMap;
  const plan = makePlan(map, 46), land = makeLand(plan, makeShores(map), map.grounds, { bumps: 0.01, round: 15.6, fall: () => 20 }, { x: 0, z: 0 });
  for (let i = 0; i < 32; i++) { const a = (i / 32) * Math.PI * 2, x = Math.sin(a), z = Math.cos(a); assert.ok(land.height(x * 15, z * 15) > -0.3, `floor at the edge, angle ${i}`); }
  for (let x = -10; x <= 10; x += 2) { const z = Math.sqrt(17 ** 2 - x * x); assert.ok(land.height(x, z) < -10, `past the arc at (${x}, ${z.toFixed(1)}) ground at ${land.height(x, z)}`); }
  for (let x = -40; x <= -15; x += 1) assert.ok(land.height(x, 0) > -0.3, `entry at (${x}, 0)`);
  for (const z of [-14, -10, 8, 14]) assert.ok(land.height(-24, z) > -0.3, `neighbor piece at (-24, ${z})`);
});
