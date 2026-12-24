import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { PerkBehaviour } from '../../core/hooks.ts';
import { PI } from '../../core/math.ts';
import { quiet } from '../examples/fight.ts';
import { arena, held, probe, run, strike, wear } from './probe.test.ts';

const near = (a: number, b: number, eps = 1e-6): void => assert.ok(Math.abs(a - b) <= eps, `${a} вместо ${b}`);

test('ходьба 5,2 м/с, разгон и остановка 0,1 с, движение с первого шага', () => {
  const s = arena(), me = s.hero.actor();
  run(s, 1, { moveX: 1 });
  assert.ok(me.x > 0);
  run(s, 5, { moveX: 1 });
  let x = me.x;
  run(s, 30, { moveX: 1 });
  near(me.x - x, 2.6);
  run(s, 3);
  assert.ok(me.move.x > 0 && me.move.x < 1);
  run(s, 3);
  x = me.x;
  run(s, 5);
  assert.equal(me.x, x);
});

test('по диагонали не быстрее', () => {
  const s = arena(), me = s.hero.actor();
  run(s, 10, { moveX: 1, moveZ: 1 });
  const { x, z } = me;
  run(s, 12, { moveX: 1, moveZ: 1 });
  near(Math.sqrt((me.x - x) ** 2 + (me.z - z) ** 2), 1.04);
});

test('гололёд: разгон за env.accel', () => {
  const s = arena(), me = s.hero.actor();
  s.w.env.accel = 0.5;
  run(s, 15, { moveX: 1 });
  near(me.move.x, 0.5);
});

test('во время удара 40% скорости, у меча 60%, у кинжалов и перчаток 80%, у топора 0', () => {
  for (const [family, share] of [['hammer', 0.4], ['sword', 0.6], ['daggers', 0.8], ['gloves', 0.8], ['axe', 0]] as const) {
    const s = arena(), me = s.hero.actor();
    wear(s, 'melee', family);
    run(s, 10, { moveX: 1, held: held('melee') });
    const x = me.x;
    run(s, 5, { moveX: 1, held: held('melee') });
    near(me.x - x, (5.2 * share * 5) / 60);
  }
});

test('лицом по ходу вне боя, к курсору в бою; стоя вне боя не вертится', () => {
  const s = arena(), me = s.hero.actor();
  run(s, 20, { moveZ: 1, aimX: 9, aimZ: 0 });
  near(me.face, PI / 2);
  run(s, 20, { aimX: 9, aimZ: 0 });
  near(me.face, PI / 2);
  strike(s, 1);
  run(s, 20, { moveZ: 1, aimX: -90, aimZ: me.z });
  assert.ok(Math.abs(me.face) > 3.1);
});

test('после удара и выстрела вне боя лицо держится прицела 0,6 с и пока зажата кнопка, потом плавно возвращается к бегу', () => {
  for (const [slot, family] of [['ranged', 'crossbow'], ['ranged', 'bow'], ['melee', 'sword']] as const) for (const long of [false, true]) {
    const s = arena(), me = s.hero.actor(), side = { moveZ: 1, aimX: 500, aimZ: 0 };
    wear(s, slot, family);
    run(s, 20, side);
    near(me.face, PI / 2);
    run(s, 1, { ...side, pressed: [slot], held: held(slot) });
    // первый болт или замах мог уйти на следующем шаге
    let idle = 0;
    for (let k = 0; k < 60; k++) {
      run(s, 1, { ...side, held: long ? held(slot) : held() });
      if (k > 12) assert.ok(Math.abs(me.face) < 0.2, `${family}, шаг ${k}: лицо ушло на ${me.face.toFixed(2)}`);
      idle = me.action || me.restUntil > s.w.time ? 0 : idle + 1;
      if (!long && idle > 30) break;
    }
    let most = 0, last = me.face, n = 0;
    for (; n < 120 && PI / 2 - me.face > 1e-6; n++) { run(s, 1, side); most = Math.max(most, Math.abs(me.face - last)); last = me.face; }
    near(me.face, PI / 2);
    assert.ok(most < 0.31, `${family}: за шаг повернулся на ${most.toFixed(2)}`);
  }
});

test('перекат: 4 м за 0,38 с, по ходу, а без хода к курсору', () => {
  for (const i of [{ moveX: 0, moveZ: -1, aimX: 5, aimZ: 0 }, { aimX: 0, aimZ: -5 }]) {
    const s = arena(), me = s.hero.actor();
    run(s, 22, { ...i, pressed: ['dodge'] });
    assert.ok(me.z > -4 && me.drive);
    run(s, 1, i);
    near(me.z, -4);
    near(me.x, 0);
  }
});

test('перекат с курсором на самом герое идёт туда, куда он смотрит', () => {
  const s = arena(), me = s.hero.actor();
  me.face = PI / 2;
  run(s, 23, { aimX: 0, aimZ: 0, pressed: ['dodge'] });
  near(me.z, 4);
});

test('неуязвимость только первые 0,25 с переката', () => {
  for (const [steps, hurt] of [[1, false], [14, false], [16, true], [21, true]] as const) {
    const s = arena(), me = s.hero.actor();
    run(s, steps, { pressed: ['dodge'] });
    strike(s, 10);
    const seen = run(s, 1);
    assert.equal(me.hp < me.maxHp, hurt, `шаг ${steps}`);
    assert.equal(seen.some((e) => e.type === 'dodgedThrough'), !hurt);
  }
});

test('перекат сквозь врага: крючок один раз на врага, dodgeStart и dodgeEnd парой', () => {
  const calls: string[] = [];
  const spy: PerkBehaviour = {
    dodgeStart() { calls.push('start'); }, dodgeEnd() { calls.push('end'); }, dodgePass(_s, _me, _p, a) { calls.push(`pass ${a.x}`); }, dodgeThrough() { calls.push('through'); },
  };
  const s = quiet({ extra: [probe, { perks: { spy } }] }), me = s.hero.actor();
  s.addPerk(me, 'spy');
  const foes = [s.ai.spawn('dummy', 1.5, 0), s.ai.spawn('dummy', 2.8, 0)];
  strike(s, 5);
  run(s, 40, { moveX: 1, pressed: ['dodge'] });
  assert.ok(me.x > 4);
  assert.deepEqual(calls, ['start', 'through', `pass ${foes[0].x}`, `pass ${foes[1].x}`, 'end']);
});

test('два заряда, каждый возвращается за 2,5 с по очереди', () => {
  const s = arena(), h = s.w.hero;
  run(s, 23, { pressed: ['dodge'] });
  run(s, 23, { pressed: ['dodge'], aimX: -9 });
  assert.equal(h.dodge.charges, 0);
  const seen = run(s, 23, { pressed: ['dodge'] });
  assert.ok(!seen.some((e) => e.type === 'dodge'));
  run(s, 149 - 69);
  assert.equal(h.dodge.charges, 0);
  run(s, 3);
  assert.equal(h.dodge.charges, 1);
  run(s, 147);
  assert.equal(h.dodge.charges, 1);
  run(s, 4);
  assert.equal(h.dodge.charges, 2);
  assert.equal(h.dodge.refillAt, 0);
  run(s, 600);
  assert.equal(h.dodge.charges, 2);
});

test('нажатое в любой миг переката срабатывает, как только он кончился: удар, выстрел, вспышка, второй перекат', () => {
  for (const [button, type] of [['melee', 'swing'], ['ranged', 'shot'], ['flash', 'flash'], ['dodge', 'dodge']] as const) for (const at of [1, 8, 15, 22]) {
    const s = arena();
    s.w.hero.flash = 100;
    run(s, at, { pressed: ['dodge'] });
    const early = run(s, 24 - at, { pressed: [button], aimX: -9 }).filter((e) => e.type === type).length, seen = run(s, 2, { aimX: -9 }).filter((e) => e.type === type).length;
    assert.equal(early + seen, 1, `${button} на шаге ${at}: ${early}, ${seen}`);
  }
});

test('помнится одно последнее нажатие, и только пока идёт действие и 0,15 с после', () => {
  const s = arena();
  run(s, 2, { pressed: ['dodge'] });
  run(s, 2, { pressed: ['melee'] });
  const seen = [...run(s, 1, { pressed: ['ranged'] }), ...run(s, 40)];
  assert.deepEqual(['shot', 'swing'].map((t) => seen.filter((e) => e.type === t).length), [1, 0]);
  // Второй перекат без заряда: ждёт конца первого и ещё 0,15 с, а не до самого возврата заряда.
  const t = arena();
  t.w.hero.dodge.charges = 1;
  run(t, 3, { pressed: ['dodge'] });
  assert.equal([...run(t, 1, { pressed: ['dodge'], aimX: -9 }), ...run(t, 200)].filter((e) => e.type === 'dodge').length, 0);
});

test('перекат в стену: ближе 25° к прямому гаснет и возвращает заряд вместе с защитой, под углом едет вдоль неё не меньше 60%', () => {
  const roll = (deg: number, x = 0.8): { far: number; charges: number; safe: boolean; steps: number } => {
    const s = arena(), me = s.hero.actor(), a = (deg / 180) * PI;
    s.map.walls.push({ x: 1.5, z: -9, x2: 1.5, z2: 9, r: 0.3, low: false });
    s.w.navVersion++;
    s.place(me, x, 0);
    let steps = 0;
    const move = { moveX: Math.cos(a), moveZ: Math.sin(a) };
    run(s, 1, { pressed: ['dodge'], ...move });
    while (me.data.roll && steps++ < 40) run(s, 1, move);
    return { far: Math.hypot(me.x - x, me.z), charges: s.w.hero.dodge.charges, safe: me.safeUntil > s.w.time, steps };
  };
  for (const deg of [0, 10, 20]) { const r = roll(deg); assert.ok(r.far < 0.3 && r.charges === 2 && !r.safe, `${deg}°: ${JSON.stringify(r)}`); }
  for (const deg of [30, 45, 60, 80]) { const r = roll(deg); assert.ok(r.far > 2.4 && r.charges === 1, `${deg}°: ${JSON.stringify(r)}`); }
  assert.equal(roll(0, -1).charges, 1, 'докатился до стены: перекат был');
});

test('нажатие в последний кадр переката: следующий начинается без паузы', () => {
  const s = arena();
  run(s, 22, { pressed: ['dodge'] });
  run(s, 1, { pressed: ['dodge'], aimX: -9 });
  assert.equal(s.w.hero.dodge.charges, 1);
  const seen = run(s, 1, { aimX: -9 });
  assert.ok(seen.some((e) => e.type === 'dodge'));
});

test('перекат прерывает удар до касания и после', () => {
  for (const steps of [3, 14]) {
    const s = arena(), me = s.hero.actor();
    run(s, steps, { pressed: ['melee'] });
    assert.equal(me.action?.phase, steps === 3 ? 'windup' : 'tail');
    const seen = run(s, 1, { pressed: ['dodge'] });
    assert.ok(!me.action && seen.some((e) => e.type === 'dodge'));
  }
});

test('перекат вырывает из хватки, но не прерывает чужой рывок', () => {
  const s = arena(), me = s.hero.actor();
  s.nav.pull(me, 3, 0, 1);
  assert.ok(run(s, 1, { moveX: -1, pressed: ['dodge'] }).some((e) => e.type === 'dodge'));
  const b = arena();
  b.nav.dash(b.hero.actor(), 3, 0, 1);
  assert.ok(!run(b, 1, { moveX: -1, pressed: ['dodge'] }).some((e) => e.type === 'dodge'));
});

test('E: нажатие, удержание, сброс при отпускании, второй раз только после отпускания', () => {
  const s = arena(), h = s.w.hero;
  const lever = s.level.prop('test-lever', 1, 0), button = s.level.prop('button', 0, -1.6);
  run(s, 1);
  assert.equal(h.useProp, lever.id);
  near(h.useTime, 0.5);
  run(s, 29, { held: held('use') });
  run(s, 1);
  run(s, 29, { held: held('use') });
  assert.equal(lever.uses, 0);
  run(s, 1, { held: held('use') });
  assert.equal(lever.uses, 1);
  run(s, 90, { held: held('use') });
  assert.equal(lever.uses, 1);
  run(s, 1);
  run(s, 30, { held: held('use') });
  assert.equal(lever.uses, 2);
  lever.dead = true;
  run(s, 2);
  assert.equal(h.useProp, button.id);
  run(s, 5, { pressed: ['use'], held: held('use') });
  assert.equal(button.uses, 1);
  s.place(s.hero.actor(), 0, 3);
  run(s, 1);
  assert.equal(h.useProp, 0);
});

test('заморозка: ни шага, ни переката, нажатие дождётся конца', () => {
  const s = arena(), me = s.hero.actor();
  s.combat.status(me, { id: 'frozen', chance: 1, stacks: 1, time: 0.2, power: 0, scripted: false }, 0, 0);
  run(s, 8, { moveX: 1 });
  assert.equal(me.x, 0);
  assert.ok(run(s, 8, { moveX: 1, pressed: ['dodge'] }).some((e) => e.type === 'dodge'));
  assert.ok(me.x > 0);
});


test('E сквозь стену не действует: сундук вплотную за ней, рычаг на той её стороне', () => {
  for (const x of [1.6, 1.3]) for (const low of [false, true]) {
    const s = arena(), h = s.w.hero;
    s.level.wall({ def: 'try', x: 0.8, z: -3, x2: 0.8, z2: 3, r: 0.3, low });
    const p = s.level.prop('button', x, 0, { r: x > 1.5 ? 0.5 : 0.4 });
    run(s, 1, { pressed: ['use'] });
    assert.deepEqual([h.useProp, p.uses], [0, 0], `${x} ${low}`);
  }
});

test('E: сундук у стены, рычаг на стене и дверь в стене работают, прямо и сбоку', () => {
  for (const [name, x, r] of [['сундук', 1, 0.5], ['рычаг на грани', 1.5, 0.4], ['рычаг в стене', 1.7, 0.25], ['дверь', 1.8, 0.5], ['широкая дверь', 1.8, 2]] as const) {
    for (const z of [0, 1.2]) {
      const s = arena();
      s.level.wall({ def: 'try', x: 1.8, z: -3, x2: 1.8, z2: 3, r: 0.3 });
      const p = s.level.prop('button', x, 0, { r });
      s.place(s.hero.actor(), 0.5, z);
      run(s, 1, { pressed: ['use'] });
      assert.equal(p.uses, 1, `${name}, сбоку ${z}`);
    }
  }
});

test('E: дверь открывается с обеих сторон, за стеной выбирается доступный предмет, а не ближний', () => {
  for (const x of [0.5, 3.1]) {
    const s = arena();
    s.level.wall({ def: 'try', x: 1.8, z: -3, x2: 1.8, z2: 3, r: 0.3 });
    const p = s.level.prop('button', 1.8, 0);
    s.place(s.hero.actor(), x, 0);
    run(s, 1, { pressed: ['use'] });
    assert.equal(p.uses, 1);
  }
  const s = arena();
  s.level.wall({ def: 'try', x: 0.8, z: -3, x2: 0.8, z2: 3, r: 0.3 });
  s.level.prop('button', 1.6, 0);
  const open = s.level.prop('button', -1.8, 0);
  run(s, 1);
  assert.equal(s.w.hero.useProp, open.id);
});

test('E: одно удержание, одно дело; второе после отпускания или нового нажатия', () => {
  const s = arena(), a = s.level.prop('test-lever', 1, 0), b = s.level.prop('test-lever', -1.2, 0), c = s.level.prop('button', 0, 1.6);
  run(s, 31, { pressed: ['use'], held: held('use') });
  assert.equal(a.uses, 1);
  a.dead = true;
  run(s, 60, { held: held('use') });
  assert.deepEqual([s.w.hero.useProp, b.uses, c.uses], [b.id, 0, 0]);
  run(s, 1);
  run(s, 15, { held: held('use') });
  // Полдела на b, и он пропал: на соседа удержание не переходит.
  b.dead = true;
  const d = s.level.prop('test-lever', 1, 0);
  run(s, 60, { held: held('use') });
  assert.deepEqual([b.uses, c.uses, d.uses], [0, 0, 0]);
  run(s, 31, { pressed: ['use'], held: held('use') });
  assert.equal(d.uses, 1);
});

test('E: после нажатой кнопки удержание не начинает соседний рычаг, и падение этого не сбрасывает', () => {
  const s = arena(), c = s.level.prop('button', 0.9, 0), a = s.level.prop('test-lever', -1.2, 0);
  run(s, 2, { pressed: ['use'], held: held('use') });
  assert.equal(c.uses, 1);
  c.dead = true;
  strike(s, 1, { heavy: 1 });
  run(s, 90, { held: held('use') });
  assert.equal(a.uses, 0);
  run(s, 1);
  run(s, 31, { held: held('use') });
  assert.equal(a.uses, 1);
});

test('E: середина предмета за стеной, а край со стороны героя: достаёт', () => {
  const s = arena();
  s.level.wall({ def: 'try', x: 1.5, z: -3, x2: 1.5, z2: 3, r: 0.3 });
  const p = s.level.prop('button', 1.7, 0, { r: 0.9 });
  run(s, 1, { pressed: ['use'] });
  assert.equal(p.uses, 1);
});

test('E: предмет ровно на оси стены и тоньше неё достаётся с обеих сторон', () => {
  for (const x of [0, 3]) {
    const s = arena();
    s.level.wall({ def: 'try', x: 1.5, z: -3, x2: 1.5, z2: 3, r: 0.3 });
    const p = s.level.prop('button', 1.5, 0, { r: 0.2 });
    s.place(s.hero.actor(), x, 0);
    run(s, 1, { pressed: ['use'] });
    assert.equal(p.uses, 1, `герой в ${x}`);
  }
});

test('E: рычаг пропал через 3 шага удержания: то же нажатие соседнюю кнопку не нажимает', () => {
  const s = arena(), lever = s.level.prop('test-lever', 1, 0), near = s.level.prop('button', 0, -1.6);
  run(s, 3, { pressed: ['use'], held: held('use') });
  lever.dead = true;
  run(s, 12, { held: held('use') });
  assert.deepEqual([s.w.hero.useProp, near.uses], [near.id, 0]);
});

test('перекат во внутренний угол: заряд цел, и даром неуязвимым он не делает', () => {
  for (const deg of [30, 45, 60]) {
    const s = arena(), me = s.hero.actor(), a = (deg / 180) * PI, move = { moveX: Math.cos(a), moveZ: Math.sin(a) };
    s.map.walls.push({ x: 1.5, z: -9, x2: 1.5, z2: 1.5, r: 0.3, low: false }, { x: -9, z: 1.5, x2: 1.5, z2: 1.5, r: 0.3, low: false });
    s.w.navVersion++;
    s.place(me, 0.75, 0.75);
    run(s, 1, { pressed: ['dodge'], ...move });
    let steps = 0;
    while (me.data.roll && steps++ < 40) run(s, 1, move);
    assert.ok(Math.hypot(me.x - 0.75, me.z - 0.75) < 0.3, `${deg}°: ${me.x}, ${me.z}`);
    assert.equal(s.w.hero.dodge.charges, 2, `${deg}°`);
    assert.ok(steps < 8 && me.safeUntil <= s.w.time, `${deg}°: шагов ${steps}`);
  }
});
