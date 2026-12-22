import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Content } from '../../core/api.ts';
import { chance, int, makeRng, pick } from '../../core/rng.ts';
import type { Mods, Rarity, Slot } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { RARITY } from '../../data/formulas.ts';
import { AMMO, COMBAT, FLASH } from '../../data/rules.ts';
import { emptyInput, fightInput } from '../examples/fight.ts';
import { arena, item, run } from './probe.test.ts';

const CAP = COMBAT.caps, SECOND = 60, ids = (slot: Slot): string[] => Object.values(data.charms).filter((c) => c.slot === slot).map((c) => c.id);
const FAMILIES: Record<Slot, string[]> = { melee: Object.keys(data.melee), ranged: Object.keys(data.ranged), armor: Object.keys(data.armor) };
const RARITIES: Rarity[] = ['common', 'rare', 'legendary'];

/** Случайная сборка: любые семейства, редкости и сколько угодно любых чар на вещи, вплоть до всех сразу. Полминуты боя с настоящими врагами. */
function fight(seed: number): { secondary: number; hits: number; flashes: number; healed: number } {
  const rng = makeRng(seed, 'builds'), seen = { secondary: 0, hits: 0, flashes: 0, healed: 0 };
  /** Удары героя, что идут прямо сейчас: сколько разом рождено одним шагом. */
  let step = 0;
  const watch: Content = { perks: { 'try.watch': {
    dealt(s, _me, _p, hit, target) {
      step++;
      if (hit.secondary) seen.secondary++;
      assert.ok(Number.isFinite(hit.amount) && hit.amount >= 0, `${seed}: урон ${hit.amount}`);
      // Верхняя граница одного удара: сумма прибавок и крит обрезаны, «по условию» и множители свои.
      const { blow } = hit;
      if (blow.scale !== 'melee' && blow.scale !== 'ranged') return;
      const top = blow.base * RARITY[s.hero.weapon(blow.scale)!.rarity];
      const all = top * hit.mul * (1 + hit.cond) * (1 + CAP.damage) * CAP.critMul * (1 + data.statuses.light.power) * (1 - Math.min(0, target.mods.taken));
      assert.ok(hit.amount + hit.absorbed <= all * 1.001, `${seed}: ${blow.tag} ${hit.amount} больше ${all}`);
    },
  } } };
  const s = arena({ seed, conditions: chance(rng, 0.2) ? ['swap'] : [] }, { extra: [watch] });
  for (const slot of ['melee', 'ranged', 'armor'] as const) {
    const pool = ids(slot), charms: Record<string, number> = {}, count = chance(rng, 0.2) ? pool.length : int(rng, 1, 6);
    for (let n = 0; n < count; n++) charms[count === pool.length ? pool[n] : pick(rng, pool)] = int(rng, 1, 3);
    s.command({ type: 'equip', uid: item(s, slot, pick(rng, FAMILIES[slot]), charms, pick(rng, RARITIES)).uid });
  }
  const p = s.w.profile, me = s.hero.actor();
  p.potion = pick(rng, Object.keys(data.potions));
  p.lens = pick(rng, Object.keys(data.lenses));
  s.addPerk(me, 'try.watch');
  const heal: number[] = [], hitHeal: number[] = [], input = emptyInput();
  let flashAt = -1e9;
  for (let n = 0; n < 30 * SECOND; n++) {
    if (n % 90 === 0 && s.ai.alive() < 10) for (let i = 0; i < 4; i++) s.ai.spawn(pick(rng, ['shoroh', 'shoroh', 'dummy']), int(rng, -6, 6) || 3, int(rng, -6, 6) || 3).ai.state = 'chase';
    if (me.hp < me.maxHp * 0.3) me.hp = me.maxHp * 0.5;
    if (n % 100 === 0) s.w.hero.flash = 100;
    fightInput(s, input);
    if (n % 240 > 160) { input.held.melee = false; input.held.ranged = true; }
    step = 0;
    s.step(input);
    assert.ok(step <= 400, `${seed}: ${step} ударов за шаг`);
    const m: Mods = me.mods;
    assert.ok(m.attackSpeed <= CAP.attackSpeed && m.shotSpeed <= CAP.attackSpeed && m.move <= CAP.move && m.taken <= CAP.taken && m.artifactRate <= CAP.cooldown && 1 / (1 + m.dodgeRate) >= 1 - CAP.cooldown - 1e-9, `${seed}: характеристики`);
    let all = 0, own = 0;
    for (const e of s.events) {
      if (e.type === 'hit' && e.source === me.id) seen.hits++;
      if (e.type === 'heal' && e.target === me.id && e.why !== 'potion' && e.why !== 'rest') { all += e.amount / me.maxHp; if (e.why === 'hit') own += e.amount / me.maxHp; }
      if (e.type === 'flash') { assert.ok(n - flashAt >= FLASH.every * SECOND - 1, `${seed}: вспышка через ${n - flashAt} шагов`); flashAt = n; seen.flashes++; }
    }
    heal.push(all);
    hitHeal.push(own);
    seen.healed += all;
  }
  const windowed = (list: number[], cap: number): void => {
    let sum = 0;
    list.forEach((v, i) => { sum += v - (i >= SECOND ? list[i - SECOND] : 0); assert.ok(sum <= cap + 1e-6, `${seed}: лечение ${sum} за секунду`); });
  };
  windowed(heal, CAP.heal);
  windowed(hitHeal, CAP.hitHeal);
  return seen;
}

test('случайные сборки из любых чар: ни один потолок не пробит, вторичные удары конечны', () => {
  const sum = { secondary: 0, hits: 0, flashes: 0, healed: 0 };
  for (let seed = 1; seed <= 60; seed++) { const got = fight(seed); for (const k of ['secondary', 'hits', 'flashes', 'healed'] as const) sum[k] += got[k]; }
  // Проба не пустая: всё, что проверяется, в боях случалось.
  assert.ok(sum.secondary > 100 && sum.hits > 3000 && sum.flashes > 100 && sum.healed > 1, JSON.stringify(sum));
});

test('все чары выстрела сразу: одной цели не больше 120% выстрела', () => {
  const all = Object.fromEntries(ids('ranged').map((id) => [id, 3]));
  for (const family of FAMILIES.ranged) for (let seed = 1; seed <= 6; seed++) {
    const sums = new Map<string, number>(), full = new Map<number, number>();
    const watch: Content = { perks: { 'try.watch': { dealt(_s, _me, _p, hit, target) {
      if (hit.blow.kind !== 'ranged' || !hit.swing) return;
      const k = `${hit.swing}:${target.id}`;
      sums.set(k, (sums.get(k) ?? 0) + hit.amount);
      if (!hit.secondary) full.set(hit.swing, Math.max(full.get(hit.swing) ?? 0, hit.amount));
    } } } };
    // Крита нет, целей без Света нет: иначе сравнивать нечего.
    const s = arena({ seed }, { extra: [watch] }), me = s.hero.actor();
    s.command({ type: 'equip', uid: item(s, 'ranged', family, { ...all, mark: 0, farsight: 0 }).uid });
    s.addPerk(me, 'try.watch');
    s.addPerk(me, 'try.steady');
    const foes = Array.from({ length: 6 }, (_, i) => Object.assign(s.ai.spawn('dummy', 4 + (i % 3) * 1.4, i < 3 ? -0.5 : 0.9), { hp: 1e9, maxHp: 1e9 }));
    for (let n = 0; n < 1200; n++) { s.w.hero.ammo = s.w.hero.ammoMax; run(s, 1, { held: { ...emptyInput().held, ranged: true }, aimX: foes[0].x, aimZ: foes[0].z }); }
    // Диск назвал полным уроном путь туда и обратно.
    const most = AMMO.maxShare * (data.ranged[family].mode === 'disc' ? 2 : 1);
    assert.ok(sums.size > 20, `${family}: выстрелов нет`);
    for (const [k, v] of sums) { const unit = full.get(Number(k.split(':')[0])); if (unit) assert.ok(v <= unit * most * 1.001, `${family} ${seed}: ${v / unit} выстрела`); }
  }
});
