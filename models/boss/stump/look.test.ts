// Имена вида, звука и атак сходятся, движения собираются на настоящем скелете.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { sounds } from '../../../src/audio/boss/stump/index.ts';
import { bossAttacks } from '../../../src/data/bosses.ts';
import { BONES } from './old.ts';
import { Mob } from '../../../src/view/anim/clips.ts';
import { look } from '../../../src/view/boss/stump/index.ts';
import { stumpKind } from '../../../src/view/boss/stump/moves.ts';

const kind = stumpKind(BONES as Parameters<typeof stumpKind>[0]), attacks = bossAttacks.filter((a) => a.id.startsWith('stump.')).map((a) => a.id);
test('у каждой атаки есть движение, замах слышен, миг удара виден', () => {
  for (const id of attacks) { assert.ok(kind.clips[id], id); assert.ok(look.sounds![`windup.${id}`], id); assert.ok(look.fx![0].effects![`touch.${id}`], id); }
  for (const id of ['wake', 'rouse', 'change', 'stun', 'bound', 'call', 'death', 'kind']) assert.ok(kind.clips[id], id);
});
test('каждый звук вида есть в наборе, каждый звук набора зовут', () => {
  const used = new Set(Object.values(look.sounds!));
  for (const id of used) assert.ok(sounds[id], id);
  for (const id of Object.keys(sounds)) assert.ok(used.has(id), id);
});
test('модели испечены', () => {
  const names = [...Object.values(look.mobs!).flatMap((m) => [m.model, ...(m.uses ?? [])]), ...Object.values(look.zones!).flatMap((z) => z.uses ?? []), ...Object.values(look.shots!).map((s) => s.model), ...Object.values(look.props!).flatMap((p) => [...(p.uses ?? []), ...(p.parts ?? []).map((q) => String(q.model))])];
  for (const n of names) assert.ok(existsSync(`public/models/${n}.bin`), n);
});
test('засыпание кончается той же позой, с которой начинается добрый сон', () => {
  const a = new Mob(kind), b = new Mob(kind);
  for (let i = 0; i < 30; i++) { a.update(0, 0, 0, { id: 'death', t: 5, touch: 1.6, total: 5 }, 0.1); b.update(0, 0, 0, { id: 'kind', t: 3.4, touch: 3.4, total: 6.8 }, 0.1); }
  a.world.forEach((v, i) => assert.ok(Math.abs(v - b.world[i]) < 0.05, `${i}: ${v} и ${b.world[i]}`));
});
test('каждый сигнал деда из sim слышен', () => {
  const cues = new Set([...readFileSync('src/sim/boss/stump/index.ts', 'utf8').matchAll(/'(stump\.(?:wake|hide|sprout|call|fist|crash|bump))'/g)].map((m) => m[1]));
  assert.ok(cues.size >= 7);
  for (const c of cues) assert.ok(look.sounds![`cue.${c}`], c);
});
