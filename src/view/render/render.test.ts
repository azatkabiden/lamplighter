import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import * as THREE from 'three';
import { BoneTexture, coarse, Crowd, footOf, MAX_ACTORS, MAX_BONES, solidIndex, Spots } from './crowd.ts';
import type { Lamp } from './index.ts';
import { LAMP_FADE, makeLampSlots, SPARE } from './lamps.ts';
import { MAT, packModel, triangles, UNIT, unpackModel, type Group, type Model } from './model.ts';
import { FOREST, skyLight } from './mood.ts';
import { chooseLevel, QUALITY, SIMPLIFY } from './quality.ts';
import { FADE, REACH, snap, SunShadow } from './shadows.ts';
import { Batch, CHUNK, CHUNK_SCALE, geometryOf, ITEM, mergeStatic, ScatterField, slim, type Scatter } from './world.ts';

/** One triangle with 1 m side at the origin. */
function piece(o: { skin?: boolean; wide?: boolean } = {}): Group {
  const m = 1 / UNIT;
  return {
    position: Int16Array.from([0, 0, 0, 7, m, 0, 0, 7, 0, m, 0, 7]), normal: Int8Array.from([0, 0, 127, 5, 0, 0, 127, 5, 0, 0, 127, 5]),
    color: new Uint8Array(12).fill(200), bake: Uint8Array.from([255, 0, 0, MAT.wood, 255, 0, 0, MAT.wood, 255, 0, 0, MAT.wood]), paint: Int16Array.from([1, 2, 3, 9, 1, 2, 3, 9, 1, 2, 3, 9]),
    ...(o.skin ? { skin: new Uint8Array(12).fill(1) } : {}), index: o.wide ? Uint32Array.of(0, 1, 2) : Uint16Array.of(0, 1, 2),
  };
}
const model = (g = piece()): Model => ({ lods: [{ solid: g }], radius: 1 });

test('model: pack and unpack return the same, also with an offset in a shared file', () => {
  const m: Model = { lods: [{ solid: piece({ skin: true }), glass: piece({ wide: true }) }, { leaf: piece() }], bones: [{ name: 'root', parent: -1, at: [0, 1, 0] }], points: { grip: [1, 2, 3] }, radius: 2 };
  const bytes = packModel(m), shifted = new Uint8Array(bytes.length + 8);
  shifted.set(bytes, 8);
  assert.deepEqual(unpackModel(bytes.buffer as ArrayBuffer), m);
  assert.deepEqual(unpackModel(shifted.buffer, 8), m);
  assert.equal(triangles(m.lods[0]), 2);
  assert.throws(() => unpackModel(new ArrayBuffer(16)), /not a model/);
});

test('“Auto” takes the best smooth, else the best tolerable, else low', async () => {
  const pick = async (high: number, medium: number, low: number): Promise<string> => (await chooseLevel(async (l) => ({ high, medium, low })[l])).level;
  assert.equal(await pick(6, 4, 3), 'high');
  assert.equal(await pick(9, 6, 3), 'medium');
  assert.equal(await pick(9, 8, 7), 'high');
  assert.equal(await pick(20, 12, 8), 'medium');
  assert.equal(await pick(50, 40, 30), 'low');
});

test('each simplification removes something and adds nothing', () => {
  for (const q of Object.values(QUALITY)) for (const s of SIMPLIFY) for (const [k, v] of Object.entries(s.set(q))) assert.ok(Number(v) <= Number(q[k as keyof typeof q]), `${s.name}: ${k}`);
  // auto quality may not change what the frame is made of
  for (const s of SIMPLIFY) for (const k of ['grass', 'step', 'detail']) assert.ok(!(k in s.set(QUALITY.high)), `${s.name}: ${k}`);
  for (const s of SIMPLIFY) assert.ok(Object.entries(s.set(QUALITY.high)).some(([k, v]) => Number(v) < Number(QUALITY.high[k as keyof typeof QUALITY.high])), s.name);
});

test('merge: props of one piece in one mesh, point and base in place', () => {
  const at = (x: number, z: number): THREE.Matrix4 => new THREE.Matrix4().makeTranslation(x, 0.5, z), m = model();
  const chunks = mergeStatic([{ model: m, at: at(1, 1), id: 4 }, { model: m, at: at(6, 3) }, { model: m, at: at(-1, 1) }, { model: m, at: at(2, 2) }]);
  assert.equal(chunks.length, 2);
  const c = chunks[0], p = c.geometry.getAttribute('position'), step = UNIT * CHUNK_SCALE;
  assert.equal(p.count, 9);
  assert.deepEqual(c.origin.toArray(), [CHUNK / 2, 0, CHUNK / 2]);
  const world = (i: number): number[] => [p.getX(i) * step + c.origin.x, p.getY(i) * step, p.getZ(i) * step + c.origin.z];
  world(4).forEach((v, k) => assert.ok(Math.abs(v - [7, 0.5, 3][k]) < 0.001));
  assert.deepEqual(Array.from(c.geometry.index!.array), [0, 1, 2, 3, 4, 5, 6, 7, 8]);
  // the shader recognizes the obstacle by this point, no mismatch allowed
  assert.deepEqual(c.marks, [{ id: 4, x: p.getW(0) * step + c.origin.x, z: c.geometry.getAttribute('aUvw').getW(0) * step + c.origin.z }]);
  assert.equal(c.geometry.boundingSphere!.containsPoint(new THREE.Vector3(p.getX(4), p.getY(4), p.getZ(4)).multiplyScalar(UNIT)), true);
});

function scatter(at: [number, number][]): Scatter {
  const items = new Float32Array(at.length * ITEM);
  at.forEach(([x, z], i) => items.set([x, 0, z, 1, 0, 0, 0, 1, 1, 1, 1], i * ITEM));
  return { lods: [piece()], items, shadow: false, height: 1 };
}

test('layout: every visible copy is taken, a cell neighbor past the frame edge is not drawn', () => {
  const f = new ScatterField(scatter([[1, 0], [3.9, 0], [5, 0], [-20, 0]])), b = new Batch(geometryOf(piece()), f.count), all = (): boolean => true, xs = (): number[] => Array.from({ length: b.count }, (_, i) => Math.fround(b.pos.array[i * 4]));
  f.fill(b, all);
  assert.equal(b.count, 4);
  assert.equal(b.geometry.instanceCount, 4);
  // copy reaches a meter sideways: 1 wholly past the edge, 3.9 and 5 at least partly inside
  f.fill(b, all, { planes: [new THREE.Plane(new THREE.Vector3(1, 0, 0), -4)] });
  assert.deepEqual(xs(), [3.9, 5].map(Math.fround));
  f.fill(b, all, { near: new THREE.Sphere(new THREE.Vector3(), 4) });
  assert.deepEqual(xs(), [1, 3.9].map(Math.fround));
  f.fill(b, () => false);
  assert.equal(b.count, 0);
});

test('a tilted copy is visible while even its top is in frame', () => {
  const s = scatter([[0, 0]]), b = new Batch(geometryOf(piece()), 1), tall = piece(), up = Math.SQRT1_2;
  tall.position = tall.position.map((v, i) => (i % 4 === 1 ? v * 4 : v));
  s.lods = [tall]; s.items.set([0, 0, -up, up], 4); // lies with its top toward +X
  new ScatterField(s).fill(b, () => true, { planes: [new THREE.Plane(new THREE.Vector3(1, 0, 0), -3)] });
  assert.equal(b.count, 1);
  new ScatterField(s).fill(b, () => true, { planes: [new THREE.Plane(new THREE.Vector3(-1, 0, 0), -3)] });
  assert.equal(b.count, 0);
});

test('a transparent copy goes into the batch with the same numbers as an opaque one', () => {
  const s = scatter([[3.25, -2]]), f = new ScatterField(s), a = new Batch(geometryOf(piece()), 1), b = new Batch(geometryOf(piece()), 1);
  f.fill(a, () => true);
  b.put(s.items, 0);
  for (const k of ['pos', 'rot'] as const) assert.deepEqual(b[k].array, a[k].array);
  assert.deepEqual(Array.from(b.col.array).slice(0, 3), Array.from(a.col.array).slice(0, 3));
});

test("bones: the matrix lies in rows, a live one's slot returns", () => {
  const t = new BoneTexture(), row = t.take(), m = new THREE.Matrix4().makeTranslation(1, 2, 3);
  t.set(row, 5, m.elements);
  const o = row * MAX_BONES * 12 + 60;
  assert.deepEqual(Array.from(t.data.slice(o, o + 12)), [1, 0, 0, 1, 0, 1, 0, 2, 0, 0, 1, 3]);
  t.give(row);
  assert.equal(t.take(), row);
  for (let i = 1; i < MAX_ACTORS; i++) t.take();
  assert.throws(() => t.take(), /more alive than/);
});

test('bones: all of the changed row band is uploaded', () => {
  const t = new BoneTexture(), sent: number[] = [], skip = (): void => {};
  const gl = { pixelStorei: skip, texSubImage2D: (...a: unknown[]) => { for (let k = 0; k < (a[5] as number); k++) sent.push((a[3] as number) + k); } };
  const renderer = { getContext: () => gl, properties: { get: () => ({ __webglTexture: {} }) }, state: { activeTexture: skip, bindTexture: skip } } as unknown as THREE.WebGLRenderer;
  for (const row of [3, 4, 5, 9, MAX_ACTORS - 1]) t.set(row, 0, new THREE.Matrix4().elements);
  t.upload(renderer);
  assert.deepEqual(sent, [3, 4, 5, 9, MAX_ACTORS - 1]);
  t.upload(renderer);
  assert.equal(sent.length, 5); // nothing to upload twice
});

test('crowd: removed ones return bones however many change', () => {
  const bones = new BoneTexture(), c = new Crowd([[geometryOf(piece({ skin: true }))]], bones, 1, 2);
  for (let i = 0; i < MAX_ACTORS * 2; i++) c.remove(c.add());
});

test('crowd: only visible ones are drawn, a removed one frees its slot', () => {
  const c = new Crowd([[geometryOf(piece({ skin: true }))]], new BoneTexture(), 1, 2), a = c.add(), b = c.add();
  assert.throws(() => c.add(), /is full/);
  a.visible = false;
  b.position.set(4, 0, 0);
  c.update(() => true);
  assert.equal(c.geometries[0].instanceCount, 1);
  assert.equal(c.geometries[0].getAttribute('iPos').getX(0), 4);
  assert.equal(c.geometries[0].getAttribute('iBone').getX(0), b.row);
  c.remove(a);
  c.add();
});

test('crowd: one LOD for all, independent of distance and count, all cast shadow as one mesh', () => {
  const g = (): THREE.BufferGeometry => geometryOf(piece({ skin: true })), c = new Crowd([[g()], [g()]], new BoneTexture(), 1, 50, { shade: [g()] }), counts = (): number[] => c.geometries.map((x) => x.instanceCount);
  for (const n of [1, 40]) {
    while (c.actors.length < n) c.add().position.set(5 + c.actors.length * 1.4, 0, 0);
    c.update(() => true);
    assert.deepEqual(counts(), [n, 0, n]);
    c.update(() => true, 1);
    assert.deepEqual(counts(), [0, n, n]);
  }
});

test('lamps: an evicted one fades smoothly, the replacement lights up, a flash shines at once', () => {
  const lamp = (x: number): Lamp => ({ at: [x, 0, 0], color: '#fff', power: 5, range: 1 });
  const world = Array.from({ length: 8 }, (_, i) => lamp(i)), s = makeLampSlots(), list = [...world], dt = 1 / 60;
  const power = (l: Lamp): number => { for (let i = 0; i < s.count; i++) if (s.lamp[i] === l) return s.k[i]; return 0; };
  const run = (frames: number, x = 0): number => {
    let jump = 0;
    for (let i = 0; i < frames; i++) { const was = list.map(power); s.step(list, x, 0, 0, dt, 4); list.forEach((l, j) => { if (l !== flash) jump = Math.max(jump, Math.abs(power(l) - was[j])); }); assert.ok(s.count <= 4 + SPARE); }
    return jump;
  };
  const flash = lamp(0.5);
  s.step(list, 0, 0, 0, dt, 4);
  assert.deepEqual(world.map(power), [1, 1, 1, 1, 0, 0, 0, 0]);
  list.push(flash);
  assert.ok(run(1) <= dt / LAMP_FADE + 1e-9);
  assert.equal(power(flash), 1);
  assert.ok(power(world[3]) > 0.9);
  assert.ok(run(20) <= dt / LAMP_FADE + 1e-9);
  assert.deepEqual(world.map(power), [1, 1, 1, 0, 0, 0, 0, 0]);
  list.pop(); // flash ended
  assert.ok(run(1) <= dt / LAMP_FADE + 1e-9);
  assert.equal(s.count, 4);
  assert.ok(run(16) <= dt / LAMP_FADE + 1e-9);
  assert.deepEqual(world.map(power), [1, 1, 1, 1, 0, 0, 0, 0]);
  assert.ok(run(120, 7) <= dt / LAMP_FADE + 1e-9);
  assert.deepEqual(world.map(power), [0, 0, 0, 0, 1, 1, 1, 1]);
  s.step(list, 100, 0, 0, dt, 4);
  assert.equal(s.count, 4);
  assert.equal(Math.min(...s.k.slice(0, 4)), 1);
});

test('crowd: flash and color overflow hits the limit instead of restarting from zero', () => {
  const c = new Crowd([[geometryOf(piece({ skin: true }))]], new BoneTexture(), 1, 1), a = c.add();
  a.flash = 1.02;
  a.tint.setRGB(2.01, 0, -0.5);
  c.update(() => true);
  assert.deepEqual(Array.from(c.geometries[0].getAttribute('iCol').array), [255, 0, 0, 255]);
});

test('a frame has no calls that wait for the GPU', () => {
  // sync() for measurements is the only one allowed to wait; copyTextureToTexture and addUpdateRange on textures query state inside Three
  const waits = /getParameter|getError|readPixels|\.finish\(\)|clientWaitSync|getBufferSubData|copyTextureToTexture|copyFramebufferToTexture|readRenderTargetPixels|texture\.addUpdateRange/;
  const lines = readdirSync(import.meta.dirname).filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts')).flatMap((f) => readFileSync(join(import.meta.dirname, f), 'utf8').split('\n').filter((l) => waits.test(l) && !/^\s*(\/\/|sync\(\))/.test(l)).map((l) => f + ': ' + l.trim()));
  assert.deepEqual(lines, []);
});

test('shaders have no flat: WebKit rewrites indices for it', () => {
  assert.doesNotMatch(readFileSync(join(import.meta.dirname, 'glsl.ts'), 'utf8'), /\bflat\s+(in|out)\b/);
});

test('water, moss and mushroom colors: without them forest, with own ones own', () => {
  const own = skyLight({ ...FOREST.cold, moss: [[1, 0, 0], [0, 1, 0]] }).tone, plain = skyLight(FOREST.cold).tone;
  assert.equal(plain.length, 8);
  assert.deepEqual(own.slice(4, 6).map((v) => v.toArray()), [[1, 0, 0], [0, 1, 0]]);
  for (const i of [0, 1, 2, 3, 6, 7]) assert.deepEqual(own[i].toArray(), plain[i].toArray());
});

test('on Low less grass, and the same tufts', () => {
  const f = new ScatterField({ ...scatter(Array.from({ length: 400 }, (_, i): [number, number] => [(i % 20) * 0.5, i * 0.02])), grass: true }), b = new Batch(geometryOf(piece()), 400), at = (): string => Array.from(b.pos.array.slice(0, b.count * 4)).join();
  f.fill(b, () => true, { share: 0.6 });
  assert.ok(b.count > 220 && b.count < 260, String(b.count));
  const was = at();
  f.fill(b, () => true, { share: 0.6, planes: [new THREE.Plane(new THREE.Vector3(1, 0, 0), 50)] });
  assert.equal(at(), was);
});

test('grass blade: each vertex stores the offset from the middle of its width', () => {
  const g = piece(), P = g.position;
  g.paint = Int16Array.from([1, 5, 3, 9, 1, 5, 3, 9, 1, 8, 3, 9]); // two bottom vertices at one paint height, the third is the top
  const w = slim(g).paint;
  assert.deepEqual([w[2], w[6], w[10]], [(P[0] - P[4]) / 2, (P[4] - P[0]) / 2, 0]);
  assert.deepEqual([w[0], w[1]], [1, 5]);
  assert.equal(g.paint[2], 3); // source model intact
});

/** Sun shadow without a GPU: counts redraws. */
function sunny(): { s: SunShadow; step: (focus: THREE.Vector3, dir: THREE.Vector3) => void; at: (p: THREE.Vector3, m?: THREE.Matrix4) => THREE.Vector3 } {
  const s = new SunShadow(), skip = (): void => {}, renderer = { autoClear: true, setRenderTarget: skip, render: skip, clear: skip } as unknown as THREE.WebGLRenderer, still = new THREE.Scene(), live = new THREE.Scene();
  s.resize(1024);
  return { s, step: (focus, dir) => s.update(renderer, focus, dir, still, live, skip), at: (p, m = s.matrix) => p.clone().applyMatrix4(m) };
}
const COLD = new THREE.Vector3(-0.49, 0.81, -0.32).normalize(), WARM = new THREE.Vector3(-0.74, 0.57, -0.35).normalize();

test('sun shadow follows the hero and rebuilds nothing for a standing one', () => {
  const { s, step, at } = sunny(), p = new THREE.Vector3();
  for (let i = 0; i < 20; i++) step(p, COLD);
  assert.equal(s.rebuilds, 1);
  p.x = 30;
  for (let i = 0; i < 8; i++) step(p, COLD);
  assert.equal(s.rebuilds, 2);
  const c = at(p);
  assert.ok(Math.abs(c.x - 0.5) < 0.01 && Math.abs(c.y - 0.5) < 0.01);
});

test('a new place on the same shadow maps starts clean, maps stay', () => {
  const { s, step } = sunny(), p = new THREE.Vector3();
  for (let i = 0; i < 20; i++) step(p, COLD);
  step(p, WARM);
  for (let i = 0; i < 6; i++) step(p, WARM);
  assert.ok(s.mix.value.x < 1, 'shadow moves to the new sun');
  const built = s.rebuilds;
  s.reset();
  s.resize(1024);
  step(p, WARM);
  assert.equal(s.rebuilds, built + 1, 'same point and sun, but another place');
  assert.equal(s.mix.value.x, 1, 'the old shadow is not mixed in');
  assert.equal(s.oldMap.value, s.map.value);
});

test('sun changes: shadow goes in rare steps with a smooth blend and ends exact', () => {
  const { s, step, at } = sunny(), p = new THREE.Vector3(), dir = COLD.clone(), top = new THREE.Vector3(0, 3, 0);
  for (let i = 0; i < 5; i++) step(p, dir);
  let last = 1;
  for (let i = 1; i <= 60 + FADE * 3; i++) {
    dir.lerpVectors(COLD, WARM, Math.min(1, i / 60)).normalize();
    const was = at(top), k = s.mix.value.x;
    step(p, dir);
    // map swapped: this frame shows the old one whole
    if (at(top).distanceTo(was) > 1e-6) { assert.equal(k, 1); assert.ok(s.mix.value.x < 0.1); assert.ok(at(top, s.oldMatrix).distanceTo(was) < 1e-6); }
    assert.ok(s.mix.value.x - last <= 1.001 / FADE);
    last = s.mix.value.x;
  }
  assert.ok(s.rebuilds >= 3 && s.rebuilds <= 5, 'rebuilds ' + (s.rebuilds - 1));
  const { step: other, at: exact } = sunny();
  other(p, WARM);
  assert.ok(at(top).distanceTo(exact(top)) < 1e-6);
  assert.equal(s.mix.value.x, 1);
});

test('a slow warmth change rebuilds the shadow only at a noticeable angle', () => {
  const { s, step } = sunny(), p = new THREE.Vector3(), dir = COLD.clone();
  for (let i = 0; i <= 900; i++) step(p, dir.lerpVectors(COLD, WARM, Math.min(1, i / 800)).normalize());
  assert.ok(s.rebuilds >= 4 && s.rebuilds <= 7, 'rebuilds ' + (s.rebuilds - 1));
});

test('sun shadow moves only by whole texels', () => {
  const cam = new THREE.OrthographicCamera(), size = 1024, texel = (REACH * 2) / size;
  cam.position.set(-9, 15, -6);
  cam.lookAt(0, 0, 0);
  const back = cam.quaternion.clone().invert();
  for (const x of [0, 0.013, 1.7, 12.345]) {
    const p = snap(new THREE.Vector3(x, 0.4, -x / 3), cam, size).applyQuaternion(back);
    for (const v of [p.x / texel, p.y / texel]) assert.ok(Math.abs(v - Math.round(v)) < 1e-6);
  }
});

test('cold and warm forest: light is finite, warm brighter and redder', () => {
  const [cold, warm] = [FOREST.cold, FOREST.warm].map(skyLight);
  for (const l of [cold, warm]) for (const v of [...l.ambient, l.sun, l.fill, l.haze]) assert.ok(v.toArray().every(Number.isFinite));
  assert.ok(warm.sun.x > cold.sun.x && warm.sun.x > warm.sun.z && cold.sun.z > cold.sun.x);
});

test('blob under feet: one per spot, lies on the floor, smaller for one taken off, a sticking weapon does not inflate it', () => {
  const spots = new Spots(), actor = (x: number, y: number, floor?: number) => ({ position: new THREE.Vector3(x, y, 0), scale: 1, floor }) as unknown as Parameters<Spots['put']>[0];
  spots.put(actor(1.1, 0), 0.5);
  spots.put(actor(1.1, 0), 0.5); // hero head is where the body is
  spots.put(actor(3, 2, 0.25), 0.5);
  spots.flush();
  const at = spots.geometry.getAttribute('iPos').array;
  assert.equal(spots.geometry.instanceCount, 2);
  assert.equal(at[5], 0.25);
  assert.ok(at[7] < at[3] && at[7] > 0.2);
  const body = Array.from({ length: 9 }, () => [400, 0, 0, 0]).flat();
  assert.equal(footOf([...body, 4000, 0, 0, 0], 0.001), footOf([...body, 400, 0, 0, 0], 0.001));
});

test('outline goes around a flat leaf and leaves a closed body', () => {
  const body = [0, 1, 2, 0, 3, 1, 1, 3, 2, 2, 3, 0], sheet = [4, 5, 6];
  const at = [[0, 0, 0], [0, 0, 1], [1, 0, 0], [0, 1, 0], [5, 0, 0], [6, 0, 0], [5, 1, 0]].flatMap((p) => [...p, 0]);
  assert.deepEqual([...solidIndex(at, [...body, ...sheet])], body);
});

test('shadow mesh: close points merge, thin stays volumetric, bones not mixed', () => {
  // first two points close: faces on them become one, and the face between them vanishes
  const at = [[0, 0, 0, 0], [1, 0, 0, 0], [10, 0, 0, 0], [0, 10, 0, 0]].flat(), up = at.map(() => 1), index = [0, 2, 3, 1, 2, 3, 0, 1, 2];
  assert.deepEqual([...coarse(at, up, undefined, index, 4)], [0, 2, 3]);
  const apart = up.map((v, i) => (i === 4 ? -1 : v)), bones = [[0, 0, 255, 0], [1, 1, 255, 0], [0, 0, 255, 0], [0, 0, 255, 0]].flat();
  assert.equal(coarse(at, apart, undefined, index, 4).length, 9, 'facing different ways');
  assert.equal(coarse(at, up, bones, index, 4).length, 9, 'held by different bones');
});
