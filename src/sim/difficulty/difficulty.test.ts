import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Content } from '../../core/api.ts';
import { buttons } from '../../core/make.ts';
import type { Difficulty, RunSpec } from '../../core/types.ts';
import { abyssPower, foeHealth, trialRules } from '../../data/formulas.ts';
import { data } from '../../data/index.ts';
import { DIFFICULTY } from '../../data/rules.ts';
import { emptyInput, quiet } from '../examples/fight.ts';
import { starter } from '../loot/index.ts';
import { createSim, newProfile } from '../sim.ts';

const ALL: Difficulty[] = ['dusk', 'night', 'dark'];
const at = (o: Partial<RunSpec>) => quiet({}, o).difficulty;

test('whose rules: level and trial by their difficulty, an Abyss floor by its Power, not the run record', () => {
  for (const difficulty of ALL) for (const kind of ['campaign', 'trial', 'camp'] as const) assert.equal(at({ kind, level: kind === 'camp' ? 'camp' : 'test', difficulty }).rules(), difficulty);
  for (const [floor, want] of [[1, 'night'], [8, 'night'], [9, 'dark'], [50, 'dark'], [73, 'dark']] as const) {
    assert.equal(at({ kind: 'abyss', level: `floor-${floor}`, difficulty: 'dusk' }).rules(), want, `floor ${floor}, P ${abyssPower(floor)}`);
  }
  assert.deepEqual([[45, 'dark'], [46, 'dark'], [80, 'dark'], [81, 'dark'], [81, 'night'], [81, 'dusk']].map(([p, open]) => trialRules(p as number, open as Difficulty)), ['dusk', 'night', 'night', 'dark', 'night', 'dusk']);
});

test('new boss attack flag: Darkness also has the Night attack', () => {
  assert.deepEqual(ALL.map((difficulty) => { const d = at({ difficulty }); return ALL.map((it) => d.has(it)); }), [[true, false, false], [true, true, false], [true, true, true]]);
});

test('elite count and traits per level are as promised; no trait before its difficulty', () => {
  const COUNT = { dusk: [3, 4], night: [5, 6], dark: [6, 7] }, TRAITS = { dusk: [1, 1], night: [1, 2], dark: [2, 2] };
  for (const difficulty of ALL) {
    const seen = new Set<number>(), many = new Set<number>();
    for (let seed = 1; seed <= 12; seed++) {
      const s = createSim({ kind: 'campaign', level: '1-2', difficulty, power: 20, seed, conditions: [] }, starter(newProfile()));
      seen.add(s.map.spots.filter((p) => p.kind === 'foe' && p.tags.includes('elite')).length);
      for (let n = 0; n < 6; n++) {
        const props = s.elite.roll(-1, 'elite').map((id) => data.elites[id.slice(6)]);
        many.add(props.length);
        for (const e of props) assert.ok(ALL.indexOf(e.from) <= ALL.indexOf(difficulty), `${e.id} on ${difficulty}`);
      }
      assert.equal(s.elite.roll(-1, 'boss').length, DIFFICULTY[difficulty].big);
    }
    const [lo, hi] = COUNT[difficulty], [least, most] = TRAITS[difficulty];
    assert.deepEqual([Math.min(...seen), Math.max(...seen), Math.min(...many), Math.max(...many)], [lo, hi, least, most], difficulty);
  }
});

test('reward: harder, more Power, and legendaries 21, 11 and 10', () => {
  assert.deepEqual(ALL.map((d) => Object.values(data.legends).filter((l) => l.difficulty === d).length), [21, 11, 10]);
  for (const l of Object.values(data.levels)) assert.deepEqual([l.power.night, l.power.dark], [45 + 2.5 * l.number, 80 + 2.5 * l.number]);
});

/** The shortest and the most typical windup of real foes: in game, not in the table. */
test('tempo: foe windup 10% shorter on Night, 20% on Darkness, but not below 0.35 s', () => {
  const windup = (difficulty: Difficulty, def: string): number => {
    let time = 0;
    const s = quiet({ listeners: [(e) => { if (e.type === 'windup') time ||= e.time; }] }, { difficulty });
    s.ai.spawn(def, 1.8, 0).ai.state = 'chase';
    for (let n = 0; n < 600 && !time; n++) { s.hero.actor().hp = s.hero.actor().maxHp; s.step(emptyInput()); }
    return time;
  };
  const near = (a: number, b: number): void => assert.ok(Math.abs(a - b) < 1e-9, `${a} and ${b}`);
  for (const def of ['rustle', 'shieldbearer', 'spitter', 'tadpole']) {
    const own = data.attacks[data.foes[def].attacks[0]].windup;
    near(windup('dusk', def), own);
    for (const d of ['night', 'dark'] as const) near(windup(d, def), Math.max(DIFFICULTY[d].minWindup, own * DIFFICULTY[d].windup));
  }
});

test('on campaign Night and Darkness foes are stronger than Power, in a trial exactly by Power; a boss only gets damage', () => {
  for (const difficulty of ALL) for (const kind of ['campaign', 'trial'] as const) {
    const s = quiet({}, { kind, level: 'test', difficulty, power: 60 }), want = 60 + (kind === 'campaign' ? DIFFICULTY[difficulty].above : 0);
    assert.equal(s.ai.spawn('rustle', 6, 0).power, want);
    const boss = s.boss.start('stump', 0, 0);
    assert.equal(boss.power, want);
    assert.ok(Math.abs(boss.maxHp / (data.bosses.stump.hp * foeHealth(60)) - 1) < 1e-9);
  }
});

test('the shared difficulty perk is put on every foe and only on them', () => {
  const extra: Content = { perks: { 'difficulty.night': { mods: (_s, _a, _p, m) => { m.move += 0.1; } } } };
  for (const [difficulty, n] of [['dusk', 0], ['night', 1], ['dark', 0]] as const) {
    const s = quiet({ extra: [extra] }, { difficulty }), a = s.ai.spawn('rustle', 6, 0), friend = s.ai.spawn('rustle', -6, 0, { team: 'hero' });
    s.step({ ...emptyInput(), held: buttons(false) });
    assert.deepEqual([a, friend, s.hero.actor()].map((it) => it.perks.filter((p) => p.id === 'difficulty.night').length), [n, 0, 0]);
  }
});
