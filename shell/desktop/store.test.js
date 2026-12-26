import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { LIMIT, Store } from './store.js';

const fresh = (t) => { const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'фонарь ')); t.after(() => fs.rmSync(dir, { recursive: true, force: true })); return new Store(path.join(dir, 'saves')); };
const all = (s) => [0, 1, 2, 3].map((n) => s.load('slot1', n));

test('текущий файл и три копии, свежие первыми', (t) => {
  const s = fresh(t);
  assert.equal(s.load('slot1'), null);
  for (let i = 1; i <= 5; i++) s.save('slot1', `огонь ${i}`);
  assert.deepEqual(all(s), ['огонь 5', 'огонь 4', 'огонь 3', 'огонь 2']);
  assert.deepEqual(s.backups('slot1').map((b) => b.n), [1, 2, 3]);
  s.remove('slot1');
  assert.deepEqual([all(s), s.backups('slot1'), fs.readdirSync(s.dir)], [[null, null, null, null], [], []]);
});

test('чужой ключ, лишний размер и недоступная папка: понятный код, прежнее цело', (t) => {
  const s = fresh(t);
  s.save('slot1', 'цело');
  for (const key of ['../x', '', 'A', 'a'.repeat(33), 5]) assert.throws(() => s.save(key, ''), /badkey/);
  assert.throws(() => s.load('slot1', 4), /badkey/);
  assert.throws(() => s.save('slot1', 'a'.repeat(LIMIT + 1)), /toobig/);
  assert.equal(s.load('slot1'), 'цело');
  fs.writeFileSync(path.join(s.dir, 'wall'), '');
  assert.throws(() => new Store(path.join(s.dir, 'wall')).save('slot1', 'x'), /io/);
});

test('обрыв между копией и заменой не плодит одинаковых копий', (t) => {
  const s = fresh(t);
  s.save('slot1', 'раз'); s.save('slot1', 'два');
  fs.copyFileSync(s.file('slot1'), s.file('slot1', 1));
  s.save('slot1', 'три');
  assert.deepEqual(all(s).slice(0, 3), ['три', 'два', null]);
});
