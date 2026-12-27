import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Sim } from '../../core/api.ts';
import type { Input } from '../../core/commands.ts';
import { data } from '../../data/index.ts';
import { emptyInput, quiet } from '../examples/fight.ts';
import { fingerprint, loadSim } from '../sim.ts';
import { foe, held, item, options, run } from './probe.test.ts';

type Script = Record<number, Partial<Input> | ((s: Sim) => void)>;
/** Walls stay: loading checks the map. */
const arena = (o = {}): Sim => quiet(options, o);

/** The scenario runs whole, then again from a save of each tick. The fingerprint must match at once and at the end. Answer: how many secondary hits happened. */
function everyMoment(s: Sim, script: Script, steps: number, always: Partial<Input> = {}): number {
  const go = (to: Sim, n: number): void => {
    const act = script[n];
    if (typeof act === 'function') act(to);
    to.step({ ...emptyInput(), ...always, ...(typeof act === 'object' ? act : {}) });
  };
  const saves: string[] = [];
  let second = 0;
  for (let n = 0; n < steps; n++) { saves.push(s.save()); go(s, n); for (const e of s.events) if (e.type === 'hit' && e.secondary) second++; }
  const end = fingerprint(s);
  saves.forEach((text, from) => {
    const b = loadSim(text, options);
    assert.equal(b.save(), text, `load at tick ${from}`);
    for (let n = from; n < steps; n++) go(b, n);
    assert.equal(fingerprint(b), end, `save at tick ${from}`);
  });
  return second;
}
const all = (slot: string): Record<string, number> => Object.fromEntries(Object.values(data.charms).filter((c) => c.slot === slot).map((c) => [c.id, 3]));
function dressed(melee: string, ranged: string): Sim {
  const s = arena();
  for (const it of [item(s, 'armor', 'miner', all('armor')), item(s, 'melee', melee, all('melee')), item(s, 'ranged', ranged, all('ranged'))]) s.command({ type: 'equip', uid: it.uid });
  run(s, 1);
  return s;
}

for (const family of Object.keys(data.melee)) test(`save mid-swing, all charms: ${family}`, () => {
  const s = dressed(family, 'bow');
  foe(s, 1.4, 0);
  foe(s, 1.4, 1.2);
  s.ai.spawn('rustle', 2.5, -1).ai.state = 'chase';
  s.w.hero.flash = 100;
  everyMoment(s, { 40: { pressed: ['flash'], held: held('melee') } }, 110, { held: held('melee') });
});

for (const family of Object.keys(data.ranged)) test(`save while projectile and bounce fly: ${family}`, () => {
  const s = dressed('sword', family);
  for (const [x, z] of [[5, 0], [6, 1.5], [7, -1.5]]) foe(s, x, z);
  s.w.hero.ammo = s.w.hero.ammoMax;
  assert.ok(everyMoment(s, {}, 200, { held: held('ranged'), aimX: 5 }) > 0, 'not a single bounce or shard');
});

for (const id of Object.keys(data.potions)) test(`save mid potion: ${id}`, () => {
  const s = arena();
  s.w.profile.potion = id;
  s.hero.actor().hp = 20;
  const chill = (to: Sim): void => { to.combat.status(to.hero.actor(), { id: 'cold', chance: 1, stacks: 1, time: 0, power: 0, scripted: false }, 0, 0); };
  everyMoment(s, { 3: { pressed: ['potion'] }, 30: chill, 300: chill }, 400, { moveX: 1 });
});

for (const id of Object.keys(data.lenses)) test(`save around a flash: ${id}`, () => {
  const s = arena();
  s.w.profile.lens = id;
  s.w.hero.flash = 100;
  s.hero.actor().hp = 30;
  foe(s, 2, 0);
  s.ai.spawn('rustle', 3, 1).ai.state = 'chase';
  everyMoment(s, { 5: { pressed: ['flash'] } }, 340);
});

test('save while a recut awaits a pick', () => {
  const s = arena({ kind: 'camp', level: 'camp' }), p = s.w.profile, it = item(s, 'melee', 'sword', { sharp: 2 });
  p.embers = 1e6;
  p.unlocked.push('service:recut');
  s.command({ type: 'recut', uid: it.uid, place: 0 });
  assert.ok(p.parts.enchants?.recut);
  everyMoment(s, { 10: { commands: [{ type: 'recutPick', option: 1 }] } }, 20);
  assert.ok(it.charms[0].level === 2 && it.charms[0].options[it.charms[0].pick as 0 | 1] !== 'sharp');
});
