import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Command } from '../../core/commands.ts';
import type { Sim } from '../../core/api.ts';
import type { GameEvent } from '../../core/events.ts';
import type { Drop, Item, Profile, Rarity, Run, RunSpec, Slot } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { artifactCost, embersPerWeight, incomePerRun, refreshCost, scrapValue, shopCost, transferCost, upgradeCost, xpPerWeight, xpToNext } from '../../data/formulas.ts';
import { createSim, fingerprint, loadSim, newProfile } from '../sim.ts';
import { makeItem, starter } from './index.ts';
import { restock, wares } from './shop.ts';
import { all, CAMP, idle, of, open, slay, spec } from './lab.ts';

type Lab = { s: Sim; seen: GameEvent[] };
const SERVICES = ['service:upgrade', 'service:scrap', 'service:shop', 'service:transfer', 'shop:artifacts'];
function lab(o: Partial<RunSpec> = {}, p: Profile = starter(newProfile())): Lab {
  const seen: GameEvent[] = [];
  return { s: createSim(spec(o), p, { listeners: [(e) => seen.push(e)] }), seen };
}
/** Лагерь после 2-1: все услуги этого модуля открыты. */
function camp(change?: (p: Profile) => void): Lab {
  const p = starter(newProfile());
  p.beacons.dusk = 4;
  p.artifacts = ['top', 'bell', 'thunder-jar'];
  p.unlocked = [...SERVICES];
  p.embers = 1e6;
  change?.(p);
  return lab(CAMP, p);
}
const steps = (s: Sim, n: number): void => { for (let i = 0; i < n; i++) s.step(idle()); };
const put = (p: Profile, slot: Slot = 'melee', power = 5, rarity: Rarity = 'common', to: 'bag' | 'chest' | 'wagon' = 'bag'): Item => {
  const it = makeItem(p, slot, { melee: 'axe', ranged: 'sling', armor: 'shell' }[slot], power, rarity, rarity === 'legendary' ? 'woodcutter' : '');
  p[to].push(it);
  return it;
};
/** Команда отвергнута и ничего не изменила. */
function refused({ s, seen }: Lab, c: Command, why = ''): void {
  steps(s, 1);
  const was = JSON.stringify(s.w.profile);
  seen.length = 0;
  s.command(c);
  assert.deepEqual(of(seen, 'denied').map((e) => e.what), [c.type], why);
  assert.equal(JSON.stringify(s.w.profile), was, why);
}

// ───────────── Угольки, искры, опыт

test('враг даёт угольки и опыт по весу, призванный ничего', () => {
  const { s, seen } = lab();
  for (let n = 0; n < 200; n++) slay(s);
  steps(s, 1);
  const sum = of(seen, 'drop').filter((e) => e.kind === 'embers').length;
  assert.ok(sum > 100);
  const got = s.w.drops.reduce((v, d) => v + (d.kind === 'embers' ? d.amount : 0), 0), want = 200 * embersPerWeight(14);
  assert.ok(want - got >= 0 && want - got < 1, `${got} из ${want}`);
  assert.ok(Math.abs(s.w.run.xp - 200 * xpPerWeight(14, s.hero.power())) < 1e-6);
  const xp = s.w.run.xp, drops = s.w.drops.length, a = s.ai.spawn('shoroh', 6, 0, { master: s.w.hero.id });
  s.combat.kill(a, s.w.hero.id, 't');
  steps(s, 1);
  assert.deepEqual([s.w.run.xp, s.w.drops.length], [xp, drops]);
});

test('Щедрость и риск прибавляют к найденному, но не к разбору', () => {
  const { s } = lab();
  s.hero.actor().mods.embers = 0.12;
  s.w.mod.loot.bonus = 0.5;
  assert.equal(s.loot.drop('embers', 9, 0, { amount: 1000 }).amount, 1680);
  const before = s.w.profile.embers;
  assert.ok(s.loot.embers(100, 'x'));
  assert.equal(s.w.profile.embers - before, 100);
  assert.equal(s.loot.embers(-101 - before, 'x'), false);
});

test('слабый уровень даёт четверть опыта', () => {
  const p = starter(newProfile());
  for (const it of p.bag) it.power = 24;
  const { s } = lab({}, p);
  slay(s, 'plain');
  steps(s, 1);
  assert.ok(Math.abs(s.w.run.xp - xpPerWeight(14) / 4) < 1e-9);
});

test('искра: 8% врагов, 15% под Голодом, лечит 6%, при полном здоровье лежит', () => {
  for (const [conditions, want] of [[[], 0.08], [['hunger'], 0.15]] as const) {
    const { s, seen } = lab({ conditions: [...conditions] });
    for (let n = 0; n < 6000; n++) { if (n % 500 === 0) s.step(idle()); s.emit('kill', { source: 1, target: 0, def: 'x', rank: 'plain', weight: 'small', kind: 'melee', tag: 'x', reward: 1, charge: 0, power: 1, x: 9, z: 0, elite: [] }); }
    steps(s, 1);
    const share = of(seen, 'drop').filter((e) => e.kind === 'spark').length / 6000;
    assert.ok(Math.abs(share - want) < 0.015, String(share));
  }
  const { s } = lab({ kind: 'trial', level: 'test' }), me = s.hero.actor();
  s.loot.drop('spark', me.x, me.z);
  steps(s, 40);
  assert.equal(s.w.drops.length, 1);
  me.hp = me.maxHp / 2;
  // Потолок лечения 5% в секунду: остаток приходит чуть позже.
  steps(s, 70);
  assert.ok(Math.abs(me.hp / me.maxHp - 0.56) < 1e-9);
  assert.equal(s.w.drops.length, 0);
});

test('уровни до 60, потом Дар огня: редкая вещь за каждую полоску', () => {
  const { s, seen } = lab();
  s.loot.xp(100);
  assert.deepEqual([s.w.profile.level, s.w.profile.xp], [2, 0]);
  s.w.profile.level = 60;
  s.w.profile.xp = 0;
  s.loot.xp(xpToNext(60) * 2.5);
  s.step(idle());
  assert.equal(s.w.profile.level, 60);
  assert.ok(Math.abs(s.w.profile.xp / xpToNext(60) - 0.5) < 1e-6);
  assert.deepEqual(s.w.drops.filter((d) => d.item).map((d) => d.item!.rarity), ['rare', 'rare']);
  assert.equal(of(seen, 'cue').filter((e) => e.id === 'loot.gift').length, 2);
});

test('маяк: десятая часть дохода, на Ночи четверть, один раз; за первую победу над боссом ровно одна вещь и линза', () => {
  for (const [difficulty, level, rarity] of [['dusk', '2-3', 'rare'], ['night', '2-3', 'legendary'], ['dusk', '2-2', '']] as const) for (const first of [true, false]) {
    const p = starter(newProfile()), number = data.levels[level].number + (first ? 0 : 1);
    p.beacons = difficulty === 'night' ? { dusk: 15, night: number, dark: 0 } : { dusk: number, night: 0, dark: 0 };
    const { s } = lab({ level, difficulty }, p), lenses = p.lenses.length;
    steps(s, 1);
    s.campaign.beacon();
    s.campaign.beacon();
    s.step(idle());
    const items = s.w.run.found.map((uid) => s.loot.find(uid)!.rarity);
    assert.deepEqual(s.w.drops.map((d) => d.amount), [Math.floor(incomePerRun(14) * (difficulty === 'night' ? 0.25 : 0.1))]);
    assert.deepEqual(items, first && rarity ? [rarity] : [], `${difficulty} ${level} ${first}`);
    assert.equal(p.lenses.length - lenses, first && difficulty === 'dusk' && rarity ? 1 : 0);
  }
});

test('Второе дыхание: искра лечит 7,2, 8,4 и 9,6%', () => {
  [0.072, 0.084, 0.096].forEach((share, n) => {
    const p = starter(newProfile()), cloak = p.bag.find((it) => it.slot === 'armor')!;
    cloak.charms = [{ options: ['second-wind', 'thorns'], pick: 0, level: (n + 1) as 1 | 2 | 3 }];
    const { s } = lab({}, p), me = s.hero.actor();
    steps(s, 1);
    me.hp = me.maxHp * 0.5;
    // В бою нет восстановления от чары, а бить героя некому.
    s.w.hero.combatUntil = me.safeUntil = 1e9;
    s.loot.drop('spark', me.x, me.z);
    // За секунду лечит не больше 5%, остаток приходит следом.
    steps(s, 180);
    assert.ok(Math.abs(me.hp / me.maxHp - 0.5 - share) < 1e-6, `${me.hp / me.maxHp}`);
  });
});

// ───────────── На земле

/** Омут вокруг начала координат, герой далеко на суше. */
function pond(level: number): Sim {
  const { s } = lab();
  s.map.walls.length = s.map.grounds.length = 0;
  s.map.grounds.push({ kind: level ? 'floor' : 'deep', x: 0, z: 0, hw: 6, hd: 6, face: 0, level });
  s.place(s.hero.actor(), 12, 12);
  return s;
}
const lay = (s: Sim, x: number, z: number): Drop => Object.assign(s.loot.drop('artifact', x, z, { ref: 'bell' }), { x, z });

test('лежащее на плоту едет с ним, и на повёрнутом тоже', () => {
  for (const face of [0, 0.7]) {
    const s = pond(0);
    // Старт уровня топей идёт с первым шагом и ставит плоты карты к причалу: свой кладём после него.
    steps(s, 1);
    const raft = s.level.platform({ def: 'raft', path: [{ x: -3, z: 0 }, { x: 3, z: 1 }], hw: 2, hd: 1, face, speed: 2, moving: true });
    const at = (u: number, v: number): Drop => lay(s, raft.x + Math.cos(face) * u - Math.sin(face) * v, raft.z + Math.sin(face) * u + Math.cos(face) * v);
    const near = at(0, 0), edge = at(1.9, 0.9), was = [near, edge].map((d) => [d.x - raft.x, d.z - raft.z]);
    steps(s, 120);
    assert.ok(raft.x > 0);
    [near, edge].forEach((d, i) => {
      assert.ok(Math.abs(d.x - raft.x - was[i][0]) < 1e-9 && Math.abs(d.z - raft.z - was[i][1]) < 1e-9, `поворот ${face}`);
      assert.equal(s.nav.ground(d.x, d.z), 'floor');
    });
  }
});

test('прилив: лежащее отходит на сухое место, сухое не трогают', () => {
  const s = pond(1), wet = lay(s, 5, 0), dry = lay(s, 9, 0);
  steps(s, 2);
  assert.deepEqual([wet.x, wet.z], [5, 0]);
  s.level.water(3, 2);
  steps(s, 120);
  assert.equal(s.nav.ground(5, 0), 'deep');
  assert.ok(s.nav.free(wet.x, wet.z, 0.3) && Math.hypot(wet.x - 5, wet.z) < 3, `${wet.x} ${wet.z}`);
  assert.deepEqual([dry.x, dry.z], [9, 0]);
});

test('артефакт с земли приходит на итогах', () => {
  const { s } = lab(), d = s.loot.drop('artifact', 30, 30, { ref: 'bell' });
  steps(s, 1);
  assert.ok(!s.w.profile.artifacts.includes('bell'));
  s.command({ type: 'goHome' });
  steps(s, 1);
  assert.ok(s.w.profile.artifacts.includes('bell') && d.dead);
});

test('подбор сообщает, что вещь ушла в повозку', () => {
  const p = starter(newProfile());
  while (p.bag.length < 59) put(p);
  const { s, seen } = lab({}, p), me = s.hero.actor();
  for (let n = 0; n < 2; n++) s.loot.drop('item', me.x, me.z, { item: s.loot.rollItem(14, 'elite') });
  steps(s, 60);
  assert.deepEqual(of(seen, 'pickup').map((e) => e.wagon), [undefined, true]);
  assert.deepEqual([p.bag.length, p.wagon.length], [60, 1]);
});

// ───────────── Находки

test('первый сундук 1-1: редкий молот Силы 3 один раз за игру', () => {
  const p = starter(newProfile());
  for (const again of [false, true]) {
    const { s } = lab({ level: '1-1', power: 1, seed: 11 }, p);
    steps(s, 1);
    // Уровень бросили, не открыв сундук: молот ждёт.
    if (!again) assert.equal(lab({ level: '1-1', power: 1, seed: 12 }, JSON.parse(JSON.stringify(p)) as Profile).s.loot.rollItem(1, 'plain').family, 'hammer');
    const it = s.loot.rollItem(1, 'plain');
    assert.equal(it.family === 'hammer' && it.rarity === 'rare' && it.power === 3 && it.charms.length === 2, !again);
  }
});

test('лут решён зерном: ни порядок боя, ни выход, ни новая игра с тем же зерном его не меняют', () => {
  const look = (s: Sim): string => JSON.stringify([s.loot.rollItem(14, 'plain'), s.w.mod.loot.plan].map((v) => JSON.stringify(v).replace(/"uid":"\w*"/g, '')));
  const a = lab().s, b = lab().s;
  steps(a, 1);
  steps(b, 30);
  for (let n = 0; n < 50; n++) slay(b);
  steps(b, 1);
  const c = loadSim(b.save());
  assert.equal(look(a), look(b));
  c.loot.rollItem(14, 'plain');
  assert.equal(JSON.stringify(c.w.mod.loot.plan), JSON.stringify(b.w.mod.loot.plan));
  assert.notEqual(JSON.stringify(a.w.mod.loot.plan!.final), JSON.stringify(lab({ seed: 8 }).s.w.mod.loot.plan?.final));
});

test('элитный, страж и сундук отдают вещи плана и артефакты по одному разу', () => {
  const { s } = lab({ level: '1-1', power: 1 }), me = s.hero.actor();
  steps(s, 1);
  const plan = s.w.mod.loot.plan!, elites = plan.elites.flat().length, final = plan.final.length;
  for (let n = 0; n < 12; n++) slay(s, 'elite');
  steps(s, 1);
  assert.equal(s.w.drops.filter((d) => d.item).length, elites);
  me.hp = me.maxHp;
  slay(s, 'guard');
  slay(s, 'guard');
  steps(s, 1);
  assert.equal(s.w.drops.filter((d) => d.item).length + s.w.run.found.length, elites + final);
  s.command({ type: 'goHome' });
  assert.equal(s.w.run.over, 'win');
  assert.deepEqual(s.w.profile.artifacts, ['top']);
  assert.equal(s.w.run.found.length, elites + final);
});

test('обещанный артефакт в первом сундуке 1-3 и 2-1, найденный не повторяется', () => {
  for (const [level, id, number] of [['1-3', 'bell', 2], ['2-1', 'thunder-jar', 3]] as const) for (const has of [false, true]) {
    const p = starter(newProfile());
    p.beacons.dusk = number;
    if (has) p.artifacts = Object.keys(data.artifacts);
    const { s } = lab({ level }, p);
    steps(s, 1);
    open(s);
    steps(s, 1);
    assert.deepEqual(s.w.drops.filter((d) => d.kind === 'artifact').map((d) => d.ref), has ? [] : [id]);
  }
});

test('записка и линза попадают в книгу один раз', () => {
  const { s } = lab(), me = s.hero.actor();
  for (let n = 0; n < 2; n++) { s.loot.drop('note', me.x, me.z, { ref: '1-1.1' }); s.loot.drop('lens', me.x, me.z, { ref: 'heat' }); }
  steps(s, 40);
  assert.deepEqual([s.w.profile.notes, s.w.profile.lenses.filter((l) => l === 'heat')], [['1-1.1'], ['heat']]);
});

test('находка не пропадает: сумка полна, гибель, возврат, выпало на итогах', () => {
  for (const how of ['left', 'lost', 'win'] as const) {
    const p = starter(newProfile());
    while (p.bag.length < 59) put(p);
    const { s } = lab({}, p);
    s.loot.drop('item', 12, 0, { item: makeItem(p, 'melee', 'axe', 9) });
    s.loot.drop('item', 12, 0, { item: makeItem(p, 'melee', 'axe', 9) });
    s.loot.drop('embers', 12, 0, { amount: 40 });
    steps(s, 1);
    s.campaign.over(how);
    s.step(idle());
    assert.deepEqual([p.bag.length, s.w.drops.length, p.embers >= 40], [60, 0, true], how);
    assert.ok(s.w.run.found.length >= 2 && s.w.run.found.every((uid) => s.loot.find(uid)));
    s.loot.drop('item', 12, 0, { item: makeItem(p, 'melee', 'axe', 9) });
    assert.equal(p.wagon.length, s.w.run.found.length - 1);
  }
});

test('подбор: в 1,5 м, не сразу и не мёртвым; из пропасти находка вылетает на сушу', () => {
  const { s } = lab({ kind: 'trial', level: 'test' }), me = s.hero.actor();
  s.map.grounds.push({ kind: 'pit', x: 8, z: 0, hw: 2, hd: 2, face: 0, level: 0 });
  s.w.navVersion++;
  const far = s.loot.drop('embers', 8, 0, { amount: 5 });
  assert.equal(s.nav.ground(far.x, far.z), 'floor');
  s.loot.drop('embers', me.x, me.z, { amount: 5 });
  steps(s, 10);
  assert.equal(s.w.profile.embers, 0);
  me.hp = 0;
  steps(s, 40);
  assert.equal(s.w.profile.embers, 0);
  me.hp = me.maxHp;
  s.w.hero.reviveAt = 0;
  steps(s, 40);
  assert.equal(s.w.profile.embers, 5);
});

test('пять завершённых вылазок без легендарной: в шестой она есть', () => {
  let p = starter(newProfile());
  p.beacons.dusk = 5;
  let dry = 0, longest = 0;
  for (let seed = 1; seed <= 300; seed++) {
    const { s } = lab({ seed }, p);
    steps(s, 1);
    if (seed % 7 === 0) { s.campaign.over('left'); p = s.w.profile; }
    else {
      slay(s, 'guard');
      steps(s, 1);
      s.campaign.over('win');
      s.step(idle());
    }
    const lucky = s.w.run.found.some((uid) => s.loot.find(uid)!.rarity === 'legendary');
    if (s.w.run.over === 'win') { assert.ok(dry < 5 || lucky, `зерно ${seed}`); dry = lucky ? 0 : dry + 1; } else if (lucky) dry = 0;
    longest = Math.max(longest, dry);
    p = JSON.parse(JSON.stringify(s.w.profile)) as Profile;
    p.bag = p.bag.slice(0, 3);
    p.wagon = [];
  }
  assert.equal(longest, 5);
});

test('повтор испытания: ни угольков, ни опыта, ни вещей, ни завоза', () => {
  const { s, seen } = lab({ kind: 'trial', level: '1-2' });
  // Достижения платят один раз и сами по себе: здесь они уже получены.
  s.w.profile.achievements = Object.keys(data.achievements);
  Object.assign(s.w.mod.loot, { barren: true, idle: true });
  steps(s, 1);
  slay(s, 'guard');
  slay(s, 'elite');
  open(s);
  steps(s, 60);
  s.campaign.over('win');
  s.step(idle());
  const p = s.w.profile;
  assert.deepEqual([p.embers, p.xp, p.bag.length, p.parts.loot!.shop, of(seen, 'drop').filter((e) => e.kind !== 'spark').length], [0, 0, 3, null, 0]);
});

// ───────────── Сумка, сундук, повозка, замок

test('взять и убрать: только дома, есть место, не надетое, не временное', () => {
  const l = camp(), { s } = l, p = s.w.profile, it = put(p, 'melee', 5, 'common', 'wagon');
  s.command({ type: 'take', uid: it.uid, from: 'wagon', to: 'bag' });
  s.command({ type: 'take', uid: it.uid, from: 'bag', to: 'chest' });
  assert.deepEqual([p.bag.length, p.chest.length, p.wagon.length], [3, 1, 0]);
  refused(l, { type: 'take', uid: it.uid, from: 'bag', to: 'chest' }, 'не там');
  refused(l, { type: 'take', uid: p.worn.melee, from: 'bag', to: 'chest' }, 'надета');
  const temp = s.loot.lend('melee', 'spear', 4);
  refused(l, { type: 'take', uid: temp.uid, from: 'bag', to: 'chest' }, 'временная');
  while (p.chest.length < 120) put(p, 'melee', 1, 'common', 'chest');
  const extra = put(p);
  refused(l, { type: 'take', uid: extra.uid, from: 'bag', to: 'chest' }, 'сундук полон');
  while (p.bag.filter((i) => !i.temporary).length < 60) put(p);
  refused(l, { type: 'take', uid: it.uid, from: 'chest', to: 'bag' }, 'сумка полна');
  const run = lab();
  refused(run, { type: 'take', uid: put(run.s.w.profile, 'melee', 1, 'common', 'wagon').uid, from: 'wagon', to: 'bag' }, 'посреди вылазки');
});

test('замок и метка «новое»', () => {
  const l = camp(), { s } = l, it = put(s.w.profile);
  s.command({ type: 'seen', uid: it.uid });
  s.command({ type: 'lock', uid: it.uid, on: true });
  assert.deepEqual([it.fresh, it.locked], [false, true]);
  refused(l, { type: 'scrap', uids: [it.uid] });
  assert.ok(!s.loot.junk().includes(it));
  refused(l, { type: 'lock', uid: 'нет', on: true });
  refused(l, { type: 'seen', uid: 'нет' });
});

// ───────────── Разбор

test('разбор: угольки и очки чар после 10 с, отмена возвращает всё', () => {
  const { s } = camp(), p = s.w.profile, it = put(p, 'melee', 20, 'rare');
  p.level = 3;
  it.charms.push({ options: ['sharp', 'coal'], pick: 0, level: 1 });
  it.invested = 100;
  const was = JSON.stringify(p.bag), free = s.enchants.points();
  s.command({ type: 'scrap', uids: [it.uid] });
  steps(s, 590);
  assert.deepEqual([p.embers, s.enchants.points(), JSON.stringify(p.bag)], [1e6, free, was]);
  s.command({ type: 'scrapUndo' });
  steps(s, 60);
  assert.equal(JSON.stringify(p.bag), was);
  s.command({ type: 'scrap', uids: [it.uid] });
  steps(s, 601);
  assert.deepEqual([p.embers - 1e6, s.enchants.points() - free, s.loot.find(it.uid)], [scrapValue(it), 1, null]);
});

test('ждущую разбора нельзя улучшить, запереть, переложить; надетая остаётся; второй разбор завершает первый', () => {
  const l = camp(), { s } = l, p = s.w.profile, a = put(p), b = put(p), c = put(p);
  s.command({ type: 'scrap', uids: [a.uid, b.uid] });
  for (const cmd of [{ type: 'upgrade', uid: a.uid }, { type: 'lock', uid: a.uid, on: true }, { type: 'take', uid: a.uid, from: 'bag', to: 'chest' }, { type: 'scrap', uids: [a.uid] }] as Command[]) refused(l, cmd);
  s.command({ type: 'equip', uid: a.uid });
  assert.deepEqual([p.worn.melee, p.parts.loot!.scrap!.uids], [a.uid, [b.uid]]);
  s.command({ type: 'scrap', uids: [c.uid] });
  assert.deepEqual([s.loot.find(a.uid), s.loot.find(b.uid), s.loot.find(c.uid)], [a, null, c]);
  s.command({ type: 'scrapCommit' });
  assert.equal(s.loot.find(c.uid), null);
  assert.equal(p.embers - 1e6, scrapValue(b) + scrapValue(c));
  s.command({ type: 'scrapCommit' });
  refused(l, { type: 'scrapUndo' });
});

test('вещь с невыбранной чарой перековки не разобрать и не отдать: оплата не сгорает', () => {
  const l = camp((q) => { q.level = 60; q.unlocked.push('service:recut'); }), { s } = l, p = s.w.profile, it = put(p, 'melee', 20), top = put(p, 'melee', 5, 'legendary');
  it.charms = [{ options: ['sharp', 'coal'], pick: 0, level: 0 }];
  const recut = (): void => { s.command({ type: 'recut', uid: it.uid, place: 0 }); assert.equal(p.parts.enchants!.recut!.uid, it.uid); };
  recut();
  refused(l, { type: 'scrap', uids: [it.uid] });
  refused(l, { type: 'transfer', legend: top.uid, from: it.uid });
  assert.ok(!s.loot.junk().includes(it));
  s.command({ type: 'recutPick', option: 1 });
  assert.ok(s.loot.junk().includes(it));
  // Ждущую разбора не перековать.
  s.command({ type: 'scrap', uids: [it.uid] });
  refused(l, { type: 'recut', uid: it.uid, place: 0 });
  s.command({ type: 'scrapCommit' });
  assert.equal(s.loot.find(it.uid), null);
});

test('разбор отвергнут целиком: надета, повтор, пусто, чужой номер, бой, услуги нет, сундук далеко', () => {
  const l = camp(), { s } = l, p = s.w.profile, it = put(p);
  for (const uids of [[], [p.worn.melee, it.uid], [it.uid, it.uid], [it.uid, 'нет']]) refused(l, { type: 'scrap', uids });
  p.unlocked = [];
  s.w.profile.unlocked.length = 0;
  refused(l, { type: 'scrap', uids: [it.uid] }, 'Захара нет');
  const run = lab({ kind: 'trial', level: 'test' }), q = run.s.w.profile, near = put(q), far = put(q, 'melee', 1, 'common', 'chest');
  q.unlocked = ['service:scrap'];
  refused(run, { type: 'scrap', uids: [far.uid] }, 'сундук далеко');
  run.s.w.hero.combatUntil = 1e6;
  refused(run, { type: 'scrap', uids: [near.uid] }, 'бой');
  run.s.w.hero.combatUntil = 0;
  run.s.command({ type: 'scrap', uids: [near.uid] });
  run.s.command({ type: 'scrapCommit' });
  assert.equal(run.s.loot.find(near.uid), null);
});

test('«разобрать всё обычное»: только обычное, без надетого, запертого и временного', () => {
  const { s } = camp(), p = s.w.profile, a = put(p), b = put(p, 'armor', 3, 'common', 'chest');
  put(p, 'melee', 3, 'rare');
  put(p).locked = true;
  s.loot.lend('ranged', 'sling', 4);
  // Снятый на время испытания лук тоже цел.
  assert.deepEqual(s.loot.junk().map((i) => i.uid), [a.uid, b.uid]);
});

test('начало новой вылазки завершает разбор; находка вылазки остаётся в её счёте', () => {
  const p = starter(newProfile()), it = put(p);
  p.parts.loot = { recent: [], dry: 0, legend: '', done: false, hammer: false, freeUpgrade: true, shop: null, lent: {}, scrap: { uids: [it.uid], until: 1e6 } };
  const { s } = lab({}, p);
  assert.deepEqual([p.embers, s.loot.find(it.uid), s.w.run.embers], [scrapValue(it), null, 0]);
  p.unlocked.push('service:scrap');
  const found = makeItem(p, 'melee', 'axe', 9);
  s.loot.give(found);
  s.command({ type: 'scrap', uids: [found.uid] });
  s.command({ type: 'scrapCommit' });
  assert.equal(s.w.run.embers, scrapValue(found));
});

// ───────────── Кузница

test('улучшение: первое бесплатно, дальше по цене, предел 12, только в лагере', () => {
  const l = camp(), { s } = l, p = s.w.profile, it = put(p, 'melee', 10);
  s.command({ type: 'upgrade', uid: it.uid });
  assert.deepEqual([p.embers, it.power, it.upgrades, it.invested], [1e6, 11, 1, 0]);
  let paid = 0;
  for (let n = 1; n < 12; n++) { paid += upgradeCost(10 + n, n); s.command({ type: 'upgrade', uid: it.uid }); }
  assert.deepEqual([1e6 - p.embers, it.power, it.upgrades, it.invested], [paid, 22, 12, paid]);
  refused(l, { type: 'upgrade', uid: it.uid }, 'предел');
  const poor = put(p);
  p.embers = upgradeCost(5, 0) - 1;
  refused(l, { type: 'upgrade', uid: poor.uid }, 'нет угольков');
  const run = lab();
  run.s.w.profile.unlocked = [...SERVICES];
  refused(run, { type: 'upgrade', uid: run.s.w.profile.worn.melee }, 'не в лагере');
});

test('улучшенная броня сразу даёт здоровье', () => {
  const { s } = camp(), hp = s.hero.actor().maxHp;
  s.command({ type: 'upgrade', uid: s.w.profile.worn.armor });
  assert.ok(s.hero.actor().maxHp > hp);
});

test('переплавка: Сила, счётчик и вложенное переходят, отданная исчезает', () => {
  const l = camp(), { s } = l, p = s.w.profile, a = put(p, 'melee', 8, 'legendary'), b = put(p, 'melee', 30, 'rare');
  Object.assign(a, { upgrades: 12, invested: 9000 });
  Object.assign(b, { upgrades: 2, invested: 700 });
  s.command({ type: 'transfer', legend: a.uid, from: b.uid });
  assert.deepEqual([a.power, a.upgrades, a.invested, a.legend, s.loot.find(b.uid)], [30, 2, 700, 'woodcutter', null]);
  assert.equal(1e6 - p.embers, transferCost(8, 30));
  const bow = put(p, 'ranged', 40), locked = put(p, 'melee', 40), plain = put(p, 'melee', 40);
  locked.locked = true;
  for (const [legend, from] of [[a.uid, bow.uid], [a.uid, locked.uid], [a.uid, p.worn.melee], [a.uid, a.uid], [plain.uid, a.uid]]) refused(l, { type: 'transfer', legend, from });
  // Равная и слабейшая только испортили бы легендарную.
  for (const power of [30, 29, 1]) refused(l, { type: 'transfer', legend: a.uid, from: put(p, 'melee', power).uid }, `Сила ${power}`);
  const good = put(p, 'melee', 31);
  s.command({ type: 'scrap', uids: [a.uid] });
  refused(l, { type: 'transfer', legend: a.uid, from: good.uid }, 'легендарная ждёт разбора');
  s.command({ type: 'scrapUndo' });
  s.command({ type: 'transfer', legend: a.uid, from: good.uid });
  assert.deepEqual([a.power, s.loot.find(good.uid)], [31, null]);
});

// ───────────── Лавка

test('лавка: завоз после завершённой вылазки, 3 вещи Р −1…+3 и ненайденный артефакт', () => {
  const p = starter(newProfile());
  p.beacons.dusk = 5;
  const { s } = lab({ power: 20 }, p), shop = () => p.parts.loot!.shop;
  steps(s, 1);
  assert.equal(shop(), null);
  s.campaign.beacon();
  s.step(idle());
  const now = shop()!;
  assert.equal(now.items.length, 3);
  for (const it of now.items) assert.ok(it!.item.power >= 19 && it!.item.power <= 23 && it!.item.rarity !== 'legendary' && it!.price === shopCost(it!.item.power));
  assert.ok(now.artifact && !p.artifacts.includes(now.artifact.id));
  const again = JSON.stringify(now);
  const left = lab({ seed: 3 }, p).s;
  left.campaign.over('left');
  left.step(idle());
  assert.equal(JSON.stringify(shop()), again, 'возврат лавку не обновляет');
});

test('покупка: цена, место, один раз; обновить один раз за завоз', () => {
  const p = starter(newProfile());
  p.beacons.dusk = 5;
  p.unlocked = [...SERVICES];
  const run = lab({ power: 20 }, p).s;
  run.campaign.beacon();
  run.step(idle());
  p.embers = 1e6;
  const l = lab(CAMP, p), { s } = l, shop = () => p.parts.loot!.shop!, ware = shop().items[1]!, art = shop().artifact!;
  s.command({ type: 'buy', index: 1 });
  assert.deepEqual([p.embers, p.bag.at(-1), shop().items[1]], [1e6 - ware.price, ware.item, null]);
  refused(l, { type: 'buy', index: 1 }, 'продано');
  for (const index of [-1, 4, 0.5]) refused(l, { type: 'buy', index });
  s.command({ type: 'buy', index: 3 });
  assert.ok(p.artifacts.includes(art.id));
  assert.equal(art.price, artifactCost(20));
  while (p.bag.length < 60) put(p);
  s.command({ type: 'buy', index: 0 });
  assert.equal(p.chest.length, 1);
  const before = p.embers;
  s.command({ type: 'refreshShop' });
  assert.deepEqual([before - p.embers, shop().items.filter(Boolean).length, shop().refreshed], [refreshCost(20), 3, true]);
  refused(l, { type: 'refreshShop' }, 'второй раз');
  while (p.chest.length < 120) put(p, 'melee', 1, 'common', 'chest');
  refused(l, { type: 'buy', index: 0 }, 'некуда');
  p.embers = 3;
  p.chest.pop();
  refused(l, { type: 'buy', index: 0 }, 'нет угольков');
});

test('цена артефакта по лучшим вещам: переодеться или сходить на 1-1 ради скидки нельзя', () => {
  const p = starter(newProfile());
  p.beacons.dusk = 5;
  for (const slot of ['melee', 'ranged', 'armor'] as const) put(p, slot, 80, 'common', 'chest');
  const { s } = lab({ level: '1-1', power: 1 }, p);
  s.campaign.beacon();
  s.step(idle());
  assert.equal(p.parts.loot!.shop!.artifact!.price, artifactCost(80));
});

test('артефакт с прилавка нашёлся сам: там другой, а когда найдены все, пусто', () => {
  const p = starter(newProfile());
  p.beacons.dusk = 5;
  const { s } = lab({}, p);
  s.campaign.beacon();
  s.step(idle());
  for (let n = 0; n < 20 && p.parts.loot!.shop!.artifact; n++) {
    const { id } = p.parts.loot!.shop!.artifact!;
    s.loot.drop('artifact', s.hero.actor().x, s.hero.actor().z, { ref: id });
    steps(s, 30);
    assert.ok(p.artifacts.includes(id) && p.parts.loot!.shop!.artifact?.id !== id);
  }
  assert.equal(p.artifacts.length, 14);
});

test('артефакты кончились: на их полке четвёртая вещь, купленная не возвращается', () => {
  const l = camp((p) => { p.artifacts = Object.keys(data.artifacts); }), { s } = l, p = s.w.profile, shop = () => p.parts.loot!.shop!;
  restock(s, 20);
  assert.deepEqual([shop().items.length, shop().artifact], [4, null]);
  const ware = shop().items[3]!, had = p.embers;
  s.command({ type: 'buy', index: 3 });
  assert.deepEqual([had - p.embers, p.bag.at(-1)!.uid, shop().items[3]], [ware.price, ware.item.uid, null]);
  refused(l, { type: 'buy', index: 3 }, 'продано');
});

test('товар на Ночи и Тьме не слабее вещей героя, на Сумерках по уровню', () => {
  const { s } = camp((p) => { p.beacons.dusk = 15; for (const slot of ['melee', 'ranged', 'armor'] as const) put(p, slot, 60); });
  const power = (difficulty: 'dusk' | 'night' | 'dark', kind: 'campaign' | 'abyss' = 'campaign', need = 50): number => wares(s, { power: need, difficulty, kind });
  assert.deepEqual([power('dusk'), power('night'), power('dark'), power('night', 'campaign', 70), power('night', 'abyss')], [50, 60, 60, 70, 57]);
});

// ───────────── Выданное и потерянное

test('вещь испытания: ни разобрать, ни улучшить, ни переплавить; потом исчезает, прежняя надета, очки свободны', () => {
  const p = starter(newProfile());
  p.level = 5;
  p.unlocked = [...SERVICES];
  const l = lab({ kind: 'trial', level: '1-2' }, p), { s } = l, was = p.worn.melee;
  while (p.bag.length < 60) put(p, 'melee', 90);
  const temp = s.loot.lend('melee', 'scythe', 14);
  assert.deepEqual([p.worn.melee, temp.temporary, temp.charms.length], [temp.uid, true, 1]);
  Object.assign(temp.charms[0], { pick: 0, level: 2 });
  assert.equal(s.enchants.points(), 1);
  put(p, 'melee', 5, 'legendary', 'chest');
  refused(l, { type: 'equip', uid: was });
  refused(l, { type: 'scrap', uids: [temp.uid] });
  refused(l, { type: 'scrap', uids: [was] });
  s.campaign.over('win');
  s.step(idle());
  assert.deepEqual([p.worn.melee, s.loot.find(temp.uid), s.enchants.points()], [was, null, 4]);
  const c = camp(), t = c.s.loot.lend('melee', 'scythe', 14), legend = put(c.s.w.profile, 'melee', 5, 'legendary');
  refused(c, { type: 'upgrade', uid: t.uid });
  refused(c, { type: 'transfer', legend: legend.uid, from: t.uid });
  // Испытание бросили вместе с игрой: выданное уходит в начале следующей вылазки.
  const next = lab({}, c.s.w.profile).s;
  assert.ok(!all(next.w.profile).some((i) => i.temporary));
  assert.ok(next.hero.weapon('melee'));
});

test('потеря в Бездне: взамен сильнейшая, а без неё стартовая за 0 угольков', () => {
  const { s } = lab({ kind: 'abyss', level: 'floor-1', power: 50 }), p = s.w.profile, { melee } = p.worn, good = put(p, 'melee', 40, 'rare', 'chest');
  put(p, 'melee', 30);
  s.loot.lose([melee]);
  assert.equal(p.worn.melee, good.uid);
  assert.ok(p.bag.includes(good) && !p.chest.length);
  s.loot.lose([p.worn.armor]);
  const spare = s.hero.weapon('armor')!;
  assert.deepEqual([spare.power, spare.starter], [1, true]);
  put(p, 'armor', 2);
  s.command({ type: 'equip', uid: p.bag.at(-1)!.uid });
  p.unlocked.push('service:scrap');
  s.command({ type: 'scrap', uids: [spare.uid] });
  s.command({ type: 'scrapCommit' });
  assert.deepEqual([p.embers, s.loot.find(spare.uid)], [0, null]);
});

// ───────────── Завершение вылазки

/** Мир вылазки пропал: из него остались прогресс и run, дальше лагерь. */
const lost = (s: Sim): { s: Sim; run: Run } => ({ run: s.w.run, s: lab(CAMP, s.w.profile).s });
const count = (s: Sim) => ({ dry: s.w.profile.parts.loot!.dry, shop: s.w.profile.parts.loot!.shop });
const ABYSS: Partial<RunSpec> = { kind: 'abyss', level: 'floor-1', power: 50 };

test('оборванную вылазку завершают из лагеря: завоз и счёт один раз', () => {
  const p = starter(newProfile());
  p.beacons.dusk = 4;
  const a = lab(ABYSS, p).s;
  steps(a, 3);
  const { s, run } = lost(a);
  assert.deepEqual(count(s), { dry: 0, shop: null });
  s.loot.complete(run);
  const once = structuredClone(count(s));
  assert.deepEqual([once.dry, once.shop!.power, once.shop!.items.length], [1, 50, 3]);
  s.loot.complete(run);
  assert.deepEqual(count(s), once);
  // Повтор и после перезахода, а новая вылазка с тем же зерном считается заново.
  const again = loadSim(s.save());
  again.loot.complete(run);
  assert.deepEqual(count(again), once);
  const b = lost(lab(ABYSS, s.w.profile).s);
  b.s.loot.complete(b.run);
  assert.equal(count(b.s).dry, 2);
});

test('засчитанное маяком или «забрать» второй раз не считается', () => {
  for (const o of [{}, ABYSS]) {
    const a = lab(o).s;
    steps(a, 1);
    if (o === ABYSS) a.emit('runOver', { result: 'win' }); else a.emit('beacon', { level: a.w.run.level, difficulty: a.w.run.difficulty, first: false, wait: 0, x: 0, z: 0 });
    steps(a, 1);
    const was = structuredClone(count(a));
    assert.ok(was.dry === 1 && was.shop);
    a.emit('runOver', { result: 'win' });
    steps(a, 1);
    const { s, run } = lost(a);
    s.loot.complete(run);
    assert.deepEqual(count(s), was);
  }
});

test('легендарная оборванной вылазки обнуляет счёт', () => {
  const legend = (s: Sim): Item => makeItem(s.w.profile, 'melee', 'axe', 9, 'legendary', 'woodcutter');
  const start = (): Sim => { const s = lab(ABYSS).s; steps(s, 1); s.w.profile.parts.loot!.dry = 3; return s; };
  // Подобрана в Бездне и там же потеряна.
  const a = start(), it = legend(a);
  a.loot.give(it);
  a.loot.lose([it.uid]);
  const b = lost(a);
  b.s.loot.complete(b.run);
  assert.equal(count(b.s).dry, 0);
  // Лежала на земле, отдана уже в лагере.
  const c = lost(start()), late = legend(c.s);
  c.s.loot.give(late);
  c.s.loot.complete({ ...c.run, found: [late.uid] });
  assert.equal(count(c.s).dry, 0);
  // Из брошенного уровня в счёт Бездны не идёт.
  const d = lab().s;
  d.loot.give(legend(d));
  const e = lost(lab(ABYSS, lost(d).s.w.profile).s);
  e.s.loot.complete(e.run);
  assert.equal(count(e.s).dry, 1);
});

test('лагерь и вылазка без наград завоза не дают', () => {
  const home = camp().s;
  home.loot.complete(home.w.run);
  assert.deepEqual(count(home), { dry: 0, shop: null });
  const a = lab({ kind: 'trial' }).s;
  a.w.mod.loot.idle = true;
  steps(a, 1);
  const { s, run } = lost(a);
  s.loot.complete(run);
  assert.deepEqual(count(s), { dry: 0, shop: null });
});

// ───────────── Сохранение

test('сохранение в любой миг: дальше отпечаток тот же', () => {
  const script: Record<number, (s: Sim) => void> = {
    2: (s) => slay(s, 'elite', 'shoroh', 1, 0), 5: open, 9: (s) => s.loot.drop('item', 1, 0, { item: s.loot.rollItem(14, 'elite') }),
    20: (s) => { const [a] = s.loot.junk(); if (a) s.command({ type: 'scrap', uids: [a.uid] }); }, 50: (s) => slay(s, 'guard', 'shoroh', 1, 1), 80: (s) => s.loot.xp(5000), 100: (s) => s.command({ type: 'goHome' }),
  };
  const p = starter(newProfile());
  p.beacons.dusk = 4;
  put(p);
  const { s } = lab({}, p), saves: string[] = [], go = (it: Sim, n: number): void => { script[n]?.(it); it.step(idle()); };
  for (let n = 0; n < 130; n++) { saves.push(s.save()); go(s, n); }
  const end = fingerprint(s);
  saves.forEach((text, from) => {
    const b = loadSim(text);
    assert.equal(b.save(), text);
    for (let n = from; n < 130; n++) go(b, n);
    assert.equal(fingerprint(b), end, `шаг ${from}`);
  });
});
