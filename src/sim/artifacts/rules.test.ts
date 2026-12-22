import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Content, Sim } from '../../core/api.ts';
import { blow, status } from '../../core/make.ts';
import { hypot } from '../../core/math.ts';
import type { GroundKind, Id, Prop } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { legends } from '../examples/legends.ts';
import { quiet } from '../examples/fight.ts';
import { bite, cast, field, kindle, ready, rise, spit, step, target, wear } from './probe.test.ts';

const cd = (s: Sim, id: string): number => { const c = s.w.cooldowns[`artifact:${id}`]; return c.ready - c.from; };
const same = (a: number, b: number, text = ''): void => assert.ok(Math.abs(a - b) < 1e-6, `${text} ${a}, а не ${b}`);
const slots = (s: Sim): string => s.w.profile.artifactSlots.join();
const ground = (s: Sim, kind: GroundKind, x: number, hw: number): void => { s.map.grounds.push({ kind, x, z: 0, hw, hd: 14, face: 0, level: 0 }); };
const holes = (s: Sim): Prop[] => s.w.props.filter((p) => p.def === 'artifact.burrow' && !p.dead);

// ───────────── Места и перезарядка

test('места: найден ли, открыто ли место, не в бою; поставленный ждёт полного времени', () => {
  const s = field(), p = s.w.profile, put = (slot: 0 | 1 | 2, id: string) => step(s, 1 / 60, { commands: [{ type: 'artifactSlot', slot, id }] }).some((e) => e.type === 'denied');
  s.artifacts.own('bell'); s.artifacts.own('bell'); s.artifacts.own('hook'); s.artifacts.own('нет такого');
  assert.deepEqual(p.artifacts, ['bell', 'hook']);
  assert.ok(put(0, 'drum') && put(1, 'bell'));
  assert.ok(!put(0, 'bell'));
  same(cd(s, 'bell'), 22);
  step(s, 21.8);
  assert.ok(!ready(s, 'bell'));
  step(s, 0.3);
  assert.ok(ready(s, 'bell'));
  p.level = 5;
  assert.ok(!put(1, 'hook') && put(2, 'hook'));
  assert.ok(!put(0, 'hook'));
  assert.equal(slots(s), 'hook,bell,', 'поменялись местами');
  assert.ok(ready(s, 'bell') && !ready(s, 'hook'), 'перестановка перезарядку не трогает');
  assert.ok(!put(0, '') && slots(s) === ',bell,');
  assert.ok(!put(0, 'bell') && slots(s) === 'bell,,');
  assert.ok(!put(0, '') && !put(0, 'bell') && !ready(s, 'bell'), 'снял и поставил: снова полное время');
  s.w.hero.combatUntil = s.w.time + 5;
  assert.ok(put(1, 'hook'));
});

test('перезарядка идёт в сумке, пустое место и мёртвый герой: отказ', () => {
  const s = field();
  assert.ok(cast(s, 'bell', 4));
  s.w.profile.artifactSlots[0] = '';
  step(s, 21.9);
  assert.ok(!ready(s, 'bell'));
  step(s, 0.2);
  assert.ok(ready(s, 'bell') && !s.artifacts.use(1));
  s.hero.actor().hp = 0;
  assert.ok(!cast(s, 'bell', 4));
});

test('потолок ускорения 40%, у мантии 15%', () => {
  const s = field();
  wear(s, 'mantle');
  step(s, 1 / 60);
  cast(s, 'bell', 4);
  same(cd(s, 'bell'), 22 * 0.85);
  const quick: Content = { perks: { quick: { mods: (_s, _me, _p, m) => { m.artifactRate += 3; }, artifact: (_s, _me, _p, ctx) => { ctx.cooldown = 0; } } } };
  const q = quiet({ extra: [quick] });
  q.addPerk(q.hero.actor(), 'quick');
  step(q, 1 / 60);
  cast(q, 'bell', 4);
  same(cd(q, 'bell'), 22 * 0.6);
});

test('нажатый за 0,15 с до готовности сработает сам, раньше нет; сбитый с ног нажатие теряет', () => {
  const run = (early: number, down = false): number => {
    const s = field();
    cast(s, 'bell', 4);
    s.cooldown('artifact:bell', 1);
    step(s, 1 - early);
    const used = step(s, 1 / 60, { pressed: ['art1'] });
    if (down) s.w.hero.downUntil = s.w.time + 1;
    return [...used, ...step(s, 0.5)].filter((e) => e.type === 'artifact').length;
  };
  assert.deepEqual([run(0.1), run(0.3), run(0.1, true)], [1, 0, 0]);
});

test('урон растёт с Силой героя', () => {
  const hurt = (power: number): number => {
    const s = field(), a = target(s, 'normal');
    for (const it of s.w.profile.bag) it.power = power;
    a.hp = a.maxHp = 1e7;
    // Без крита: берём меньший из нескольких.
    return Math.min(...Array.from({ length: 6 }, () => { const was = a.hp; s.cooldown('artifact:thunder-jar', 0); cast(s, 'thunder-jar', 4); return was - a.hp; }));
  };
  same(hurt(41) / hurt(21), 2 * (1 + 0.45 * ((24 * 40) / 44 / 54)) / (1 + 0.45 * ((24 * 20) / 44 / 54)), 'рост и чары');
});

// ───────────── Мантия искр

const circuit = data.legends['short-circuit'].numbers;
const jolt = blow({ tag: 'legend.short-circuit', kind: 'echo', element: 'shock', scale: 'hero', base: circuit.damage, secondary: true, hitsAir: true });
/** Набросок для T82. */
const short: Content = {
  perks: {
    'legend.short-circuit': {
      artifact(s, me) {
        const list = [...s.near(me.x, me.z, circuit.radius)].filter((a) => s.combat.canHit(me.team, a, jolt)).slice(0, circuit.targets);
        for (const a of list) s.combat.hit(a, jolt, { source: me.id, team: me.team, x: me.x, z: me.z });
      },
    },
  },
};

test('Короткое замыкание: искра по 4 врагам от каждого применения, от отказа нет', () => {
  const s = quiet({ extra: [legends, short] });
  wear(s, 'mantle', 'short-circuit');
  const foes = [0, 1, 2, 3, 4].map((i) => s.ai.spawn('dummy', -3, i - 2));
  for (const a of foes) a.hp = a.maxHp = 1e4;
  step(s, 1 / 60);
  assert.ok(cast(s, 'drum', 4));
  const hurt = foes.filter((a) => a.hp < 1e4);
  assert.equal(hurt.length, 4);
  for (const a of hurt) assert.ok([1, 1.5].some((k) => Math.abs(1e4 - a.hp - 25 * rise(s) * k) < 1e-6));
  const before = foes.map((a) => a.hp);
  assert.ok(!cast(s, 'drum', 4) && !cast(s, 'hook', 4));
  assert.deepEqual(foes.map((a) => a.hp), before);
});

test('Созвездие лиса: третий разный артефакт готов сразу, раз в 20 с, отказ в счёт не идёт', () => {
  const s = quiet({ extra: [legends, short] });
  wear(s, 'mantle', 'fox-stars');
  step(s, 1 / 60);
  for (const id of ['drum', 'mirror']) { assert.ok(cast(s, id, 4)); step(s, 1); }
  assert.ok(!cast(s, 'hook', 4), 'тянуть некого');
  assert.ok(cast(s, 'seed', 4) && ready(s, 'seed'), 'третий');
  const old = s.w.walls.at(-1)!.id;
  s.hero.actor().x += 0.8;
  assert.ok(cast(s, 'seed', 4) && !ready(s, 'seed'), 'счёт заново, прежний куст не помешал');
  assert.deepEqual(s.w.walls.filter((w) => !w.dead).map((w) => w.id === old), [false], 'куст один');
  for (const id of ['bell', 'top', 'warm-stone']) cast(s, id, 4);
  assert.ok(!ready(s, 'warm-stone'), 'раз в 20 с');
});

// ───────────── Крюк

test('крюк тянет над пропастью и водой, никто не падает', () => {
  for (const kind of ['pit', 'deep', 'lava'] as const) for (const at of ['small', 'heavy'] as const) {
    const s = field();
    ground(s, kind, 3.3, 1.5);
    s.map.grounds[0].x = 2.2; s.map.grounds[0].hw = 0.8;
    const a = target(s, at), me = s.hero.actor();
    a.x = 6;
    step(s, 1 / 60);
    // У героя должно хватить берега для тела врага: отступить.
    s.place(me, -1.2, 0);
    assert.ok(cast(s, 'hook', 6), `${kind} ${at}`);
    const seen = step(s, 0.5);
    assert.ok(!seen.some((e) => e.type === 'fall') && !a.dead, `${kind} ${at}`);
    assert.ok(at === 'small' ? a.x < 1.4 : me.x > 3, `${kind} ${at}: ${a.x} ${me.x}`);
  }
});

test('крюк не берёт за стеной, ворота тоже стена; камень на пути героя: до камня', () => {
  for (const low of [false, true]) {
    const s = field(), a = target(s, 'heavy'), me = s.hero.actor();
    s.level.wall({ def: 'gate', x: 2, z: -5, x2: 2, z2: 5, r: 0.3, low });
    const got = cast(s, 'hook', 4);
    assert.equal(got, low);
    step(s, 0.5);
    assert.ok(me.x < 1.4 && a.x > 3.9, 'стену не прошёл никто');
  }
});

test('крюк: дальше 9 м, вплотную, сзади и в прыжке отказ; первый на пути; прицел на себе', () => {
  const s = field(), a = target(s, 'normal'), put = (x: number, z = 0): void => { s.place(a, x, z); };
  put(9.9); assert.ok(!cast(s, 'hook', 4));
  put(1); assert.ok(!cast(s, 'hook', 4));
  put(-4); assert.ok(!cast(s, 'hook', 4));
  put(4, 1.2); assert.ok(!cast(s, 'hook', 4));
  put(4);
  s.nav.leap(a, 6, 0, 0.5);
  assert.ok(!cast(s, 'hook', 4));
  step(s, 0.6);
  assert.equal(a.layer, 'ground');
  const b = s.ai.spawn('dummy', 3, 0);
  s.hero.actor().face = 0;
  assert.ok(cast(s, 'hook', 0));
  step(s, 0.4);
  assert.ok(b.x < 1.3 && a.x > 5.9);
});

test('крюк срывает замах лёгкого, замороженного и под часами тянет сразу', () => {
  const s = field();
  const a = s.ai.spawn('shoroh', 1.6, 0);
  a.ai.state = 'chase';
  a.hp = a.maxHp = 1e4;
  for (let n = 0; n < 300 && a.action?.phase !== 'windup'; n++) step(s, 1 / 60, { aimX: 4 });
  assert.equal(a.action?.phase, 'windup');
  s.place(a, 4, 0);
  assert.ok(cast(s, 'hook', 4));
  assert.equal(a.action, null);
  for (const how of ['frozen', 'sand']) {
    const q = field(), b = target(q, 'normal');
    if (how === 'frozen') q.combat.status(b, status({ id: 'frozen' }), 0, 0); else cast(q, 'hourglass', 4);
    step(q, 0.1);
    assert.ok(cast(q, 'hook', 4));
    step(q, 0.35);
    assert.ok(b.x < 1.3, how);
    if (how === 'frozen') { step(q, 0.1); assert.equal(b.tempo, 0, 'и остался замороженным'); }
  }
});

// ───────────── Зеркальце, часы, перо, барабан

test('Зеркальце возвращает снаряд хозяину, вторичного круга нет', () => {
  const s = field(), a = target(s, 'normal'), me = s.hero.actor();
  s.addPerk(a, 'artifact.mirror');
  a.perks.at(-1)!.data.until = 1e9;
  const shoot = () => s.ranged.fire({ def: 'spit', owner: a.id, team: 'foe', x: 3, z: 0, face: Math.PI, speed: 12, blow: spit });
  cast(s, 'mirror', 4);
  s.combat.hit(me, bite, { source: a.id, team: 'foe', x: 4, z: 0 });
  same(1e4 - a.hp, 5, 'ответ один');
  a.perks = a.perks.filter((p) => p.id !== 'artifact.mirror');
  me.safeUntil = 0;
  const before = me.hp;
  shoot();
  step(s, 0.8);
  same(me.hp, before);
  same(1e4 - a.hp, 15, 'снаряд вернулся');
  step(s, 1);
  me.safeUntil = 0;
  shoot();
  step(s, 0.8);
  same(before - me.hp, 10, 'кончилось');
  // Удар без хозяина: возвращать некому.
  cast(s, 'mirror', 4);
  s.combat.hit(me, bite, { source: 0, team: 'foe', x: 4, z: 0 });
});

test('Песочные часы замедляют и снаряды врагов, свои нет; второе применение продлевает', () => {
  const s = field();
  cast(s, 'hourglass', 4);
  const foe = s.ranged.fire({ def: 'spit', owner: 0, team: 'foe', x: 0, z: 5, face: 0, speed: 6, blow: spit }), own = s.ranged.fire({ def: 'spit', owner: 0, team: 'hero', x: 0, z: -5, face: 0, speed: 6, blow: spit });
  step(s, 1);
  assert.ok(Math.abs(foe.x - 3) < 0.11 && Math.abs(own.x - 6) < 0.11, `${foe.x} ${own.x}`);
  step(s, 1);
  s.cooldown('artifact:hourglass', 0);
  cast(s, 'hourglass', 4);
  step(s, 2.9);
  assert.equal(s.w.env.foeTempo, 0.5);
  step(s, 0.2);
  assert.deepEqual([s.w.env.foeTempo, s.w.env.bossTempo], [1, 1]);
});

test('Перо: бег до потолка, перекаты бесплатны и из нуля; Барабан +20%, оба сами кончаются', () => {
  const s = field(), me = s.hero.actor(), d = s.w.hero.dodge;
  d.charges = 0;
  d.refillAt = s.w.time + 9;
  cast(s, 'owl-feather', 4);
  cast(s, 'drum', 4);
  step(s, 0.1);
  same(me.mods.move, 0.3, 'потолок бега');
  same(me.mods.attackSpeed, 0.2);
  for (let n = 0; n < 6; n++) assert.ok(step(s, 0.5, { pressed: ['dodge'], moveX: n % 2 ? 1 : -1 }).some((e) => e.type === 'dodge'), `перекат ${n}`);
  assert.ok(d.charges >= 1);
  step(s, 1);
  assert.ok(!me.perks.some((p) => p.id === 'artifact.owl-feather') && me.perks.some((p) => p.id === 'artifact.drum'));
  const had = d.charges;
  step(s, 1 / 60, { pressed: ['dodge'], moveX: 1 });
  assert.equal(d.charges, had - 1);
  step(s, 2.1);
  same(me.mods.attackSpeed, 0);
  assert.ok(!me.perks.some((p) => p.id.startsWith('artifact.')));
});

// ───────────── Гром и помощники

test('Банка грома: 4 цели, каждая следующая −20%, за стену не прыгает, одну не бьёт дважды', () => {
  const s = field();
  const foes = [4, 6, 8, 10, 12].map((x) => s.ai.spawn('dummy', x, 0));
  for (const a of foes) { a.hp = a.maxHp = 1e4; s.addPerk(a, 'artifact.owl-feather'); }
  const far = s.ai.spawn('dummy', 4, 4);
  s.level.wall({ def: 'x', x: 0, z: 2, x2: 14, z2: 2 });
  far.hp = 1e4;
  assert.ok(cast(s, 'thunder-jar', 4));
  const base = 70 * rise(s);
  foes.forEach((a, i) => { const want = i < 4 ? base * [1, 0.8, 0.64, 0.512][i] : 0; assert.ok([1, 1.5].some((k) => Math.abs(1e4 - a.hp - want * k) < 1e-6), `${i}: ${1e4 - a.hp}`); });
  assert.equal(far.hp, 1e4);
});

test('Светлячки делят цели, за стеной не видят, с гибелью героя гаснут', () => {
  const s = field(), foes = [-1, 1, 3].map((z) => s.ai.spawn('dummy', 4, z)), hid = s.ai.spawn('dummy', -4, 0);
  s.level.wall({ def: 'x', x: -2, z: -9, x2: -2, z2: 9 });
  for (const a of [...foes, hid]) a.hp = a.maxHp = 1e4;
  cast(s, 'fireflies', 4);
  step(s, 3);
  assert.ok(foes.every((a) => a.hp < 1e4) && hid.hp === 1e4);
  s.hero.actor().hp = 0;
  step(s, 0.1);
  assert.ok(!s.w.zones.length);
});

// ───────────── На земле

test('Волчок: бросок до 6 м, не за стену, подошедший позже тоже отвлечётся, цел под ударами', () => {
  const s = field(), top = () => s.w.actors.find((a) => a.def === 'artifact.top')!;
  s.map.walls.push({ x: 9, z: -5, x2: 9, z2: 5, r: 0.4, low: false });
  cast(s, 'top', 15);
  same(top().x, 6);
  const late = s.ai.spawn('dummy', 7, -3), away = s.ai.spawn('dummy', -4, 0);
  step(s, 0.5);
  assert.equal(s.ai.target(late)?.id, top().id);
  assert.equal(s.ai.target(away), s.hero.actor());
  step(s, 5);
  s.cooldown('artifact:top', 0);
  s.place(s.hero.actor(), 7, 0);
  cast(s, 'top', 15);
  assert.ok(top().x < 8.3 && s.nav.free(top().x, top().z, 0.3));
});

test('Смола горит от стрелы, огненной лужи и горящего врага; простой удар не поджигает; гаснет через 5 с', () => {
  const lit = (how: (s: Sim, id: Id) => void): string => {
    const s = field(), a = target(s, 'normal');
    cast(s, 'tar', 4);
    step(s, 0.5);
    how(s, a.id);
    step(s, 0.6);
    return s.w.zones.find((z) => z.def.startsWith('artifact.tar'))!.def;
  };
  const fire = 'artifact.tar.fire';
  assert.equal(lit((s) => { s.ranged.fire({ def: 'x', owner: 1, team: 'hero', x: 0, z: 3, face: 0, speed: 20, blow: { ...spit, element: 'fire' } }); }), fire);
  assert.equal(lit((s) => { s.addZone({ def: 'fire', team: 'foe', x: 7, z: 1, shape: { r: 1 }, every: 0.2, blow: { ...bite, element: 'fire' }, until: s.w.time + 1 }); }), fire);
  assert.equal(lit((s, id) => s.combat.status(s.actor(id)!, status({ id: 'fire' }), 1, 10)), fire);
  assert.equal(lit((s, id) => { s.combat.hit(s.actor(id)!, bite, { source: 1, team: 'hero', x: 0, z: 0 }); }), 'artifact.tar');
  const s = field(), me = s.hero.actor();
  cast(s, 'tar', 1);
  step(s, 7);
  kindle(s, 1, 0);
  step(s, 4.9);
  assert.ok(s.w.zones.length === 1);
  step(s, 0.2);
  assert.deepEqual([s.w.zones.length, me.hp], [0, me.maxHp], 'своя смола героя не жжёт');
});

test('поставленное едет с плотом: лужа, камень, нора; куст от хода плота ломается', () => {
  const s = field();
  ground(s, 'deep', 0, 20);
  const p = s.level.platform({ def: 'raft', path: [{ x: 0, z: 0 }, { x: 8, z: 0 }], hw: 5, hd: 3, speed: 2 });
  step(s, 0.1);
  for (const id of ['tar', 'warm-stone', 'glow-jar', 'burrow', 'seed']) assert.ok(cast(s, id, 4), id);
  const all = [...s.w.zones, ...s.w.props.filter((o) => o.def.startsWith('artifact.'))], was = all.map((o) => o.x);
  assert.equal(all.length, 6);
  p.moving = true;
  step(s, 2);
  all.forEach((o, i) => same(o.x - was[i], p.x, o.def));
  assert.equal(s.w.walls.length, 0);
  assert.equal(s.hero.actor().platform, p.id);
});

test('Семечко укорачивается у стен и не зажимает тела, без места отказ', () => {
  const s = field();
  for (const z of [-2, 2]) s.map.walls.push({ x: -8, z, x2: 8, z2: z, r: 0.4, low: false });
  assert.ok(cast(s, 'seed', 4));
  const w = s.w.walls[0], len = hypot(w.x2 - w.x, w.z2 - w.z);
  assert.ok(len > 1.5 && len < 2.5, `${len}`);
  const q = field(), big = q.ai.spawn('dummy', 2.2, 2.2);
  big.r = 1.5; big.hp = 1e4; big.speed = 1;
  q.map.walls.push({ x: 4.2, z: -9, x2: 4.2, z2: 9, r: 0.4, low: false });
  step(q, 1 / 60, { aimX: 4 });
  cast(q, 'seed', 4);
  step(q, 0.2);
  assert.ok(q.nav.free(big.x, big.z, big.r - 0.05), 'тело не зажато');
  const n = field();
  n.map.walls.push({ x: 1, z: -9, x2: 1, z2: 9, r: 0.3, low: false });
  assert.ok(!cast(n, 'seed', 4) && ready(n, 'seed'));
});

test('Нора: туда и обратно, только сойдя с неё; враги и снаряды проходят мимо', () => {
  const s = field(), me = s.hero.actor();
  assert.ok(cast(s, 'burrow', 8));
  const [a, b] = holes(s), foe = s.ai.spawn('dummy', a.x, a.z), shot = s.ranged.fire({ def: 'x', owner: 0, team: 'foe', x: 1, z: 3, face: -Math.PI / 2, speed: 6, blow: spit });
  step(s, 0.4);
  assert.ok(Math.abs(foe.x - a.x) < 1 && shot.z < 0.8);
  foe.dead = true; shot.dead = true;
  const jumps = (seconds: number, x = 0) => step(s, seconds, { moveX: x }).filter((e) => e.type === 'cue' && e.id === 'artifact.burrow.out').length;
  for (let n = 0; n < 60 && me.x < 6; n++) step(s, 1 / 60, { moveX: 1 });
  assert.ok(Math.abs(me.x - b.x) < 0.1, `${me.x}`);
  assert.equal(jumps(1), 0, 'стоя на норе обратно не уносит');
  assert.equal(jumps(0.4, 1), 0);
  assert.equal(jumps(0.6, -1), 1);
  assert.ok(me.x < 3);
});

test('Нора: выход засыпан, затоплен или за воротами', () => {
  const go = (change: (s: Sim, b: Prop) => void): { s: Sim; x: number; no: boolean } => {
    const s = field();
    cast(s, 'burrow', 8);
    change(s, holes(s)[1]);
    s.w.navVersion++;
    const no = step(s, 0.3, { moveX: 1 }).some((e) => e.type === 'denied');
    const me = s.hero.actor();
    assert.ok(s.nav.free(me.x, me.z, me.r - 0.02), 'место свободно');
    return { s, x: me.x, no };
  };
  const chest = go((s, b) => { s.level.prop('stone', b.x, b.z, { solid: true, r: 1 }); });
  assert.ok(chest.x > 6 && !chest.no, 'вышел рядом');
  const wall = go((s, b) => { s.level.wall({ def: 'ice', x: b.x, z: -2, x2: b.x, z2: 2, until: s.w.time + 5 }); });
  assert.ok(wall.x > 6 && !wall.no);
  const flood = go((s) => { s.map.grounds.push({ kind: 'floor', x: 11, z: 0, hw: 7, hd: 14, face: 0, level: 0 }); s.w.env.water = s.w.env.waterTarget = 2; });
  assert.ok(flood.x < 3 && flood.no, 'в воду не выходит');
  const gate = go((s) => { s.level.wall({ def: 'gate', x: 5, z: -14, x2: 5, z2: 14 }); });
  assert.ok(gate.x < 3 && gate.no, 'ворота не обойти');
  const bush = go((s) => { s.level.wall({ def: 'bush', x: 5, z: -14, x2: 5, z2: 14, until: s.w.time + 5 }); });
  assert.ok(bush.x > 6 && !bush.no, 'под кустом можно');
});

test('Нора: новая пара сменяет старую, тесно: отказ, врагу на выходе не мешает', () => {
  const s = field(), me = s.hero.actor();
  cast(s, 'burrow', 8);
  s.cooldown('artifact:burrow', 0);
  cast(s, 'burrow', -8);
  assert.equal(holes(s).length, 2);
  const boss = s.boss.start('dummy', holes(s)[1].x, 0);
  step(s, 0.3, { moveX: -1 });
  step(s, 1);
  assert.ok(hypot(boss.x - me.x, boss.z - me.z) >= boss.r + me.r - 0.05 && s.nav.free(me.x, me.z, me.r - 0.02));
  const n = field();
  n.map.walls.push({ x: 2, z: -9, x2: 2, z2: 9, r: 0.3, low: false });
  assert.ok(!cast(n, 'burrow', 8) && ready(n, 'burrow'));
});
