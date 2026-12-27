import assert from 'node:assert/strict';
import { test } from 'node:test';
import { emptyInput, quiet } from '../../sim/examples/fight.ts';
import { makeRig } from '../../view/camera/index.ts';
import { makeLoop } from '../loop.ts';
import { bindable, controls, DEFAULTS, doubles, mouseCode, readControls } from './keys.ts';
import { makeLabels } from './labels.ts';
import { makePace, paceSetting } from './pace.ts';
import { makeState } from './state.ts';

const at = { x: 3, z: -2 };

test('walking: length 1 diagonally, opposite keys cancel out', () => {
  const s = makeState();
  s.down('KeyW'); s.down('KeyD');
  const i = s.read(at);
  assert.ok(Math.abs(Math.hypot(i.moveX, i.moveZ) - 1) < 1e-12);
  assert.ok(i.moveX > 0 && i.moveZ < 0);
  assert.deepEqual([i.aimX, i.aimZ], [3, -2]);
  s.down('KeyS'); s.up('KeyD');
  assert.deepEqual([s.read(at).moveX, s.read(at).moveZ], [0, 0]);
});

test('a tap shorter than a tick is not lost and is delivered once', () => {
  const s = makeState();
  s.down('Space'); s.up('Space'); s.down('KeyA'); s.up('KeyA');
  const i = s.read(at), next = s.read(at);
  assert.deepEqual([i.pressed, i.held.dodge, i.moveX], [['dodge'], false, -1]);
  assert.deepEqual([next.pressed, next.moveX], [[], 0]);
});

test('key repeat does not press again, but restores walking after focus loss', () => {
  const s = makeState();
  s.down('KeyQ'); s.down('KeyQ', true); s.down('KeyW');
  assert.deepEqual(s.read(at).pressed, ['flash']);
  s.release();
  assert.equal(s.read(at).moveZ, 0);
  s.down('KeyW', true); s.down('KeyQ', true);
  const i = s.read(at);
  assert.deepEqual([i.moveZ, i.held.flash, i.pressed], [-1, false, []]);
});

test('focus loss also drops unconsumed presses', () => {
  const s = makeState();
  s.down('Mouse0'); s.down('Space');
  s.release();
  const i = s.read(at);
  assert.deepEqual([i.pressed, i.held.melee], [[], false]);
});

test('Cmd releases all keys on press and on release', () => {
  for (const cmd of ['MetaLeft', 'MetaRight']) {
    const s = makeState();
    s.down('KeyW'); s.down('Mouse0'); s.down(cmd);
    let i = s.read(at);
    assert.deepEqual([i.moveZ, i.held.melee, i.pressed], [0, false, []]);
    s.down('KeyD'); s.up(cmd);
    i = s.read(at);
    assert.deepEqual([i.moveX, i.moveZ], [0, 0]);
    s.down('KeyW');
    assert.equal(s.read(at).moveZ, -1);
  }
});

test('“press” mode: on, off, the other hand takes over, E releases itself', () => {
  const s = makeState();
  s.controls = { ...controls(), mode: 'press' };
  const tap = (code: string): void => { s.down(code); s.up(code); };
  tap('Mouse0');
  assert.deepEqual(s.read(at).pressed, ['melee']);
  for (let n = 0; n < 600; n++) assert.ok(s.read(at).held.melee);
  tap('Mouse2');
  let i = s.read(at);
  assert.deepEqual([i.held.melee, i.held.ranged], [false, true]);
  tap('Mouse2');
  i = s.read(at);
  assert.deepEqual([i.held.ranged, i.pressed], [false, []]);
  tap('KeyE');
  let steps = 0;
  while (s.read(at).held.use) steps++;
  assert.equal(steps, 66);
  tap('Mouse0'); s.release();
  assert.equal(s.read(at).held.melee, false);
});

test('rebinding: new key works, old one does not, duplicates are visible and both fire', () => {
  const s = makeState(), c = controls();
  assert.deepEqual(doubles(c.keys), []);
  c.keys.dodge = 'KeyE';
  s.controls = c;
  assert.deepEqual(doubles(c.keys), [{ code: 'KeyE', actions: ['dodge', 'use'] }]);
  s.down('Space'); s.down('KeyE');
  assert.deepEqual(s.read(at).pressed, ['dodge', 'use']);
  assert.equal(DEFAULTS.dodge, 'Space');
});

test('settings from file: invalid ones are replaced with defaults', () => {
  const c = readControls({ keys: { up: 'ArrowUp', dodge: 'MetaLeft', flash: 5, extra: 'KeyZ' }, mode: 'press', assist: 'yes' });
  assert.deepEqual(c, { keys: { ...DEFAULTS, up: 'ArrowUp' }, mode: 'press', assist: true });
  for (const raw of [null, undefined, 1, 'x', [], { keys: null }]) assert.deepEqual(readControls(raw), controls());
  assert.ok(['KeyA', 'Mouse4', 'ShiftRight', 'Escape', 'Numpad0', 'ArrowUp'].every(bindable));
  assert.ok(!['MetaLeft', 'CapsLock', 'F5', 'F12', '', 'Unidentified'].some(bindable));
});

test('Ctrl+click is the right button while Ctrl is free', () => {
  assert.equal(mouseCode(0, true, DEFAULTS), 'Mouse2');
  assert.equal(mouseCode(0, false, DEFAULTS), 'Mouse0');
  assert.equal(mouseCode(2, true, DEFAULTS), 'Mouse2');
  assert.equal(mouseCode(0, true, { ...DEFAULTS, dodge: 'ControlLeft' }), 'Mouse0');
});

test('labels: Russian layout is recognized by one key, Latin comes back', () => {
  let changes = 0;
  const l = makeLabels(() => changes++);
  assert.deepEqual(['KeyQ', 'Space', 'Mouse2', 'Digit1', 'ShiftRight', 'Numpad4', 'Mouse3', 'ArrowUp'].map(l.label), ['Q', 'Space', 'RMB', '1', 'Right Shift', 'Num 4', 'Mouse 4', '↑']);
  l.learn('KeyW', 'ц');
  assert.deepEqual(['KeyW', 'KeyQ', 'KeyM'].map(l.label), ['Ц', 'Й', 'Ь']);
  l.learn('KeyQ', 'й'); l.learn('Digit1', '!'); l.learn('KeyE', 'Dead');
  assert.equal(changes, 1);
  l.learn('KeyE', 'e');
  assert.equal(l.label('KeyQ'), 'Q');
  l.adopt([['KeyQ', 'a'], ['KeyA', 'q'], ['KeyW', 'z']]);
  assert.deepEqual(['KeyQ', 'KeyA', 'KeyW', 'KeyD'].map(l.label), ['A', 'Q', 'Z', 'D']);
});

test('combat slowdown: only in combat, from 80%, no jerk', () => {
  assert.deepEqual([0.5, 0.9, 2, NaN, 'x'].map(paceSetting), [0.8, 0.9, 1, 1, 1]);
  const pace = makePace();
  let last = 1;
  for (let i = 0; i < 60; i++) { const v = pace(0.8, true, 1 / 60); assert.ok(last - v < 0.012); last = v; }
  assert.equal(last, 0.8);
  for (let i = 0; i < 60; i++) last = pace(0.8, false, 1 / 60);
  assert.equal(last, 1);
});

test('real loop and fight: running hero does not jitter in frame at 30–144 fps and 80% speed', () => {
  for (const fps of [30, 45, 60, 75, 90, 120, 144]) for (const speed of [1, 0.8]) {
    const s = quiet(), me = s.hero.actor(), rig = makeRig(), i = { ...emptyInput(), moveX: 1 };
    s.place(me, -19, 13);
    let low = Infinity, high = -Infinity, now = 0;
    const loop = makeLoop(() => s.step(i), (alpha, dt) => {
      const x = me.px + (me.x - me.px) * alpha;
      rig.update({ x, z: me.z, mouse: null, arena: false }, dt);
      if (now > 1500) { low = Math.min(low, x - rig.eye.x); high = Math.max(high, x - rig.eye.x); }
    });
    loop.speed = speed;
    for (; now < 5000; now += 1000 / fps) loop.frame(now);
    assert.ok(me.x > 0, 'hero ran');
    // 0.001 m is 0.1 pixel on 4K.
    assert.ok(high - low < 0.001, `${fps} fps, speed ${speed}: ${high - low} m`);
  }
});

test('invalid code does not stay on an action, from file or live settings', () => {
  for (const code of ['Foo', 'KeyAB', 'Mouse9', 'Mouse', 'Digit10', 'Numpad', 'BrowserBack', 'AudioVolumeUp', 'Power']) {
    assert.ok(!bindable(code), code);
    assert.equal(readControls({ keys: { dodge: code } }).keys.dodge, 'Space');
    const s = makeState();
    s.controls = { ...controls(), keys: { ...DEFAULTS, dodge: code } };
    s.down('Space');
    assert.deepEqual(s.read(at).pressed, ['dodge'], code);
  }
  for (const code of ['Digit0', 'NumpadEnter', 'Mouse4', 'AltRight', 'PageUp', 'IntlBackslash', 'Backquote', 'Slash', ...Object.values(DEFAULTS)]) assert.ok(bindable(code), code);
});
