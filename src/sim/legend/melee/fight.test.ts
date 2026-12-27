import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Sim } from '../../../core/api.ts';
import type { GameEvent } from '../../../core/events.ts';
import { data } from '../../../data/index.ts';
import { emptyInput, fightInput, quiet } from '../../examples/fight.ts';
import { fingerprint, loadSim } from '../../sim.ts';
import { boss, cues, doll, from, held, hold, only, options, run, strikes } from './probe.test.ts';

const ids = Object.values(data.legends).filter((l) => l.slot === 'melee').map((l) => l.id);
/** Charms that answer every hit: if a property launches them in a loop, it shows at once. */
const LOUD = { coal: 3, frost: 3, venom: 3 }, BRAVE = { sharp: 3, sweep: 3, tempo: 3 };

/** Crowd: small ones underfoot, an elite nearby, a boss. */
function crowd(s: Sim): Sim {
  boss(s, 2.4);
  for (let i = 0; i < 6; i++) doll(s, 1.2 + (i % 3) * 0.6, (i - 2.5) * 0.4, { hp: 40, maxHp: 40 });
  for (const [x, z, elite] of [[2, 1.2, ['elite.mirror']], [1.8, -1.4, ['elite.fast']]] as const) s.ai.spawn('rustle', x, z, { rank: 'elite', elite: [...elite] });
  run(s, 1);
  return s;
}
const TAGS = (seen: GameEvent[]): GameEvent[] => only(seen, 'hit').filter((e) => e.tag.startsWith('legend.')) as unknown as GameEvent[];

for (const id of ids) test(`${id}: crowd, elites and boss, all charms; the trait hits only secondary and finite; same fight from a save`, () => {
  const s = crowd(hold(id, LOUD, quiet(options)));
  const go = (to: Sim, n: number): void => to.step({ ...emptyInput(), aimX: 3, held: held('melee'), moveX: n % 90 > 75 ? 1 : n % 90 > 60 ? -1 : 0, pressed: n % 90 === 76 ? ['dodge'] : [] });
  const saves: [number, string][] = [];
  let worst = 0;
  const seen: GameEvent[] = [];
  s.hero.actor().maxHp = s.hero.actor().hp = 1e6;
  for (let n = 0; n < 420; n++) {
    if (n % 23 === 7) saves.push([n, s.save()]);
    go(s, n);
    worst = Math.max(worst, s.events.length);
    seen.push(...s.events);
  }
  assert.ok(TAGS(seen).every((e) => e.type === 'hit' && e.secondary));
  assert.ok(worst < 160, `events per tick: ${worst}`);
  assert.ok(s.w.zones.length + s.w.shots.length + s.w.timers.length < 20);
  const end = fingerprint(s);
  for (const [n, text] of saves) {
    const b = loadSim(text, options);
    for (let k = n; k < 420; k++) go(b, k);
    assert.equal(fingerprint(b), end, `from save at tick ${n}`);
  }
});

test('damage charms apply to the trait too, while fire, poison, cold and healing do not trigger from it', () => {
  for (const [id, n] of [['two-smokes', 3], ['constellation', 3], ['whisper', 6]] as const) {
    const hurt = (charms: Record<string, number>): number => { const s = hold(id, charms), a = doll(s, 1); return from(strikes(s, n, 60), a, `legend.${id}`)[0]; };
    assert.ok(Math.abs(hurt({ sharp: 3 }) / hurt({}) - 1 - data.charms.sharp.levels.damage[2]) < 1e-6, id);
  }
  // Whoever stands farther than the hit got only the wave.
  const s = hold('dawn', LOUD);
  const all = Array.from({ length: 12 }, (_, i) => doll(s, 4 + i * 0.25, (i % 3) * 0.4 - 0.4));
  const seen = strikes(s, 3, 60);
  assert.ok(all.every((a) => from(seen, a, 'legend.dawn').length === 1 && a.statuses.length === 0));
});

test('Hitching Post and Thunderclap slow a boss instead of stunning; hold an elite half as long', () => {
  for (const [id, n] of [['hitch', 3], ['thunderclap', 6]] as const) {
    const s = hold(id), big = boss(s, 1.6);
    strikes(s, n);
    assert.ok(big.statuses.some((st) => st.id === 'slow') && !big.statuses.some((st) => st.id === 'stun'), id);
    const e = hold(id), elite = doll(e, 1.2, 0, { rank: 'elite' });
    strikes(e, n);
    assert.ok(elite.statuses.find((st) => st.id === 'stun')!.until - e.w.time < 0.8, id);
  }
});

test('a removed item puts out its own on the hero, what was left on the ground burns out', () => {
  const off = (s: Sim): void => { const it = s.w.profile.bag.find((b) => b.slot === 'melee' && b.uid !== s.w.profile.worn.melee)!; s.command({ type: 'equip', uid: it.uid }); run(s, 1); };
  for (const [id, n, left] of [['constellation', 3, 0], ['ember-fists', 6, 0], ['forge', 3, 1], ['easter-smoke', 3, 1]] as const) {
    const s = hold(id);
    strikes(s, n, 60);
    assert.equal(s.w.zones.length, 1, id);
    off(s);
    assert.equal(s.w.zones.length, left, id);
    run(s, 300);
    assert.equal(s.w.zones.length, 0, id);
  }
});

test('Hitching Post: a finished target shares what it took, does not hold a dead one', () => {
  const s = hold('hitch'), a = doll(s, 2, 0, { hp: 40, maxHp: 40 }), b = doll(s, 2, 2);
  const seen = strikes(s, 3);
  assert.ok(a.dead);
  assert.equal(from(seen, b, 'legend.hitch').length, 1);
  assert.equal(s.w.zones.length, 0);
  assert.equal(cues(seen, 'hitch').length, 1);
});

test('real bot fight with each item: no errors and the same twice', () => {
  for (const id of ids) {
    const play = (): number => {
      const s = hold(id, BRAVE), i = emptyInput();
      for (let k = 0; k < 5; k++) s.ai.spawn(k % 2 ? 'bushling' : 'rustle', 5 + k, k - 2);
      for (let n = 0; n < 900; n++) s.step(fightInput(s, i));
      return fingerprint(s);
    };
    assert.equal(play(), play(), id);
  }
});
