// Готовые модели свежие и годные, сборка повторима, проверки ловят порчу.
import assert from 'node:assert/strict';
import { statSync } from 'node:fs';
import { test } from 'node:test';
import { box, define, at, plank, torus, type Part } from '../../models/kit/index.ts';
import type { Model } from '../../src/view/render/model.ts';
import { checkModel } from './check-models.ts';
import { finish } from './thin.ts';
import { encode, fingerprint, nameOf, readBaked, ROOT, sources, targetOf } from './store.ts';

const spec = async (f: string): Promise<ReturnType<typeof define>> => ((await import(`${ROOT}/${f}`)) as { default: ReturnType<typeof define> }).default;
/** МБ на папку: доли из docs/ARCHITECTURE.md. */
const LIMIT: Record<string, number> = { hero: 5, armor: 5, melee: 3, ranged: 3, mobs: 16 };
test('каждая модель испечена из нынешних исходников и без проблем', async () => {
  const size: Record<string, number> = {};
  assert.ok(sources().length >= 8);
  for (const f of sources()) {
    const m = readBaked(targetOf(f));
    assert.ok(m && m.made.from === fingerprint(f), `${f} устарел: node tools/bake/run.ts`);
    assert.deepEqual([...m.made.issues, ...checkModel(m, await spec(f))], [], f);
    const dir = f.split('/')[1]; size[dir] = (size[dir] ?? 0) + statSync(targetOf(f)).size / 1048576;
  }
  for (const [d, mb] of Object.entries(size)) assert.ok(mb < (LIMIT[d] ?? 12), `${d}: ${mb.toFixed(1)} МБ`);
});
test('повторная сборка даёт те же байты', async () => {
  const f = 'models/hero/hook.model.ts', s = await spec(f), pack = (): Buffer => { const r = s.bake(); return encode({ ...finish(nameOf(f), r.model), made: { from: fingerprint(f), issues: r.issues } }); };
  const a = pack();
  assert.ok(a.equals(pack())); assert.ok(a.equals(encode(readBaked(targetOf(f))!)));
});
test('сборка ловит висящую деталь и дыру, паспорт ловит размер, кости и треугольники', () => {
  const b = (y: number, o: Partial<Part> = {}): Part => ({ name: `кубик ${y}`, n: at(box(0.1, 0.1, 0.1), [0, y, 0]), h: 0.02, tris: 60, ...o });
  const made = (...parts: Part[]): string => define({ kind: 'prop', size: [0.2, 0.3, 0.2], parts: () => parts }).bake().issues.join('\n');
  assert.equal(made(b(0.1), b(0.25)), '');
  assert.match(made(b(0.1), b(0.6)), /вис|касает|отдельн/i);
  const good = readBaked(targetOf('models/mobs/common/shoroh.model.ts'))!, S = { kind: 'small', size: [1.3, 1.26, 1.03], slack: 0.12 } as const, g = good.lods[0].solid!;
  assert.deepEqual(checkModel(good, S), []);
  const broken = (o: Partial<typeof g>, bones = good.bones): Model => ({ ...good, bones, lods: [{ solid: { ...g, ...o } }] });
  assert.match(checkModel(good, { ...S, size: [2, 1.26, 1.03] }).join(), /ширина/);
  assert.match(checkModel(good, { ...S, tris: 2500 }).join(), /предел 2500/);
  assert.match(checkModel(broken({ normal: g.normal.map((v) => v >> 1) }), S).join(), /нормалей/);
  assert.match(checkModel(broken({}, good.bones!.slice(0, 5)), S).join(), /костью/);
  assert.match(checkModel(broken({}, good.bones!.map((q) => (q.name === 'ear.R' ? { ...q, at: [0, 0, 0] as [number, number, number] } : q))), S).join(), /отражения/);
});
test('под утопленным обручем не остаётся дыр: край разреза не выходит из-под соседа', () => {
  const parts = (): Part[][] => [Array.from({ length: 10 }, (_, i) => { const x = Math.sin(i * 0.6283), z = Math.cos(i * 0.6283); return plank([x * 0.35, 0, z * 0.35], [x * 0.35, 0.88, z * 0.35], 0.115, 0.028, { z: [x, 0, z], tris: 90 }); }),
    [0.2, 0.68].map((y) => ({ name: 'обруч', n: at(torus(0.38, 0.018, 0.035, 0.008), [0, y, 0]), h: 0.014, tris: 220 }))];
  assert.deepEqual(define({ kind: 'prop', size: [0.8, 0.88, 0.8], parts }).bake().issues, []);
});
