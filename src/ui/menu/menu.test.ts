// Menu words and rules without a browser.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { data } from '../../data/index.ts';
import type { Card, SlotInfo } from './host.ts';
import { LEVELS as LIST, beacons, cardPlace, placeOf, REFUSAL, spent, when } from './words.ts';
import { places } from './saves.ts';
import { latest, trouble } from './title.ts';
import { makeOptions, OPTIONS, TABS } from './options.ts';
import { LANDS, NODES, WORLDS } from './art.ts';

const flat = (t: string): string => t.replaceAll('\u00a0', ' ');

test('the map has room for all levels and lands', () => {
  assert.equal(LIST.length, 15);
  assert.deepEqual(LIST.map((l) => l.number), [...Array(15).keys()]);
  assert.equal(new Set(LIST.map((l) => NODES[l.number].join())).size, 15);
  assert.deepEqual([...new Set(LIST.map((l) => l.world))], [...WORLDS]);
  for (const w of WORLDS) assert.ok(LANDS[w] && data.worlds[w].name);
});

test('time and count in words', () => {
  assert.deepEqual([0, -5, 59, 60, 3599, 3600, 4320, 359_999, 360_000, 4_723_200].map((s) => flat(spent(s))), ['less than a minute', 'less than a minute', 'less than a minute', '1 min', '59 min', '1 h', '1 h 12 min', '99 h 59 min', '100 h', '1,312 h']);
  const now = new Date(2026, 0, 1, 0, 30).getTime(), at = (...a: [number, number, number, number, number]): string => flat(when(new Date(...a).getTime(), now));
  assert.equal(at(2026, 0, 1, 0, 5), 'today at 0:05');
  assert.equal(at(2025, 11, 31, 23, 59), 'yesterday at 23:59');
  assert.equal(at(2025, 11, 30, 12, 0), 'December 30, 2025');
  assert.equal(flat(when(new Date(2026, 4, 12).getTime(), new Date(2026, 6, 1).getTime())), 'May 12');
  assert.equal(when(0), 'at an unknown time');
  assert.equal(when(NaN), 'at an unknown time');
  assert.deepEqual([1, 2, 5, 11, 21, 45].map((n) => flat(beacons(n))), ['1 beacon', '2 beacons', '5 beacons', '11 beacons', '21 beacons', '45 beacons']);
});

test("the game's place is named, another's level does not crash the menu", () => {
  const at = (kind: Card['kind'], level: string): string[] => [flat(cardPlace({ kind, level })), placeOf({ kind, level })];
  assert.deepEqual(at('camp', 'camp'), ['Camp', 'camp']);
  assert.deepEqual(at('abyss', 'floor-37'), ['The Abyss, floor 37', 'abyss']);
  assert.deepEqual(at('campaign', '1-1'), [data.levels['1-1'].name, 'forest']);
  assert.equal(at('trial', '1-1')[0], `Trial: ${data.levels['1-1'].name}`);
  assert.deepEqual(at('campaign', '9-9'), ['Unknown place', 'forest']);
  for (const l of LIST) assert.equal(placeOf({ kind: 'campaign', level: l.id }), l.world);
});

test('“Continue” takes the last intact game, the trouble is named', () => {
  const ok = (slot: 1 | 2 | 3, savedAt: number): SlotInfo => ({ slot, state: 'ok', savedAt, recovered: false, card: {} as Card });
  assert.equal(latest([ok(1, 5), ok(2, 9), ok(3, 7)])?.slot, 2);
  assert.equal(latest([{ slot: 1, state: 'error', code: 'io', copy: { card: {} as Card, savedAt: 99 } }, ok(2, 1), { slot: 3, state: 'future' }])?.slot, 2, 'a copy does not continue by itself');
  assert.equal(latest([{ slot: 1, state: 'empty' }]), null);
  assert.equal(trouble([ok(1, 1), { slot: 2, state: 'empty' }]), '');
  assert.match(trouble([{ slot: 2, state: 'broken' }]), /^Slot 2 is damaged/);
  assert.match(trouble([{ slot: 3, state: 'future' }]), /^Slot 3 was saved by a newer/);
  assert.match(trouble([{ slot: 1, state: 'error', code: 'io', copy: null }]), /^Slot 1 can't be read\./);
  assert.match(trouble([{ slot: 1, state: 'error', code: 'io', copy: { card: {} as Card, savedAt: 1 } }]), /there's a good copy/);
  assert.match(trouble([{ slot: 1, state: 'broken' }, { slot: 2, state: 'future' }, { slot: 3, state: 'broken' }]), /Slots 1, 2 and 3 won't open\./);
});

test('the list did not arrive at all: three unreadable slots, not free ones', async () => {
  const got = await places({ saves: { list: () => Promise.reject(new Error('io')), remove: async () => ({ state: 'ok' }) } });
  assert.deepEqual(got.map((it) => [it.slot, it.state]), [[1, 'error'], [2, 'error'], [3, 'error']]);
});

test('every refusal has its own words, retry only where it helps', () => {
  assert.deepEqual(Object.keys(REFUSAL).sort(), ['broken', 'busy', 'empty', 'error', 'future', 'taken']);
  assert.equal(new Set(Object.values(REFUSAL).map((r) => r.title + r.text)).size, 6);
  assert.deepEqual(Object.entries(REFUSAL).filter(([, r]) => r.again).map(([k]) => k).sort(), ['busy', 'error']);
});

test('settings: descriptions intact, written by section, a repeat writes nothing', () => {
  assert.equal(new Set(OPTIONS.map((d) => d.id)).size, OPTIONS.length);
  for (const d of OPTIONS) {
    assert.ok(TABS.some((t) => t.id === d.tab), d.id);
    if (d.kind === 'choice') assert.ok(d.items.some((it) => it.id === d.value), d.id);
    if (d.kind === 'slider') assert.ok(d.value >= d.min && d.value <= d.max && (d.value - d.min) % d.step === 0 && (d.max - d.min) % d.step === 0, d.id);
  }
  const box: Record<string, unknown> = {}, writes: string[] = [], calls: string[] = [], logs: string[][] = [writes, calls];
  const gear: object = new Proxy({}, { get: (_, name: string) => (...a: unknown[]) => { calls.push(name); return name === 'fullscreen' ? Promise.resolve(a[0]) : undefined; } });
  const keys = { read: () => ({ keys: { up: 'KeyW' }, mode: 'hold', assist: true }), doubles: () => [], label: String, capture: async () => null, cancelCapture() {} };
  const o = makeOptions({ get: (s) => box[s], set: (s, v) => { box[s] = v; writes.push(s); } }, gear as never, keys as never);
  assert.deepEqual(calls, [], 'touches nothing before start()');
  o.start();
  assert.ok(!(calls as string[]).includes('fullscreen'), 'does not throw out of fullscreen on launch');
  assert.deepEqual([...new Set(calls)].sort(), ['background', 'controls', 'fps', 'hints', 'lang', 'lessFlashes', 'look', 'numbers', 'outline', 'pace', 'quality', 'shake', 'volume']);
  assert.deepEqual(writes, []);
  o.set('music', 50); o.set('music', 50); o.set('music', 51);
  assert.deepEqual(writes, ['sound'], 'the same value is not written');
  o.set('assist', false);
  assert.deepEqual(writes, ['sound', 'controls']);
  assert.equal((box.controls as { assist: boolean }).assist, false);
  // Key reset is only keys.
  o.set('mode', 'press');
  o.bind('dodge', 'KeyF');
  o.reset('keys');
  assert.deepEqual(o.controls, { keys: { up: 'KeyW' }, mode: 'press', assist: false });
  assert.deepEqual(box.controls, o.controls);
  assert.equal(o.values.mode, 'press');
  // World rebuilt: what's named is given anew, the rest untouched, nothing written to disk.
  for (const l of logs) l.length = 0;
  o.renew('quality', 'shake');
  assert.deepEqual(logs, [[], ['quality', 'shake']]);
  logs[0].push('sound', 'controls');
  o.fullscreenIs(true); o.fullscreenIs(true);
  assert.deepEqual(writes, ['sound', 'controls', 'picture']);
});

test('quit finishes writing settings, but a silent disk does not hold it', async () => {
  const keys = { read: () => ({ keys: { bag: 'KeyQ', map: 'KeyM', pause: 'Escape', flash: 'KeyE' }, mode: 'hold', assist: true }), doubles: () => [], label: String, capture: async () => null, cancelCapture() {} };
  const make = (flush?: () => Promise<void>) => makeOptions({ get: () => undefined, set() {}, flush }, {} as never, keys as never);
  let done = false;
  await make(async () => { await new Promise((r) => setTimeout(r, 30)); done = true; }).flush();
  assert.ok(done, 'waited for the write');
  await make().flush();
  await make(() => Promise.reject(new Error('io'))).flush();
  const from = performance.now();
  await make(() => new Promise(() => {})).flush();
  assert.ok(performance.now() - from > 2000 && performance.now() - from < 6000);
  // Combat actions are silent on an open screen, only three take their keys.
  assert.deepEqual(['KeyQ', 'KeyM', 'Escape', 'KeyE'].map((c) => make().spare(c)), [false, false, false, true]);
});
