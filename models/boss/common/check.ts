// Common boss checks: view, sound and attack names match, animations build on a real skeleton, bot fight outcomes are within norm.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import type { Bone } from '../../../src/view/render/model.ts';
import type { SoundContent } from '../../../src/audio/sfx/catalog.ts';
import { bossAttacks } from '../../../src/data/bosses.ts';
import { Mob, type MobKind } from '../../../src/view/anim/clips.ts';
import type { ViewContent } from '../../../src/view/stage/types.ts';
import { duel, LIMIT } from '../../../tools/bot/duel.ts';

/** clips: animations beyond attacks. death: [peak, total] of dying, breath: sleep breathing. */
export function checkLook(id: string, o: { look: ViewContent; sounds: SoundContent; kind: (bones: readonly Bone[]) => MobKind; bones: readonly Bone[]; clips: readonly string[]; death: readonly [number, number]; breath: number }): void {
  const { look, sounds, breath, death } = o, kind = o.kind(o.bones), attacks = bossAttacks.filter((a) => a.id.startsWith(`${id}.`)).map((a) => a.id);
  test(`${id}: every attack has a motion, the windup is heard, the moment of impact is visible`, () => {
    for (const a of attacks) { assert.ok(kind.clips[a], a); assert.ok(look.sounds![`windup.${a}`], a); assert.ok(look.fx![0].effects![`touch.${a}`], a); }
    for (const a of ['wake', 'rouse', 'change', 'stun', 'death', 'kind', ...o.clips]) assert.ok(kind.clips[a], a);
  });
  test(`${id}: every sound of the kind is in the set, every sound of the set gets played`, () => {
    const used = new Set(Object.values(look.sounds!));
    for (const s of used) assert.ok(sounds[s], s);
    for (const s of Object.keys(sounds)) assert.ok(used.has(s), s);
  });
  test(`${id}: models are baked`, () => {
    const things = [look.zones, look.props].flatMap((t) => Object.values(t ?? {})).flatMap((t) => [...(t.uses ?? []), ...(t.model ? [t.model].flat() : []), ...(t.parts ?? []).flatMap((q) => [q.model].flat())]);
    for (const n of [...Object.values(look.mobs!).flatMap((m) => [m.model, ...(m.uses ?? [])]), ...Object.values(look.shots ?? {}).map((s) => s.model), ...things]) assert.ok(existsSync(`public/models/${n}.bin`), n);
  });
  test(`${id}: death ends in the same pose that the kind sleep starts from`, () => {
    const a = new Mob(kind), b = new Mob(kind);
    for (let i = 0; i < 30; i++) { a.update(0, 0, 0, { id: 'death', t: death[1], touch: death[0], total: death[1] }, 0.1); b.update(0, 0, 0, { id: 'kind', t: breath, touch: breath, total: 2 * breath }, 0.1); }
    a.world.forEach((v, i) => assert.ok(Math.abs(v - b.world[i]) < 0.05, `${i}: ${v} and ${b.world[i]}`));
  });
  test(`${id}: sounds don't clip, aren't silent, start at once and end in silence; the windup lasts as long as the windup`, () => {
    for (const [name, s] of Object.entries(sounds)) for (let v = 0; v < 3; v++) {
      const wave = s.patch.render(v, s.peak!), top = (from: number, to: number): number => wave.subarray(from, to).reduce((m, x) => Math.max(m, Math.abs(x)), 0);
      assert.ok(wave.every(Number.isFinite) && top(0, wave.length) <= 0.891, name);
      assert.ok(top(0, 2646) > s.peak! * 0.03, name + ' starts with silence');
      assert.ok(top(wave.length - 60, wave.length) < s.peak! * 0.1, name + ' cuts off');
    }
    for (const a of bossAttacks.filter((q) => q.id.startsWith(`${id}.`))) { const time = Math.max(...sounds[look.sounds![`windup.${a.id}`]].patch.layers.map((l) => l.at + l.duration)); assert.ok(time <= a.windup + 0.05 && time > a.windup * 0.7, `${a.id}: ${time}`); }
  });
  test(`${id}: every signal from sim is heard`, () => {
    const code = readFileSync(`src/sim/boss/${id}/index.ts`, 'utf8'), cues = new Set([`${id}.wake`, ...[...code.matchAll(/emit\('cue', \{ id: ([^,]+(?:\? [^,]+)?),/g)].flatMap((m) => [...m[1].matchAll(/'([\w.-]+)'/g)].map((q) => q[1])), ...[...code.matchAll(/\bcue\(s, me, '([\w.-]+)'/g)].map((m) => m[1])]);
    assert.ok(cues.size >= 4, [...cues].join());
    for (const c of cues) assert.ok(look.sounds![`cue.${c}`], c);
  });
}

/** Fights on Dusk over 20 seeds: strong wins all, medium may fail once, weak at least half, no endless fights. */
export function checkFights(level: string): void {
  for (const [kind, wins] of [['medium', 19], ['strong', 20], ['weak', 10]] as const) test(`${level} ${kind}: at least ${wins} wins of 20, fight about 90–150 s`, () => {
    const all = Array.from({ length: 20 }, (_, i) => duel(level, 'dusk', kind, i + 1).time), won = all.filter((t) => t > 0 && t < LIMIT).sort((a, b) => a - b), text = all.map((t) => t.toFixed(0)).join(' '), middle = won[won.length >> 1];
    assert.ok(!all.includes(LIMIT), `endless fight: ${text}`);
    assert.ok(won.length >= wins, `${won.length}: ${text}`);
    assert.ok(middle >= 90 && middle <= 150, `median ${middle}: ${text}`);
    // Weapon and charms differ per seed: the spread around the middle is theirs, not the boss's.
    assert.ok(won[0] > 70 && won[won.length - 1] <= (kind === 'weak' ? 180 : 175), text);
  });
}
