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

test('ходьба: длина 1 по диагонали, встречные клавиши гасят друг друга', () => {
  const s = makeState();
  s.down('KeyW'); s.down('KeyD');
  const i = s.read(at);
  assert.ok(Math.abs(Math.hypot(i.moveX, i.moveZ) - 1) < 1e-12);
  assert.ok(i.moveX > 0 && i.moveZ < 0);
  assert.deepEqual([i.aimX, i.aimZ], [3, -2]);
  s.down('KeyS'); s.up('KeyD');
  assert.deepEqual([s.read(at).moveX, s.read(at).moveZ], [0, 0]);
});

test('касание короче шага не теряется и отдаётся один раз', () => {
  const s = makeState();
  s.down('Space'); s.up('Space'); s.down('KeyA'); s.up('KeyA');
  const i = s.read(at), next = s.read(at);
  assert.deepEqual([i.pressed, i.held.dodge, i.moveX], [['dodge'], false, -1]);
  assert.deepEqual([next.pressed, next.moveX], [[], 0]);
});

test('повтор клавиши не нажимает заново, но возвращает ходьбу после потери фокуса', () => {
  const s = makeState();
  s.down('KeyQ'); s.down('KeyQ', true); s.down('KeyW');
  assert.deepEqual(s.read(at).pressed, ['flash']);
  s.release();
  assert.equal(s.read(at).moveZ, 0);
  s.down('KeyW', true); s.down('KeyQ', true);
  const i = s.read(at);
  assert.deepEqual([i.moveZ, i.held.flash, i.pressed], [-1, false, []]);
});

test('потеря фокуса бросает и несъеденные нажатия', () => {
  const s = makeState();
  s.down('Mouse0'); s.down('Space');
  s.release();
  const i = s.read(at);
  assert.deepEqual([i.pressed, i.held.melee], [[], false]);
});

test('Cmd бросает все клавиши и при нажатии, и при отпускании', () => {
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

test('режим «нажатие»: включил, выключил, другая рука перехватывает, E отпускается сама', () => {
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

test('переназначение: новая клавиша работает, старая нет, двойные видны и срабатывают обе', () => {
  const s = makeState(), c = controls();
  assert.deepEqual(doubles(c.keys), []);
  c.keys.dodge = 'KeyE';
  s.controls = c;
  assert.deepEqual(doubles(c.keys), [{ code: 'KeyE', actions: ['dodge', 'use'] }]);
  s.down('Space'); s.down('KeyE');
  assert.deepEqual(s.read(at).pressed, ['dodge', 'use']);
  assert.equal(DEFAULTS.dodge, 'Space');
});

test('настройки из файла: негодное заменяется обычным', () => {
  const c = readControls({ keys: { up: 'ArrowUp', dodge: 'MetaLeft', flash: 5, лишнее: 'KeyZ' }, mode: 'press', assist: 'да' });
  assert.deepEqual(c, { keys: { ...DEFAULTS, up: 'ArrowUp' }, mode: 'press', assist: true });
  for (const raw of [null, undefined, 1, 'x', [], { keys: null }]) assert.deepEqual(readControls(raw), controls());
  assert.ok(['KeyA', 'Mouse4', 'ShiftRight', 'Escape', 'Numpad0', 'ArrowUp'].every(bindable));
  assert.ok(!['MetaLeft', 'CapsLock', 'F5', 'F12', '', 'Unidentified'].some(bindable));
});

test('Ctrl+клик это правая кнопка, пока Ctrl свободен', () => {
  assert.equal(mouseCode(0, true, DEFAULTS), 'Mouse2');
  assert.equal(mouseCode(0, false, DEFAULTS), 'Mouse0');
  assert.equal(mouseCode(2, true, DEFAULTS), 'Mouse2');
  assert.equal(mouseCode(0, true, { ...DEFAULTS, dodge: 'ControlLeft' }), 'Mouse0');
});

test('подписи: русская раскладка узнаётся по одной клавише, латинская возвращается', () => {
  let changes = 0;
  const l = makeLabels(() => changes++);
  assert.deepEqual(['KeyQ', 'Space', 'Mouse2', 'Digit1', 'ShiftRight', 'Numpad4', 'Mouse3', 'ArrowUp'].map(l.label), ['Q', 'Пробел', 'ПКМ', '1', 'Правый Shift', 'Цифр. 4', 'Мышь 4', '↑']);
  l.learn('KeyW', 'ц');
  assert.deepEqual(['KeyW', 'KeyQ', 'KeyM'].map(l.label), ['Ц', 'Й', 'Ь']);
  l.learn('KeyQ', 'й'); l.learn('Digit1', '!'); l.learn('KeyE', 'Dead');
  assert.equal(changes, 1);
  l.learn('KeyE', 'e');
  assert.equal(l.label('KeyQ'), 'Q');
  l.adopt([['KeyQ', 'a'], ['KeyA', 'q'], ['KeyW', 'z']]);
  assert.deepEqual(['KeyQ', 'KeyA', 'KeyW', 'KeyD'].map(l.label), ['A', 'Q', 'Z', 'D']);
});

test('замедление боя: только в бою, от 80%, без рывка', () => {
  assert.deepEqual([0.5, 0.9, 2, NaN, 'x'].map(paceSetting), [0.8, 0.9, 1, 1, 1]);
  const pace = makePace();
  let last = 1;
  for (let i = 0; i < 60; i++) { const v = pace(0.8, true, 1 / 60); assert.ok(last - v < 0.012); last = v; }
  assert.equal(last, 0.8);
  for (let i = 0; i < 60; i++) last = pace(0.8, false, 1 / 60);
  assert.equal(last, 1);
});

test('настоящий цикл и бой: на бегу герой не дрожит в кадре при 30–144 к/с и на скорости 80%', () => {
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
    assert.ok(me.x > 0, 'герой бежал');
    // 0,001 м это 0,1 точки на 4K.
    assert.ok(high - low < 0.001, `${fps} к/с, скорость ${speed}: ${high - low} м`);
  }
});

test('негодный код не остаётся на действии ни из файла, ни из настроек на ходу', () => {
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
