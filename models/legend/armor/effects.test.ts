import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { test } from 'node:test';
import { sounds } from '../../../src/audio/legend/armor/index.ts';
import { data } from '../../../src/data/index.ts';
import { look } from '../../../src/view/legend/armor/index.ts';

const mine = Object.values(data.legends).filter((l) => l.slot === 'armor').map((l) => l.id);
const [book] = look.fx!, heard = look.sounds!, own = (names: object, id: string): string[] => Object.keys(names).filter((n) => n.split('.').includes(id));

test('every legendary armor has its own effect and sound, names match', () => {
  for (const id of mine) assert.ok(own(book.effects!, id).length && own(heard, id).length, id);
  for (const id of Object.values(heard)) assert.ok(sounds[id], `no sound ${id}`);
  assert.deepEqual(Object.keys(sounds).filter((id) => !Object.values(heard).includes(id)), [], 'a sound nobody calls');
  // A state held on the hero is always visible.
  assert.deepEqual(Object.keys(book.zones!).map((z) => z.slice(7)).sort(), ['beacon-door', 'blank-letter', 'first-fire', 'ignat-cloak', 'last-lamp', 'stone-word', 'tea-for-two', 'third-blow', 'wolf-shadow']);
  for (const m of [look.mobs!['legend.draft'].model, ...look.mobs!['legend.draft'].uses!]) assert.ok(existsSync(`public/models/${m}.bin`), m);
});
