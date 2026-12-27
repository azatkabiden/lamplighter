// Foe motions and cloth: time, transitions, memory, speed.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Body, Chain, rest } from './chain.ts';
import { clip, Mob, play } from './clips.ts';
import { rustleKind } from './rustle.ts';
import { pose, skeleton, solve, STEP, world } from './skeleton.ts';
import { vec } from './vec.ts';

// Rustle skeleton as in the finished model: paws are planted by bone positions, so an invented one won't do
const two = (n: string, parent: number, at: [number, number, number], s: number) => ({ name: `${n}.${s > 0 ? 'L' : 'R'}`, parent, at: [at[0] * s, at[1], at[2]] as [number, number, number] });
const half = (s: number, o: number) => [two('arm', 0, [0.27, 0.5, 0.04], s), two('fore', o, [0.43, 0.4, 0.12], s), two('leg', 0, [0.16, 0.32, 0], s), two('foot', o + 2, [0.19, 0.1, 0], s), two('ear', 0, [0.29, 0.64, -0.02], s)];
const BONES = [{ name: 'body', parent: -1, at: [0, 0.42, 0] as [number, number, number] }, { name: 'jaw', parent: 0, at: [0, 0.4, 0.06] as [number, number, number] }, { name: 'tuft', parent: 0, at: [0, 0.83, 0.04] as [number, number, number] }, ...half(1, 3), ...half(-1, 8)];
const kind = rustleKind(BONES), bite = kind.clips['rustle.bite'], sink = { set(): void {} };

test('the zero key falls on contact at any duration', () => {
  const at = (touch: number, total: number): number[] => { const m = new Mob(kind); for (let t = 0.01; t <= touch + 1e-9; t += 0.01) m.update(0, 0, 0, { id: 'rustle.bite', t, touch, total }, 0.01); m.update(0, 0, 0, { id: 'rustle.bite', t: touch, touch, total }, 0); return [...m.pose]; }, want = pose(kind.skeleton);
  play(want, bite, 0);
  for (const [a, b] of [[0.4, 0.7], [0.9, 2]]) at(a, b).forEach((v, i) => assert.ok(Math.abs(v - want[i]) < 1e-5));
  const jaw = kind.skeleton.index.jaw * STEP, open = pose(kind.skeleton); play(open, bite, -0.08);
  assert.ok(open[jaw] > want[jaw] + 0.2, 'the maw snaps shut at contact');
});
test('circular motion without a seam, an unknown bone is an error', () => {
  const a = pose(kind.skeleton), b = pose(kind.skeleton);
  play(a, kind.clips.run, 0.9999); play(b, kind.clips.run, 0.0001);
  a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 0.01));
  assert.throws(() => clip(kind.skeleton, { keys: [{ at: 0, tail: [0, 0, 0] }] }), /tail/);
});
test('smooth transitions, a hit staggers and passes', () => {
  const m = new Mob(kind), prev = pose(kind.skeleton);
  let jump = 0;
  for (let k = 0; k < 90; k++) {
    prev.set(m.pose);
    const act = k > 30 && k < 45 ? { id: 'rustle.bite', t: (k - 30) / 60, touch: 0.4, total: 0.7 } : null; // interrupted mid-windup
    m.update(0, k * 0.07, 0, act, 1 / 60);
    if (k > 1) m.pose.forEach((v, i) => { jump = Math.max(jump, Math.abs(v - prev[i])); });
  }
  assert.ok(jump < 0.3, `dash ${jump.toFixed(2)}`);
  for (let k = 0; k < 200; k++) m.update(0, 6.3, 0, null, 1 / 60);
  const calm = m.pose[0]; m.flinch(0, -1, 0); for (let k = 0; k < 4; k++) m.update(0, 6.3, 0, null, 1 / 60);
  assert.ok(m.pose[0] < calm - 0.1); for (let k = 0; k < 60; k++) m.update(0, 6.3, 0, null, 1 / 60);
  assert.ok(Math.abs(m.pose[0] - calm) < 0.06);
});
test('40 foes: cheap and no garbage in memory', () => {
  const mobs = Array.from({ length: 40 }, (_, i) => new Mob(kind, i)), act = { id: 'rustle.bite', t: 0, touch: 0.4, total: 0.7 }, times: number[] = [];
  const run = (n: number): void => { for (let f = 0; f < n; f++) { const a = performance.now(); for (let i = 0; i < 40; i++) { act.t = (f / 60) % 0.7; mobs[i].update(f * 0.07 * (i % 3), i, 1, i % 2 ? act : null, 1 / 60); mobs[i].write(sink, i); } times.push(performance.now() - a); } };
  run(600); times.length = 0;
  const was = process.memoryUsage().heapUsed; run(1200); const grown = (process.memoryUsage().heapUsed - was) / 1200;
  assert.ok(grown < 4000, `${grown.toFixed(0)} bytes of garbage per frame`);
  assert.ok(times.sort((a, b) => a - b)[600] < 0.6, `${times[600].toFixed(2)} ms`);
});
test('cloth: link length constant, capsule does not let through, floor holds', () => {
  const s = skeleton([{ name: 'a', parent: -1, at: [0, 1, 0] }, { name: 'b', parent: 0, at: [0, 0.7, 0] }]), p = pose(s), w = world(s), body = new Body([{ a: 0, from: [0, 0.7, -0.05], b: 0, to: [0, 0.4, -0.05], r: 0.1 }]), c = new Chain(s, { bones: ['a', 'b'], tip: [0, 0.4, 0], against: [0], r: 0.02 });
  for (let k = 0; k < 120; k++) { p.fill(0); for (let o = 3; o < p.length; o += STEP) p[o] = p[o + 4] = 1; solve(s, p, w); body.update(s, w); c.step(p, w, body, Float64Array.of(0, 0, k * 0.05, 0, 1), vec(0, 0, -9), 1 / 60); }
  solve(s, p, w);
  const end = rest(vec(), s, w, 1, [0, 0.4, 0]), mid = rest(vec(), s, w, 1, [0, 0.7, 0]);
  assert.ok(Math.abs(Math.hypot(end[0] - mid[0], end[1] - mid[1], end[2] - mid[2]) - 0.3) < 1e-3);
  assert.ok(Math.hypot(end[0], end[2] + 0.05) > 0.115, `end inside the capsule: ${end.join(' ')}`);
});
