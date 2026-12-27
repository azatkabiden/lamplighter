// Artifacts: each has a held item and a pickup, the view is wired in, the item stays in the fist and clear of the body through its whole gesture, standing and running.
import assert from 'node:assert/strict';
import { readdirSync, statSync } from 'node:fs';
import { test } from 'node:test';
import { data } from '../../src/data/index.ts';
import { IDS, look } from '../../src/view/artifacts/index.ts';
import { ARTIFACT } from '../../src/view/hero/gestures.ts';
import { take } from '../../src/view/hero/holds.ts';
import type { Frame, Pose3, Thing, ThingLook } from '../../src/view/stage/types.ts';
import { checkGrip } from '../../tools/bake/check-grip.ts';
import { AFTER_ROLL, beyond, isCloth, text } from '../../tools/bake/grip-run.ts';
import { loadMoves } from '../../tools/bake/moves.ts';
import { gestureScenes } from '../../tools/bake/scenes.ts';
import { readBaked, targetOf } from '../../tools/bake/store.ts';

await loadMoves();
const DIR = new URL('../../public/models/artifacts/', import.meta.url);
const model = (n: string): NonNullable<ReturnType<typeof readBaked>> => { const m = readBaked(targetOf(`models/${n}.model.ts`)); assert.ok(m, `no ${n}: node tools/bake/run.ts`); return m; };

test('all 14: item in hand, find on the ground, models light', () => {
  assert.deepEqual([...IDS].sort(), Object.keys(data.artifacts).sort()); assert.deepEqual(Object.keys(look.held!).sort(), [...IDS].sort());
  for (const id of IDS) { const m = model(look.held![id]); assert.ok(m.points!.grip.every((v) => v === 0)); assert.equal(look.drops![`artifact.${id}`].model, look.held![id]); const n = Object.values(m.lods[0]).reduce((a, g) => a + g!.index.length / 3, 0); assert.ok(n <= 2400, `${id}: ${n} triangles`); }
  for (const l of [...Object.values(look.walls!), ...Object.values(look.props!), ...Object.values(look.zones!)] as ThingLook[]) model(l.model as string);
  assert.ok(readdirSync(DIR).reduce((a, f) => a + statSync(new URL(f, DIR)).size, 0) < 1e6);
});
test('thrown flies from the hand and lands, placed grows and leaves', () => {
  const out = {} as Pose3, at = (l: ThingLook, t: object, time: number): Pose3 => { Object.assign(out, { x: 0, y: 0, z: 0, pitch: 0, yaw: 0, roll: 0, scale: 1, visible: true }); l.move!(out, { id: 1, x: 6, z: 2, state: time < 10 ? 'soon' : 'on', since: 10, until: 16, data: { x0: 1, z0: 0 }, ...t } as unknown as Thing, { time, clock: time } as Frame); return { ...out }; };
  for (const id of ['artifact.tar', 'artifact.glow-jar']) { const a = at(look.zones![id], {}, 9.65), b = at(look.zones![id], {}, 9.825), c = at(look.zones![id], {}, 9.999); assert.ok(Math.hypot(a.x + 5, a.z + 2) < 0.01, `${id}: does not fly from the hand`); assert.ok(b.y > a.y && b.y > c.y); assert.ok(Math.hypot(c.x, c.z) < 0.03 && c.visible); }
  assert.equal(at(look.zones!['artifact.tar'], {}, 10.1).visible, false); assert.ok(at(look.zones!['artifact.glow-jar'], {}, 11).visible);
  for (const l of [look.walls!['artifact.seed'], look.props!['artifact.burrow'], look.zones!['artifact.warm-stone']]) { assert.ok(at(l, {}, 10.02).scale < 0.35); assert.ok(Math.abs(at(l, {}, 12).scale - 1) < 1e-6); assert.ok(at(l, {}, 15.98).scale < 0.15); }
});
test('own item in the fist through the gesture: not through body, head, lantern, weapon or ground', () => {
  const [weapon, lantern, body, head] = ['melee/hammer', 'hero/lantern', 'hero/body', 'hero/head'].map(model), left: string[] = []; let frames = 0;
  for (const id of IDS) {
    const g = ARTIFACT[id], own = new RegExp(`^${g}(,| on the run (forward|backward|rightward)| and a stop)`), list = gestureScenes([]).filter((s) => own.test(s.name)), r = checkGrip({ weapon, lantern, body, head, item: model(look.held![id]) }, list, (h) => take(h, 'hammer'), false);
    assert.ok(list.length >= 5, `${g}: scenes ${list.length}`); frames += r.frames; const t = text(beyond(r.problems.filter((p) => !isCloth(p)), AFTER_ROLL)); if (t) left.push(`${id}: ${t}`);
  }
  assert.ok(frames > 4000, `frames ${frames}`); assert.equal(left.join('\n'), '');
});
