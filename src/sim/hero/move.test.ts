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

test('во время удара 40% скорости, у топора 0', () => {
  for (const [family, share] of [['sword', 0.4], ['axe', 0]] as const) {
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

test('память ввода 0,15 с: ранний перекат срабатывает, старый забыт', () => {
  for (const [early, works] of [[8, true], [11, false]] as const) {
    const s = arena();
    run(s, 24 - early, { pressed: ['dodge'] });
    const seen = run(s, 30, { pressed: ['dodge'], aimX: -9 });
    assert.equal(seen.some((e) => e.type === 'dodge'), works, `за ${early} шагов`);
  }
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

