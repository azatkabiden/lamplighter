import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { gunzipSync } from 'node:zlib';
import { data } from '../../data/index.ts';
import { camp } from '../../data/worlds/camp.ts';
import { Mob } from '../anim/clips.ts';
import { unpackModel } from '../render/model.ts';
import { find } from '../stage/book.ts';
import { ACTS } from './acts.ts';
import { beast } from './beasts.ts';
import { look } from './index.ts';
import { puppet } from './puppet.ts';

const model = (name: string) => { const b = readFileSync(join(import.meta.dirname, '../../../public/models', `${name}.bin`)); return unpackModel(new Uint8Array(b[0] === 0x1f ? gunzipSync(b) : b).slice().buffer); };
const { spots } = camp.layouts[0];

test('every camp spot and decoration has its own look, no placeholders', () => {
  for (const s of spots) {
    if (s.kind === 'start') continue;
    const name = s.tags!.find((t) => !t.includes('=') && t !== 'solid')!, section = s.kind === 'npc' ? 'people' : s.kind === 'block' ? 'walls' : s.kind === 'prop' ? 'props' : 'decor';
    const l = find(section, name, 'camp');
    assert.ok(l, `${section}.${name}`);
    for (const m of [l.model, ...(l.uses ?? []), ...(l.parts ?? []).map((p) => p.model)].flat()) if (m) { assert.ok(!m.startsWith('@'), `${name}: placeholder ${m}`); assert.ok(model(m).lods.length, m); }
  }
  assert.equal(spots.filter((s) => s.tags?.some((t) => t.startsWith('decor.'))).length, Object.keys(data.decor).length);
});

test('the pre-purchase marking stands exactly where its decoration goes', () => {
  const lots = spots.filter((s) => s.tags?.includes('lot'));
  assert.equal(lots.length, 2);
  for (const l of lots) { const id = l.tags!.find((t) => t.startsWith('free='))!.slice(5), own = spots.find((s) => s.tags?.includes(`decor.${id}`)); assert.deepEqual([own?.x, own?.z], [l.x, l.z], id); }
});

test('residents and cats stand on the ground in any motion and keep their bones', () => {
  const cats = look.people!.cat.uses!, all = [...Object.keys(ACTS).map((k) => `people/${k}`), 'people/galka', ...cats];
  for (const name of all) {
    const who = name.slice(7), bones = model(name).bones!, kind = ACTS[who] ? puppet(bones, ACTS[who], 1.3) : beast(bones, who !== 'galka'), feet = bones.map((b, i) => [b.name, i] as const).filter(([n]) => /^(foot|leg|fl2|bl2)/.test(n));
    assert.ok(feet.length >= 2, who);
    for (const act of Object.keys(kind.clips)) for (let i = 0; i < 12; i++) {
      const m = new Mob(kind); m.update(0, 0, 0, { id: act, t: i / 12 + 1, touch: 1, total: 2 }, 0); m.update(0, 0, 0, { id: act, t: i / 12 + 1, touch: 1, total: 2 }, 1);
      assert.ok(m.world.every(Number.isFinite), `${who}.${act}`);
      const low = Math.min(...feet.map(([, b]) => m.world[b * 12 + 7] - bones[b].at[1]));
      assert.ok(low > -0.2 && low < 0.16, `${who}.${act} ${i / 12}: ${low.toFixed(3)}`);
    }
  }
});
