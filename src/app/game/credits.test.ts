import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Sim } from '../../core/api.ts';
import type { Difficulty, Profile } from '../../core/types.ts';
import { homeRun } from '../../sim/campaign/index.ts';
import { starter } from '../../sim/loot/index.ts';
import { createSim, loadSim, newProfile } from '../../sim/sim.ts';
import { owe, owed, paid } from './credits.ts';
import { drafts, fillWorlds } from './worlds.ts';

fillWorlds();
const extra = drafts();
const before = (n: number): Profile => { const p = starter(newProfile()); p.beacons.dusk = n; return p; };
function win(level: string, profile: Profile, difficulty: Difficulty = 'dusk'): Sim {
  let s!: Sim;
  s = createSim({ kind: 'campaign', level, difficulty, power: 1, seed: 1, conditions: [] }, profile, { extra, listeners: [(e) => owe(s, e)] });
  s.campaign.beacon();
  return s;
}
const home = (p: Profile): Sim => createSim(homeRun(p, { difficulty: 'dusk', power: 1 }, 2), p, { extra });

test('титры: долг записан вместе с последним маяком, переживает закрытую игру, в лагере показаны один раз', () => {
  const s = win('5-3', before(14));
  assert.ok(!owed(s), 'на площади города титров нет');
  const later = loadSim(s.save(), { extra, resume: true }), camp = home(later.w.profile);
  assert.ok(owed(camp));
  assert.ok(owed(loadSim(camp.save(), { extra, resume: true })), 'закрыли посреди титров');
  paid(camp);
  const again = loadSim(camp.save(), { extra, resume: true });
  assert.ok(!owed(again));
  assert.ok(!owed(home(win('5-3', again.w.profile, 'night').w.profile)), 'Ночь титры не повторяет');
});

test('титры: ни другой маяк, ни старое сохранение их не должны', () => {
  assert.ok(!owed(home(win('5-2', before(13)).w.profile)));
  assert.ok(!owed(home(win('5-3', before(15)).w.profile)), 'маяк уже горел');
  assert.ok(!owed(home(before(15))));
});
