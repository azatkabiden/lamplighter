// Weapon swap by shot and hit (docs/GRIP.md): item in the fist the same frame, lantern in place in 0.1 s, projectile goes from launch point, grip valid. All 8×5 pairs both ways.
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { test } from 'node:test';
import { promisify } from 'node:util';
import { HOLDS } from '../../src/view/hero/holds.ts';
import type { Problem, Report } from './check-grip.ts';
import { beyond, text, type Known } from './grip-run.ts';
import { ROOT } from './store.ts';
import { FAR, HOW, NEAR, swap } from './swap.probe.test.ts';

// separate processes: while worlds play here, grip is computed alongside
const grips = Promise.all([0, 1].map(async (k) => JSON.parse((await promisify(execFile)(process.execPath, ['tools/bake/swap-grip.ts', `${k}/2`, 'json'], { cwd: ROOT, maxBuffer: 1 << 28 })).stdout) as Report));
grips.catch(() => {});
const FRAME = 1 / 60 + 1e-6;

test('new item in the fist at the shot or hit start frame, old one gone, lantern with its owner in 0.1 s', () => {
  for (const to of ['ranged', 'melee'] as const) for (const how of HOW) for (const near of NEAR) for (const away of FAR) {
    const { list } = swap(near, away, to, how, 14), name = `${to === 'ranged' ? `${near} → ${away}` : `${away} → ${near}`}, ${how}`, family = to === 'ranged' ? away : near, hook = HOLDS[family].base.hook === 1;
    // disc flew whole: palm empty while it flies
    if (family !== 'disc') { assert.ok(list.every((x) => x.new), `${name}: no item in hand`); assert.ok(list[0].size >= 0.7 && list.find((x) => x.t > 0.05)!.size === 1, `${name}: item grows ${list.map((x) => x.size.toFixed(2))}`); }
    assert.ok(list.every((x) => !x.old), `${name}: old item still visible`);
    if (hook) assert.ok(list.filter((x) => x.t > 0.1).every((x) => x.hook < 0.004), `${name}: lantern not on the hook ${list.map((x) => (x.hook * 1000).toFixed(0))}`);
    // strafing, facing the aim: hips carry the hook behind the back, the hand path is a frame longer
    else assert.ok(list.some((x) => x.t < 0.1 + (how === 'run' ? 3 : 2) * FRAME && x.palm < 0.02), `${name}: lantern not in the palm ${list.map((x) => (x.palm * 1000).toFixed(0))}`);
    // it doesn't jump itself: no more than a quarter meter per frame in body axes. Out of combat the hero runs facing forward, and a shot turns them fully
    const spots = list.map((x) => { const [, , , sin, cos] = x.root, dx = x.lamp[0] - x.root[0], dz = x.lamp[2] - x.root[2]; return [dx * cos - dz * sin, x.lamp[1], dx * sin + dz * cos]; });
    for (let k = 1; k < spots.length; k++) { const d = Math.hypot(...spots[k].map((v, n) => v - spots[k - 1][n])); assert.ok(d < 0.25, `${name}, frame ${k}: lantern jumped ${d.toFixed(2)} m`); }
    if (how === 'idle') assert.ok(list.every((x) => x.tilt < 20), `${name}: lantern tilted ${list.map((x) => x.tilt.toFixed(0))}`);
    if (to === 'ranged' && away !== 'wand') { const shots = list.flatMap((x) => x.shots); assert.ok(shots.length > 0 && shots.every((d) => d < 0.02), `${name}: projectile not from the item, m: ${shots.map((d) => d.toFixed(2))}`); }
  }
});
/** Fast hand move in the first 0.2 s: hook and grip are far and time is 0.1 s. Don't raise. */
const KNOWN: Known = [
  [/./, /^left arm: jerk, hand/, 24, 0.193], [/→ scythe, sidestep run/, /^lantern on the hook is askew: on average/, 2, 12.3],
  [/after a roll/, /^chain through fore\.R/, 2, 0.019], [/→ gloves, sidestep run/, /^left palm is not on own weapon/, 2, 0.005], [/→ spear, sidestep run/, /^head: jerk/, 1, 0.085], [/→ disc, and a roll right away/, /^weapon through arm\.R/, 1, 0.026],
];
test('grip on swap: joint limits, fingers, palm on handle, items clear of body', async () => {
  const all = await grips, problems: Problem[] = all.flatMap((r) => r.problems);
  assert.ok(all.reduce((a, r) => a + r.frames, 0) > 35000); assert.equal(text(beyond(problems, KNOWN)), '');
});
