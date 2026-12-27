import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { LIMIT, pickFolder, Store } from './store.js';

const fresh = (t) => { const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lantern é ')); t.after(() => fs.rmSync(dir, { recursive: true, force: true })); return new Store(path.join(dir, 'saves')); };
const all = (s) => [0, 1, 2, 3].map((n) => s.load('slot1', n));

test('the current file and three copies, newest first', (t) => {
  const s = fresh(t);
  assert.equal(s.load('slot1'), null);
  for (let i = 1; i <= 5; i++) s.save('slot1', `é ${i}`);
  assert.deepEqual(all(s), ['é 5', 'é 4', 'é 3', 'é 2']);
  assert.deepEqual(s.backups('slot1').map((b) => b.n), [1, 2, 3]);
  s.remove('slot1');
  assert.deepEqual([all(s), s.backups('slot1'), fs.readdirSync(s.dir)], [[null, null, null, null], [], []]);
});

test('foreign key, too big and no folder: a clear code, the old file is whole', (t) => {
  const s = fresh(t);
  s.save('slot1', 'whole');
  for (const key of ['../x', '', 'A', 'a'.repeat(33), 5]) assert.throws(() => s.save(key, ''), /badkey/);
  assert.throws(() => s.load('slot1', 4), /badkey/);
  assert.throws(() => s.save('slot1', 'a'.repeat(LIMIT + 1)), /toobig/);
  assert.equal(s.load('slot1'), 'whole');
  fs.writeFileSync(path.join(s.dir, 'wall'), '');
  assert.throws(() => new Store(path.join(s.dir, 'wall')).save('slot1', 'x'), /io/);
});

test('a cut between the copy and the replacement makes no duplicate copies', (t) => {
  const s = fresh(t);
  s.save('slot1', 'one'); s.save('slot1', 'two');
  fs.copyFileSync(s.file('slot1'), s.file('slot1', 1));
  s.save('slot1', 'three');
  assert.deepEqual(all(s).slice(0, 3), ['three', 'two', null]);
});

test('saves of version 1.0.0 are found under the old name, a new folder wins', (t) => {
  const { dir } = fresh(t), now = path.join(dir, 'new'), old = path.join(dir, 'old');
  assert.equal(pickFolder(now, old), now);
  fs.mkdirSync(old, { recursive: true });
  assert.equal(pickFolder(now, old), old);
  fs.mkdirSync(now);
  assert.equal(pickFolder(now, old), now);
});
