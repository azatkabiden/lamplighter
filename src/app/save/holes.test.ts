// Выходом и возвратом ничего не получить: случайные выходы посреди волн, босса и гибели.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Sim } from '../../core/api.ts';
import { emptyInput, fightInput } from '../../sim/examples/fight.ts';
import { toad } from '../../sim/examples/toad.ts';
import { starter } from '../../sim/loot/index.ts';
import { createSim, newProfile } from '../../sim/sim.ts';
import type { SimOptions } from '../../sim/sim.ts';
import { memoryHost } from '../host.ts';
import { makeSaves } from './index.ts';

const ids = (s: Sim): string[] => { const p = s.w.profile; return [...p.bag, ...p.chest, ...p.wagon, ...s.w.drops.flatMap((d) => d.item ?? [])].map((it) => it.uid).sort(); };
/** Всё, чего от выхода не должно стать больше. */
function wealth(s: Sim) {
  const { profile: p, run, hero, time } = s.w;
  const now: Record<string, number> = {
    угольки: p.embers + s.w.drops.reduce((n, d) => n + (d.kind === 'embers' ? d.amount : 0), 0), опыт: p.xp, уровень: p.level,
    здоровье: s.hero.actor().hp, щит: s.hero.actor().shield, попытки: run.tries, вспышка: hero.flash, запас: hero.ammo, перекаты: hero.dodge.charges,
    артефакты: p.artifacts.length, маяки: p.beacons.dusk, искры: s.w.drops.filter((d) => d.kind === 'spark').length,
    'закрытые сундуки': s.w.props.filter((o) => o.def === 'chest' && o.state === 'idle').length,
    'живые враги с наградой': s.w.actors.filter((a) => a.team === 'foe' && a.reward > 0 && a.hp > 0).length,
  };
  for (const [k, c] of Object.entries(s.w.cooldowns)) now[`готовность ${k}`] = -Math.max(0, c.ready - time);
  return now;
}

test('80 выходов в случайный миг: ничего не прибавилось и не пропало', async () => {
  const o: SimOptions = { extra: [toad] }, saves = makeSaves(memoryHost());
  const seen = { бой: 0, босс: 0, лежал: 0, добыча: 0 };
  let dice = 7;
  const roll = (n: number): number => { dice = (Math.imul(dice, 1103515245) + 12345) >>> 0; return (dice >>> 8) % n; };
  for (const boss of [false, true]) {
    const slot = boss ? 2 : 1, made = await saves.create(slot);
    assert.ok(made.state === 'ok');
    let { writer } = made;
    let s = createSim({ kind: 'campaign', level: '1-1', difficulty: 'dusk', power: 3, seed: 9, conditions: [] }, starter(newProfile()), { ...o, listeners: [writer.hear] });
    writer.use(s);
    if (boss) s.boss.start('toad', 6, 0);
    let start = s.w.hero.flash;
    const i = emptyInput();
    for (let n = 0; n < 40 && !s.w.run.over; n++) {
      for (let k = roll(300) + 1; k > 0; k--) { s.step(fightInput(s, i)); writer.frame(s.w.time * 1000); }
      if (n % 5 === 0) s.loot.drop('item', 15, 12, { item: s.loot.rollItem(5, 'elite') });
      if (n % 13 === 12) { s.hero.actor().hp = 0; s.step(i); }
      const old = s.boss.active(), items = ids(s), kills = s.w.run.kills, seconds = s.w.time, phase = old && [old.hp, s.boss.phase(old)];
      if (s.hero.inCombat()) seen.бой++;
      if (old) seen.босс++;
      if (s.hero.actor().hp <= 0) seen.лежал++;
      if (s.w.drops.length) seen.добыча++;
      // Половина выходов закрытием страницы.
      if (n % 2) writer.last(); else assert.ok(await writer.flush());
      const had = wealth(s);
      await writer.close();
      const got = await saves.open(slot, o);
      assert.ok(got.state === 'ok' && got.loaded.sim, `выход ${n}`);
      ({ writer } = got);
      s = got.loaded.sim;
      writer.use(s);
      const has = wealth(s);
      for (const [k, v] of Object.entries(has)) assert.ok(v <= (had[k] ?? 0) + 1e-3, `выход ${n}: ${k} было ${had[k]}, стало ${v}`);
      assert.deepEqual(ids(s), items);
      assert.deepEqual([s.w.run.kills, s.w.time], [kills, Math.floor(seconds * 1e4) / 1e4 === s.w.time ? s.w.time : seconds]);
      const now = s.boss.active();
      // Босс снова цел: заряд, набитый по нему, вернуться не должен.
      if (now && phase && now.hp > phase[0] + 1e-3) assert.ok(s.w.hero.flash <= start + 1e-3, `босс цел, а вспышка ${start} → ${s.w.hero.flash}`);
      start = s.w.hero.flash;
    }
    await writer.close();
  }
  for (const [k, n] of Object.entries(seen)) assert.ok(n > 0, `ни одного выхода: ${k}`);
});

// boss.resume помнит заряд на начало первого боя, а не нынешнего, а заряд на начало боя со стражем не помнит совсем.
for (const [who, rank] of [['босс', 'boss'], ['страж', 'guard']] as const) test(`${who}: вспышку не набить выходами`, { todo: 'чинит T16' }, async () => {
  const o: SimOptions = { extra: [toad] }, saves = makeSaves(memoryHost()), made = await saves.create(1);
  assert.ok(made.state === 'ok');
  let { writer } = made, s = createSim({ kind: 'trial', level: 'test', difficulty: 'dusk', power: 3, seed: 9, conditions: [] }, starter(newProfile()), o);
  const back = async (): Promise<void> => {
    writer.use(s);
    await writer.flush();
    await writer.close();
    const got = await saves.open(1, o);
    assert.ok(got.state === 'ok' && got.loaded.sim);
    ({ writer } = got);
    s = got.loaded.sim;
  };
  s.w.hero.flash = 100;
  if (rank === 'boss') s.boss.start('toad', 6, 0); else s.ai.spawn('shoroh', 6, 0, { rank });
  // Вспышку потратили в бою, вышли, вернулись: бой с начала, заряд 0.
  s.w.hero.flash = 0;
  await back();
  const foe = s.w.actors.find((a) => a.rank === rank)!;
  foe.hp *= 0.8;
  s.hero.addFlash(50);
  await back();
  const again = s.w.actors.find((a) => a.rank === rank)!;
  assert.ok(again.hp < again.maxHp || s.w.hero.flash === 0, `цел, а заряд ${s.w.hero.flash}`);
});
