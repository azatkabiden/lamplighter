// Сам игрок: что видит, как ходит, жмёт и мажет.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { hypot } from '../../src/core/math.ts';
import { makeRng } from '../../src/core/rng.ts';
import { data } from '../../src/data/index.ts';
import { makeBot } from './bot.ts';
import { makeEyes, tileOf } from './eyes.ts';
import { makePlay, playAll } from './play.ts';
import { readRecord } from './record.ts';
import { begin, options, readPlan } from './scene.ts';
import { skills } from './skill.ts';
import { makeWalk } from './walk.ts';
import { DIRS } from './words.ts';
import type { Sim } from '../../src/core/api.ts';
import type { Actor } from '../../src/core/types.ts';
import { HERO } from '../../src/data/rules.ts';
import type { Eyes } from './eyes.ts';
import { makeFight } from './fight.ts';
import { parse, world } from '../balance/build.ts';

const plan = (text: string): ReturnType<typeof readPlan> => readPlan(text.split(' '));

/** Пустая арена с одним врагом в стороне (dx, dz) от героя. */
function meet(dx: number, dz: number, seed = 1): { s: Sim; foe: Actor; eyes: Eyes } {
  const s = begin(plan(`scene=test seed=${seed}`), options()), me = s.hero.actor();
  const foe = s.ai.spawn('gnilushka', me.x + dx, me.z + dz);
  return { s, foe, eyes: makeEyes(s, skills.medium, makeRng(1, 'bot'), null) };
}

test('глаза: враг за краем экрана, в темноте, спрятанный и под землёй не виден', () => {
  const sees = (dx: number, dz: number, change: (s: Sim, a: Actor) => void = () => {}): boolean => { const { s, foe, eyes } = meet(dx, dz); change(s, foe); eyes.look(); return eyes.live.includes(foe) || eyes.foes.has(foe.id); };
  assert.ok(sees(5, 0) && sees(0, -10) && sees(0, 6));
  assert.ok(!sees(25, 0) && !sees(0, 12) && !sees(0, -19));
  assert.ok(!sees(5, 0, (_s, a) => { a.hidden = true; }) && !sees(5, 0, (_s, a) => { a.layer = 'under'; }));
  const dark = (s: Sim): void => { s.w.env.dark = true; };
  assert.ok(!sees(0, -HERO.light - 1, dark) && sees(0, -HERO.light - 1) && sees(2, 0, dark));
});

test('дорога: бот знает только те клетки, что были на экране', () => {
  const s = begin(plan('scene=4-1 seed=1'), options()), eyes = makeEyes(s, skills.medium, makeRng(1, 'bot'), null), me = s.hero.actor();
  eyes.look();
  const known = [...eyes.road.known.keys()].filter((c) => eyes.road.known[c]).map((c) => eyes.road.at(c)), pieces = s.w.mod.level.seen.map((i) => s.map.pieces[i]);
  assert.ok(known.length > 100 && known.length < eyes.road.known.length / 2, `${known.length} из ${eyes.road.known.length}`);
  for (const c of known) assert.ok(hypot(c.x - me.x, c.z - me.z) < 24 || pieces.some((p) => hypot(c.x - p.x, c.z - p.z) < (p.w + p.d) / 2 + 1), `(${c.x}, ${c.z})`);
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

test('площадка: в тёмном трамвае не сидит вечно, через 6 с идёт дальше', () => {
  const s = begin(plan('scene=5-1 seed=9'), options()), rng = makeRng(1, 'bot'), eyes = makeEyes(s, skills.medium, rng, null), me = s.hero.actor(), deck = s.w.platforms[0];
  eyes.road.known.fill(1);
  s.place(me, deck.x, deck.z);
  me.platform = deck.id;
  eyes.things.clear();
  eyes.things.set(deck.id, { id: deck.id, def: deck.def, x: deck.x, z: deck.z, r: 0, kind: 'ride' });
  const walk = makeWalk(s, eyes, skills.medium, rng, { skip: new Map(), fails: new Map(), ask: new Map() }), end = s.w.time + 8;
  walk.act();
  assert.equal(walk.goal(), `ride${deck.id}`);
  while (s.w.time < end && walk.goal() === `ride${deck.id}`) { s.w.time += 1 / 60; walk.act(); }
  assert.ok(s.w.time < end, 'всё ещё ждёт');
});

test('умения: слабый медленнее, невнимательнее и мажет сильнее, сильный тоже не без промаха', () => {
  const kinds = ['weak', 'medium', 'strong'] as const;
  const measure = (kind: (typeof kinds)[number]): { miss: number; late: number; blind: number } => {
    let miss = 0, late = 0, blind = 0, n = 0;
    const { s, foe } = meet(6, 0), rng = makeRng(7, 'bot'), eyes = makeEyes(s, skills[kind], rng, null), fight = makeFight(s, eyes, skills[kind], rng);
    eyes.look();
    for (let i = 0; i < 300; i++) { const a = fight.act([foe])!; miss += hypot(a.aim.x - foe.x, a.aim.z - foe.z) / 300; }
    // Рисуют круг под ногами: через сколько бот его заметит.
    for (let i = 0; i < 300; i++) {
      const me = s.hero.actor(), from = (s.w.time = i * 5), hitAt = from + 3;
      s.addZone({ def: 'warn', owner: foe.id, team: 'foe', x: me.x, z: me.z, shape: { kind: 'circle', r: 2 }, hitAt, until: hitAt + 0.5 });
      while (s.w.time < from + 1 && !eyes.threatened()) { s.w.time += 1 / 60; eyes.look(); }
      if (eyes.threatened()) { late += s.w.time - from; n++; } else blind++;
      s.w.zones.length = 0;
      eyes.look();
    }
    return { miss, late: late / n, blind: blind / 300 };
  };
  const [weak, medium, strong] = kinds.map(measure), row = JSON.stringify([weak, medium, strong]);
  assert.ok(weak.miss > medium.miss * 1.4 && medium.miss > strong.miss * 1.4 && strong.miss > 0.02, row);
  assert.ok(weak.late > medium.late * 1.2 && medium.late > strong.late * 1.2 && strong.late > 0.15, row);
  assert.ok(weak.blind > 0.2 && medium.blind > 0.03 && medium.blind < weak.blind && strong.blind < medium.blind, row);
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

test('средний на уровне: стреляет, бьёт, открывает сундуки и тайники, читает записки', () => {
  const n: Record<string, number> = {};
  // Записку и тайник берут не каждый раз, поэтому три вылазки вместе.
  for (const seed of [2, 3, 5]) {
    const p = makePlay(plan(`scene=1-1 bot=medium seed=${seed}`)), me = p.game.s.w.hero.id;
    while (p.step()) for (const e of p.game.events) {
      const key = e.type === 'shot' && e.owner === me ? 'выстрел' : e.type === 'swing' && e.actor === me ? 'взмах' : e.type === 'secret' ? 'тайник' : e.type === 'pickup' ? `подобрал ${e.kind}` : e.type === 'prop' && e.state !== 'idle' ? `предмет ${e.def}` : '';
      if (key) n[key] = (n[key] ?? 0) + 1;
    }
  }
  for (const [key, least] of [['выстрел', 30], ['взмах', 100], ['предмет chest', 2], ['предмет note', 1], ['подобрал note', 1], ['тайник', 1], ['подобрал item', 2]] as const) assert.ok(n[key] >= least, `${key}: ${JSON.stringify(n)}`);
});

test('бот не знает имён врагов и боссов', () => {
  for (const file of ['bot', 'fight', 'walk', 'eyes', 'road', 'menu', 'skill', 'hooligan']) {
    const code = readFileSync(new URL(`./${file}.ts`, import.meta.url), 'utf8');
    for (const id of [...Object.keys(data.foes), ...Object.keys(data.bosses), ...Object.keys(data.guards)]) assert.ok(!code.includes(`'${id}'`), `${file}: ${id}`);
    assert.ok(!/\.action\??\.(t|windup|total)|\brestUntil\b.*a\.|ai\.state/.test(code), `${file} читает замысел врага`);
  }
});

test('лагерь: команду не пускают, а бот всё равно идёт дальше', () => {
  const s = begin(plan('scene=camp seed=7'), options()), bot = makeBot('weak', 7, { diff: 'dusk', until: 15 });
  let picks = 0;
  for (let i = 0; i < 60 * 90 && !s.w.mod.campaign.away; i++) {
    const turn = bot.turn(s, []);
    // как у новичка из app/story: выбор чары обучение ещё не пускает
    for (const o of turn.ops) if (o.op === 'command') if (o.c.type === 'charmPick') picks++; else s.command(o.c);
    s.step(turn.input);
  }
  assert.ok(picks > 0 && picks <= 60, `${picks}`);
  assert.ok(s.w.mod.campaign.away, 'стоит в лагере');
});

test('клеть после боёв: бот помнит о ней, но сперва берёт всё, что есть на этом берегу', () => {
  const s = begin(plan('scene=test'), options()), me = s.hero.actor(), rng = makeRng(1, 'bot'), eyes = makeEyes(s, skills.medium, rng, null);
  const deck = s.level.platform({ def: 'mines.cage', path: [{ x: me.x + 4, z: me.z }, { x: me.x - 4, z: me.z }], speed: 5, moving: false, closed: false });
  eyes.road.known.fill(1);
  const goal = (done: number, drop: boolean): string => {
    deck.data.done = done;
    eyes.look();
    eyes.things.delete(9999);
    if (drop) eyes.things.set(9999, { id: 9999, def: 'embers', x: me.x, z: me.z + 9, r: 0, kind: 'drop' });
    const walk = makeWalk(s, eyes, skills.medium, rng, { skip: new Map(), fails: new Map(), ask: new Map() });
    walk.act();
    return walk.goal();
  };
  assert.equal(goal(1, false), `ride${deck.id}`);
  assert.equal(goal(1, true), 'drop9999');
});

test('Вьюга: ждёт за краем поля, в окно входит и бьёт; любым из восьми семейств достаёт', () => {
  for (const family of Object.keys(data.melee)) {
    const s = world(parse(`${family} bow cloak`), { power: 57, diff: 'night', rarity: 'rare', seed: 3, walls: true }), me = s.hero.actor(), bot = makeBot('medium', 3, { diff: 'night', until: 15 });
    const at = s.nav.nearest(8, 0, 0.8), foe = s.ai.spawn('vyuga', at.x, at.z);
    foe.maxHp = foe.hp = foe.maxHp * 3;
    foe.ai.state = 'chase';
    let lost = 0, swings = 0, hits = 0, n = 0, events: Sim['events'] = [];
    for (; n < 90 * 60 && !foe.dead; n++) {
      // Стрел нет: иначе половину боя стоит за краем и стреляет.
      s.w.hero.ammo = 0;
      s.step(bot.turn(s, events).input);
      events = [...s.events];
      for (const e of events) {
        if (e.type === 'hit' && e.target === me.id) { lost += e.amount / me.maxHp; me.hp = me.maxHp; }
        if (e.type === 'hit' && e.target === foe.id && e.tag === family) hits++;
        if (e.type === 'touch' && e.actor === me.id && e.id === family) swings++;
      }
    }
    const say = `${family}: ${(n / 60).toFixed(0)} с, потерял ${lost.toFixed(2)}, попал ${hits} из ${swings}`;
    assert.ok(foe.dead, say);
    // Поле висит 3,5 с из 6,7 и снимает по 4% в секунду: стоящему в нём бой стоит больше 2% за секунду.
    assert.ok(lost / (n / 60) < 0.012, say);
    assert.ok(swings >= 5 && hits / swings > 0.85, say);
  }
});

test('босс не слабеет, а рядом за стеной предмет: бот к нему не идёт и бьёт дальше', () => {
  const s = world(parse('sword bow cloak'), { power: 10, diff: 'dusk', rarity: 'common', seed: 3, walls: true }), me = s.hero.actor(), bot = makeBot('medium', 3, { diff: 'dusk', until: 1 });
  const foe = s.ai.spawn('rogach', me.x + 2, me.z), it = s.level.prop('city.window', me.x - 5, me.z, { r: 0.5 });
  foe.rank = 'boss'; foe.tempo = 0;
  for (const [x, z, x2, z2] of [[-2, -2, 2, -2], [-2, 2, 2, 2], [-2, -2, -2, 2], [2, -2, 2, 2]]) s.level.wall({ x: it.x + x, z: it.z + z, x2: it.x + x2, z2: it.z + z2, r: 0.3, low: false, def: 'test', until: 1e9 });
  let n = 0, events: Sim['events'] = [];
  for (let k = 0; k < 40 * 60; k++) {
    foe.hp = foe.maxHp; me.hp = me.maxHp; s.w.hero.ammo = s.w.hero.flash = 0;
    s.step(bot.turn(s, events).input);
    events = [...s.events];
    if (k > 15 * 60) n += events.filter((e) => e.type === 'touch' && e.actor === me.id).length;
  }
  assert.ok(n > 25, `взмахов ${n}`);
});
