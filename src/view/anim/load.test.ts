import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { packModel, type Model } from '../render/model.ts';
import { keepModels, loadModel } from './load.ts';

const file = (): ArrayBuffer => {
  const one = { position: new Int16Array(12), normal: new Int8Array(12), color: new Uint8Array(12), bake: new Uint8Array(12), paint: new Int16Array(12), index: new Uint16Array(3) }, b = packModel({ radius: 1, lods: [{ solid: one }, { solid: one }] });
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
};
const bytes = (m: Model): number => m.lods[1].solid!.position.length, real = globalThis.fetch;
afterEach(() => { globalThis.fetch = real; });

test("a new place frees the previous one's model memory at once, shared ones and hero items untouched", async () => {
  let asked = 0;
  globalThis.fetch = async () => { asked++; return new Response(file()); };
  const [old, shared, worn] = await Promise.all(['mobs/forest/eg', 'common/stone', 'armor/jacket'].map((n) => loadModel(n)));
  keepModels(['common/stone', 'mobs/swamp/zhaba']);
  await new Promise((ok) => setImmediate(ok));
  assert.deepEqual([bytes(old), bytes(shared), bytes(worn)], [0, 12, 12]);
  assert.equal(await loadModel('common/stone'), shared);
  assert.equal(asked, 3);
  assert.equal(bytes(await loadModel('mobs/forest/eg')), 12, 'returned to the previous place: the file is read again');
  assert.equal(asked, 4);
});
