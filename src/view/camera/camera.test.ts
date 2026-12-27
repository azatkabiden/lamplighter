import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PerspectiveCamera, Vector3 } from 'three';
import { blankActor, blankZone, shape } from '../../core/make.ts';
import type { Zone } from '../../core/types.ts';
import { covers, dangerTargets, DISTANCE, LOOK, makeFader, makeRig, PITCH, SHAKE, sightTargets } from './index.ts';
import type { Blocker } from './index.ts';

const hero = (x: number, z: number) => ({ x, z, mouse: null, arena: false });
/** Hero path where they run, turn sharply, roll and stand. */
function path(t: number): { x: number; z: number } {
  const leg = (from: number, to: number, v: number): number => Math.max(0, Math.min(to, t) - from) * v;
  return { x: leg(0.2, 1.2, 5.2) + leg(1.2, 1.58, 10.5) - leg(1.58, 2.4, 5.2), z: leg(0.7, 1.2, -5.2) + leg(1.58, 2, 5.2) };
}

test('tilt and distance as in F2-0', () => {
  assert.ok(Math.abs((PITCH * 180) / Math.PI - 34.6) < 0.05);
  assert.ok(Math.abs(DISTANCE - 21.2) < 0.05);
});

test('camera path is the same at 30, 60, 90, 120, 144 fps and with uneven frames', () => {
  const run = (frames: () => number): Map<number, number[]> => {
    const rig = makeRig(), marks = new Map<number, number[]>();
    rig.update(hero(0, 0), 0);
    let t = 0, mark = 0.2;
    while (mark < 3) {
      const next = Math.min(t + frames(), mark), p = path(next);
      rig.update({ ...p, mouse: { x: t < 1 ? 1280 : 0, y: 300 }, arena: t >= 2 }, next - t);
      t = next;
      if (t === mark) { marks.set(Math.round(mark * 10), [rig.eye.x, rig.eye.y, rig.eye.z]); mark = Math.round((mark + 0.2) * 10) / 10; }
    }
    return marks;
  };
  let n = 0;
  const base = run(() => 1 / 1000);
  for (const [name, frames] of [...[30, 60, 90, 120, 144].map((f) => [String(f), () => 1 / f] as const), ['uneven', () => [1 / 144, 1 / 30, 1 / 60][n++ % 3]] as const]) {
    for (const [mark, at] of run(frames)) for (let k = 0; k < 3; k++) assert.ok(Math.abs(at[k] - base.get(mark)![k]) < 0.06, `${name} fps, ${mark / 10} s, axis ${k}: ${at[k]} and ${base.get(mark)![k]}`);
  }
});

test('on a steady run the hero is still on screen, even with uneven frames', () => {
  const gaps = [1 / 144, 1 / 30, 1 / 60, 1 / 45];
  const rig = makeRig();
  let x = 0, low = Infinity, high = -Infinity;
  for (let i = 0; i < 600; i++) {
    const dt = i ? gaps[(i * 7) % 4] : 0;
    x += 5.2 * dt;
    rig.update(hero(x, 0), dt);
    if (i > 300) { low = Math.min(low, x - rig.eye.x); high = Math.max(high, x - rig.eye.x); }
  }
  assert.ok(high - low < 1e-6, `spread ${high - low} m`);
  assert.ok(high < 0.5, `lag ${high} m`);
});

test('the cursor moves the frame no farther than 1.5 m, and no more anywhere', () => {
  const rig = makeRig();
  rig.resize(1920, 1080);
  for (const [px, py] of [[1920, 540], [0, 0], [1920, 1080], [960, 0], [-500, 5000]]) {
    for (let i = 0; i < 300; i++) rig.update({ x: 0, z: 0, mouse: { x: px, y: py }, arena: false }, 1 / 60);
    assert.ok(Math.abs(Math.hypot(rig.focus.x, rig.focus.z) - LOOK) < 1e-3, `${px},${py}`);
  }
  for (let i = 0; i < 300; i++) rig.update(hero(0, 0), 1 / 60);
  assert.ok(Math.hypot(rig.focus.x, rig.focus.z) < 1e-6);
});

test('boss arena: smoothly 15% farther; a jump to the campfire without travel', () => {
  const rig = makeRig(), far = (): number => Math.hypot(rig.eye.y - rig.focus.y, rig.eye.z - rig.focus.z);
  rig.update(hero(0, 0), 0);
  rig.update({ ...hero(0, 0), arena: true }, 1 / 60);
  assert.ok(far() < DISTANCE * 1.01);
  for (let i = 0; i < 600; i++) rig.update({ ...hero(0, 0), arena: true }, 1 / 60);
  assert.ok(Math.abs(far() / DISTANCE - 1.15) < 1e-4);
  rig.update({ ...hero(30, 0), arena: true }, 1 / 60);
  assert.equal(rig.focus.x, 30);
});

test('shake: no farther than 0.12 m, dies out, can be off, does not upset aim', () => {
  const rig = makeRig();
  rig.update(hero(0, 0), 0);
  const still = { ...rig.eye }, aim = rig.ground(900, 200);
  const off = (): number => Math.hypot(rig.eye.x - still.x, rig.eye.y - still.y, rig.eye.z - still.z);
  let most = 0;
  for (let i = 0; i < 4000; i++) {
    if (i % 3 === 0 && i < 3900) rig.shake(5);
    rig.update(hero(0, 0), 1 / 100);
    most = Math.max(most, off());
    assert.deepEqual(rig.ground(900, 200), aim);
  }
  assert.ok(most > 0.06 && most <= SHAKE, `largest ${most}`);
  assert.ok(off() < 1e-9);
  rig.shaking = false;
  rig.shake(1);
  rig.update(hero(0, 0), 1 / 100);
  assert.ok(off() < 1e-9);
});

test('the ground point matches the Three camera on different screens', () => {
  for (const [w, h] of [[1280, 720], [3840, 2160], [1728, 1080], [3440, 1440]]) {
    const rig = makeRig(), camera = new PerspectiveCamera();
    rig.resize(w, h);
    for (let i = 0; i < 40; i++) rig.update({ x: i * 0.05, z: -i * 0.08, mouse: { x: w * 0.8, y: h * 0.2 }, arena: true }, 1 / 60);
    rig.apply(camera);
    for (const [px, py] of [[0, 0], [w, h], [w / 2, h / 2], [w * 0.31, h * 0.77]]) {
      const at = rig.ground(px, py), p = new Vector3(at.x, 0, at.z).project(camera);
      assert.ok(Math.hypot(((p.x + 1) / 2) * w - px, ((1 - p.y) / 2) * h - py) < 1e-6);
    }
  }
});

const eye = { x: 0, y: 13, z: 17.5 }, chest = { x: 0, y: 0.9, z: 0 };
test('whom obstacles cover', () => {
  const tree: Blocker = { id: 1, x: 0, z: 2, r: 1.2, y0: 0.5, y1: 6, cone: true };
  assert.ok(covers(tree, chest, eye));
  assert.ok(!covers({ ...tree, z: -2 }, chest, eye), 'behind');
  assert.ok(!covers({ ...tree, x: 2 }, chest, eye), 'to the side');
  assert.ok(!covers({ ...tree, y1: 1.5 }, chest, eye), 'low');
  assert.ok(!covers({ ...tree, z: 9 }, chest, eye), 'top below the view line');
  assert.ok(covers({ id: 2, x: -5, z: 1, x2: 5, z2: 1, r: 0.3, y1: 3 }, chest, eye), 'wall');
  assert.ok(!covers({ id: 2, x: 1, z: 1, x2: 5, z2: 1, r: 0.3, y1: 3 }, chest, eye), 'wall to the side');
  assert.ok(covers({ id: 3, x: 0, z: 3, r: 0.5, y0: 2.5, y1: 3.5 }, chest, eye), 'arch vault');
  assert.ok(!covers({ id: 3, x: 0, z: 1, r: 0.5, y0: 2.5, y1: 3.5 }, chest, eye), 'visible under the vault');
});

test('a zero-thickness obstacle does not hang the game and covers', { timeout: 5000 }, () => {
  assert.ok(covers({ id: 1, x: -5, z: 1, x2: 5, z2: 1, r: 0, y1: 3 }, chest, eye));
  assert.ok(!covers({ id: 2, x: 1, z: 1, r: 0, y1: 3 }, chest, eye));
});

test('transparency changes smoothly, does not blink and ends full', () => {
  for (const fps of [30, 60, 144]) {
    const fader = makeFader(), tree: Blocker = { id: 7, x: 0, z: 2, r: 1.2, y1: 6 };
    let last = 1, low = 1;
    const step = (targets: (typeof chest)[]): number => { const v = fader.update([tree], targets, eye, 1 / fps)[0]?.opacity ?? 1; assert.ok(Math.abs(v - last) <= 0.75 / 0.18 / fps + 1e-9); last = v; low = Math.min(low, v); return v; };
    for (let i = 0; i < fps; i++) step([chest]);
    assert.equal(low, 0.25);
    // Target behind a tree, then near: 10 times a second.
    for (let i = 0; i < fps * 2; i++) assert.equal(step(Math.floor((i / fps) * 10) % 2 ? [] : [chest]), 0.25);
    for (let i = 0; i < fps * 2; i++) step([]);
    assert.equal(fader.list.length, 0);
  }
});

test('targets: the hero and visible foes nearby', () => {
  const at = (id: number, x: number, o = {}) => ({ ...blankActor(), id, x, px: x - 1, team: 'foe' as const, ...o });
  const actors = [at(1, 0, { team: 'hero' }), at(2, 3), at(3, 12), at(4, 2, { layer: 'under' }), at(5, 2, { hidden: true }), at(6, 2, { dead: true })];
  const got = sightTargets(actors, 1, 0.5);
  assert.deepEqual(got.map((t) => t.x), [-0.5, 2.5]);
  assert.equal(sightTargets(actors, 99, 1, got).length, 0);
});

test("targets: another's zone yet to hit and a running dash lane; far points and own zones not needed", () => {
  const zone = (o: object, line: object = { kind: 'circle', r: 4 }): Zone => ({ ...blankZone(), team: 'foe', hitAt: 1, ...o, shape: shape(line) }), me = { x: 0, z: 0 }, count = (...z: Zone[]): number => dangerTargets(z, me, []).length;
  assert.ok(count(zone({})) > 4);
  assert.equal(count(zone({ hitAt: 0 })) + count(zone({ team: 'hero' })) + count(zone({ dead: true })) + count(zone({ x: 30 })), 0);
  const lane = zone({ hitAt: 0, x: -20, data: { run: 1 } }, { kind: 'line', len: 40, w: 2 }), got = dangerTargets([lane], me, []);
  assert.ok(got.length > 10 && got.every((t) => Math.abs(t.x) <= 13 && t.y < 0.5));
  const tree: Blocker = { id: 7, x: 0, z: 6, r: 1.2, y1: 6 }, fader = makeFader();
  fader.update([tree], dangerTargets([zone({ z: 3 })], me, []), eye, 0.1);
  assert.equal(fader.list.length, 1, 'a fir south of the circle fades');
  assert.ok(count(...Array.from({ length: 20 }, () => zone({}))) <= 40);
});

test('500 props and 12 targets: under 0.3 ms per frame', () => {
  const fader = makeFader(), targets = Array.from({ length: 12 }, (_, i) => ({ x: (i % 4) * 3 - 5, y: 0.9, z: Math.floor(i / 4) * 3 - 3 }));
  const blockers = Array.from({ length: 500 }, (_, i): Blocker => ({ id: i, x: (i % 25) * 2 - 25, z: Math.floor(i / 25) * 2 - 20, r: 0.9, y1: 6, cone: true }));
  let best = Infinity;
  for (let k = 0; k < 20; k++) { const from = performance.now(); for (let i = 0; i < 50; i++) fader.update(blockers, targets, eye, 1 / 60); best = Math.min(best, (performance.now() - from) / 50); }
  console.log(`obstacles ${best.toFixed(3)} ms`);
  assert.ok(best < 0.3, `${best} ms`);
});

test('beacon reveal: the camera softly reaches it, holds and returns to the hero in 3 s', () => {
  const rig = makeRig(), at: number[] = [];
  rig.update(hero(0, 0), 0);
  rig.show(20, -10);
  let held = 0, fast = 0;
  for (let i = 0; i < 180; i++) {
    if (rig.away) held++;
    rig.update(hero(0, 0), 1 / 60);
    if (i) fast = Math.max(fast, Math.abs(rig.focus.x - at[i - 1]));
    at.push(rig.focus.x);
  }
  assert.ok(Math.abs(at[90] - 20) < 1e-6 && rig.focus.x === 0, `${at[90]}, ${rig.focus.x}`);
  assert.ok(fast < 0.7, `jerk ${fast} m per frame`);
  assert.ok(Math.abs(held / 60 - 2) < 0.05, 'control returns with the camera');
  rig.show(1, 1);
  assert.equal(rig.away, false, 'a nearby beacon is visible anyway');
});

test('boss death: the camera smoothly shifts to it, keeps the hero and does not take control', () => {
  for (const x of [6, 14]) {
    const rig = makeRig(), at: number[] = [];
    rig.update(hero(0, 0), 0);
    rig.watch(x, 0, 5);
    let fast = 0;
    for (let i = 0; i < 380; i++) { rig.update(hero(0, 0), 1 / 60); assert.equal(rig.away, false); if (i) fast = Math.max(fast, Math.abs(rig.focus.x - at[i - 1])); at.push(rig.focus.x); }
    assert.ok(at[180] > 3 && at[180] <= 6 && at.at(-1) === 0, `${at[180]}, ${at.at(-1)}`);
    assert.ok(fast < 0.3, `jerk ${fast} m per frame`);
  }
});

test('a threat in front of a foe fades not fully, and once out: as everything', () => {
  const fader = makeFader(), cart: Blocker = { id: 7, x: 0, z: 2, r: 1.2, y1: 6, seen: 0.65 }, step = (): number => { let v = 1; for (let i = 0; i < 60; i++) v = fader.update([cart], [chest], eye, 1 / 60)[0].opacity; return v; };
  assert.equal(step(), 0.65);
  cart.seen = undefined;
  assert.equal(step(), 0.25);
  cart.seen = 0.65;
  const first = fader.update([cart], [chest], eye, 1 / 60)[0].opacity;
  assert.ok(first > 0.25 && first < 0.35, `moved: appears smoothly, ${first}`);
  assert.equal(step(), 0.65);
});
