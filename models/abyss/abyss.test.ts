import assert from 'node:assert/strict';
import { existsSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import { data } from '../../src/data/index.ts';
import { find } from '../../src/view/stage/book.ts';
import { placeModels } from '../../src/view/stage/fill.ts';
import type { Place } from '../../src/view/stage/types.ts';
import { look } from '../../src/view/worlds/abyss/index.ts';

test('Abyss models are baked, none extra', () => {
  const all = new Set(placeModels(look.places!.abyss!)), text = JSON.stringify(look);
  assert.deepEqual([...all].filter((m) => !existsSync(`public/models/${m}.bin`)), []);
  assert.deepEqual(readdirSync('public/models/abyss').map((f) => `abyss/${f.replace('.bin', '')}`).filter((m) => !all.has(m) && !text.includes(`"${m}"`)), []);
});

test('every item of the pieces is drawn both in its world and in the Abyss: no placeholders', () => {
  const SECTION = { decor: 'decor', block: 'walls', prop: 'props' } as const, bad = new Set<string>();
  for (const p of Object.values(data.pieces)) for (const s of p.layouts.flatMap((l) => l.spots)) {
    const section = SECTION[s.kind as keyof typeof SECTION], name = s.tags?.find((t) => !t.includes('=') && t !== 'solid');
    if (section && name) for (const place of [p.world, 'abyss'] as Place[]) { const l = find(section, name, place); if (!l || JSON.stringify(l).includes('"@')) bad.add(`${section}.${name}@${place}: ${p.id}`); }
  }
  assert.deepEqual([...bad], []);
});
