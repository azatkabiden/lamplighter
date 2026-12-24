// Каждая подсказка сама по себе: без повода её нет, повод держится wait секунд, она появляется, дело её гасит навсегда, время нет.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cases, DT, item, stage, story, tick, until, view } from './cases.test.ts';
import type { Stage } from './cases.test.ts';
import { emptyInput } from '../../sim/examples/fight.ts';
import { HINTS, PATIENCE, PAUSE } from './hints.ts';

test('у каждой подсказки есть своя проверка', () => { assert.deepEqual(Object.keys(cases).sort(), HINTS.map((h) => h.id).sort()); });
for (const h of HINTS) test(`${h.id}: вовремя, по делу, один раз`, () => {
  const c = cases[h.id], rest = HINTS.map((o) => o.id).filter((o) => o !== h.id), x = stage(h.id, c, [...rest]), part = (): string[] => x.p.parts.story!.done;
  if (c.almost) { c.almost(x); assert.equal(until(x, h.id, 3), -1, 'раньше времени'); }
  c.cause(x);
  const at = until(x, h.id, 6);
  assert.ok(at >= h.wait - 0.15 && at < h.wait + 0.6, `через ${at.toFixed(2)} с вместо ${h.wait}`);
  if (c.other) { c.other(x); tick(x); tick(x); assert.ok(!part().includes(h.id), 'засчитано не то дело'); }
  assert.ok(!part().includes(h.id));
  c.deed(x);
  tick(x);
  for (let i = 0; i < 8; i++) tick(x);
  assert.ok(part().includes(h.id), 'дело не засчитано');
  assert.ok(!story.now.hint || story.now.hint.done, 'сделано, а подсказка зовёт дальше');
  // Повод снова тот же: больше не показывают.
  until(x, '-', 1.2);
  c.cause(x);
  assert.equal(until(x, h.id, 8), -1, 'вернулась после дела');
});
test('умеет сам: сделал до подсказки, и её нет', () => {
  for (const h of HINTS) {
    const c = cases[h.id];
    if (h.id === 'use' || h.id === 'hold') continue;
    const x = stage(h.id, c, HINTS.map((o) => o.id).filter((o) => o !== h.id));
    if (h.id === 'walk') { x.me.vx = 0; }
    c.deed(x);
    c.cause(x);
    assert.equal(until(x, h.id, h.wait + 4), -1, h.id);
  }
});
test('не сделал: гаснет сама, напоминает реже и отстаёт, но сделанным это не считает', () => {
  const x = stage('melee', cases.melee, HINTS.map((o) => o.id).filter((o) => o !== 'melee')), shows: number[] = [];
  x.foe(2.5, 0);
  let was = false;
  for (let t = 0; t < 260; t += DT) { x.me.hp = x.me.maxHp; tick(x); const is = !!story.now.hint; if (is && !was) shows.push(t); was = is; }
  assert.equal(shows.length, PATIENCE.perPlace);
  assert.ok(shows[1] - shows[0] >= PATIENCE.show + PATIENCE.again[0] - 0.2 && shows[2] - shows[1] > shows[1] - shows[0], shows.join());
  assert.deepEqual(x.p.parts.story!.done.includes('melee'), false);
});

// ───────────── Повода нет, подсказки нет

/** Всё готово к подсказке, но одно условие не выполнено. */
const fight = (x: Stage): void => { x.s.hero.inCombat = () => true; };
const foes = (x: Stage): Stage['s']['w']['actors'] => x.s.w.actors.filter((a) => a.team === 'foe');
const unseen: Record<string, (x: Stage) => void> = {
  'враг спрятан': (x) => void x.keep.push(() => { for (const a of foes(x)) a.hidden = true; }),
  'враг под землёй': (x) => void x.keep.push(() => { for (const a of foes(x)) a.layer = 'under'; }),
  'враг мёртв': (x) => void x.keep.push(() => { for (const a of foes(x)) a.dead = true; }),
};
const away = (d: number) => (x: Stage): void => void x.keep.push(() => { for (const a of foes(x)) { a.x = a.px = a.ai.homeX = x.me.x + d; a.z = a.pz = a.ai.homeZ = x.me.z; } });
const cooling = (key: string) => (x: Stage): void => { x.s.w.cooldowns[key] = { from: 0, ready: 1e9 }; };
const forget = (id: string) => (x: Stage): void => { const { done } = x.p.parts.story!; done.splice(done.indexOf(id), 1); x.s.w.props.length = 0; };
const chests = (f: (p: Stage['s']['w']['props'][number]) => void) => (x: Stage): void => void x.keep.push(() => x.s.w.props.forEach(f));
const no: Record<string, Record<string, (x: Stage) => void>> = {
  potion: { 'здоров больше чем наполовину': (x) => void x.keep.push(() => { x.me.hp = x.me.maxHp * 0.51; }), 'зелье ещё не готово': cooling('potion') },
  shelter: {
    'лавина уже сошла': (x) => { x.s.w.props.find((p) => p.def === 'pass.avalanche')!.data.done = 1; }, 'лавины здесь нет': (x) => { x.s.w.props.length = 0; },
    'уже за укрытием': (x) => void x.keep.push(() => { x.s.map.spots.find((p) => p.tags.includes('pass.refuge'))!.x = x.me.x - 1; }), 'укрытие далеко': (x) => void x.keep.push(() => { x.s.map.spots.find((p) => p.tags.includes('pass.refuge'))!.x = x.me.x + 17; }),
  },
  dodge: {
    ...unseen, 'перекатов не осталось': (x) => void x.keep.push(() => { x.s.w.hero.dodge.charges = 0; }), 'бить ещё не учили': forget('melee'),
    'замах давно прошёл': (x) => { const hide = (): void => { for (const a of foes(x)) a.hidden = x.s.w.time < 2.5; }; x.keep.push(hide); },
  },
  flash: { ...unseen, 'заряд неполный': (x) => void x.keep.push(() => { x.s.w.hero.flash = 99; }), 'враги далеко': away(6) },
  melee: { ...unseen, 'враг далеко': away(5.5) },
  ranged: { ...unseen, 'нет запаса': (x) => void x.keep.push(() => { x.s.w.hero.ammo = 0; }), 'враг рядом': away(4), 'враг слишком далеко': away(13.9), 'нечем стрелять': (x) => { x.p.worn.ranged = ''; }, 'бить ещё не учили': forget('melee') },
  artifact: { ...unseen, 'артефакт не готов': cooling('artifact:top'), 'место пустое': (x) => { x.p.artifactSlots = ['', '', '']; } },
  walk: { 'в бою': fight },
  hold: { 'предмет открывают нажатием': (x) => { x.s.w.props.length = 0; x.s.level.prop('chest', x.me.x + 1.1, x.me.z); }, 'предмет не под рукой': chests((p) => { p.x += 3; }), 'уже держит': (x) => void x.keep.push(() => { const h = x.s.w.hero; h.useLeft = h.useTime / 2; }) },
  use: {
    'в бою': fight, 'ходить ещё не учили': forget('walk'), 'уже открыт': chests((p) => { p.state = 'open'; p.uses = 1; }), 'разбит': chests((p) => { p.dead = true; }),
    'предмет далеко': (x) => void x.keep.push(() => x.s.w.props.forEach((p) => { p.x = x.me.x + 8; })), 'нажимать нечего': chests((p) => { p.def = 'logs'; }), 'комнату не видели': (x) => { x.s.w.mod.level.seen = [0]; chests((p) => { p.data.room = 5; })(x); }, 'вплотную: клавишу рисует экран боя': (x) => { const [p] = x.s.w.props; x.me.x = x.me.px = p.x - 1.1; },
  },
  wear: { 'в бою': fight, 'вещь старая': (x) => { for (const it of x.p.bag) it.fresh = false; }, 'вещь слабее': (x) => { for (const it of x.p.bag) it.power = 1; }, 'уже надета': (x) => { x.p.worn.melee = x.p.bag.at(-1)!.uid; } },
  slot: { 'в бою': fight, 'артефакта нет': (x) => { x.p.artifacts = []; }, 'место занято': (x) => { x.p.artifactSlots[1] = 'top'; } },
  charm: { 'в бою': fight, 'очков нет': (x) => { x.p.level = 1; }, 'в вещах нет чар': (x) => { for (const k of ['melee', 'ranged', 'armor'] as const) x.s.hero.weapon(k)!.charms = []; } },
  map: { 'в бою': fight, 'маяк уже зажжён': (x) => { x.s.w.run.done = true; }, 'рано': (x) => { x.s.w.tick = 60 * 60; }, 'карта почти пуста': (x) => { x.s.w.mod.level.seen = [0, 1, 2]; } },
  forge: { 'дело ещё не открыто': (x) => { x.p.unlocked = ['person:zahar']; }, 'Захара на поляне нет': (x) => { const { spots } = x.s.map; for (let i = spots.length - 1; i >= 0; i--) if (spots[i].tags.includes('zahar')) spots.splice(i, 1); } },
  road: { 'доски на поляне нет': (x) => { x.s.w.props = x.s.w.props.filter((p) => p.def !== 'camp.board'); }, 'кузницу ещё не показали': (x) => { x.s.campaign.unlocked = () => false; const { done } = x.p.parts.story!; done.splice(done.indexOf('forge'), 1); } },
};
test('отказы есть у каждой подсказки', () => assert.deepEqual(Object.keys(no).sort(), HINTS.map((h) => h.id).sort()));
for (const h of HINTS) for (const [why, spoil] of Object.entries(no[h.id])) test(`${h.id}: ${why}, и подсказки нет`, () => {
  const c = cases[h.id], x = stage(h.id, c, HINTS.map((o) => o.id).filter((o) => o !== h.id));
  c.cause(x);
  spoil(x);
  assert.equal(until(x, h.id, h.wait + 1.5), -1);
});
test('замахнулись вдалеке: перекат ни при чём, хотя рядом кто-то есть', () => {
  for (const far of [8, 3]) {
    const x = stage('dodge', cases.dodge, HINTS.map((o) => o.id).filter((o) => o !== 'dodge'));
    x.foe(2.5, 0);
    x.emit({ type: 'windup', actor: 0, def: 'shoroh', id: 'shoroh.bite', time: 1, x: x.me.x + far, z: x.me.z } as never);
    assert.equal(until(x, 'dodge', 2) >= 0, far === 3);
  }
});
test('в забеге нет подсказок лагеря, в лагере подсказок тропы', () => {
  for (const id of ['forge', 'road', 'walk', 'use', 'wear', 'map']) {
    const h = HINTS.find((o) => o.id === id)!, c = { ...cases[id], camp: !cases[id].camp }, x = stage(id, c, HINTS.map((o) => o.id).filter((o) => o !== id));
    c.cause(x);
    x.p.unlocked.push('service:upgrade');
    if (id === 'wear') x.p.bag.push(item(x, 9));
    assert.equal(until(x, id, h.wait + 1.5), -1, id);
  }
});
test('ни одна не запирает следующую: показали, отстала или прошла минута', () => {
  for (const [id, before] of [['road', 'forge'], ['dodge', 'melee'], ['ranged', 'melee'], ['use', 'walk']]) {
    const c = cases[id], h = HINTS.find((o) => o.id === id)!, all = HINTS.map((o) => o.id).filter((o) => o !== id && o !== before);
    const ready = (shown: number): Stage => { const x = stage(id, c, all); x.p.parts.story!.shown = { [before]: shown }; if (before === 'forge') x.s.campaign.unlocked = () => false; return x; };
    // Показанная, но не сделанная: лимит показов у неё вышел.
    const x = ready(PATIENCE.total);
    c.cause(x);
    assert.ok(until(x, id, h.wait + 1.5) >= 0, `${id} ждёт ${before}, а она отстала`);
    // Повода у прежней не было вовсе.
    const y = ready(0);
    for (let t = 0; t < 61; t += DT) tick(y);
    c.cause(y);
    y.keep.push(() => { const i = y.p.parts.story!.shown; if (story.now.hint?.id === before) i[before] = PATIENCE.total; });
    assert.ok(until(y, id, 14) >= 0, `${id} ждёт ${before} вечно`);
  }
});
test('пауза: следующая новая не раньше чем через семь секунд, зелье и находка её не ждут', () => {
  const only = (...but: string[]): string[] => HINTS.map((o) => o.id).filter((o) => !but.includes(o)), hurt = (x: Stage): void => void x.keep.push(() => { x.me.hp = x.me.maxHp * 0.4; });
  const fight = (...but: string[]): Stage => { const x = stage('melee', cases.melee, only('melee', ...but)); x.foe(2.5, 0); assert.ok(until(x, 'melee', 2) >= 0); return x; };
  const x = fight('flash');
  cases.melee.deed(x);
  x.s.w.hero.flash = 100;
  const gap = until(x, 'flash', PAUSE + 2);
  assert.ok(gap > PAUSE - 0.3 && gap < PAUSE + 0.5, `через ${gap.toFixed(1)} с`);
  const y = fight('potion');
  hurt(y);
  assert.ok(until(y, 'potion', 2.5) >= 0, 'зелье ждёт');
  const z = fight('wear');
  for (const a of z.s.w.actors) if (a.team === 'foe') a.dead = true;
  cases.wear.cause(z);
  assert.ok(until(z, 'wear', 2.5) >= 0, 'первая находка ждёт');
});
test('костёр у входа: сразу после первых шагов, раньше любого боя', () => {
  const x = stage('use', cases.use, HINTS.map((o) => o.id).filter((o) => o !== 'walk' && o !== 'use'));
  x.s.level.prop('forest.firepit', x.me.x + 6, x.me.z);
  assert.ok(until(x, 'walk', 3) >= 0);
  cases.walk.deed(x);
  assert.ok(until(x, 'use', 2) >= 0);
  assert.equal(view.seen.hint!.parts.at(-1), 'Разожги костёр');
});
test('кузницу показали, улучшать не стал: про дорогу скажут в тот же приход', () => {
  const x = stage('forge', cases.forge, HINTS.map((o) => o.id).filter((o) => o !== 'forge' && o !== 'road'));
  cases.forge.cause(x);
  assert.ok(until(x, 'forge', 3) >= 0);
  assert.ok(until(x, 'road', PATIENCE.show + 6) >= 0);
});
test('артефакт: клавиша и гнездо того, который готов', () => {
  const x = stage('artifact', cases.artifact, HINTS.map((o) => o.id).filter((o) => o !== 'artifact'));
  x.p.artifacts = ['top', 'bell'];
  x.p.artifactSlots = ['top', 'bell', ''];
  cooling('artifact:top')(x);
  x.foe(4, 0);
  assert.ok(until(x, 'artifact', 3) >= 0);
  const [key] = view.seen.hint!.parts;
  assert.equal(typeof key === 'string' ? key : typeof key.key === 'string' ? key.key : key.key(), 'art2');
  assert.deepEqual(view.seen.spot, { on: 'slot', slot: 'art2' });
});

test('новая механика: у каждой своя подсказка, хотя E давно знакома', () => {
  const known = HINTS.map((o) => o.id), x = stage('use', cases.use, [...known]);
  for (const [n, def] of ['watchfire', 'swamp.bell', 'mines.switch'].entries()) {
    x.s.w.props.length = 0;
    x.s.level.prop(def, x.me.x + 5, x.me.z);
    assert.ok(until(x, `to.${def}`, PAUSE + 1) >= 0, def);
    assert.equal(x.p.parts.story!.done.filter((id) => id.startsWith('to.')).length, n, 'прежние усвоены, эта ещё нет');
    const [p] = x.s.w.props, input = { ...emptyInput(), held: { ...emptyInput().held, use: true } };
    x.me.x = x.me.px = p.x - 1.1; tick(x);
    tick(x, { ...input, pressed: ['use'] });
    for (let t = 0; t < 1.2; t += DT) tick(x, input);
    assert.ok(x.p.parts.story!.done.includes(`to.${def}`), `${def} усвоена`);
    until(x, '-', 1.5);
  }
  // Второй такой же: клавиша уже знакома.
  x.s.level.prop('swamp.bell', x.me.x + 5, x.me.z);
  assert.equal(until(x, 'to.swamp.bell', 4), -1);
});
