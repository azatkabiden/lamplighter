import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { hypot } from '../../src/core/math.ts';
import { makeRng } from '../../src/core/rng.ts';
import { DEFAULTS } from '../../src/app/input/keys.ts';
import { data } from '../../src/data/index.ts';
import { fingerprint } from '../../src/sim/sim.ts';
import { covered } from './cover.ts';
import { makeEyes, tileOf } from './eyes.ts';
import { faults } from './faults.ts';
import { follow, goTo, open } from './follow.ts';
import type { Found } from './guard.ts';
import { makeHands, readBot } from './index.ts';
import { ownerOf, repeat } from './owner.ts';
import { makePlay, playAll } from './play.ts';
import { makeRecorder, readRecord } from './record.ts';
import { runAll } from './run.ts';
import { begin, options, readPlan, writePlan } from './scene.ts';
import { skills } from './skill.ts';
import { SPOILS } from './spoils.ts';
import { makeWalk } from './walk.ts';
import { DIRS, makeInput } from './words.ts';
import type { Turn } from './words.ts';

const plan = (text: string): ReturnType<typeof readPlan> => readPlan(text.split(' '));

test('план пишется строкой и читается обратно, неверное слово не проходит', () => {
  for (const text of ['scene=1-1 bot=medium seed=1', 'scene=campaign diff=dark bot=hooligan seed=9 min=7 fault=nan:5 twin=0']) assert.equal(writePlan(plan(text)), text);
  for (const text of ['scene=9-9', 'diff=easy', 'seed=x', 'level=1-1', 'seed']) assert.throws(() => plan(text), text);
});

test('запись возвращает ходы точно: стороны, прицел, кнопки, команды, выходы', () => {
  const tape = makeRecorder(), turns: Turn[] = [];
  for (let i = 0; i < 400; i++) {
    const quiet = i % 50 > 20;
    turns.push({ ops: i % 97 === 5 ? [{ op: 'reload' }, { op: 'pause' }, { op: 'hide' }, { op: 'command', c: { type: 'potion', id: 'с пробелом' } }] : [], input: quiet ? makeInput(4, 1.3, -7.77) : makeInput(i % 9, i * 0.37 - 60, 41 - i * 0.2, i % 3 ? ['melee', 'use'] : [], i % 5 ? [] : ['art3', 'dodge']) });
  }
  turns.push({ ops: [], input: makeInput(4, 0, 0) }, { ops: [], input: makeInput(4, 0, 0) });
  for (const t of turns) tape.add(t);
  const back = readRecord(tape.text(plan('scene=1-2 seed=3')));
  assert.equal(back.plan.scene, '1-2');
  assert.deepEqual([...back.turns], turns);
  assert.throws(() => readRecord('что-то\n'));
  assert.throws(() => readRecord('fonar-bot 1 scene=1-1\n'), /версии 1/);
});

test('запись после смены игры останавливается понятно, а не чужой находкой', () => {
  const r = playAll(plan('scene=1-1 seed=5 min=0.7 bot=hooligan'), true, 'abc'), other = r.record.replace(/^(fonar-bot 2) \S+/, '$1 zzz').replace('seed=5', 'seed=6');
  assert.equal(readRecord(r.record, 'abc').changed, '');
  assert.equal(readRecord(r.record, 'abd').changed, 'код');
  const same = open(r.record);
  goTo(same, 1e9);
  assert.deepEqual([same.game.steps, same.result.found], [r.steps, null]);
  const p = open(other, 'abd');
  goTo(p, 1e9);
  assert.equal(p.result.found?.kind, 'record');
  assert.match(p.result.found!.what, /между шагами 0 и 0: с тех пор изменились данные и код/);
  // Мир подправили на ходу: разошлось после этого шага, а не раньше.
  const q = open(r.record);
  goTo(q, 700);
  q.game.s.w.profile.xp += 1e-3;
  q.game.s.hero.actor().z += 1e-3;
  goTo(q, 1e9);
  assert.ok(q.result.found && q.result.found.step >= 700 && q.result.found.step <= 1200, JSON.stringify(q.result.found));
});

test('не дошёл за предел времени: находка, хулигану можно', () => {
  const r = playAll(plan('scene=1-1 bot=medium seed=3 min=0.5'));
  assert.equal(r.found?.kind, 'late');
  assert.match(r.found!.what, /не дошёл за 0.5 мин/);
  assert.equal(playAll(plan('scene=1-1 bot=hooligan seed=3 min=0.5')).found, null);
});

test('осмотр: две дальние цели не перебивают друг друга', () => {
  for (let seed = 1; seed < 4; seed++) {
    const s = begin(plan(`scene=4-1 seed=${seed}`), options()), rng = makeRng(1, 'bot'), eyes = makeEyes(s, skills.medium, rng, null), me = s.hero.actor(), { road } = eyes;
    road.known.fill(1);
    s.w.time = 100;
    road.flood(me);
    const cells = [...road.reached()].map((c) => ({ ...road.at(c), far: road.far(c) }));
    for (const c of cells) eyes.looked.set(tileOf(c.x, c.z), 100);
    // Не осмотрены два места: одно рядом, другое дальше всех.
    const far = cells.at(-1)!;
    for (const c of [cells.find((it) => it.far > 12)!, far]) eyes.looked.delete(tileOf(c.x, c.z));
    const walk = makeWalk(s, eyes, skills.medium, rng, { skip: new Map(), fails: new Map(), ask: new Map() }), pace = 5.2 / 60, end = 120 + (far.far / 5.2) * 2;
    let left = Infinity;
    while (s.w.time < end && left > 9) {
      s.w.time += 1 / 60;
      const d = DIRS[walk.act()?.dir ?? 4], x = me.x + d.x * pace, z = me.z + d.z * pace;
      if (road.open(me.x, me.z, x, z)) { me.x = x; me.z = z; }
      left = Math.min(left, hypot(me.x - far.x, me.z - far.z));
    }
    assert.ok(left <= 9, `зерно ${seed}: до дальнего места осталось ${left.toFixed(0)} м из ${far.far.toFixed(0)}`);
  }
});

test('руки: нажатий за любую секунду не больше человеческого', () => {
  for (const [bot, most] of [['weak', 4], ['medium', 6], ['strong', 8]] as const) {
    const it = readRecord(playAll(plan(`scene=test bot=${bot} seed=2 min=1.5`), true).record), at: number[] = [];
    let n = 0, peak = 0, all = 0, held = new Set<string>();
    for (const { input } of it.turns) {
      const now = new Set([...Object.entries(input.held).filter(([, v]) => v).map(([k]) => k)]);
      for (const b of new Set([...input.pressed, ...[...now].filter((k) => !held.has(k))])) { at.push(n); all++; void b; }
      held = now;
      while (at.length && at[0] <= n - 60) at.shift();
      peak = Math.max(peak, at.length);
      n++;
    }
    assert.ok(peak <= most && all > 20, `${bot}: ${peak} нажатий за секунду, предел ${most}, всего ${all}`);
  }
});

test('лагерь: обычный бот доходит до жителей ногами, хулиган ставит паузу и крутит часы', () => {
  const p = makePlay(plan('scene=campaign seed=2 until=2'));
  const near = new Set<string>();
  while (p.step()) { const { s } = p.game, me = s.hero.actor(); if (s.w.run.kind === 'camp') for (const spot of s.map.spots) if (hypot(spot.x - me.x, spot.z - me.z) < 3) near.add(spot.id); }
  assert.ok(p.result.win && !p.result.found, JSON.stringify(p.result.found));
  assert.ok(near.size > 2, `подошёл к ${[...near].join()}`);
  const met = new Set<string>();
  for (const seed of [1, 2, 3]) { const r = playAll(plan(`scene=campaign bot=hooligan seed=${seed} min=2`)); assert.equal(r.found, null, JSON.stringify(r.found)); for (const v of [...r.met.app, ...r.met['команды']]) met.add(v); }
  for (const id of ['pause', 'hide', 'reload', 'clock', 'без доводки']) assert.ok(met.has(id), `хулиган не сделал: ${id}, было ${[...met].join()}`);
});

test('сводка называет то, что не встретилось', () => {
  const text = covered([{ met: { 'артефакты': ['bell'], 'app': ['pause'] } }]);
  assert.match(text, /артефакты: 1 из \d+, не было: /);
  assert.ok(!/артефакты:[^\n]*\bbell\b/.test(text));
  assert.match(text, /app: 1 из 4, не было: reload, hide, без доводки/);
  // Чего в игре ещё нет, того боты и не могли встретить.
  assert.match(text, /команды: 0 из 22, не было: equip,[^\n]*; в игре ещё нет: abyssStart, abyssChoice, trialStart, trialPick, decor/);
  assert.match(text, /легенды: [^\n]*в игре ещё нет: /);
  assert.ok(!text.includes('сторож не знает'));
  assert.match(covered([{ met: { 'без таблицы': ['новый.удар'] } }]), /сторож не знает силы ударов: новый\.удар/);
});

test('порчи: каждая ещё находит своё место в sim, а поймать их все просит spoil.ts', () => {
  for (const [name, file, from, to] of SPOILS) {
    assert.equal(readFileSync(new URL(`../../src/sim/${file}`, import.meta.url), 'utf8').split(from).length - 1, 1, `${name}: место в ${file}`);
    assert.notEqual(from, to);
  }
  assert.ok(new Set(SPOILS.map(([name]) => name)).size > 100);
});

test('стена, выросшая во время замаха, держит удар, и сторож молчит', () => {
  const p = makePlay(plan('scene=1-1 bot=medium seed=501 min=4 fault=wall:1 twin=0'));
  let walls = 0;
  while (p.step()) walls += p.game.events.filter((e) => e.type === 'wall' && e.on && e.def === 'case.wall').length;
  assert.ok(walls > 10 && (!p.result.found || p.result.found.kind === 'late'), `${walls} стен, ${JSON.stringify(p.result.found)}`);
});

test('зависший шаг становится находкой, остальные прогоны идут дальше', async () => {
  const [a, b] = await runAll([plan('scene=test seed=1 min=1 fault=hang:100 bot=hooligan'), plan('scene=test seed=1 min=0.2 bot=hooligan')], 1, () => {}, 15);
  assert.deepEqual([a.found?.kind, a.found?.step, b.found], ['hang', 100, null]);
});

test('средний проходит уровень, то же зерно и запись дают ту же игру, запись мала', () => {
  const text = 'scene=1-1 bot=medium seed=3', a = playAll(plan(text), true), b = open(text), c = open(a.record);
  assert.ok(a.win && !a.found, JSON.stringify(a.found));
  assert.ok(a.seconds > 180 && a.kills > 40, `${a.seconds} с, убито ${a.kills}`);
  goTo(b, 1e9);
  goTo(c, 1e9);
  assert.equal(b.game.steps, a.steps);
  assert.equal(fingerprint(b.game.s), fingerprint(c.game.s));
  assert.ok(a.record.length < 12000, `${a.record.length} знаков`);
});

test('арена, боссы, плот и клеть', () => {
  for (const scene of ['test', 'boss.toad', 'boss.snuffer', 'raft', 'lift']) { const r = playAll(plan(`scene=${scene} seed=1 min=15`)); assert.ok(r.win && !r.found, `${scene}: ${JSON.stringify(r.found)}`); }
});

test('кампания: два маяка через лагерь, вещи надеты, угольки потрачены', () => {
  const p = makePlay(plan('scene=campaign seed=2 until=3'));
  const used = new Set<string>();
  while (p.step()) for (const e of p.game.events) if (e.type === 'embers' && e.amount < 0) used.add(e.why);
  const { profile } = p.game.s.w;
  assert.ok(p.result.win && !p.result.found, JSON.stringify(p.result.found));
  assert.ok(profile.beacons.dusk === 3 && p.result.runs.at(-1)!.power > 5);
  assert.ok(used.has('upgrade'), [...used].join());
});

test('хулиган: минута на каждом месте', () => {
  for (const scene of ['campaign', '3-1', 'boss.toad']) { const r = playAll(plan(`scene=${scene} bot=hooligan seed=4 min=1.5`)); assert.ok(!r.found && r.seconds >= 90, JSON.stringify(r.found)); }
});

test('сторож ловит каждую нарочную ошибку, и повтор приводит к ней же', () => {
  for (const fault of Object.keys(faults)) {
    // Сверка с копией заметила бы любую порчу раньше, поэтому включена только там, где её проверяем.
    if (fault === 'hang') continue;
    const [kind] = fault.split('.'), p = plan(`scene=1-1 seed=1 min=12 fault=${fault}:700 twin=${kind === 'save' ? 20 : 0}`), r = playAll(p);
    assert.equal(r.found?.kind, kind, `${fault}: ${JSON.stringify(r.found)}`);
    // Стоять можно минуту после последнего удара, биться без толку пять.
    assert.ok(r.found!.step >= 700 && r.found!.step < 700 + 60 * (kind === 'stuck' ? 120 : kind === 'endless' ? 330 : 120), `${fault}: шаг ${r.found!.step}`);
    const again = follow(repeat(p, r.found!).split('replay.ts ')[1].split(' --stop')[0], r.found!.step);
    assert.deepEqual([again.steps, again.found?.kind], [r.found!.step, kind]);
    assert.equal(follow(r.record, r.found!.step).last, again.last);
  }
});

test('тикет находки: по стеку, а без него по виду', () => {
  const found = (kind: Found['kind'], stack = ''): Found => ({ kind, step: 1, what: '', stack });
  assert.equal(ownerOf(found('crash', 'Error: x\n at f (file:///a/src/core/math.ts:1:1)\n at g (file:///a/src/sim/loot/shop.ts:5:2)')), 'T01');
  assert.equal(ownerOf(found('crash', 'Error: x\n at g (file:///a/src/sim/loot/shop.ts:5:2)')), 'T18');
  assert.equal(ownerOf(found('crash', 'Error: x\n at g (file:///a/src/sim/boss/toad/index.ts:5:2)')), 'T64');
  assert.equal(ownerOf(found('embers')), 'T18');
});

test('бот не знает имён врагов и боссов', () => {
  for (const file of ['bot', 'fight', 'walk', 'eyes', 'road', 'menu', 'skill', 'hooligan']) {
    const code = readFileSync(new URL(`./${file}.ts`, import.meta.url), 'utf8');
    for (const id of [...Object.keys(data.foes), ...Object.keys(data.bosses), ...Object.keys(data.guards)]) assert.ok(!code.includes(`'${id}'`), `${file}: ${id}`);
    assert.ok(!/\.action\??\.(t|windup|total)|\brestUntil\b.*a\.|ai\.state/.test(code), `${file} читает замысел врага`);
  }
});

test('для app: строка --bot и нажатия клавиш без повторов', () => {
  assert.throws(() => readBot('medium:x'));
  assert.throws(() => readBot('кто:1'));
  assert.ok(readBot('hooligan:5').turn);
  const hands = makeHands({ ...DEFAULTS }, (x, z) => ({ x: x * 10, y: z * 10 }));
  const right = DIRS.findIndex((d) => d.x === 1);
  assert.deepEqual(hands(makeInput(right, 1, 2, ['melee'])), [{ op: 'mouse', x: 10, y: 20, button: null, down: false }, { op: 'press', code: 'KeyD', down: true }, { op: 'mouse', x: 10, y: 20, button: 0, down: true }]);
  assert.deepEqual(hands(makeInput(right, 1, 2, ['melee'])), []);
  assert.deepEqual(hands(makeInput(4, 1, 2, [], ['melee'])), [{ op: 'mouse', x: 10, y: 20, button: 0, down: false }, { op: 'press', code: 'KeyD', down: false }, { op: 'mouse', x: 10, y: 20, button: 0, down: true }]);
  assert.deepEqual(hands(makeInput(4, 1, 2)), [{ op: 'mouse', x: 10, y: 20, button: 0, down: false }]);
});
