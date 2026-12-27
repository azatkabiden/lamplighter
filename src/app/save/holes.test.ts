// Quitting and returning gains nothing: random exits mid waves, boss and death.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Sim } from '../../core/api.ts';
import { emptyInput, fightInput } from '../../sim/examples/fight.ts';
import { starter } from '../../sim/loot/index.ts';
import { createSim, newProfile } from '../../sim/sim.ts';
import type { SimOptions } from '../../sim/sim.ts';
import { memoryHost } from '../host.ts';
import { makeSaves } from './index.ts';

const ids = (s: Sim): string[] => { const p = s.w.profile; return [...p.bag, ...p.chest, ...p.wagon, ...s.w.drops.flatMap((d) => d.item ?? [])].map((it) => it.uid).sort(); };
/** Everything that must not grow from quitting. */
function wealth(s: Sim) {
  const { profile: p, run, hero, time } = s.w;
  const now: Record<string, number> = {
    coals: p.embers + s.w.drops.reduce((n, d) => n + (d.kind === 'embers' ? d.amount : 0), 0), xp: p.xp, level: p.level,
    health: s.hero.actor().hp, shield: s.hero.actor().shield, attempts: run.tries, flash: hero.flash, reserve: hero.ammo, rolls: hero.dodge.charges,
    artifacts: p.artifacts.length, beacons: p.beacons.dusk, sparks: s.w.drops.filter((d) => d.kind === 'spark').length,
    'closed chests': s.w.props.filter((o) => o.def === 'chest' && o.state === 'idle').length,
    'living foes with a reward': s.w.actors.filter((a) => a.team === 'foe' && a.reward > 0 && a.hp > 0).length,
  };
  for (const [k, c] of Object.entries(s.w.cooldowns)) now[`cooldown ${k}`] = -Math.max(0, c.ready - time);
  return now;
}

test('80 exits at a random moment: nothing gained or lost', async () => {
  const o: SimOptions = {}, saves = makeSaves(memoryHost());
  const seen = { fight: 0, boss: 0, down: 0, loot: 0 };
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
      if (s.hero.inCombat()) seen.fight++;
      if (old) seen.boss++;
      if (s.hero.actor().hp <= 0) seen.down++;
      if (s.w.drops.length) seen.loot++;
      // Half the exits by closing the page.
      if (n % 2) writer.last(); else assert.ok(await writer.flush());
      const had = wealth(s);
      await writer.close();
      const got = await saves.open(slot, o);
      assert.ok(got.state === 'ok' && got.loaded.sim, `exit ${n}`);
      ({ writer } = got);
      s = got.loaded.sim;
      writer.use(s);
      const has = wealth(s);
      for (const [k, v] of Object.entries(has)) assert.ok(v <= (had[k] ?? 0) + 1e-3, `exit ${n}: ${k} was ${had[k]}, became ${v}`);
      assert.deepEqual(ids(s), items);
      assert.deepEqual([s.w.run.kills, s.w.time], [kills, Math.floor(seconds * 1e4) / 1e4 === s.w.time ? s.w.time : seconds]);
      const now = s.boss.active();
      // The boss is whole again: charge gained on it must not come back.
      if (now && phase && now.hp > phase[0] + 1e-3) assert.ok(s.w.hero.flash <= start + 1e-3, `boss unhurt, but flash ${start} → ${s.w.hero.flash}`);
      start = s.w.hero.flash;
    }
    await writer.close();
  }
  for (const [k, n] of Object.entries(seen)) assert.ok(n > 0, `not a single exit: ${k}`);
});

for (const [who, rank] of [['a boss', 'boss'], ['guardian', 'guard']] as const) test(`${who}: flash cannot be farmed by exiting`, async () => {
  const o: SimOptions = {}, saves = makeSaves(memoryHost()), made = await saves.create(1);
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
  if (rank === 'boss') s.boss.start('toad', 6, 0); else s.ai.spawn('rustle', 6, 0, { rank });
  // Flash spent in battle, quit, returned: fight from the start, charge 0.
  s.w.hero.flash = 0;
  await back();
  const foe = s.w.actors.find((a) => a.rank === rank)!;
  foe.hp *= 0.8;
  s.hero.addFlash(50);
  await back();
  const again = s.w.actors.find((a) => a.rank === rank)!;
  assert.ok(again.hp < again.maxHp || s.w.hero.flash === 0, `unhurt, but charge ${s.w.hero.flash}`);
});
