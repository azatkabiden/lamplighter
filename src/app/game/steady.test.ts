// Look of what is in frame: the camera goes along the road, the crowd around grows and thins, and the copies stay the same.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import * as THREE from 'three';
import { gunzipSync } from 'node:zlib';
import type { RunSpec } from '../../core/types.ts';
import { starter } from '../../sim/loot/index.ts';
import { createSim, newProfile } from '../../sim/sim.ts';
import { FOV, makeRig } from '../../view/camera/index.ts';
import { BoneTexture, Crowd } from '../../view/render/crowd.ts';
import type { View } from '../../view/render/index.ts';
import { UNIT, unpackModel, type Model } from '../../view/render/model.ts';
import { QUALITY } from '../../view/render/quality.ts';
import { Batch, geometryOf, ITEM, ScatterField, show, type Scatter } from '../../view/render/world.ts';
import type { Bank } from '../../view/stage/bank.ts';
import { placeOf } from '../../view/stage/book.ts';
import { fillMap } from '../../view/stage/fill.ts';
import { keyOfRun, placeOfRun } from '../../view/stage/index.ts';
import { stub } from '../../view/stage/stub.ts';
import { makeShores } from '../../view/world/shores.ts';

const models = new Map<string, Model>();
function model(n: string): Model {
  let m = models.get(n);
  if (!m) {
    if (n.startsWith('@')) m = stub(n);
    else { const f = readFileSync(join(import.meta.dirname, '../../../public/models', `${n}.bin`)), b = f[0] === 0x1f ? gunzipSync(f) : f; m = unpackModel(new Uint8Array(b).buffer); }
    models.set(n, m);
  }
  return m;
}
/** Height of the mesh middle: for foliage it is far from the base. */
const middle = (s: Scatter): number => { let low = Infinity, high = -Infinity; const p = s.lods[0].position; for (let i = 1; i < p.length; i += 4) { low = Math.min(low, p[i]); high = Math.max(high, p[i]); } return ((low + high) / 2) * UNIT; };
/** Tens of thousands of grass blades, every eighth is enough. */
const some = (a: Float32Array): Float32Array => a.filter((_, i) => Math.floor(i / ITEM) % 8 === 0);
/** Place scatter as the game lays it. */
function scattered(o: Partial<RunSpec>): { list: Scatter[]; path: { x: number; z: number }[] } {
  const s = createSim({ kind: 'campaign', level: '1-1', difficulty: 'dusk', power: 1, seed: 5, conditions: [], ...o } as RunSpec, starter(newProfile())), place = placeOfRun(s), list: Scatter[] = [], none = { remove(): void {} };
  const view = { addGround: () => none, addScatter(q: Scatter) { list.push({ ...q, items: q.grass ? some(q.items) : q.items.slice() }); return none; } } as unknown as View;
  fillMap(view, { get: model } as unknown as Bank, s.map, placeOf(place, keyOfRun(s)), makeShores(s.map, place === 'forest'), 5);
  // 10 m from the start toward the map middle, then as far sideways
  const from = s.map.spots.find((p) => p.kind === 'start') ?? { x: 0, z: 0 }, b = s.map.bounds, way = Math.atan2((b.z0 + b.z1) / 2 - from.z, (b.x0 + b.x1) / 2 - from.x), path: { x: number; z: number }[] = [];
  for (let k = 0; k <= 40; k++) { const a = Math.min(k, 20) / 2, c = Math.max(0, k - 20) / 2; path.push({ x: from.x + Math.cos(way) * a - Math.sin(way) * c, z: from.z + Math.sin(way) * a + Math.cos(way) * c }); }
  return { list, path };
}

const PLACES: [string, Partial<RunSpec>][] = [...['1-1', '2-1', '3-1', '4-1', '5-1'].map((level): [string, Partial<RunSpec>] => [level, { level }]), ['camp', { kind: 'camp', level: 'camp' }], ['The Abyss', { kind: 'abyss', level: 'abyss' }]];
for (const [name, o] of PLACES) test(`${name}: while a copy is in frame it stays in place and on the same rank, at every quality`, () => {
  const { list, path } = scattered(o), camera = new THREE.PerspectiveCamera(FOV, 16 / 9, 1, 90), frustum = new THREE.Frustum(), pv = new THREE.Matrix4(), at = new THREE.Vector3(), foot = new THREE.Vector3(), turn = new THREE.Quaternion();
  assert.ok(list.length > 0);
  for (const q of [QUALITY.high, QUALITY.medium, QUALITY.low]) {
    const fields = list.filter((s) => s.items.length).map((s) => { const first = Math.min(s.step ?? 0, s.lods.length - 1), field = new ScatterField(s); return { field, steps: s.lods.slice(first, first + 2).map((g) => new Batch(geometryOf(g), field.count)) }; });
    /** Previous frame copies by fields: copy position and rank. */
    let old: Map<number, number>[] = [], checked = 0;
    const key = (x: number, z: number): number => x * 65536 + z, rig = makeRig();
    rig.shaking = false;
    for (const p of path) {
      rig.cut(); rig.update({ ...p, mouse: null, arena: false }, 1 / 60); rig.apply(camera); camera.updateMatrixWorld();
      frustum.setFromProjectionMatrix(pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      const now = fields.map((f, n) => {
        const seen = new Map<number, number>();
        show(f, q, (b) => frustum.intersectsBox(b), frustum.planes);
        f.steps.forEach((b, step) => { const a = b.pos.array; for (let i = 0; i < b.count * 4; i += 4) { const k = key(a[i], a[i + 2]), was = old[n]?.get(k); seen.set(k, step); if (was !== undefined) { checked++; if (was !== step) assert.fail(`field ${n}, ${a[i]} ${a[i + 2]}: rank changed in plain sight`); } } });
        // everything whose middle is in frame is drawn
        const it = f.field.source.items, mid = middle(f.field.source);
        if (!f.field.source.grass || q.grass === 1) for (let i = 0; i < it.length; i += ITEM) if (frustum.containsPoint(at.set(0, mid * it[i + 3], 0).applyQuaternion(turn.fromArray(it, i + 4)).add(foot.fromArray(it, i))) && !seen.has(key(it[i], it[i + 2]))) assert.fail(`field ${n}, ${it[i]} ${it[i + 2]}: copy not in frame`);
        return seen;
      });
      old = now;
    }
    assert.ok(checked > 1000, `checked ${checked}`);
  }
});

test('crowd 0 → 40 → 0: each foe stays on one rank all the time, wherever it stands', () => {
  const m = model('mobs/common/rustle'), geometry = m.lods.map((l) => [geometryOf(l.solid!)]);
  for (const q of [QUALITY.high, QUALITY.medium, QUALITY.low]) {
    const crowd = new Crowd(geometry, new BoneTexture(), 1, 40, { shade: geometry.at(-1) }), rows = new Map<number, number>();
    const check = (): void => {
      crowd.update(() => true, q.step);
      crowd.ranks.slice(0, -1).forEach((r, step) => assert.equal(r.count, step === q.step ? crowd.actors.length : 0, `alive ${crowd.actors.length}, rank ${step}`));
      rows.set(crowd.actors.length, q.step);
    };
    for (let i = 0; i < 40; i++) { crowd.add().position.set(i, 0, -i); check(); }
    while (crowd.actors.length) { crowd.remove(crowd.actors[0]); check(); }
    assert.equal(rows.size, 41);
  }
});
