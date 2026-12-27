import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { HostError, macHost, memoryHost, serveHost, toHostError } from './host.ts';
import type { Host } from './host.ts';
import { makeLoop } from './loop.ts';

test('loop: even ticks, smoothing, no catch-up after a pause', () => {
  let steps = 0, alpha = 0;
  const loop = makeLoop(() => steps++, (a) => { alpha = a; });
  for (let i = 0; i <= 60; i++) loop.frame((i * 1000) / 60);
  assert.equal(steps, 60);
  for (let i = 1; i <= 144; i++) loop.frame(1000 + (i * 1000) / 144);
  assert.ok(Math.abs(steps - 120) <= 1);
  assert.ok(alpha >= 0 && alpha <= 1);
  const before = steps;
  loop.frame(60000);
  assert.equal(steps - before, 5);
  loop.paused = true;
  loop.frame(61000);
  assert.equal(steps - before, 5);
});

/** One scenario for all implementations. */
async function scenario(host: Host): Promise<void> {
  assert.equal(await host.load('slot1'), null);
  for (const text of ['one', 'two', 'three', 'four', 'five']) await host.save('slot1', text);
  assert.equal(await host.load('slot1'), 'five');
  assert.equal(await host.load('slot1', 1), 'four');
  assert.equal(await host.load('slot1', 3), 'two');
  assert.deepEqual((await host.backups('slot1')).map((b) => b.n), [1, 2, 3]);
  await assert.rejects(host.save('Foreign', 'x'), (e) => e instanceof HostError && e.code === 'badkey');
  await host.remove('slot1');
  assert.equal(await host.load('slot1'), null);
  assert.deepEqual(await host.backups('slot1'), []);
}

test('host in memory', () => scenario(memoryHost()));

test('Mac shell host: messages per contract, error as string and object', async () => {
  const inner = memoryHost(), target = new EventTarget();
  const post = async (m: object): Promise<unknown> => {
    const q = m as { op: string; key: string; text: string; backup: number };
    try {
      if (q.op === 'load') return await inner.load(q.key, q.backup);
      if (q.op === 'save') return await inner.save(q.key, q.text).then(() => true);
      if (q.op === 'remove') return await inner.remove(q.key).then(() => true);
      if (q.op === 'backups') return await inner.backups(q.key);
    } catch (e) { throw (e as HostError).code; }
    throw 'badop';
  };
  const host = macHost(post, target);
  await scenario(host);
  assert.equal(toHostError('nospace').code, 'nospace');
  assert.equal(toHostError(new Error('nospace')).code, 'nospace');
  assert.equal(toHostError(new Error('something else')).code, 'io');
  let got = '';
  host.listen((e) => { got = e.type; });
  target.dispatchEvent(new CustomEvent('host', { detail: { type: 'before-quit' } }));
  assert.equal(got, 'before-quit');
});

const serve = join(import.meta.dirname, '../../shell/serve.py');
// The shell folder may not exist yet, T21 checks the server itself.
test('host via serve.py', { skip: !existsSync(serve) }, async (t) => {
  const dir = join(import.meta.dirname, '../../.cache/host-test');
  mkdirSync(dir, { recursive: true });
  const saves = mkdtempSync(join(dir, 's-'));
  writeFileSync(join(saves, 'index.html'), '');
  const server = spawn('python3', [serve, '--dist', saves], { env: { ...process.env, FONAR_SAVES: join(saves, 'saves') }, stdio: ['ignore', 'pipe', 'inherit'] });
  t.after(() => { server.kill(); rmSync(saves, { recursive: true, force: true }); });
  const url = await new Promise<string>((ok, no) => {
    server.stdout.once('data', (d: Buffer) => ok(d.toString().trim().replace(/\/$/, '')));
    server.once('exit', () => no(new Error('serve.py did not start')));
  });
  const host = serveHost(url), info = await host.info();
  assert.equal(info.kind, 'serve');
  assert.equal(info.version, 1);
  await scenario(host);
  const closed = new Promise((ok) => server.once('exit', ok));
  await host.quit();
  await closed;
});
