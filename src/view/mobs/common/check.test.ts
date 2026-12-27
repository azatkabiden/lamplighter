// Shared foe look checks for this folder's tests and worlds: model exists and within budget, motions complete and hit the data's numbers.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { foeAttacks, foes, guardAttacks, guards } from '../../../data/foes.ts';
import { Mob, type MobKind } from '../../anim/clips.ts';
import { triangles, unpackModel, type Model } from '../../render/model.ts';
import type { MobLook } from '../../stage/types.ts';

export const load = (name: string): Model => { const b = gunzipSync(readFileSync(new URL(`../../../../public/models/${name}.bin`, import.meta.url))); return unpackModel(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer); };
export const attacksOf = (id: string): { id: string; windup: number; tail: number }[] => { const all = [...foeAttacks, ...guardAttacks]; return guards[id] ? guards[id].attacks.map((a) => all.find((x) => x.id === a)!) : foeAttacks.filter((a) => a.id.startsWith(`${id}.`)); };
/** Triangles of near and far levels and bones by foe weight. */
const BUDGET = { small: [6500, 2800, 16], normal: [9000, 4000, 24], heavy: [18000, 9000, 24], guard: [21000, 10000, 48] } as const;

export function checkModels(id: string, look: MobLook): MobKind {
  const model = load(look.model), [near, far, bones] = BUDGET[guards[id] ? 'guard' : foes[id].weight], tris = model.lods.map(triangles);
  assert.ok(tris[0] <= near && tris[1] <= far, `${look.model}: ${tris.join('/')}, limit ${near}/${far}`);
  assert.ok(model.bones!.length <= bones, `${look.model}: ${model.bones!.length} bones`);
  if (look.elite) {
    const elite = load(look.elite);
    // scene builds motions once per foe, so plain and elite share a skeleton
    assert.deepEqual(elite.bones, model.bones, `${look.elite}: skeleton differs`);
    assert.ok(triangles(elite.lods[0]) <= near && triangles(elite.lods[1]) <= far, `${look.elite}: ${elite.lods.map(triangles).join('/')}`);
  }
  return look.kind!(model.bones!);
}

const far = (a: ArrayLike<number>, b: ArrayLike<number>): number => { let m = 0; for (let i = 0; i < a.length; i++) m = Math.max(m, Math.abs(a[i] - b[i])); return m; };
/** Bone positions in world at this motion moment. */
function shape(kind: MobKind, id: string, t: number, touch: number, total: number): Float32Array {
  const m = new Mob(kind), out = new Float32Array(kind.skeleton.count * 3);
  for (let i = 0; i < 2; i++) m.update(0, 0, 0, { id, t, touch, total }, 1);
  // a point half a meter from the bone: rotations show too
  for (let b = 0; b < kind.skeleton.count; b++) for (let k = 0; k < 3; k++) out[b * 3 + k] = m.world[b * 12 + k * 4 + 3] + 0.5 * m.world[b * 12 + k * 4 + 1];
  return out;
}
export function checkMoves(id: string, kind: MobKind): void {
  for (const name of ['idle', 'run', 'death', 'sleep', 'stun', 'spawn']) assert.ok(kind.clips[name], `${id}: no ${name}`);
  for (const name of ['idle', 'run', 'sleep', 'stun']) assert.ok(kind.clips[name].loop, `${id}: ${name} not looping`);
  // stance is the start of the first attack; the second in a chain may start from its end
  let rest: Float32Array | null = null;
  for (const { id: a, windup, tail } of attacksOf(id)) {
    assert.ok(kind.clips[a], `${id}: no ${a}`);
    assert.ok(!kind.clips[a].loop, `${a} looping`);
    const total = windup + tail, at = (t: number): Float32Array => shape(kind, a, t, windup, total), calm = at(0), high = at(windup * 0.85), hit = at(windup), end = at(total);
    assert.ok(far(calm, at(windup * 0.45)) > 0.1, `${a}: windup not visible by the middle`);
    assert.ok(far(calm, high) > 0.18, `${a}: windup too small`);
    assert.ok(far(high, hit) > 0.18, `${a}: hit not visible at contact`);
    // hit faster than windup: that's how it reads
    assert.ok(far(high, hit) / (windup * 0.15) > (far(calm, high) / (windup * 0.85)) * 1.3, `${a}: hit sluggish`);
    rest ??= calm;
    // without a tail a hit goes straight into the next
    if (tail > 0) assert.ok(far(rest, end) < 0.12, `${a}: did not return to stance`);
  }
}
/** Lowest body point at a motion moment, m: above zero it hovers, below it sank into the ground. */
export function lowest(look: MobLook, id: string, t: number, touch: number, total: number): number {
  const model = load(look.model), kind = look.kind!(model.bones!), m = new Mob(kind), w = m.world, R = kind.skeleton.rest;
  for (let i = 0; i < 2; i++) m.update(0, 0, 0, { id, t, touch, total }, 1);
  let low = 1e9;
  for (const { position: p, skin: s } of Object.values(model.lods[0])) for (let v = 0; v < p.length / 4; v++) {
    const y = (b: number): number => w[b * 12 + 4] * (p[v * 4] / 4096 - R[b * 3]) + w[b * 12 + 5] * (p[v * 4 + 1] / 4096 - R[b * 3 + 1]) + w[b * 12 + 6] * (p[v * 4 + 2] / 4096 - R[b * 3 + 2]) + w[b * 12 + 7], k = s![v * 4 + 2] / 255;
    low = Math.min(low, y(s![v * 4]) * k + y(s![v * 4 + 1]) * (1 - k));
  }
  return low;
}
/** The dead lie: don't hover above the ground and haven't sunk into it. */
export function checkFallen(mobs: Readonly<Record<string, MobLook>>): void {
  for (const [id, m] of Object.entries(mobs)) { const d = m.death ?? 0.7, y = (m.fly ?? 0) + lowest(m, 'death', d * 0.7, 0.25, d); assert.ok(y < 0.06 && y > -1.3, `${id}: bottom of the dead at ${y}`); }
}
