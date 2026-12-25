import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Sim } from '../../core/api.ts';
import type { Input } from '../../core/commands.ts';
import type { PerkBehaviour } from '../../core/hooks.ts';
import { blow, status } from '../../core/make.ts';
import { cos, hypot, PI, sin } from '../../core/math.ts';
import type { Weight } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { HERO } from '../../data/rules.ts';
import { fingerprint } from '../sim.ts';
import { arena, doll, held, HOLD, load, lost, only, run, tune, until, wear } from './probe.test.ts';

const close = (got: number, want: number, eps = 1e-6): void => assert.ok(Math.abs(got - want) < eps, `${got} вместо ${want}`);
const rad = (degrees: number): number => (degrees * PI) / 180;
/** Дойти до касания удара step, держа кнопку. */
const touchOf = (s: Sim, step: number, i: Partial<Input> = {}) => until(s, 'touch', { ...HOLD, ...i }, (e) => e.step === step);

// ───────────── Таблица

/** ITEMS: урон, время, длина, сектор. */
const TABLE: Record<string, [number[], number[], number[], number[]]> = {
  sword: [[15, 15, 22], [0.38, 0.38, 0.54], [2.2, 2.2, 2.2], [110, 110, 143]],
  daggers: [[10, 10, 10, 18], [0.22, 0.22, 0.22, 0.34], [1.3, 1.3, 1.3, 1.3], [80, 80, 80, 80]],
  hammer: [[27, 27, 41], [0.75, 0.75, 1], [2.2, 2.2, 2.5], [120, 120, 360]],
  spear: [[18, 18, 26], [0.42, 0.42, 0.56], [4, 4, 4], [30, 30, 30]],
  scythe: [[22, 22, 31], [0.65, 0.65, 0.9], [2.8, 2.8, 2.8], [225, 225, 225]],
  axe: [[20, 20, 36], [0.5, 0.5, 0.8], [2.2, 2.2, 2.2], [120, 120, 120]],
  censer: [[13, 13, 28], [0.5, 0.5, 0.7], [3.2, 3.2, 3.2], [120, 120, 360]],
  gloves: [[7, 7, 8, 8, 10, 29], [0.2, 0.2, 0.2, 0.2, 0.2, 0.5], [1.6, 1.6, 1.6, 1.6, 1.6, 1.6], [80, 80, 80, 80, 80, 80]],
};
assert.deepEqual(Object.keys(TABLE).sort(), Object.keys(data.melee).sort());

for (const [id, [damage, time, reach, arc]] of Object.entries(TABLE)) {
  test(`${id}: урон серии, время ударов, касание на 45%`, () => {
    const s = arena(id), a = doll(s, 1.2), now = data.melee[id].numbers.now ?? 1;
    let start = until(s, 'swing', HOLD), from = s.w.time, hp = a.hp;
    for (let n = 0; n < damage.length * 2; n++) {
      const k = n % damage.length;
      assert.equal(start.step, k);
      close(start.total, time[k]);
      close(start.windup, time[k] * 0.45);
      let hit = 0;
      until(s, 'touch', HOLD);
      // Тление идёт своими тиками, здесь только сам удар.
      for (const e of s.events) if (e.type === 'hit' && e.kind === 'melee') hit += e.amount;
      close(hit, damage[k] * now);
      assert.ok(Math.abs(s.w.time - from - time[k] * 0.45) <= 1.01 / 60);
      start = until(s, 'swing', HOLD);
      assert.ok(Math.abs(s.w.time - from - time[k]) <= 1.01 / 60, `удар ${k}: ${s.w.time - from}`);
      from = s.w.time;
    }
    assert.ok(a.hp < hp);
  });

  test(`${id}: длина и сектор каждого удара`, () => {
    for (let k = 0; k < damage.length; k++) {
      const r = 0.4, d = reach[k] * 0.6, side = r / d, full = arc[k] === 360;
      const reached = (at: number, dist: number): boolean => {
        // Доводка выключена: проверяется сама фигура.
        const s = arena(id), i = { ...HOLD, assist: false }, a = doll(s, 40);
        until(s, 'swing', i, (e) => e.step === k);
        a.x = cos(at) * dist;
        a.z = sin(at) * dist;
        return touchOf(s, k, i).targets === 1;
      };
      assert.ok(reached(0, reach[k] + r - 0.02), `${k}: дальний край`);
      assert.ok(!reached(0, reach[k] + r + 0.02), `${k}: за краем`);
      for (const sign of [1, -1]) {
        assert.ok(reached(sign * (rad(arc[k] / 2) + (full ? 0 : side) - 0.03), d), `${k}: край сектора`);
        if (!full) assert.equal(reached(sign * (rad(arc[k] / 2) + side + 0.03), d), false, `${k}: вне сектора`);
      }
    }
  });
}

// ───────────── Особенности семейств

/** Урон одного первого удара по манекену. */
function first(s: Sim, a: ReturnType<typeof doll>): number {
  const hp = a.hp;
  until(s, 'touch', { pressed: ['melee'], assist: false });
  return hp - a.hp;
}

test('кинжалы: в спину и по оглушённым +25%, но не дважды', () => {
  const s = arena('daggers'), a = doll(s, 1.2);
  const hits = (face: number, stunned: boolean): number => {
    a.face = face;
    a.statuses.length = 0;
    a.data = {};
    if (stunned) s.combat.status(a, status({ id: 'stun' }), 0, 0);
    s.w.hero.combo = 0;
    const got = first(s, a);
    run(s, 60);
    return got;
  };
  close(hits(PI, false), 10);
  close(hits(0, false), 12.5);
  close(hits(rad(59), false), 12.5);
  close(hits(rad(61), false), 10);
  close(hits(PI, true), 12.5);
  close(hits(0, true), 12.5);
});

test('коса: край лезвия +20%, граница едет вместе с длиной', () => {
  const at = (x: number, area = 0): number => { const s = arena('scythe'); tune(s, 'area', area); run(s, 1); return first(s, doll(s, x)); };
  close(at(2.1), 22);
  close(at(2.3), 26.4);
  close(at(3.1), 26.4);
  close(at(2.3, 0.44), 22);
  close(at(3.36 - 0.5, 0.44), 26.4);
});

test('топор: дальше 1,6 м урон по тяжёлым +15%', () => {
  const at = (x: number, weight: Weight): number => { const s = arena('axe'), a = doll(s, x); a.weight = weight; return first(s, a); };
  close(at(1.7, 'heavy'), 23);
  close(at(1.5, 'heavy'), 20);
  close(at(1.7, 'normal'), 20);
});

test('молот: щиты сбивает только третий удар', () => {
  for (const id of Object.keys(data.melee)) {
    const s = arena(id);
    doll(s, 1.2);
    const steps = data.melee[id].hits.length;
    for (let k = 0; k < steps; k++) {
      touchOf(s, k);
      assert.deepEqual(only(s.events, 'hit').filter((e) => e.kind === 'melee').map((e) => [e.heavy, e.last]), [[id === 'hammer' && k === 2, k === steps - 1]]);
    }
  }
  const s = arena('hammer'), guard = s.ai.spawn('schitnik', 1.6, 0);
  const amount = (): number => { guard.hp = guard.maxHp = 1e5; guard.face = PI; guard.x = s.hero.actor().x + 1.6; guard.z = s.hero.actor().z; return 0; };
  const hurt: number[] = [];
  for (let k = 0; k < 3; k++) {
    until(s, 'swing', HOLD, (e) => e.actor === s.w.hero.id && e.step === k);
    while (s.hero.actor().action!.phase !== 'tail') { amount(); run(s, 1, HOLD); hurt[k] = lost(guard); }
  }
  assert.ok(hurt[0] < 27 * 0.3 && hurt[1] < 27 * 0.3, `щит держит: ${hurt}`);
  close(hurt[2], 41);
});

test('копьё протыкает всех на линии', () => {
  const s = arena('spear'), line = [1, 1.9, 2.8, 3.7].map((x) => doll(s, x)), aside = doll(s, 2, 1.6);
  assert.equal(touchOf(s, 0).targets, 4);
  for (const a of line) close(lost(a), 18);
  assert.equal(lost(aside), 0);
});

test('кадило: 60% сразу, 40% тлением за 3 с, каждый удар тлеет отдельно', () => {
  const s = arena('censer'), a = doll(s, 1.5);
  touchOf(s, 0);
  close(lost(a), 13 * 0.6);
  touchOf(s, 1);
  assert.equal(a.statuses.filter((st) => st.id === 'smolder').length, 2);
  assert.ok(!s.combat.has(a, 'fire'));
  run(s, 200);
  close(lost(a), 26);
});

// ───────────── Серия

test('удержание продолжает серию, серия идёт по кругу', () => {
  const s = arena('daggers'), steps: number[] = [];
  for (let n = 0; n < 9; n++) steps.push(until(s, 'swing', HOLD).step);
  assert.deepEqual(steps, [0, 1, 2, 3, 0, 1, 2, 3, 0]);
});

test('одно нажатие: один удар. От нажатия до замаха один шаг', () => {
  const s = arena();
  assert.equal(only(run(s, 1, { pressed: ['melee'] }), 'swing').length, 1);
  assert.equal(only(run(s, 120), 'swing').length, 0);
});

test('память ввода: нажатие в любой миг удара ждёт его конца и даёт ровно один следующий удар', () => {
  for (const [ahead, starts] of [[1, 1], [8, 1], [14, 1], [22, 1]]) {
    const s = arena();
    run(s, 1, { pressed: ['melee'] });
    // Удар 0,38 с: 23 шага.
    run(s, 23 - ahead);
    assert.equal(only(run(s, 30, { pressed: ['melee'] }), 'swing').length, starts, `за ${ahead} шагов`);
  }
});

test('серия сбрасывается через 0,8 с простоя', () => {
  for (const [wait, next] of [[46, 1], [50, 0]]) {
    const s = arena(), me = s.hero.actor();
    run(s, 1, { pressed: ['melee'] });
    while (me.action) run(s, 1);
    run(s, wait);
    assert.equal(until(s, 'swing', { pressed: ['melee'] }).step, next);
  }
});

test('перекат сбрасывает серию и прерывает удар до касания и после', () => {
  for (const phase of ['windup', 'tail'] as const) {
    const s = arena(), me = s.hero.actor(), a = doll(s, 1.5);
    until(s, 'swing', HOLD, (e) => e.step === 1);
    while (me.action!.phase !== phase) run(s, 1, HOLD);
    const hp = a.hp;
    run(s, 1, { pressed: ['dodge'], moveZ: 1 });
    assert.equal(me.action, null);
    run(s, 10);
    assert.equal(a.hp, hp, 'сорванный удар не бьёт');
    assert.equal(until(s, 'swing', HOLD).step, 0);
  }
});

test('в перекате не бьёт, зажатая кнопка бьёт сразу после', () => {
  const s = arena(), me = s.hero.actor();
  run(s, 1, { ...HOLD, pressed: ['dodge', 'melee'] });
  while (me.drive && me.drive.t < me.drive.time) { assert.equal(me.action, null); run(s, 1, HOLD); }
  run(s, 1, HOLD);
  assert.ok(me.action);
});

test('вспышка обрывает хвост и не рвёт серию, замаху не мешает', () => {
  const s = arena(), me = s.hero.actor();
  touchOf(s, 0);
  s.w.hero.flash = 100;
  const seen = run(s, 1, { ...HOLD, pressed: ['flash'] });
  assert.ok(only(seen, 'flash').length && only(seen, 'swing')[0].step === 1);
  s.cooldown('flash', 0);
  s.w.hero.flash = 100;
  const act = me.action;
  assert.ok(only(run(s, 1, { pressed: ['flash'] }), 'flash').length);
  assert.equal(me.action, act);
  assert.equal(until(s, 'touch').step, 1);
});

test('выстрел ждёт конца хвоста', () => {
  const s = arena(), me = s.hero.actor();
  run(s, 1, { pressed: ['melee'] });
  let shots = 0;
  while (me.action?.id === 'sword') { assert.equal(shots, 0); shots += only(run(s, 1, { held: held('ranged') }), 'shot').length; }
  shots += only(run(s, 90, { held: held('ranged') }), 'shot').length;
  assert.ok(shots > 0);
});

test('сбит с ног или заморожен: удар не идёт и новый не начинается', () => {
  const s = arena(), me = s.hero.actor();
  run(s, 3, HOLD);
  s.combat.status(me, status({ id: 'frozen' }), 0, 0);
  run(s, 1, HOLD);
  const t = me.action!.t;
  run(s, 10, HOLD);
  assert.equal(me.action!.t, t);
  run(s, 60);
  s.melee.cancel('down');
  s.w.hero.downUntil = s.w.time + 0.5;
  assert.equal(only(run(s, 28, HOLD), 'swing').length, 0);
  assert.equal(only(run(s, 4, HOLD), 'swing').length, 1);
});

// ───────────── Смена рук и вещи

test('первый удар после выстрела касается не раньше 0,18 с на любой скорости, следующий как обычно', () => {
  for (const id of Object.keys(data.melee)) for (const speed of [0, 0.5]) {
    const s = arena(id), me = s.hero.actor();
    tune(s, 'speed', speed);
    run(s, 1, { pressed: ['ranged'] });
    while (me.action) run(s, 1);
    const want = [Math.max(HERO.swapTouch, (data.melee[id].hits[0].time * 0.45) / (1 + speed)), (data.melee[id].hits[1].time * 0.45) / (1 + speed)];
    for (const windup of want) {
      const e = until(s, 'swing', HOLD), from = s.w.time;
      close(e.windup, windup);
      close(e.total - e.windup, (data.melee[id].hits[e.step].time * 0.55) / (1 + speed));
      until(s, 'touch', HOLD);
      assert.ok(s.w.time - from >= windup - 1 / 60 - 1e-9);
      if (e.step === 0) assert.ok(s.w.time - from >= HERO.swapTouch - 1e-9 || windup > HERO.swapTouch);
    }
  }
});

test('смена оружия срывает замах, а хвост не отменяет', () => {
  const s = arena('hammer'), me = s.hero.actor();
  run(s, 5, HOLD);
  wear(s, 'gloves');
  assert.equal(me.action, null);
  close(until(s, 'swing', HOLD).windup, HERO.swapTouch);
  const b = arena('hammer');
  touchOf(b, 1);
  const left = 0.75 * 0.55, from = b.w.time;
  wear(b, 'gloves');
  const e = until(b, 'swing', HOLD);
  assert.ok(b.w.time - from >= left - 1.01 / 60, 'новое оружие дождалось конца хвоста');
  assert.equal(e.step, 0);
});

// ───────────── Доводка, ходьба

test('доводка: ближайший в секторе 25° до 1,3 длины, отключается', () => {
  const face = (at: number, dist: number, assist = true, more: [number, number][] = []): number => {
    const s = arena('spear');
    for (const [a, d] of [[at, dist] as [number, number], ...more]) doll(s, cos(rad(a)) * d, sin(rad(a)) * d);
    return (until(s, 'swing', { pressed: ['melee'], assist }).face * 180) / PI;
  };
  const far = 4 * 1.3 + 0.4, wide = 12.5 + (0.4 / 3 / PI) * 180;
  close(face(10, 3), 10, 1e-3);
  close(face(-10, 3), -10, 1e-3);
  close(face(10, 3, false), 0, 1e-3);
  close(face(5, far - 0.02), 5, 1e-3);
  close(face(5, far + 0.02), 0, 1e-3);
  close(face(wide - 0.5, 3), wide - 0.5, 1e-3);
  close(face(wide + 0.5, 3), 0, 1e-3);
  close(face(8, 3, true, [[-8, 2]]), -8, 1e-3);
});

test('доводка: не выдаёт спрятанных, идёт за врагом весь замах, лицо и удар вместе', () => {
  const s = arena('spear'), a = doll(s, 3, 0.4);
  a.hidden = true;
  close(until(s, 'swing', { pressed: ['melee'] }).face, 0);
  const b = arena('hammer'), me = b.hero.actor(), walker = doll(b, 2);
  until(b, 'swing', { pressed: ['melee'] });
  for (let n = 0; n < 15; n++) { walker.z += 0.02; run(b, 1); }
  assert.ok(me.action!.face > 0.1 && me.face === me.action!.face);
});

test('курсор на самом герое: бьёт туда, куда смотрит', () => {
  const s = arena(), me = s.hero.actor();
  me.face = 2;
  close(until(s, 'swing', { pressed: ['melee'], aimX: me.x, aimZ: me.z }).face, 2);
});

test('топор: в ударе получает на 30% меньше, без удара сполна', () => {
  const s = arena('axe'), me = s.hero.actor(), from = doll(s, 1.5);
  const take = (): number => { me.safeUntil = 0; return s.combat.hit(me, blow({ tag: 'try', kind: 'melee', scale: 'raw', base: 10, critBonus: -1 }), { source: from.id, team: 'foe', x: from.x, z: from.z }); };
  const idle = take();
  until(s, 'swing', HOLD);
  close(take() / idle, 0.7);
});

test('ходьба в ударе 40%, у меча 60%, у кинжалов и перчаток 80%, топор ставит на месте', () => {
  for (const [id, share] of [['spear', 0.4], ['sword', 0.6], ['daggers', 0.8], ['gloves', 0.8], ['axe', 0]] as const) {
    const s = arena(id), me = s.hero.actor(), i = { ...HOLD, moveX: 1 };
    // Разгон и шаг начала удара: hero считает ходьбу раньше.
    run(s, 12, i);
    const x = me.x;
    run(s, 60, i);
    close(me.x - x, HERO.run * share, 1e-3);
  }
});

// ───────────── Попадание

test('удар отбивает снаряд Плевуна', () => {
  const s = arena(), me = s.hero.actor();
  const foe = s.ai.spawn('plevun', 9, 0);
  let parried = 0, missed = 0;
  for (let n = 0; n < 60 * 30; n++) {
    const danger = s.w.shots.some((o) => o.team === 'foe' && hypot(o.x - me.x, o.z - me.z) < 4);
    for (const e of run(s, 1, { ...(danger ? HOLD : {}), aimX: foe.x, aimZ: foe.z })) {
      // Крайние плевки веера летят мимо: счёт только тем, что дошли до героя.
      if (e.type === 'shotEnd' && e.why === 'parried') parried++;
      if (e.type === 'shotEnd' && e.why === 'hit') missed++;
    }
    s.w.actors.forEach((a) => { if (a.team === 'foe') a.hp = a.maxHp; });
  }
  assert.ok(parried > 3 && parried > missed, `отбито ${parried}, пропущено ${missed}`);
});

test('отбивает только то, что можно, и только в секторе', () => {
  const s = arena(), me = s.hero.actor(), base = { def: 'spit', owner: 0, team: 'foe' as const, face: 0, speed: 0, blow: { ...data.attacks['plevun.spit'], tag: 'spit' } as never };
  until(s, 'swing', { pressed: ['melee'] });
  while (me.action!.t + 1 / 60 < me.action!.windup) run(s, 1);
  const [ahead, tough, behind, mine] = [[1.5, true], [1.5, false], [-1.5, true], [1.5, true]].map(([x, parry]) => s.ranged.fire({ ...base, x: x as number, z: 0, parry: parry as boolean }));
  mine.team = 'hero';
  const ends = only(run(s, 1), 'shotEnd').filter((e) => e.why === 'parried').map((e) => e.shot);
  assert.deepEqual(ends, [ahead.id]);
  assert.ok(!tough.dead && !behind.dead && !mine.dead);
});

test('запас возвращается раз за взмах, если задет хоть один враг', () => {
  const s = arena(), h = s.w.hero;
  h.ammo = 3;
  h.ammoRefillAt = 1e6;
  touchOf(s, 0);
  assert.equal(h.ammo, 3);
  for (const z of [-0.9, 0, 0.9]) doll(s, 1.5, z);
  assert.equal(touchOf(s, 1).targets, 3);
  close(h.ammo, 3 + data.ranged.bow.ammoPerSwing);
});

test('площадь растит длину корнем, reach прямо', () => {
  const s = arena();
  tune(s, 'area', 0.21);
  doll(s, 2.2 * 1.1 + 0.4 - 0.01);
  assert.equal(touchOf(s, 0).targets, 1);
  tune(s, 'area', 0);
  assert.equal(touchOf(s, 1).targets, 0);
  tune(s, 'reach', 0.2);
  assert.equal(touchOf(s, 2).targets, 1);
});

test('скорость не выше +50%, даже если её поднимает сама черта удара', () => {
  const s = arena();
  s.addPerk(s.hero.actor(), 'try.haste');
  close(until(s, 'swing', HOLD).total, 0.38 / 1.5);
});

test('на любой скорости те же удары и цели, время точно делится на скорость', () => {
  for (const id of Object.keys(data.melee)) {
    const play = (speed: number) => {
      const s = arena(id), list: [number, number][] = [];
      tune(s, 'speed', speed);
      doll(s, 1.2);
      doll(s, 2.4, 0.9);
      const from = until(s, 'swing', HOLD) && s.w.time;
      while (list.length < 60) { const e = until(s, 'touch', HOLD); list.push([e.step, e.targets]); }
      return { list, time: s.w.time - from };
    };
    const slow = play(0);
    for (const speed of [0.07, 0.15, 0.29, 0.5]) {
      const fast = play(speed);
      assert.deepEqual(fast.list, slow.list, `${id} +${speed}`);
      assert.ok(Math.abs(fast.time * (1 + speed) - slow.time) < 3 / 60, `${id} +${speed}: ${fast.time * (1 + speed)} и ${slow.time}`);
    }
  }
});

// ───────────── Стены

/** Стена поперёк взгляда, проём от z = from до z = to. */
function gapWall(s: Sim, x: number, from: number, to: number, low = false): void {
  s.level.wall({ def: 'try', x, z: -6, x2: x, z2: from - 0.2, r: 0.2, low });
  s.level.wall({ def: 'try', x, z: to + 0.2, x2: x, z2: 6, r: 0.2, low });
}

test('сквозь стену не бьёт никто из семейств, в том числе сквозь низкую', () => {
  for (const id of Object.keys(data.melee)) for (const low of [false, true]) {
    const s = arena(id), a = doll(s, 1.6);
    s.level.wall({ def: 'try', x: 0.8, z: -3, x2: 0.8, z2: 3, r: 0.2, low });
    run(s, 200, HOLD);
    assert.equal(lost(a), 0, id);
  }
});

test('в проёме бьёт того, у кого виден хоть бок, а соседа за косяком нет', () => {
  const s = arena('scythe'), side = doll(s, 1.7, 0.75), hid = doll(s, 1.7, 1.9);
  gapWall(s, 1, -0.5, 0.5);
  assert.equal(s.nav.ray(0, 0, side.x, side.z, true) === 1, true);
  side.z = 0.98;
  assert.ok(s.nav.ray(0, 0, side.x, side.z, true) < 1, 'середина закрыта');
  touchOf(s, 0, { assist: false });
  assert.ok(lost(side) > 0);
  assert.equal(lost(hid), 0);
});

test('доводка не ведёт к врагу за стеной и бросает зашедшего за неё', () => {
  const s = arena('spear');
  s.level.wall({ def: 'try', x: 1.5, z: 0.2, x2: 1.5, z2: 3, r: 0.1 });
  doll(s, 2.5, 0.7);
  close(until(s, 'swing', { pressed: ['melee'] }).face, 0);
  const b = arena('hammer'), me = b.hero.actor(), a = doll(b, 2);
  until(b, 'swing', { pressed: ['melee'] });
  b.level.wall({ def: 'try', x: 1, z: -3, x2: 1, z2: 3, r: 0.1 });
  a.z = 0.3;
  run(b, 3);
  close(me.action!.face, 0);
});

test('снаряд за стеной не отбить', () => {
  const s = arena(), me = s.hero.actor();
  s.level.wall({ def: 'try', x: 0.8, z: -3, x2: 0.8, z2: 3, r: 0.1 });
  until(s, 'swing', { pressed: ['melee'] });
  while (me.action!.t + 1 / 60 < me.action!.windup) run(s, 1);
  s.ranged.fire({ def: 'spit', owner: 0, team: 'foe', x: 1.6, z: 0, face: 0, speed: 0, parry: true, blow: blow({ tag: 'try' }) });
  assert.ok(!only(run(s, 1), 'shotEnd').some((e) => e.why === 'parried'));
});

test('предмет за стеной не бьётся, дверь тайника в самой стене ломается', () => {
  const struck: number[] = [];
  const s = arena('sword', { props: { 'try.vase': { hit(_s, p) { struck.push(p.id); } } } });
  s.level.wall({ def: 'try', x: 1.2, z: -2, x2: 1.2, z2: 2, r: 0.5 });
  const near = s.level.prop('try.vase', 0.3, 0.6, { r: 0.2 }), wide = s.level.prop('try.vase', 1.2, 0, { r: 1 }), slim = s.level.prop('try.vase', 1.2, 0.3, { r: 0.3 });
  s.level.prop('try.vase', 2.1, 0, { r: 0.3 });
  touchOf(s, 0);
  assert.deepEqual(struck, [near.id, wide.id, slim.id]);
});

test('перекат в стену не съедает хвост: паузы между ударами не короче', () => {
  const s = arena('hammer'), me = s.hero.actor();
  s.level.wall({ def: 'try', x: 0, z: 0.7, x2: 3, z2: 0.7, r: 0.2 });
  touchOf(s, 1);
  const from = s.w.time;
  run(s, 1, { ...HOLD, pressed: ['dodge'], moveZ: 1 });
  assert.equal(me.action, null);
  until(s, 'swing', HOLD);
  assert.ok(s.w.time - from >= HERO.dodge.time - 1e-6, `${s.w.time - from}`);
  // Хвост короче переката: ждать дольше него незачем.
  const b = arena('daggers');
  b.level.wall({ def: 'try', x: 0, z: 0.7, x2: 3, z2: 0.7, r: 0.2 });
  touchOf(b, 1);
  const left = b.w.time + 0.22 * 0.55;
  run(b, 1, { ...HOLD, pressed: ['dodge'], moveZ: 1 });
  until(b, 'swing', HOLD);
  assert.ok(b.w.time - left < 3 / 60);
});

test('хвост прежнего оружия прерывают вспышка и перекат', () => {
  const wait = (press: Partial<Input>): number => {
    const s = arena('hammer');
    touchOf(s, 2);
    const from = s.w.time;
    wear(s, 'sword');
    s.w.hero.flash = 100;
    const seen = run(s, 1, { ...HOLD, ...press });
    if (!only(seen, 'swing').length) until(s, 'swing', HOLD);
    return s.w.time - from;
  };
  assert.ok(wait({}) >= 0.55 - 2 / 60);
  assert.ok(wait({ pressed: ['flash'] }) < 2 / 60);
  const rolled = wait({ pressed: ['dodge'], moveZ: 1 });
  assert.ok(rolled >= HERO.dodge.time - 1e-6 && rolled < 0.45, `${rolled}`);
});

test('вспышка не снимает чужую паузу дальнего боя', () => {
  const s = arena(), me = s.hero.actor();
  // Своя пауза уже была, но дальний бой поставил поверх неё более долгую.
  s.w.mod.melee.rest = 4;
  me.restUntil = 5;
  s.melee.cancel('flash');
  s.melee.cancel('dodge');
  assert.equal(me.restUntil, 5);
});

// ───────────── Доводка: кого и докуда

test('доводка сначала берёт того, на ком курсор', () => {
  const pick = (x: number, z: number): number => {
    const s = arena('spear');
    doll(s, 1.5, -0.2);
    doll(s, 3.5, 0.5);
    return s.actor(until(s, 'swing', { pressed: ['melee'], aimX: x, aimZ: z }) && s.hero.actor().action!.data.mark)!.x;
  };
  close(pick(3.6, 0.6), 3.5, 0.01);
  close(pick(2.5, 0.1), 1.5, 0.01);
  close(pick(1.5, 0), 1.5, 0.01);
});

test('доводка не идёт за взлетевшим, спрятавшимся и вышедшим из сектора', () => {
  const go = (change: (a: ReturnType<typeof doll>) => void): number => {
    const s = arena('hammer'), a = doll(s, 2, 0.1);
    until(s, 'swing', { pressed: ['melee'] });
    const was = s.hero.actor().action!.face;
    change(a);
    run(s, 2);
    return s.hero.actor().action!.face - was;
  };
  assert.ok(go((a) => { a.z = 0.4; }) > 0.05, 'за обычным идёт');
  close(go((a) => { a.z = 0.4; a.layer = 'air'; }), 0);
  close(go((a) => { a.z = 0.4; a.hidden = true; }), 0);
  close(go((a) => { a.x = 0.5; a.z = 1.9; }), 0);
  const s = arena('spear');
  doll(s, 3, 0.4).layer = 'air';
  close(until(s, 'swing', { pressed: ['melee'] }).face, 0);
});

test('особенность кинжалов не усиливает вторичные удары', () => {
  const s = arena('daggers'), a = doll(s, 1.2), me = s.hero.actor();
  a.face = 0;
  const echo = (secondary: boolean): number => s.combat.hit(a, blow({ tag: 'daggers', scale: 'melee', base: 10, secondary }), { source: me.id, team: me.team, x: me.x, z: me.z });
  close(echo(true), 10);
  close(echo(false), 12.5);
});

test('счёт целей начинается с каждой серией заново, и после сорванной тоже', () => {
  const sums: number[] = [];
  const s = arena('sword', { perks: { 'try.sum': { comboEnd: (_s, _me, _p, ctx) => { sums.push(ctx.hits); } } } });
  s.addPerk(s.hero.actor(), 'try.sum');
  doll(s, 1.5);
  for (let n = 0; n < 2; n++) touchOf(s, 2);
  touchOf(s, 0);
  s.melee.cancel('down');
  touchOf(s, 2);
  run(s, 40);
  assert.deepEqual(sums, [3, 3, 3]);
});

test('об отбитом снаряде узнают он сам и его хозяин', () => {
  const told: string[] = [];
  const s = arena('sword', { shots: { 'try.shot': { end: (_s, _o, why) => { told.push(why); } } }, perks: { 'try.owner': { shotEnd: (_s, a) => { told.push(a.def); } } } });
  const me = s.hero.actor(), far = doll(s, 9);
  s.addPerk(far, 'try.owner');
  until(s, 'swing', { pressed: ['melee'] });
  while (me.action!.t + 1 / 60 < me.action!.windup) run(s, 1);
  s.ranged.fire({ def: 'try.shot', owner: far.id, team: 'foe', x: 1.5, z: 0, face: 0, speed: 0, parry: true, blow: blow({ tag: 'try' }) });
  run(s, 1);
  assert.deepEqual(told, ['parried', 'dummy']);
});

test('темп героя замедляет замах, хвост и удержание', () => {
  const s = arena('sword', { perks: { 'try.slow': { mods: (_s, me) => { me.tempo = 0.5; } } } }), me = s.hero.actor();
  s.addPerk(me, 'try.slow');
  until(s, 'swing', HOLD);
  const from = s.w.time;
  until(s, 'touch', HOLD);
  assert.ok(Math.abs(s.w.time - from - 0.38 * 0.45 * 2) <= 1.01 / 60);
  assert.ok(Math.abs(me.action!.held - 0.38 * 0.45) <= 1.01 / 60);
  until(s, 'swing', HOLD);
  assert.ok(Math.abs(s.w.time - from - 0.76) <= 1.01 / 60);
});

// ───────────── Крючки

test('порядок крючков удара', () => {
  const calls: string[] = [];
  const names = ['swingStart', 'swingHold', 'swingTouch', 'dealing', 'dealt', 'kill', 'ammoGain', 'swingDone', 'swingEnd', 'comboEnd'] as const;
  const spy = Object.fromEntries(names.map((n) => [n, () => { if (calls.at(-1) !== n) calls.push(n); }])) as PerkBehaviour;
  spy.comboEnd = (_s, _me, _p, ctx) => { calls.push(`comboEnd ${ctx.id} ${ctx.steps} ${ctx.hits}`); };
  const s = arena('sword', { perks: { 'try.spy': spy } });
  s.addPerk(s.hero.actor(), 'try.spy');
  s.w.hero.ammo = 1;
  doll(s, 1.5).hp = 1;
  const usual = ['swingStart', 'swingHold', 'swingTouch', 'dealing', 'dealt', 'ammoGain', 'swingDone', 'swingEnd'];
  touchOf(s, 0);
  assert.deepEqual(calls.splice(0), ['swingStart', 'swingHold', 'swingTouch', 'dealing', 'dealt', 'kill', 'ammoGain', 'swingDone']);
  doll(s, 1.5);
  touchOf(s, 1);
  calls.length = 0;
  while (s.hero.actor().action) run(s, 1);
  until(s, 'touch', { pressed: ['melee'] });
  while (s.hero.actor().action) run(s, 1);
  assert.deepEqual(calls, ['swingEnd', ...usual.filter((n) => n !== 'swingHold'), 'comboEnd sword 3 3']);
});

test('крючки прерванного удара: замах молчит, хвост засчитан', () => {
  const calls: string[] = [];
  const s = arena('sword', { perks: { 'try.spy': { swingEnd: () => { calls.push('swingEnd'); }, comboEnd: () => { calls.push('comboEnd'); } } } });
  s.addPerk(s.hero.actor(), 'try.spy');
  run(s, 3, HOLD);
  run(s, 60, { pressed: ['dodge'] });
  assert.deepEqual(calls, []);
  touchOf(s, 2);
  calls.length = 0;
  run(s, 1, { pressed: ['dodge'] });
  assert.deepEqual(calls, ['swingEnd', 'comboEnd']);
});

// ───────────── Наброски легендарных на этих крючках

test('Тяжёлый вздох: круг до 5 м и урон +40% за 1,5 с удержания, отпустил раньше: бьёт сразу', () => {
  const s = arena('hammer'), me = s.hero.actor(), near = doll(s, 1.2), far = doll(s, 5.3);
  s.addPerk(me, 'try.breath');
  touchOf(s, 1);
  let hp = near.hp;
  until(s, 'swing', HOLD);
  const from = s.w.time;
  assert.equal(until(s, 'touch', HOLD).targets, 2);
  assert.ok(Math.abs(s.w.time - from - 1.5) < 3 / 60, `${s.w.time - from}`);
  assert.ok(Math.abs((hp - near.hp) / 41 - 1.4) < 0.02);
  assert.ok(lost(far) > 0);
  touchOf(s, 1);
  hp = near.hp;
  until(s, 'swing', HOLD);
  run(s, 45, HOLD);
  assert.equal(only(run(s, 2), 'touch').length, 1);
  assert.ok((hp - near.hp) / 41 > 1.15 && (hp - near.hp) / 41 < 1.25);
});

test('Созвездие: 6 ударов по 23% среднего за 3 с после серии, за перекатом в хвосте тоже', () => {
  for (const roll of [false, true]) {
    const s = arena('censer'), a = doll(s, 1.5);
    s.addPerk(s.hero.actor(), 'try.stars');
    touchOf(s, 2);
    let sum = 0, count = 0;
    for (let n = 0; n < 240; n++) for (const e of run(s, 1, roll && n === 0 ? { pressed: ['dodge'], moveX: -0.1 } : {})) if (e.type === 'hit' && e.tag === 'try.stars') { sum += e.amount; count++; }
    if (roll) assert.ok(s.w.zones.length === 0 && lost(a) > 0);
    else { assert.equal(count, 6); close(sum, 6 * 0.23 * 18); }
  }
});

test('Два дыма: эхо третьего удара через 0,4 с, 30%, на том же месте', () => {
  const s = arena('axe'), a = doll(s, 1.5);
  s.addPerk(s.hero.actor(), 'try.smoke');
  touchOf(s, 2);
  const hp = a.hp, from = s.w.time;
  const e = until(s, 'hit', { moveX: -1 }, (it) => it.tag === 'try.smoke');
  assert.ok(Math.abs(s.w.time - from - 0.4) < 1.5 / 60 && e.secondary);
  close(hp - a.hp, 36 * 0.3);
});

// ───────────── Сохранение

test('сохранение в любой миг удара даёт тот же отпечаток', () => {
  const script: Record<number, Partial<Input>> = { 0: { pressed: ['ranged'] }, 95: { pressed: ['dodge'], moveZ: 1 }, 130: { pressed: ['flash'] } };
  for (const [id, perk] of [['censer', 'try.stars'], ['hammer', 'try.breath'], ['axe', 'try.smoke'], ['gloves', 'try.calm']]) {
    const go = (s: Sim, n: number): void => void run(s, 1, { ...(n > 40 && n < 50 ? {} : HOLD), moveX: 0.3, ...script[n] });
    const s = arena(id);
    s.addPerk(s.hero.actor(), perk);
    s.w.hero.flash = 100;
    s.ai.spawn('shoroh', 4, 1);
    doll(s, 1.4);
    const saves: string[] = [], steps = 200;
    for (let n = 0; n < steps; n++) { saves.push(s.save()); go(s, n); }
    const end = fingerprint(s);
    for (let from = 0; from < steps; from++) {
      const b = load(saves[from]);
      assert.equal(b.save(), saves[from]);
      for (let n = from; n < steps; n++) go(b, n);
      assert.equal(fingerprint(b), end, `${id}: шаг ${from}`);
    }
  }
});
