// Ready models are fresh and valid, the build is reproducible, checks catch sabotage.
import assert from 'node:assert/strict';
import { statSync } from 'node:fs';
import { test } from 'node:test';
import { box, define, at, plank, torus, type Part } from '../../models/kit/index.ts';
import type { Model } from '../../src/view/render/model.ts';
import { checkModel } from './check-models.ts';
import { finish } from './thin.ts';
import { encode, fingerprint, nameOf, readBaked, ROOT, sources, targetOf } from './store.ts';

const spec = async (f: string): Promise<ReturnType<typeof define>> => ((await import(`${ROOT}/${f}`)) as { default: ReturnType<typeof define> }).default;
/** MB per folder: shares from docs/ARCHITECTURE.md. */
const LIMIT: Record<string, number> = { hero: 5, armor: 5, melee: 3, ranged: 3, mobs: 16 };
test('every model is baked from current sources without problems', async () => {
  const size: Record<string, number> = {};
  assert.ok(sources().length >= 8);
  for (const f of sources()) {
    const m = readBaked(targetOf(f));
    assert.ok(m && m.made.from === fingerprint(f), `${f} is stale: node tools/bake/run.ts`);
    assert.deepEqual([...m.made.issues, ...checkModel(m, await spec(f))], [], f);
    const dir = f.split('/')[1]; size[dir] = (size[dir] ?? 0) + statSync(targetOf(f)).size / 1048576;
  }
  for (const [d, mb] of Object.entries(size)) assert.ok(mb < (LIMIT[d] ?? 12), `${d}: ${mb.toFixed(1)} MB`);
});
test('a repeated build gives the same bytes', async () => {
  const f = 'models/hero/hook.model.ts', s = await spec(f), pack = (): Buffer => { const r = s.bake(); return encode({ ...finish(nameOf(f), r.model), made: { from: fingerprint(f), issues: r.issues } }); };
  const a = pack();
  assert.ok(a.equals(pack())); assert.ok(a.equals(encode(readBaked(targetOf(f))!)));
});
test('build catches a floating part and a hole, passport catches size, bones and triangles', () => {
  const b = (y: number, o: Partial<Part> = {}): Part => ({ name: `cube ${y}`, n: at(box(0.1, 0.1, 0.1), [0, y, 0]), h: 0.02, tris: 60, ...o });
  const made = (...parts: Part[]): string => define({ kind: 'prop', size: [0.2, 0.3, 0.2], parts: () => parts }).bake().issues.join('\n');
  assert.equal(made(b(0.1), b(0.25)), '');
  assert.match(made(b(0.1), b(0.6)), /floating|touch|separate/i);
  const good = readBaked(targetOf('models/mobs/common/rustle.model.ts'))!, S = { kind: 'small', size: [1.3, 1.26, 1.03], slack: 0.12 } as const, g = good.lods[0].solid!;
  assert.deepEqual(checkModel(good, S), []);
  const broken = (o: Partial<typeof g>, bones = good.bones): Model => ({ ...good, bones, lods: [{ solid: { ...g, ...o } }] });
  assert.match(checkModel(good, { ...S, size: [2, 1.26, 1.03] }).join(), /width/);
  assert.match(checkModel(good, { ...S, tris: 2500 }).join(), /limit 2500/);
  assert.match(checkModel(broken({ normal: g.normal.map((v) => v >> 1) }), S).join(), /normals/);
  assert.match(checkModel(broken({}, good.bones!.slice(0, 5)), S).join(), /nonexistent bone/);
  assert.match(checkModel(broken({}, good.bones!.map((q) => (q.name === 'ear.R' ? { ...q, at: [0, 0, 0] as [number, number, number] } : q))), S).join(), /no mirror/);
});
test('no holes under a sunk hoop: the cut edge does not show from under the neighbor', () => {
  const parts = (): Part[][] => [Array.from({ length: 10 }, (_, i) => { const x = Math.sin(i * 0.6283), z = Math.cos(i * 0.6283); return plank([x * 0.35, 0, z * 0.35], [x * 0.35, 0.88, z * 0.35], 0.115, 0.028, { z: [x, 0, z], tris: 90 }); }),
    [0.2, 0.68].map((y) => ({ name: 'hoop', n: at(torus(0.38, 0.018, 0.035, 0.008), [0, y, 0]), h: 0.014, tris: 220 }))];
  assert.deepEqual(define({ kind: 'prop', size: [0.8, 0.88, 0.8], parts }).bake().issues, []);
});
