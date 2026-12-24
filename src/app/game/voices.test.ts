import assert from 'node:assert/strict';
import { test } from 'node:test';
import { catalog } from '../../audio/sfx/catalog.ts';
import { pitches } from '../../audio/sfx/synth.ts';
import { makeVoices } from './voices.ts';

const until = async (ready: () => boolean): Promise<void> => { for (let i = 0; i < 400 && !ready(); i++) await new Promise((ok) => setTimeout(ok, 5)); assert.ok(ready()); };

test('варианты звука живут одно место: на новом от каждого остаётся один, а прозвучавший снова получает все', async () => {
  for (const id of [...catalog.keys()].slice(3)) catalog.delete(id);
  const [first, second] = [...catalog.keys()], context = { createBuffer: (_: number, length: number) => ({ length, copyToChannel() {} }) } as unknown as AudioContext;
  const { buffers, played, trim } = makeVoices(context), count = (id: string): number => buffers.get(id)?.length ?? 0;
  await until(() => buffers.size === 3);
  played(first);
  await until(() => count(first) === pitches.length);
  const main = buffers.get(first)![0];
  played(second);
  trim();
  await new Promise((ok) => setTimeout(ok, 60));
  assert.deepEqual([...buffers.values()].map((l) => l.length), [1, 1, 1], 'начатое для прежнего места тоже отменено');
  assert.equal(buffers.get(first)![0], main);
  played(first);
  await until(() => count(first) === pitches.length);
});
