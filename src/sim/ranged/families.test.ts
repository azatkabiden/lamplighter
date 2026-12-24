import assert from 'node:assert/strict';
import { test } from 'node:test';
import { atan2, hypot } from '../../core/math.ts';
import { data } from '../../data/index.ts';
import { dry, dummy, held, hurt, of, range, run, sum, tap, UNIT, wear } from './stand.test.ts';

const { bow, crossbow, sling, wand, disc } = data.ranged;
const RMB = { held: held('ranged') };

test('лук: нажатие 20 раз в 0,55 с, полное натяжение 42 за 0,9 с, пробивает двоих', () => {
  const s = range('bow'), a = dummy(s, 4), b = dummy(s, 6), c = dummy(s, 8);
  assert.deepEqual(hurt([...tap(s), ...run(s, 30)], a), [20]);
  assert.equal(b.hp, b.maxHp, 'быстрая стрела застревает в первом');
  // Часто нажимать бесполезно: 33 шага на выстрел.
  const quick: number[] = [];
  for (let n = 0; n < 200; n++) if (of(tap(s), 'shot').length) quick.push(n);
  assert.deepEqual(new Set(quick.slice(1).map((n, i) => n - quick[i])), new Set([33]));
  run(s, 60);
  s.w.hero.ammo = 12;
  const full = run(s, 55 + 54 * 2, { ...RMB, pressed: ['ranged'] }), at = full.length;
  assert.equal(of(full, 'shot').length, 3, 'три натяжения подряд, по 54 шага');
  const last = run(s, 40);
  assert.ok(at > 0);
  assert.deepEqual([...hurt(full, a), ...hurt(last, a)].filter((v) => v === 42).length, 3);
  assert.equal([...hurt(full, b), ...hurt(last, b)].filter((v) => v === 42).length, 3);
  assert.equal(c.hp, c.maxHp, 'третьему не достаётся');
});

test('лук: отпустил раньше срока, вылетает быстрая стрела; скорость 24 м/с, дальность 16 м', () => {
  const s = range('bow');
  // Наискосок: прямо в 16 м стоит сундук.
  run(s, 40, { ...RMB, pressed: ['ranged'], aimZ: 1 });
  assert.equal(s.hero.actor().action?.id, 'bow');
  assert.equal(s.w.hero.ammo, 12, 'натяжение запас не тратит');
  run(s, 1, { aimZ: 1 });
  assert.equal(s.w.hero.ammo, 11);
  const it = s.w.shots[0], { x, z } = it;
  assert.equal(it.blow.base, bow.damage);
  run(s, 1);
  assert.ok(Math.abs(hypot(it.x - x, it.z - z) - bow.speed / 60) < 1e-9);
  const over = of(run(s, 60), 'shotEnd');
  assert.ok(Math.abs(hypot(over[0].x, over[0].z) - bow.range) < 1e-6 && over[0].why === 'range');
});

test('арбалет: очередь из трёх за один заряд, 0,8 с, разброс 3° стоя и 7° на ходу', () => {
  const s = range('crossbow'), a = dummy(s, 2);
  const seen = [...tap(s), ...run(s, 47)];
  assert.deepEqual(hurt(seen, a), [14, 14, 14]);
  assert.equal(s.w.hero.ammo, 7);
  a.dead = true;
  const wide = (moveZ: number): number => {
    let most = 0;
    for (let n = 0; n < 40; n++) {
      s.w.hero.ammo = 8;
      s.place(s.hero.actor(), 0, 0);
      const fly = new Map<number, number>();
      run(s, 48, { ...RMB, moveZ, aimX: 1000 }, () => { for (const o of s.w.shots) fly.set(o.id, atan2(o.vz, o.vx)); });
      for (const v of fly.values()) most = Math.max(most, Math.abs(v));
    }
    return most * 2;
  };
  const still = wide(0), moving = wide(0.2);
  assert.ok(still <= crossbow.spread && still > crossbow.spread * 0.9, `${still}`);
  assert.ok(moving <= crossbow.spreadMoving + 0.02 && moving > crossbow.spreadMoving * 0.9, `${moving}`);
  assert.ok(crossbow.speed === 28 && crossbow.range === 14);
});

test('арбалет: болт пробивает двоих, третий бьёт осколками по 60% тех, кто рядом с раненым и ещё не задет', () => {
  const s = range('crossbow'), a = dummy(s, 3), b = dummy(s, 6), c = dummy(s, 8), side = dummy(s, 3, 2), away = dummy(s, 3, 3.5);
  const seen = [...tap(s), ...run(s, 47)];
  assert.deepEqual([a, b, c, away].map((it) => hurt(seen, it).length), [3, 3, 0, 0]);
  assert.deepEqual(hurt(seen, side), [14 * 0.6]);
  assert.ok(of(seen, 'hit').filter((e) => e.target === side.id).every((e) => e.secondary));
});

test('диск на пути назад сворачивает к раненому не дальше 3 м от прямой, потом всё равно ловится', () => {
  for (const [z, times] of [[2.5, 2], [6, 1]] as const) {
    const s = range('disc'), a = dummy(s, 5), seen = [...tap(s), ...run(s, 24)];
    s.place(a, 5, z);
    seen.push(...run(s, 120));
    assert.deepEqual(hurt(seen, a), Array(times).fill(11), `отошёл на ${z} м`);
    assert.equal(s.w.hero.ammo, 3);
  }
});

test('праща: дуга 0,65 с над стеной, точка падения известна сразу, круг 2,2 м, у края 40%, не дальше 11 м', () => {
  const s = range('sling');
  s.map.walls.push({ x: 2, z: -3, x2: 2, z2: 3, r: 0.4, low: false });
  const mid = dummy(s, 5, -0.5), near = dummy(s, 5, 2.2), far = dummy(s, 5, 3), way = dummy(s, 3.4, -3);
  tap(s, { aimX: 5 });
  const it = s.w.shots[0];
  assert.ok(Math.abs(it.tx - 5) < 1e-6 && Math.abs(it.tz) < 1e-6);
  assert.deepEqual([it.data.area, it.total], [sling.area, 0.65]);
  const wait = run(s, 37, { aimX: 5 });
  assert.equal(of(wait, 'hit').length, 0);
  const fall = run(s, 2, { aimX: 5 });
  assert.deepEqual([hurt(fall, mid), hurt(fall, near)], [[48], [19.2]]);
  assert.equal(of(fall, 'shotEnd')[0].why, 'landed');
  assert.ok(far.hp === far.maxHp && way.hp === way.maxHp);
  run(s, 40);
  tap(s, { aimX: 300 });
  assert.ok(Math.abs(s.w.shots[0].tx - sling.range) < 1e-9);
  assert.equal(s.w.hero.ammo, 3);
});

test('жезл: 9 пять раз в секунду, 7 м, два соседа по 50%, стена закрывает', () => {
  const s = range('wand'), a = dummy(s, 5), b = dummy(s, 6, 2), c = dummy(s, 6, -2.5), d = dummy(s, 8, 3);
  const seen = run(s, 60, { ...RMB, pressed: ['ranged'] });
  assert.deepEqual(hurt(seen, a), [9, 9, 9, 9, 9]);
  assert.deepEqual([sum(hurt(seen, b)), sum(hurt(seen, c)), sum(hurt(seen, d))], [22.5, 22.5, 0]);
  assert.ok(Math.abs(s.w.hero.ammo - 3) < 1e-9, 'заряд это секунда луча');
  const act = s.hero.actor().action!;
  assert.deepEqual([act.id, act.phase, act.data.main, act.data.near1, act.data.near2], ['wand', 'hold', a.id, b.id, c.id]);
  // Луч кончается вместе с запасом: всего 20 тиков, пока не вернулся новый заряд.
  const rest = run(s, 200, RMB);
  assert.equal(hurt(rest, a).length, 15);
  assert.equal(s.hero.actor().action, null);
  s.w.hero.ammo = 4;
  s.map.walls.push({ x: 3, z: -2, x2: 3, z2: 2, r: 0.2, low: false });
  run(s, 20, RMB);
  assert.ok(Math.abs(s.hero.actor().action!.x - 2.8) < 1e-6, 'упёрся в стену');
  assert.equal(hurt(run(s, 30, RMB), a).length, 0);
  s.map.walls.length = 0;
  s.place(a, wand.range + 1, 0);
  assert.equal(hurt(run(s, 30, RMB), a).length, 0, 'дальше 7 м не достаёт');
});

test('жезл: частые нажатия не быстрее удержания', () => {
  const s = range('wand'), a = dummy(s, 5), seen = [];
  for (let n = 0; n < 30; n++) seen.push(...run(s, 1, { ...RMB, pressed: ['ranged'] }), ...run(s, 1));
  assert.equal(hurt(seen, a).length, 5);
});

test('диски: 11 туда и 11 обратно, ловля возвращает заряд сразу, сами не копятся', () => {
  const s = range('disc'), a = dummy(s, 4);
  const go = tap(s);
  assert.equal(s.w.hero.ammo, 2);
  const back = run(s, 100);
  assert.deepEqual(hurt([...go, ...back], a), [11, 11]);
  const end = of(back, 'shotEnd');
  assert.deepEqual([end.length, end[0].why, s.w.hero.ammo], [1, 'caught', 3]);
  // 9 м туда и обратно по 15 м/с.
  tap(s);
  let far = 0;
  run(s, 60, {}, () => { for (const o of s.w.shots) far = Math.max(far, o.x); });
  assert.ok(Math.abs(far - disc.range) < 1e-6);
});

test('диски: одному соседу отскок целиком, потом назад сквозь всех и сквозь стену', () => {
  const s = range('disc'), a = dummy(s, 4), b = dummy(s, 5, 3), c = dummy(s, 7, 5.5);
  const seen = [...tap(s), ...run(s, 120)];
  assert.deepEqual([sum(hurt(seen, a)), sum(hurt(seen, b)), sum(hurt(seen, c))], [11, 22, 0], 'первый стоит в стороне от обратного пути');
  assert.ok(of(seen, 'hit').every((e) => !e.secondary));
  for (const it of [a, b, c]) it.dead = true;
  run(s, 1);
  s.map.walls.push({ x: 3, z: -5, x2: 3, z2: 5, r: 0.3, low: false });
  const thrown = tap(s), id = of(thrown, 'shot')[0].shot;
  let far = 0;
  run(s, 60, {}, () => { for (const o of s.w.shots) if (o.id === id) far = Math.max(far, o.x); });
  assert.ok(Math.abs(far - 2.7) < 1e-6, `от стены назад: ${far}`);
  assert.equal(s.w.hero.ammo, 3);
});

test('диски: пропавший возвращается за 6 с, пойманный под луком отдаёт ту же долю', () => {
  const s = range('disc'), h = s.w.hero;
  tap(s);
  s.w.shots[0].dead = true;
  run(s, 350);
  assert.equal(h.ammo, 2);
  run(s, 15);
  assert.equal(h.ammo, 3);
  run(s, 200, RMB);
  while (s.w.shots.length < 2) run(s, 1, RMB);
  const out = s.w.shots.length;
  wear(s, 'bow');
  assert.ok(Math.abs(h.ammo - (12 * (3 - out)) / 3) < 1e-6);
  run(s, 100);
  assert.ok(Math.abs(h.ammo - 12) < 1e-6, `${h.ammo}`);
});

test('запас: взмах, задевший врага, возвращает своё один раз, сам заряд за 6 с, не выше предела', () => {
  for (const f of [bow, crossbow, sling, wand]) {
    const s = range(f.id), h = s.w.hero;
    h.ammo = 1;
    dummy(s, 1.2);
    dummy(s, 1.2, 0.8);
    run(s, 14, { pressed: ['melee'], held: held() });
    assert.ok(Math.abs(h.ammo - 1 - f.ammoPerSwing) < 1e-9, f.id);
    run(s, 300);
    const before = h.ammo;
    run(s, 52);
    assert.ok(Math.abs(h.ammo - before - 1) < 1e-9, `${f.id}: сам за 6 с`);
    h.ammo = f.ammo - 0.2;
    s.ranged.addAmmo(3);
    assert.equal(h.ammo, f.ammo);
  }
});

test('темп: +50% к скорости даёт ровно в полтора раза больше выстрелов у каждого', () => {
  for (const f of Object.values(data.ranged)) {
    const count = (speed: number): number => {
      const s = range(f.id, { extra: [{ perks: { 'try.fast': { mods(_s, _me, _p, m) { m.shotSpeed += speed; } } } }] });
      s.addPerk(s.hero.actor(), 'try.fast');
      return of(run(s, 60 * 12, { ...RMB, aimX: 5 }, () => { s.w.hero.ammo = s.w.hero.ammoMax; }), 'shot').length;
    };
    const ratio = count(0.5) / count(0);
    assert.ok(Math.abs(ratio - 1.5) < 0.09, `${f.id}: ${ratio}`);
  }
});

test('выстрел ждёт конца удара, а удар конца выстрела', () => {
  const s = range('sling'), me = s.hero.actor(), LMB = held('melee');
  run(s, 1, { pressed: ['melee'] });
  const swing = me.action!;
  run(s, 14);
  const early = run(s, 7, { pressed: ['ranged'] });
  assert.ok(me.action === swing && !of(early, 'shot').length);
  assert.equal(of(run(s, 3), 'shot').length, 1, 'сразу за хвостом');
  assert.equal(of(run(s, 60, { held: LMB }), 'swing').length, 0, 'рука занята 1,1 с');
  assert.equal(of(run(s, 10, { held: LMB }), 'swing').length, 1);
  // Серию держат, выстрел всё равно находит место между ударами.
  run(s, 60, { held: LMB });
  let shots = 0;
  for (let n = 0; n < 30; n++) shots += of(run(s, 1, { held: LMB, pressed: ['ranged'] }), 'shot').length;
  assert.equal(shots, 1);
});

test('натяжение и луч уступают новому нажатию удара', () => {
  for (const id of ['bow', 'wand']) {
    const s = range(id);
    run(s, 20, RMB);
    assert.equal(s.hero.actor().action?.id, id);
    const seen = run(s, 14, { held: held('ranged', 'melee'), pressed: ['melee'] });
    assert.equal(of(seen, 'swing').length, 1, id);
    if (id === 'bow') assert.equal(s.w.hero.ammo, 12);
  }
});

test('сбит с ног, заморожен, погиб или в перекате: не стреляет, начатое обрывается', () => {
  for (const f of Object.values(data.ranged)) for (const how of ['down', 'frozen', 'dead', 'roll'] as const) {
    const s = range(f.id), me = s.hero.actor(), what = `${f.id}, ${how}`;
    run(s, 4, { ...RMB, aimX: 5 });
    const before = s.w.hero.ammo;
    if (how === 'down') { s.combat.hit(me, dry({ base: 1, heavy: true }), { source: 0, team: 'foe', x: 3, z: 0 }); run(s, 1, RMB); assert.ok(s.w.hero.downUntil > s.w.time, what); }
    if (how === 'frozen') { s.combat.status(me, { id: 'frozen', chance: 1, stacks: 1, time: 0, power: 0, scripted: false }, 0, 0); run(s, 1, RMB); assert.equal(me.tempo, 0, what); }
    if (how === 'dead') { s.combat.hit(me, dry({ base: 1e6 }), { source: 0, team: 'foe', x: 3, z: 0 }); }
    if (how === 'roll') run(s, 1, { ...RMB, pressed: ['dodge'] });
    const after = s.w.hero.ammo;
    const seen = run(s, 18, RMB);
    assert.equal(of(seen, 'shot').length, 0, what);
    assert.equal(me.action, null, what);
    assert.equal(s.w.mod.ranged.burst, 0, what);
    assert.ok(after <= before && s.w.hero.ammo >= after, what);
    if (how !== 'dead') assert.ok(of(run(s, 120, { ...RMB, aimX: 5 }), 'shot').length > 0, `${what}: потом стреляет снова`);
  }
});

test('пустой запас: нажатие говорит об отказе, удержание молчит', () => {
  const s = range('bow');
  s.w.hero.ammo = 0.5;
  assert.deepEqual(of(tap(s), 'denied').map((e) => e.what), ['ammo']);
  assert.equal(of(run(s, 30, RMB), 'denied').length, 0);
});

test('рука занята действием только у лука и жезла', () => {
  for (const f of Object.values(data.ranged)) {
    const s = range(f.id);
    run(s, 3, { ...RMB, aimX: 5 });
    assert.equal(s.hero.actor().action?.id ?? '', f.mode === 'draw' || f.mode === 'beam' ? f.id : '');
  }
});

test('крючки: пуск, попадание, конец, ловля, трата', () => {
  const calls: string[] = [];
  const spy = Object.fromEntries((['shotFire', 'shotHit', 'shotEnd', 'shotReturn', 'ammoSpend', 'ammoGain'] as const).map((k) => [k, () => { calls.push(k); }]));
  const want: Record<string, string[]> = {
    bow: ['ammoSpend', 'shotFire', 'shotHit', 'shotEnd'],
    sling: ['ammoSpend', 'shotFire', 'shotHit', 'shotEnd'],
    wand: ['ammoSpend', 'shotFire', 'shotHit', 'shotEnd'],
    disc: ['ammoSpend', 'shotFire', 'shotHit', 'shotEnd', 'shotHit', 'ammoGain', 'shotReturn'],
  };
  for (const [id, list] of Object.entries(want)) {
    const s = range(id, { extra: [{ perks: { spy } }] });
    dummy(s, 4);
    s.addPerk(s.hero.actor(), 'spy');
    calls.length = 0;
    tap(s, { aimX: 4 });
    run(s, 100);
    assert.deepEqual(calls, list, id);
  }
});

test('урон растёт от Силы дальней вещи', () => {
  const s = range('bow'), a = dummy(s, 3);
  wear(s, 'bow', 21);
  const seen = [...tap(s), ...run(s, 20)];
  assert.ok(Math.abs(of(seen, 'hit')[0].amount - 40 * UNIT) < 1e-9);
  assert.ok(hypot(a.x, a.z) > 0);
});
