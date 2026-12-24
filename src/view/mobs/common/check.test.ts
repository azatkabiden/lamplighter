// Общие проверки вида врагов для тестов этой папки и миров: модель есть и по бюджету, движения полные и попадают в числа данных.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { foeAttacks, foes, guardAttacks, guards } from '../../../data/foes.ts';
import { Mob, type MobKind } from '../../anim/clips.ts';
import { triangles, unpackModel, type Model } from '../../render/model.ts';
import type { MobLook } from '../../stage/types.ts';

export const load = (name: string): Model => { const b = gunzipSync(readFileSync(new URL(`../../../../public/models/${name}.bin`, import.meta.url))); return unpackModel(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer); };
export const attacksOf = (id: string): { id: string; windup: number; tail: number }[] => { const all = [...foeAttacks, ...guardAttacks]; return guards[id] ? guards[id].attacks.map((a) => all.find((x) => x.id === a)!) : foeAttacks.filter((a) => a.id.startsWith(`${id}.`)); };
/** Треугольники ближней и дальней ступени и кости по весу врага. */
const BUDGET = { small: [6500, 2800, 16], normal: [9000, 4000, 24], heavy: [18000, 9000, 24], guard: [21000, 10000, 48] } as const;

export function checkModels(id: string, look: MobLook): MobKind {
  const model = load(look.model), [near, far, bones] = BUDGET[guards[id] ? 'guard' : foes[id].weight], tris = model.lods.map(triangles);
  assert.ok(tris[0] <= near && tris[1] <= far, `${look.model}: ${tris.join('/')}, предел ${near}/${far}`);
  assert.ok(model.bones!.length <= bones, `${look.model}: костей ${model.bones!.length}`);
  if (look.elite) {
    const elite = load(look.elite);
    // сцена строит движения один раз на врага, поэтому скелет у простого и элитного общий
    assert.deepEqual(elite.bones, model.bones, `${look.elite}: скелет другой`);
    assert.ok(triangles(elite.lods[0]) <= near && triangles(elite.lods[1]) <= far, `${look.elite}: ${elite.lods.map(triangles).join('/')}`);
  }
  return look.kind!(model.bones!);
}

const far = (a: ArrayLike<number>, b: ArrayLike<number>): number => { let m = 0; for (let i = 0; i < a.length; i++) m = Math.max(m, Math.abs(a[i] - b[i])); return m; };
/** Места костей в мире в этот миг движения. */
function shape(kind: MobKind, id: string, t: number, touch: number, total: number): Float32Array {
  const m = new Mob(kind), out = new Float32Array(kind.skeleton.count * 3);
  for (let i = 0; i < 2; i++) m.update(0, 0, 0, { id, t, touch, total }, 1);
  // точка в полуметре от кости: так видны и повороты
  for (let b = 0; b < kind.skeleton.count; b++) for (let k = 0; k < 3; k++) out[b * 3 + k] = m.world[b * 12 + k * 4 + 3] + 0.5 * m.world[b * 12 + k * 4 + 1];
  return out;
}
export function checkMoves(id: string, kind: MobKind): void {
  for (const name of ['idle', 'run', 'death', 'sleep', 'stun', 'spawn']) assert.ok(kind.clips[name], `${id}: нет ${name}`);
  for (const name of ['idle', 'run', 'sleep', 'stun']) assert.ok(kind.clips[name].loop, `${id}: ${name} не круговое`);
  // стойка это начало первой атаки; вторая в связке может начаться с её конца
  let rest: Float32Array | null = null;
  for (const { id: a, windup, tail } of attacksOf(id)) {
    assert.ok(kind.clips[a], `${id}: нет ${a}`);
    assert.ok(!kind.clips[a].loop, `${a} круговое`);
    const total = windup + tail, at = (t: number): Float32Array => shape(kind, a, t, windup, total), calm = at(0), high = at(windup * 0.85), hit = at(windup), end = at(total);
    assert.ok(far(calm, at(windup * 0.45)) > 0.1, `${a}: замах не виден к середине`);
    assert.ok(far(calm, high) > 0.18, `${a}: замах мелкий`);
    assert.ok(far(high, hit) > 0.18, `${a}: удара не видно в миг касания`);
    // удар быстрее замаха: им он и читается
    assert.ok(far(high, hit) / (windup * 0.15) > (far(calm, high) / (windup * 0.85)) * 1.3, `${a}: удар вялый`);
    rest ??= calm;
    // без хвоста удар переходит прямо в следующий
    if (tail > 0) assert.ok(far(rest, end) < 0.12, `${a}: не вернулся в стойку`);
  }
}
/** Самая низкая точка тела в миг движения, м: выше нуля висит, ниже ушло в землю. */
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
/** Погибшие лежат: не висят над землёй и не ушли в неё. */
export function checkFallen(mobs: Readonly<Record<string, MobLook>>): void {
  for (const [id, m] of Object.entries(mobs)) { const d = m.death ?? 0.7, y = (m.fly ?? 0) + lowest(m, 'death', d * 0.7, 0.25, d); assert.ok(y < 0.06 && y > -1.3, `${id}: низ погибшего на ${y}`); }
}
