import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FADE, makeOutput, PATIENCE } from './output.ts';

/** Fake context: records what was done to it. stuck: suspend does not respond. */
function fake(stuck = false) {
  const log: string[] = [], bus = new EventTarget();
  const turn = (state: string, word: string) => async (): Promise<void> => { log.push(word); if (stuck) await new Promise(() => {}); c.state = state; bus.dispatchEvent(new Event('statechange')); };
  const c = { state: 'running', currentTime: 0, addEventListener: bus.addEventListener.bind(bus), suspend: turn('suspended', 'suspend'), resume: turn('running', 'resume'), close: turn('closed', 'close') };
  return { c, log, out: makeOutput(() => c as unknown as AudioContext) };
}
const soon = (): Promise<void> => new Promise((ok) => { setImmediate(ok); });

test('output: fade, stop, close, and sound never opens again', async () => {
  const { c, log, out } = fake(), from = performance.now();
  out.open();
  const done = out.close(() => log.push('fade'));
  assert.equal(out.close(), done, 'second exit waits for the first');
  out.set({ away: false }); out.revive(); out.again();
  await done;
  assert.deepEqual(log, ['fade', 'suspend', 'close']);
  assert.ok(performance.now() - from >= FADE - 2);
  assert.equal(out.open(), null);
  assert.equal(c.state, 'closed');
  out.reset();
  assert.ok(out.open(), 'exit failed: sound opens again');
});

test('hung sound delays exit no longer than the limit, and without sound there is nothing to wait for', async () => {
  const { out } = fake(true), from = performance.now();
  await out.close();
  assert.ok(performance.now() - from < 50);
  out.open();
  await out.close();
  const took = performance.now() - from;
  assert.ok(took > PATIENCE - 5 && took < PATIENCE + 300, `${took} ms`);
});

test('fade error and suspend failure do not block exit', async () => {
  const { c, out } = fake();
  c.suspend = () => Promise.reject(new Error('none'));
  out.open();
  await out.close();
  assert.equal(c.state, 'closed');
  const bad = fake();
  bad.out.open();
  await bad.out.close(() => { throw new Error('none'); });
  assert.equal(bad.c.state, 'closed');
});

test('silent in another window, minimized and on quiet pause, then returns', async () => {
  const { c, out } = fake();
  out.open();
  for (const [o, state] of [[{ away: true }, 'suspended'], [{ background: true }, 'running'], [{ hidden: true }, 'suspended'], [{ hidden: false }, 'running'], [{ rest: true }, 'suspended'], [{ rest: false, away: false }, 'running']] as const) {
    out.set(o); await soon();
    assert.equal(c.state, state, JSON.stringify(o));
  }
});

test('headphone change: sound moves itself, even when WebKit kept quiet about it', async () => {
  const { c, log, out } = fake();
  out.open();
  out.again(); await soon();
  assert.deepEqual([c.state, log[0], log.at(-1)], ['running', 'suspend', 'resume']);
  c.state = 'interrupted'; out.revive(); await soon();
  assert.equal(c.state, 'running');
  log.length = 0;
  for (let i = 0; i < 240; i++) out.watch();
  await soon();
  assert.deepEqual([log[0], log.at(-1)], ['suspend', 'resume'], 'clock stopped: try again');
  out.set({ away: true }); await soon(); log.length = 0;
  out.again(); await soon();
  assert.deepEqual(log, [], 'do not wake in another window');
});
