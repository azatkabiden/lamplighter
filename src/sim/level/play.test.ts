import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import type { Module, Sim } from '../../core/api.ts';
import type { GameEvent } from '../../core/events.ts';
import { blow } from '../../core/make.ts';
import { cos, hypot, sin } from '../../core/math.ts';
import { FOREVER } from '../../core/types.ts';
import type { Actor, Prop, RunSpec, Spot, World5 } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { incomePerRun, INCOME } from '../../data/formulas.ts';
import { DIFFICULTY, FIRST_RUN, FOES } from '../../data/rules.ts';
import { tag } from '../../data/worlds/format.ts';
import { ROOM } from '../../data/worlds/norms.ts';
import { within } from '../../data/worlds/place.ts';
import { byId } from '../../data/units.ts';
import { sampleOf } from '../../data/worlds/sample/index.ts';
import { emptyInput } from '../examples/fight.ts';
import { starter } from '../loot/index.ts';
import { resetBoss } from './rooms.ts';
import { createSim, loadSim, newProfile } from '../sim.ts';

// Пробные куски встают на место настоящих, чтобы вылазка шла по целой карте.
const real = { ...data.pieces }, swap = (pieces: typeof data.pieces): void => { for (const id of Object.keys(data.pieces)) delete data.pieces[id]; Object.assign(data.pieces, pieces); };
swap(byId((['forest', 'swamp', 'mines'] as World5[]).flatMap(sampleOf)));
after(() => swap(real));

/** Первый маяк уже горит: 1-1 идёт по обычным правилам. */
const played = (): ReturnType<typeof newProfile> => { const p = starter(newProfile()); p.beacons.dusk = 1; return p; };
const log: GameEvent[] = [];
const listeners = [(e: GameEvent): void => { log.push({ ...e }); }];
function level(seed = 1, o: Partial<RunSpec> = {}, extra: Module['content'][] = [], profile = played()): Sim {
  log.length = 0;
  return createSim({ kind: 'campaign', level: '1-1', difficulty: 'dusk', power: 1, seed, conditions: [], ...o }, profile, { listeners, extra });
}
const seen = <T extends GameEvent['type']>(type: T): Extract<GameEvent, { type: T }>[] => log.filter((e): e is Extract<GameEvent, { type: T }> => e.type === type);
/** Шаги, в которых герой не умирает. use — держать E. */
function go(s: Sim, seconds: number, use = false): void {
  for (let n = 0; n < seconds * 60; n++) {
    const i = emptyInput(), me = s.hero.actor();
    me.hp = me.maxHp;
    if (use) { i.held.use = true; if (n === 0) i.pressed.push('use'); }
    s.step(i);
  }
}
const spots = (s: Sim, kind: string, room = -1): Spot[] => s.map.spots.filter((p) => p.kind === kind && (room < 0 || tag(p.tags, 'room', 0) === room));
const roomOf = (s: Sim, role: string): number => s.map.pieces.findIndex((p) => p.role === role);
const move = (s: Sim, x: number, z: number): void => { const at = s.nav.nearest(x, z, 0.4); s.place(s.hero.actor(), at.x, at.z); };
const enter = (s: Sim, room: number): void => { const p = s.map.pieces[room]; move(s, p.x, p.z); };
const propAt = (s: Sim, p: Spot): Prop => s.w.props.find((it) => it.spot === p.id)!;
const kill = (s: Sim): void => { for (const a of s.w.actors) if (a.team === 'foe' && !a.dead) s.combat.kill(a, 0, 'test'); };
const alive = (s: Sim, room: number): number => s.w.actors.filter((a) => !a.dead && a.team === 'foe' && a.ai.group === 10 + room).length;
/** Первое зерно, где на карте есть секрет вида kind. */
function withSecret(kind: string): { s: Sim; spot: Spot; room: number } {
  for (let seed = 1; seed < 200; seed++) {
    const s = level(seed, { level: '1-2' }), spot = spots(s, 'secret').find((p) => p.tags.includes(kind));
    if (spot) return { s, spot, room: tag(spot.tags, 'room', 0) };
  }
  throw new Error(`нет секрета ${kind}`);
}
const E_TIME = 1.3;

test('бои в куске идут по очереди, следующая волна сразу в бою, потом кусок пройден', () => {
  const s = level(), room = roomOf(s, 'fight'), waves = new Set(spots(s, 'foe', room).map((p) => tag(p.tags, 'wave', 1))).size;
  assert.equal(s.w.mod.level.rooms[room].state, 'asleep');
  enter(s, room);
  for (let wave = 1; wave <= waves; wave++) {
    go(s, 0.1);
    assert.equal(alive(s, room), spots(s, 'foe', room).filter((p) => tag(p.tags, 'wave', 1) === wave).length, `бой ${wave}`);
    assert.equal(s.w.mod.level.rooms[room].wave, wave);
    if (wave > 1) assert.ok(s.w.actors.filter((a) => a.ai.group === 10 + room).every((a) => a.ai.state !== 'idle' && a.ai.state !== 'sleep'));
    kill(s);
    go(s, 1.4);
  }
  assert.equal(s.w.mod.level.rooms[room].state, 'clear');
  assert.deepEqual(seen('wave').filter((e) => e.room === `${room}`).map((e) => `${e.wave} ${e.state}`), Array.from({ length: waves }, (_, i) => [`${i + 1} start`, `${i + 1} clear`]).flat());
});

test('живых не больше предела: лишние ждут очереди', () => {
  const s = level(), room = roomOf(s, 'fight'), me = s.hero.actor();
  for (let i = 0; i < FOES.alive - 3; i++) s.ai.spawn('shoroh', me.x, me.z, { group: 1 });
  enter(s, room);
  go(s, 0.1);
  assert.equal(s.ai.alive(), FOES.alive);
  const left = s.w.mod.level.rooms[room].queue.length;
  assert.ok(left > 0);
  for (const a of s.w.actors) if (a.ai.group === 1) s.combat.kill(a, 0, 'test');
  go(s, 0.2);
  assert.equal(s.w.mod.level.rooms[room].queue.length, 0);
});

/** Уровень и боевой кусок с ловушкой. */
function trapped(): { s: Sim; room: number } {
  for (let seed = 1; ; seed++) {
    const s = level(seed), gate = spots(s, 'gate').find((p) => s.map.pieces[tag(p.tags, 'room', 0)].role !== 'arena');
    if (gate) return { s, room: tag(gate.tags, 'room', 0) };
  }
}
const gates = (s: Sim): number => s.w.walls.filter((w) => w.def === 'gate' && !w.dead).length;
/** Поставить героя у входа куска на deep метров внутрь. */
function atDoor(s: Sim, room: number, deep: number): void {
  const door = spots(s, 'exit', room).find((p) => p.tags.includes('in'))!;
  s.place(s.hero.actor(), door.x - cos(door.face) * deep, door.z - sin(door.face) * deep);
}

test('самая первая 1-1: врагов разом меньше, в первых кусках без тяжёлых, без огненного следа, тяжёлые бьют слабее', () => {
  const ids = new Set<number>(), s = level(1, {}, [], starter(newProfile())), rooms = s.map.pieces.map((_, i) => i).filter((i) => spots(s, 'foe', i).length);
  for (const room of rooms) {
    const all = spots(s, 'foe', room).length, limit = room <= FIRST_RUN.lessons ? FIRST_RUN.few : FIRST_RUN.alive;
    let out = 0;
    for (let n = 0; n < 60 && s.w.mod.level.rooms[room].state !== 'clear'; n++) {
      enter(s, room);
      go(s, 0.7);
      assert.ok(alive(s, room) <= limit, `кусок ${room}: ${alive(s, room)} разом`);
      for (const a of s.w.actors) {
        if (a.team !== 'foe' || ids.has(a.id)) continue;
        ids.add(a.id); out++;
        assert.ok(room > FIRST_RUN.lessons || a.weight !== 'heavy', `${a.def} в куске ${room}`);
        assert.ok(!a.perks.some((p) => p.id === 'elite.fire-trail'));
        assert.equal(a.perks.some((p) => p.id === 'level.soft'), FIRST_RUN.weak.includes(a.def), a.def);
      }
      kill(s);
    }
    assert.equal(s.w.mod.level.rooms[room].state, 'clear', `кусок ${room}`);
    assert.ok(out >= all, `кусок ${room}: вышло ${out} из ${all}`);
  }
  const hurt = (profile: ReturnType<typeof newProfile>): number => { const t = level(1, {}, [], profile), a = t.ai.spawn('rogach', 0, 0), me = t.hero.actor(); t.step(emptyInput()); const was = me.hp; t.combat.hit(me, blow({ tag: 'x', base: 20 }), { source: a.id, team: 'foe', x: 0, z: 0 }); return was - me.hp; };
  assert.ok(Math.abs(hurt(starter(newProfile())) / hurt(played()) - FIRST_RUN.damage) < 0.06);
});

test('1-2 и 1-3 до своего маяка: Рогач и Щитник бьют слабее, на повторе и на Ночи как обычно', () => {
  const soft = (id: string, beacons: number, difficulty: 'dusk' | 'night' = 'dusk'): string[] => {
    const p = played();
    p.beacons.dusk = beacons;
    const s = createSim({ kind: 'campaign', level: id, difficulty, power: 7, seed: 1, conditions: [] }, p);
    const foes = ['rogach', 'schitnik', 'shoroh'].map((def) => s.ai.spawn(def, 0, 0));
    s.step(emptyInput());
    return foes.filter((a) => a.perks.some((it) => it.id === 'level.early')).map((a) => a.def);
  };
  assert.deepEqual([soft('1-2', 1), soft('1-3', 2)], [['rogach', 'schitnik'], ['rogach', 'schitnik']]);
  assert.deepEqual([soft('1-2', 2), soft('1-3', 3), soft('2-1', 3), soft('1-2', 1, 'night')], [[], [], [], []]);
});

test('дверь-ловушка закрывается, когда герой прошёл вглубь, и открывается после боя', () => {
  const { s, room } = trapped();
  atDoor(s, room, 2.5);
  go(s, 0.1);
  assert.equal(s.w.mod.level.rooms[room].state, 'fight');
  assert.equal(gates(s), 0, 'герой ещё в дверях');
  atDoor(s, room, 4.2);
  go(s, 0.05);
  assert.equal(gates(s), spots(s, 'gate', room).length);
  while (s.w.mod.level.rooms[room].state === 'fight') { kill(s); go(s, 1.4); }
  assert.equal(gates(s), 0);
});

test('ворота возвращают внутрь врагов, оставшихся снаружи', () => {
  const { s, room } = trapped(), me = s.hero.actor();
  atDoor(s, room, 2.5);
  go(s, 0.1);
  const lost = s.w.actors.find((a) => a.ai.group === 10 + room)!, home = spots(s, 'rest')[0], at = s.nav.nearest(home.x, home.z, lost.r);
  s.place(lost, at.x, at.z);
  assert.ok(!within(s.map.pieces[room], lost.x, lost.z));
  atDoor(s, room, 4.2);
  s.step(emptyInput());
  assert.ok(gates(s) > 0 && me.hp > 0);
  assert.ok(s.w.actors.filter((a) => a.ai.group === 10 + room).every((a) => within(s.map.pieces[room], a.x, a.z)));
});

test('герой погиб: ворота открыты, вернулся внутрь: закрыты снова', () => {
  const { s, room } = trapped();
  enter(s, room);
  go(s, 0.2);
  assert.ok(gates(s) > 0);
  s.hero.actor().hp = 0;
  s.step(emptyInput());
  assert.equal(gates(s), 0);
  for (let n = 0; n < 60 * 6 && s.hero.actor().hp <= 0; n++) s.step(emptyInput());
  go(s, 0.1);
  assert.equal(gates(s), 0);
  enter(s, room);
  go(s, 0.1);
  assert.ok(gates(s) > 0);
});

test('продолжение посреди боя за воротами: путь внутрь открыт, ворота закрываются снова, бой доходит до конца', () => {
  const { s, room } = trapped();
  enter(s, room);
  go(s, 0.5);
  assert.ok(gates(s) > 0);
  const again = loadSim(s.save(), { resume: true, listeners }), me = again.hero.actor(), left = alive(again, room);
  assert.ok(!within(again.map.pieces[room], me.x, me.z));
  go(again, 1);
  assert.equal(gates(again), 0);
  assert.equal(again.w.mod.level.rooms[room].state, 'fight');
  assert.equal(alive(again, room), left);
  enter(again, room);
  go(again, 0.1);
  assert.equal(gates(again), spots(again, 'gate', room).length);
  for (let n = 0; n < 6 && again.w.mod.level.rooms[room].state === 'fight'; n++) { kill(again); go(again, 1.4); }
  assert.equal(again.w.mod.level.rooms[room].state, 'clear');
  assert.equal(gates(again), 0);
});

test('враги не появляются вплотную к герою ни в первом бою, ни дальше, даже в куске 24 × 24', () => {
  for (const wave of [1, 2]) for (let seed = 1; seed <= 6; seed++) {
    const s = level(seed), room = roomOf(s, 'fight'), me = s.hero.actor();
    if (wave === 2) { enter(s, room); go(s, 0.2); kill(s); go(s, ROOM.pause - 0.3); }
    // Герой стоит прямо на месте врага этого боя.
    const place = spots(s, 'foe', room).find((p) => p.tags.includes(`wave=${wave}`))!;
    move(s, place.x, place.z);
    const old = new Set(s.w.actors.map((a) => a.id));
    let fresh: Actor[] = [];
    for (let n = 0; n < 60 && !fresh.length; n++) { me.hp = me.maxHp; s.step(emptyInput()); fresh = s.w.actors.filter((a) => a.team === 'foe' && a.ai.group === 10 + room && !old.has(a.id)); }
    assert.ok(fresh.length >= 6, `зерно ${seed}, бой ${wave}`);
    for (const a of fresh) assert.ok(hypot(a.x - me.x, a.z - me.z) > ROOM.away - 1, `зерно ${seed}, бой ${wave}: ${hypot(a.x - me.x, a.z - me.z)}`);
  }
  // Свободного места дальше шести метров нет: бой всё равно начинается.
  const s = level(), room = roomOf(s, 'fight'), me = s.hero.actor();
  enter(s, room);
  for (const p of s.map.spots) if (p.kind === 'foe' && p.tags.includes(`room=${room}`)) { p.x = me.x + 1; p.z = me.z; }
  go(s, 0.1);
  assert.ok(alive(s, room) >= 6);
  assert.equal(s.w.mod.level.rooms[room].state, 'fight');
});

test('следующий бой выходит после паузы и только когда герой рядом', () => {
  const s = level(), room = roomOf(s, 'fight'), r = (): number => s.w.mod.level.rooms[room].wave;
  enter(s, room);
  go(s, 0.2);
  kill(s);
  go(s, ROOM.pause - 0.2);
  assert.deepEqual([r(), alive(s, room)], [1, 0]);
  const far = spots(s, 'boss')[0];
  move(s, far.x, far.z);
  go(s, 2);
  assert.equal(r(), 1);
  assert.equal(alive(s, room), 0);
  enter(s, room);
  go(s, 0.1);
  assert.equal(r(), 2);
  assert.ok(alive(s, room) >= 6);
});

test('карта помнит открытые куски', () => {
  const s = level();
  go(s, 0.1);
  assert.deepEqual(s.w.mod.level.seen, [0]);
  enter(s, 2);
  go(s, 0.1);
  assert.deepEqual(s.w.mod.level.seen, [0, 2]);
  assert.ok(s.w.profile.seenPieces.includes(s.map.pieces[2].piece));
});

test('сундук открывается один раз и отдаёт угольки, привал лечит один раз', () => {
  const s = level(), spot = spots(s, 'chest').find((p) => p.tags.includes('item'))!, rest = spots(s, 'rest')[0], me = s.hero.actor();
  enter(s, tag(spot.tags, 'room', 0));
  move(s, spot.x, spot.z);
  go(s, 0.1, true);
  assert.deepEqual(s.w.run.opened, [spot.id]);
  assert.equal(propAt(s, spot).state, 'open');
  assert.ok(seen('drop').length >= 2);
  go(s, 0.1, true);
  assert.equal(s.w.run.opened.length, 1);
  move(s, rest.x, rest.z);
  me.hp = 5;
  const i = emptyInput(); i.pressed.push('use'); i.held.use = true;
  s.step(i);
  assert.equal(me.hp, me.maxHp);
  assert.equal(propAt(s, rest).state, 'used');
});

test('сундуки и секреты вместе отдают свою долю дохода вылазки', () => {
  const s = level(3), all = [...spots(s, 'chest'), ...spots(s, 'secret'), ...spots(s, 'rescue')], due = incomePerRun(s.w.run.power) * INCOME.chests;
  for (const p of all.filter((it) => it.kind !== 'rescue')) {
    const it = propAt(s, p), before = sum(s);
    s.reg.props[it.def].use!(s, it, s.hero.actor());
    assert.ok(Math.abs(sum(s) - before - due / all.length) <= 1, `${p.id}: ${sum(s) - before} из ${due}`);
  }
});
const sum = (s: Sim): number => s.w.drops.filter((d) => d.kind === 'embers').reduce((n, d) => n + d.amount, 0);

test('спасённый житель: пока не спасён, его телега, потом на её месте сундук', () => {
  const at = (beacons: number): string => { const p = starter(newProfile()); p.beacons.dusk = beacons; const s = level(1, {}, [], p); return propAt(s, spots(s, 'rescue')[0]).def; };
  assert.ok(data.levels['1-1'].rescue);
  assert.equal(at(0), 'rescue');
  assert.equal(at(1), 'chest');
});

test('прочитанной записки на карте больше нет', () => {
  const s = level(), [read, other] = spots(s, 'note'), p = starter(newProfile());
  p.notes.push(`1-1.${read.id.split('-')[1]}`);
  const next = level(1, {}, [], p);
  assert.ok(propAt(s, read) && propAt(s, other));
  assert.ok(!propAt(next, read) && propAt(next, other));
});

test('кусты из расстановки прячут, постройка стоит стеной', () => {
  const s = level(1, { level: '1-3' }), bush = spots(s, 'zone')[0], zone = s.w.zones.find((z) => z.x === bush.x && z.z === bush.z)!;
  assert.ok(bush.tags.includes('cover'));
  assert.deepEqual([zone.def, zone.cover, zone.light, zone.shape.r], ['bush', true, false, 2]);
  let hut: Sim | null = null;
  for (let seed = 1; !hut; seed++) { const it = level(seed); if (spots(it, 'block').length) hut = it; }
  const b = spots(hut, 'block')[0], wall = hut.w.walls.find((w) => w.def === 'sample.hut')!;
  assert.ok(hypot((wall.x + wall.x2) / 2 - b.x, (wall.z + wall.z2) / 2 - b.z) < 0.01);
  assert.equal(wall.r, 1.5);
});

test('у элитных столько свойств, сколько велит сложность', () => {
  for (const difficulty of ['dusk', 'night', 'dark'] as const) {
    const s = level(2, { difficulty }), [least, most] = DIFFICULTY[difficulty].traits;
    const fights = new Set(spots(s, 'foe').filter((p) => p.tags.includes('elite')).map((p) => tag(p.tags, 'room', 0) * 10 + tag(p.tags, 'wave', 1)));
    for (const key of [...fights].sort((a, b) => a - b)) {
      kill(s);
      const room = Math.floor(key / 10), last = key % 10;
      enter(s, room);
      go(s, 0.1);
      while (s.w.mod.level.rooms[room].wave < last) { kill(s); go(s, 1.4); }
      const elites = s.w.actors.filter((a) => a.rank === 'elite' && !a.dead && a.ai.group === 10 + room);
      assert.ok(elites.length > 0);
      for (const a of elites) {
        const traits = a.perks.filter((k) => k.id.startsWith('elite.') && data.elites[k.id.slice('elite.'.length)]).length;
        assert.ok(traits >= least && traits <= most, `${difficulty}: ${traits}`);
      }
    }
  }
});

test('секрет: треснувшая стена падает от трёх ударов или одного тяжёлого', () => {
  for (const heavy of [false, true]) {
    const { s, spot, room } = withSecret('crack'), crack = propAt(s, spots(s, 'door', room)[0]), walls = (): number => s.w.walls.filter((w) => w.def === 'secret.crack' && !w.dead).length;
    const hit = (): void => { s.reg.props.crack.hit!(s, crack, { blow: blow({ tag: 'test', heavy, base: 1 }) } as never); };
    assert.equal(walls(), 1);
    hit();
    if (!heavy) { assert.equal(walls(), 1); hit(); hit(); }
    assert.equal(walls(), 0);
    move(s, spot.x, spot.z);
    go(s, 0.1, true);
    assert.deepEqual([s.w.run.secrets, s.w.run.opened, seen('secret').length], [1, [spot.id], 1]);
  }
});

test('секрет: рычаг и погасший фонарь открывают дверь', () => {
  for (const [kind, by] of [['lever', 'lever'], ['lamp', 'deadlamp']]) {
    const { s, room } = withSecret(kind), it = spots(s, by, room)[0], shut = (): boolean => s.w.walls.some((w) => w.def === `secret.${kind}` && !w.dead);
    assert.ok(shut());
    enter(s, room);
    go(s, 0.1);
    kill(s);
    move(s, it.x, it.z);
    if (kind === 'lamp') { go(s, 0.5, true); assert.ok(shut(), 'полсекунды мало'); go(s, 0.1); }
    go(s, E_TIME, true);
    assert.ok(!shut(), kind);
    if (kind === 'lamp') assert.ok(s.level.lit(it.x + 2, it.z));
  }
  const { s, room } = withSecret('lamp'), it = propAt(s, spots(s, 'deadlamp', room)[0]);
  s.reg.props.deadlamp.hit!(s, it, { blow: blow({ tag: 'test', kind: 'flash' }) } as never);
  assert.equal(it.state, 'lit');
});

test('секрет без ниши: тайник появляется, когда сработают рычаг или фонарь', () => {
  for (const [kind, by] of [['lever', 'lever'], ['lamp', 'deadlamp']]) {
    let found: ReturnType<typeof withSecret> | null = null;
    for (let seed = 1; !found && seed < 300; seed++) {
      const s = level(seed, { level: '1-2' }), spot = spots(s, 'secret').find((p) => p.tags.includes(kind) && !spots(s, 'door', tag(p.tags, 'room', 0)).length);
      if (spot) found = { s, spot, room: tag(spot.tags, 'room', 0) };
    }
    const { s, spot, room } = found!, it = spots(s, by, room)[0], stash = (): Prop | undefined => s.w.props.find((q) => q.spot === spot.id);
    assert.equal(stash(), undefined);
    enter(s, room);
    go(s, 0.1);
    kill(s);
    move(s, it.x, it.z);
    go(s, E_TIME + 0.5, true);
    assert.equal(stash()?.def, 'stash', kind);
    assert.ok(seen('cue').some((e) => e.id === 'secret.reveal'));
    move(s, spot.x, spot.z);
    go(s, 0.1, true);
    assert.equal(s.w.run.secrets, 1, kind);
  }
});

test('секрет: тропа за кустами, следы и звук из-под земли', () => {
  const bush = withSecret('bush');
  move(bush.s, bush.spot.x, bush.spot.z);
  go(bush.s, 0.1, true);
  assert.equal(bush.s.w.run.secrets, 1);
  for (const kind of ['tracks', 'sound']) {
    const { s, spot } = withSecret(kind);
    move(s, spot.x, spot.z);
    go(s, 0.3);
    assert.equal(seen('cue').some((e) => e.id === 'secret.hum'), kind === 'sound');
    kill(s);
    go(s, E_TIME, true);
    assert.equal(s.w.run.secrets, 1, kind);
  }
});

test('вода поднимается с заданной скоростью и сообщает о себе один раз', () => {
  const s = level();
  s.level.water(1, 0.5);
  go(s, 1);
  assert.ok(Math.abs(s.w.env.water - 0.5) < 0.01);
  go(s, 1.2);
  assert.equal(s.w.env.water, 1);
  assert.deepEqual(seen('water').map((e) => e.level), [1]);
});

test('временная стена стоит срок, меняет проходимость и исчезает', () => {
  const s = level(), nav = s.w.navVersion, w = s.level.wall({ def: 'test', x: 0, z: 0, x2: 1, z2: 0, until: s.w.time + 0.5 });
  assert.ok(s.w.navVersion > nav);
  go(s, 0.4);
  assert.ok(s.w.walls.some((it) => it.id === w.id && !it.dead));
  go(s, 0.3);
  assert.ok(!s.w.walls.some((it) => it.id === w.id && !it.dead));
  assert.deepEqual(seen('wall').filter((e) => e.wall === w.id).map((e) => e.on), [true, false]);
});

test('платформа доезжает до конца пути и останавливается', () => {
  const s = level(), p = s.level.platform({ def: 'test', path: [{ x: 0, z: 0 }, { x: 4, z: 0 }] });
  p.moving = true;
  go(s, 1);
  assert.ok(Math.abs(p.x - 2) < 0.1);
  go(s, 1.2);
  assert.deepEqual([p.x, p.moving], [4, false]);
  assert.equal(seen('platform').length, 1);
});

test('предмет с состоянием сам возвращается в срок', () => {
  let back = 0;
  const s = level(1, {}, [{ props: { 'test-gate': { expire(it, p) { back++; it.level.setProp(p, 'idle'); } } } }]), p = s.level.prop('test-gate', 0, 0);
  s.level.setProp(p, 'open', 0.5);
  go(s, 0.4);
  assert.equal(p.state, 'open');
  go(s, 0.3);
  assert.deepEqual([p.state, back, p.until], ['idle', 1, FOREVER]);
});

test('фонари стоят и светят', () => {
  const s = level(), lamps = spots(s, 'lamp');
  assert.ok(lamps.length > 20 && lamps.every((l) => propAt(s, l).state === 'lit' && s.level.lit(l.x, l.z)));
  assert.ok(!s.level.lit(s.map.bounds.x0 - 50, 0));
});

test('стрелки не бьют дальше, чем видно', () => {
  const s = level(), { env } = s.w;
  go(s, 0.1);
  assert.equal(env.shootRange, FOREVER);
  env.sight = 9;
  go(s, 0.1);
  assert.equal(env.shootRange, 9);
  env.sight = FOREVER;
  go(s, 0.1);
  assert.equal(env.shootRange, FOREVER);
  // Условие «Туман» само задаёт 8 м при видимости 9 м.
  env.sight = 9; env.shootRange = 8;
  go(s, 0.1);
  assert.equal(env.shootRange, 8);
});

test('механика мира и уникальное место: start один раз, step каждый шаг, на этаже Бездны тоже мир', () => {
  const calls: string[] = [], hear = (id: string) => ({ start: () => { calls.push(`${id} start`); }, step: () => { calls.push(id); } });
  const mine = level();
  mine.reg.levels.forest = hear('forest'); mine.reg.levels['1-1'] = hear('1-1');
  go(mine, 0.05);
  assert.deepEqual(calls, ['forest start', '1-1 start', 'forest', '1-1', 'forest', '1-1', 'forest', '1-1']);
  calls.length = 0;
  const floor = level(1, { kind: 'abyss', level: 'floor-3' });
  floor.reg.levels.mines = hear('mines');
  floor.step(emptyInput());
  assert.deepEqual(calls, ['mines start', 'mines']);
});

test('сохранение посреди боя: дальше всё точь-в-точь', () => {
  const s = level(), room = roomOf(s, 'fight');
  enter(s, room);
  go(s, 1);
  const twin = loadSim(s.save());
  assert.equal(twin.save(), s.save());
  go(s, 2);
  go(twin, 2);
  assert.equal(twin.save(), s.save());
});

function bossFight(): { s: Sim; room: number } {
  const s = level(), room = roomOf(s, 'arena');
  enter(s, room);
  go(s, 0.5);
  assert.equal(s.w.mod.level.rooms[room].state, 'fight');
  return { s, room };
}

test('продолжение вылазки: бой стража сначала, герой вне арены, остальное как было', () => {
  const s = level(), room = roomOf(s, 'arena'), chest = spots(s, 'chest')[0];
  move(s, chest.x, chest.z);
  go(s, 0.1, true);
  const kept = s.w.run.opened.length;
  enter(s, room);
  go(s, 0.5);
  s.level.water(1, 100);
  go(s, 0.5);
  const again = loadSim(s.save(), { resume: true, listeners }), r = again.w.mod.level.rooms[room], me = again.hero.actor();
  assert.equal(r.state, 'asleep');
  assert.equal(alive(again, room), 0);
  assert.ok(!again.w.walls.some((w) => w.def === 'gate' && !w.dead));
  assert.equal(again.w.env.water, 0);
  assert.equal(again.w.run.opened.length, kept);
  assert.equal(propAt(again, chest).state, 'open');
  assert.ok(!within(again.map.pieces[room], me.x, me.z));
  enter(again, room);
  go(again, 0.5);
  assert.equal(again.w.mod.level.rooms[room].state, 'fight');
  assert.equal(again.w.actors.filter((a) => a.rank === 'guard' && !a.dead).length, 1);
});

test('сброс боя возвращает воду, какой она была до него, и путь считается заново', () => {
  const s = level(), room = roomOf(s, 'arena');
  s.w.env.water = s.w.env.waterTarget = 0.4;
  enter(s, room);
  go(s, 0.3);
  s.level.water(2, 0.1);
  go(s, 0.3);
  const nav = s.w.navVersion;
  resetBoss(s);
  assert.deepEqual([s.w.env.water, s.w.env.waterTarget], [0.4, 0.4]);
  assert.ok(s.w.navVersion > nav);
});

test('запись в кадр гибели стража: после загрузки он не встаёт снова', () => {
  const { s, room } = bossFight(), boss = s.actor(s.w.mod.level.rooms[room].boss)!;
  s.combat.kill(boss, s.hero.actor().id, 'test');
  for (let n = 0; n < 30 && !s.w.run.done; n++) s.step(emptyInput());
  assert.ok(s.w.run.done);
  s.w.mod.level.rooms[room].state = 'fight';
  const text = s.save();
  log.length = 0;
  const again = loadSim(text, { resume: true, listeners });
  go(again, 0.5);
  assert.equal(again.w.actors.filter((a) => a.rank === 'guard' && !a.dead).length, 0);
  assert.deepEqual([seen('bossStart').length, seen('bossEnd').length], [0, 0]);
  assert.equal(again.w.mod.level.rooms[room].state, 'clear');
});
