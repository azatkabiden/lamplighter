// Сторож: нарочные ошибки, предел времени, долгий бой, зависший шаг, порчи.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { makeRng } from '../../src/core/rng.ts';
import { knows } from './blows.ts';
import { data } from '../../src/data/index.ts';
import { hold } from '../../src/sim/legend/melee/probe.test.ts';
import { makeEyes } from './eyes.ts';
import { faults } from './faults.ts';
import { follow } from './follow.ts';
import type { Found } from './guard.ts';
import { ownerOf, repeat } from './owner.ts';
import { makePlay, playAll } from './play.ts';
import { longFights, runAll } from './run.ts';
import { begin, options, readPlan } from './scene.ts';
import { skills } from './skill.ts';
import { SPOILS } from './spoils.ts';
import type { Sim } from '../../src/core/api.ts';
import type { GameEvent } from '../../src/core/events.ts';
import type { Actor } from '../../src/core/types.ts';
import type { Eyes } from './eyes.ts';
import { makeFight } from './fight.ts';
import { makeGuard } from './guard.ts';
import { makeHeals } from './heals.ts';
import { makeMotion } from './motion.ts';
import { makeRooms } from './rooms.ts';
import { emptyInput, quiet } from '../../src/sim/examples/fight.ts';
import { makeBlows } from './blows.ts';

const plan = (text: string): ReturnType<typeof readPlan> => readPlan(text.split(' '));

/** Пустая арена с одним врагом в стороне (dx, dz) от героя. */
function meet(dx: number, dz: number, seed = 1): { s: Sim; foe: Actor; eyes: Eyes } {
  const s = begin(plan(`scene=test seed=${seed}`), options()), me = s.hero.actor();
  const foe = s.ai.spawn('gnilushka', me.x + dx, me.z + dz);
  return { s, foe, eyes: makeEyes(s, skills.medium, makeRng(1, 'bot'), null) };
}

test('не дошёл за предел времени: находка, хулигану можно', () => {
  const r = playAll(plan('scene=1-1 bot=medium seed=3 min=0.5'));
  assert.equal(r.found?.kind, 'late');
  assert.match(r.found!.what, /не дошёл за 0.5 мин/);
  assert.equal(playAll(plan('scene=1-1 bot=hooligan seed=3 min=0.5')).found, null);
});

test('сторож ловит каждую нарочную ошибку, и повтор приводит к ней же', () => {
  for (const fault of Object.keys(faults)) {
    // Сверка с копией заметила бы любую порчу раньше, поэтому включена только там, где её проверяем.
    if (fault === 'hang') continue;
    // Пропасть может только запасная вещь, а на 1-1 она появляется в сумке после восьми тысяч шагов.
    const from = fault === 'items.lost' ? 8400 : 700;
    const [kind] = fault.split('.'), p = plan(`scene=1-1 seed=1 min=12 fault=${fault}:${from} twin=${kind === 'save' ? 20 : 0}`), r = playAll(p);
    assert.equal(r.found?.kind, kind, `${fault}: ${JSON.stringify(r.found)}`);
    // Стоять можно минуту после последнего удара, биться без толку пять.
    assert.ok(r.found!.step >= from && r.found!.step < from + 60 * (kind === 'stuck' ? 120 : kind === 'endless' ? 330 : 120), `${fault}: шаг ${r.found!.step}`);
    const again = follow(repeat(p, r.found!).split('replay.ts ')[1].split(' --stop')[0], r.found!.step);
    assert.deepEqual([again.steps, again.found?.kind], [r.found!.step, kind]);
    assert.equal(follow(r.record, r.found!.step).last, again.last);
  }
});

test('стена, выросшая во время замаха, держит удар, и сторож молчит', () => {
  const p = makePlay(plan('scene=1-1 bot=medium seed=501 min=4 fault=wall:1 twin=0'));
  let walls = 0;
  while (p.step()) walls += p.game.events.filter((e) => e.type === 'wall' && e.on && e.def === 'case.wall').length;
  assert.ok(walls > 10 && (!p.result.found || p.result.found.kind === 'late'), `${walls} стен, ${JSON.stringify(p.result.found)}`);
});

test('бой, где враг теряет здоровье, не вечный, а долгий: идёт отдельной строкой', () => {
  const fight = (loss: number): { found: string; long: number } => {
    const p = plan('scene=test seed=1'), guard = makeGuard(p), { s, foe } = meet(3, 0), hit = { type: 'hit', source: s.w.hero.id, target: foe.id, amount: 1 } as GameEvent;
    for (let i = 0; i < 330 * 60; i++) {
      s.w.time += 1 / 60;
      s.w.hero.combatUntil = s.w.time + 3;
      foe.ai.state = 'chase';
      if (i % 600 === 0) foe.hp -= loss * foe.maxHp;
      const f = guard.after(s, i % 60 ? [] : [hit], i);
      if (f) return { found: f.kind, long: 0 };
    }
    return { found: '', long: guard.long[0]?.seconds ?? 0 };
  };
  assert.deepEqual(fight(0), { found: 'endless', long: 0 });
  const slow = fight(0.02);
  assert.ok(slow.found === '' && slow.long > 320, JSON.stringify(slow));
  const r = playAll(plan('scene=boss.toad diff=night gear=-30 bot=strong seed=1'));
  assert.equal(r.found, null, JSON.stringify(r.found));
  assert.match(longFights([r]), /^долгие бои: toad night strong ×1, до \d+ с \(scene=boss\.toad seed=1\)/);
});

test('порчи: каждая ещё находит своё место в sim, а поймать их все просит spoil.ts', () => {
  for (const [name, file, from, to] of SPOILS) {
    assert.equal(readFileSync(new URL(`../../src/sim/${file}`, import.meta.url), 'utf8').split(from).length - 1, 1, `${name}: место в ${file}`);
    assert.notEqual(from, to);
  }
  assert.ok(new Set(SPOILS.map(([name]) => name)).size > 100);
});

test('стоящий у своей точки не идёт медленно, а топчущийся вдали от неё идёт', () => {
  for (const [far, found] of [[1, false], [8, true]] as const) {
    const { s, foe } = meet(6, 0), motion = makeMotion();
    foe.ai.state = 'chase';
    Object.assign(foe.move, { mode: 'to', x: foe.x + far, z: foe.z, stop: 1.2, speed: 1 });
    let said = '';
    for (let n = 0; n < 1200; n++) said ||= motion.speed(s);
    assert.equal(!!said, found, said);
  }
});

test('сторож знает урон луж Гнилушки и вагонетки', () => {
  for (const tag of ['gnilushka.glob', 'gnilushka.pool', 'gnilushka.fire', 'cart']) assert.ok(knows(tag), tag);
});

test('тикет находки: по стеку, а без него по виду', () => {
  const found = (kind: Found['kind'], stack = ''): Found => ({ kind, step: 1, what: '', stack });
  assert.equal(ownerOf(found('crash', 'Error: x\n at f (file:///a/src/core/math.ts:1:1)\n at g (file:///a/src/sim/loot/shop.ts:5:2)')), 'T01');
  assert.equal(ownerOf(found('crash', 'Error: x\n at g (file:///a/src/sim/loot/shop.ts:5:2)')), 'T18');
  assert.equal(ownerOf(found('crash', 'Error: x\n at g (file:///a/src/sim/boss/toad/index.ts:5:2)')), 'T64');
  assert.equal(ownerOf(found('embers')), 'T18');
});

test('зависший шаг становится находкой, остальные прогоны идут дальше', async () => {
  const [a, b] = await runAll([plan('scene=test seed=1 min=1 fault=hang:100 bot=hooligan'), plan('scene=test seed=1 min=0.2 bot=hooligan')], 1, () => {}, 15);
  assert.deepEqual([a.found?.kind, a.found?.step, b.found], ['hang', 100, null]);
});

/** Споровик лопается среди восьмерых: что сторож скажет на удары облака. spoil правит события перед проверкой. */
function cloud(spoil: (hits: Extract<GameEvent, { type: 'hit' }>[]) => void): { said: string; amounts: number[] } {
  let events: GameEvent[] = [];
  const s = quiet({ listeners: [(e) => events.push({ ...e })] }), me = s.hero.actor(), blows = makeBlows(), amounts: number[] = [];
  const foe = s.ai.spawn('sporovik', me.x + 6, me.z);
  for (let i = 0; i < 8; i++) s.ai.spawn('gnilushka', foe.x + 0.9 * Math.cos(i), foe.z + 0.9 * Math.sin(i));
  blows.enter(s);
  s.combat.kill(foe, me.id, 'test');
  for (let i = 0; i < 90; i++) {
    events = [];
    s.step(emptyInput());
    const hits = events.filter((e) => e.type === 'hit').filter((e) => e.tag === 'sporovik.cloud');
    if (hits.length) spoil(hits);
    amounts.push(...hits.map((e) => e.amount));
    const said = blows.check(s, events);
    if (said) return { said, amounts };
  }
  return { said: '', amounts };
}

test('шестая и дальше цели одного удара получают меньше: сторож это знает, а слабую первую ловит', () => {
  const clean = cloud(() => {});
  assert.equal(clean.said, '');
  assert.ok(clean.amounts.length >= 7 && clean.amounts[5] < clean.amounts[0], clean.amounts.join());
  assert.match(cloud((hits) => { hits[0].amount *= 0.85; }).said, /слабее возможного/);
});

test('волна кончилась, а враги не вышли: находка, но не после маяка', () => {
  const s = begin(plan('scene=1-1'), options()), room = s.map.spots.find((p) => p.kind === 'foe')!.tags.find((t) => t.startsWith('room='))!.slice(5);
  const clear: GameEvent[] = [{ type: 'wave', room, wave: 9, state: 'clear' }];
  assert.match(makeRooms().after(s, clear)!.what, /а из \d+ врагов вышло 0/);
  s.w.run.done = true;
  assert.equal(makeRooms().after(s, clear), null);
});

test('старую угрозу, которая ещё жива, бот не забывает', () => {
  const { s, eyes } = meet(30, 0), me = s.hero.actor();
  const zone = (life: number): unknown => s.addZone({ def: 'warn', owner: 0, team: 'foe', x: me.x, z: me.z, shape: { r: 1 }, hitAt: s.w.time + life, until: s.w.time + life });
  for (let i = 0; i < 9; i++) zone(1000);
  eyes.look();
  s.w.time += 21;
  for (let i = 0; i < 450; i++) zone(1000);
  eyes.look();
  assert.ok(eyes.pain({ x: 0, z: 0, roll: false, speed: 0 }) >= 0);
});

test('«Дверь маяка» и «Лунный серп»: сторож знает их, а чужой темп и чужое здоровье ловит', () => {
  const door = hold('beacon-door'), heals = makeHeals(), me = door.hero.actor();
  heals.enter(door, false);
  const blow = (cue: boolean): GameEvent[] => [{ type: 'hit', target: me.id, amount: me.maxHp } as GameEvent, ...(cue ? [{ type: 'cue', id: 'legend.beacon-door', actor: me.id, x: 0, z: 0, value: 0 } as GameEvent] : [])];
  me.hp = 1;
  assert.equal(heals.check(door, blow(true)), '');
  heals.enter(door, false);
  assert.match(heals.check(door, blow(false)), /стало 1/);

  const sickle = hold('moon-sickle'), hero = sickle.hero.actor(), { speed, max } = data.legends['moon-sickle'].numbers, total = data.melee.scythe.hits[0].time / (1 + speed);
  const swing = (cue: boolean): GameEvent[] => [{ type: 'swing', actor: hero.id, id: 'scythe', step: 0, windup: 0.1, total, face: 0 }, ...(cue ? [{ type: 'cue', id: 'legend.moon-sickle', actor: hero.id, x: 0, z: 0, value: speed / max } as GameEvent] : [])];
  assert.equal(makeMotion().beats(sickle, swing(true)), '');
  assert.match(makeMotion().beats(sickle, swing(false)), /по данным/);
});

test('враг рядом, но за стеной: бот не ждёт его у стены', () => {
  const { s, foe, eyes } = meet(3, 0), me = s.hero.actor();
  s.level.prop('trunk', me.x + 1.5, me.z, { r: 0.5 });
  eyes.look();
  const fight = makeFight(s, eyes, skills.medium, makeRng(1, 'bot')), at = eyes.road.cell;
  assert.ok(eyes.live.includes(foe));
  // Дорога доводит только до своей стороны стены.
  eyes.road.clear = () => false; eyes.road.open = () => false; eyes.road.cell = (x, z, near) => (eyes.road.flood(me), at(x, z, near));
  fight.act([foe]);
  assert.ok(!fight.foes().includes(foe));
  // Стена пропала, и он вплотную: снова бой.
  eyes.road.clear = () => true;
  s.place(foe, me.x + 1.2, me.z);
  assert.ok(fight.foes().includes(foe));
});
