import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Sim } from '../../core/api.ts';
import type { Input } from '../../core/commands.ts';
import { data } from '../../data/index.ts';
import { emptyInput, quiet } from '../examples/fight.ts';
import { fingerprint, loadSim } from '../sim.ts';
import { dummy, held, options, shot, wear } from './stand.test.ts';

const OPTIONS = options();
/** Стены на месте: карта в сохранении сверяется с построенной заново. */
const field = (family: string): Sim => {
  const s = quiet(OPTIONS);
  wear(s, family);
  for (const [x, z] of [[3, 0], [4.5, 0.8], [5, -1.5], [6.5, 0]]) dummy(s, x, z);
  return s;
};

type Script = Record<number, Partial<Input> | ((s: Sim) => void)>;
/** Сценарий целиком, потом ещё раз из сохранения каждого шага. seen: что в полёте застали сохранения. */
function everyMoment(s: Sim, steps: number, always: Partial<Input>, script: Script = {}): Set<string> {
  const go = (to: Sim, n: number): void => {
    const act = script[n];
    if (typeof act === 'function') act(to);
    to.step({ ...emptyInput(), aimX: 5, ...always, ...(typeof act === 'object' ? act : {}) });
  };
  const saves: string[] = [], seen = new Set<string>();
  for (let n = 0; n < steps; n++) {
    saves.push(s.save());
    for (const o of s.w.shots) if (!o.dead) for (const [k, on] of Object.entries({ [o.team]: true, back: o.returning, hover: o.data.hover, arc: o.total > 0, bounced: o.hits.length > 0 && !o.returning })) if (on) seen.add(k);
    const act = s.hero.actor().action;
    if (act && data.ranged[act.id]) seen.add(act.phase);
    if (s.w.mod.ranged.burst > 0) seen.add('burst');
    go(s, n);
  }
  const end = fingerprint(s);
  saves.forEach((text, from) => {
    const b = loadSim(text, OPTIONS);
    assert.equal(b.save(), text, `загрузка на шаге ${from}`);
    for (let n = from; n < steps; n++) go(b, n);
    assert.equal(fingerprint(b), end, `сохранение на шаге ${from}`);
  });
  return seen;
}
const has = (seen: Set<string>, ...names: string[]): void => { for (const n of names) assert.ok(seen.has(n), `сохранения не застали ${n}: ${[...seen]}`); };
const HOLD = { held: held('ranged') };

test('сохранение в любой миг выстрела каждого семейства', () => {
  has(everyMoment(field('bow'), 110, HOLD), 'windup', 'hero');
  has(everyMoment(field('crossbow'), 100, { ...HOLD, moveZ: 1 }), 'burst', 'hero');
  has(everyMoment(field('sling'), 90, HOLD), 'arc');
  has(everyMoment(field('wand'), 90, HOLD), 'hold');
  has(everyMoment(field('disc'), 130, HOLD), 'back', 'bounced');
});

test('сохранение: выстрел ждёт конца удара, запас кончается и растёт', () => {
  const s = field('crossbow');
  s.w.hero.ammo = 1;
  everyMoment(s, 420, { held: held('melee') }, { 10: { held: held('melee', 'ranged'), pressed: ['ranged'] }, 60: { pressed: ['ranged'] } });
});

test('сохранение: снаряды врагов, отскоки, висящий диск и отражение', () => {
  const s = field('bow');
  has(everyMoment(s, 120, {}, {
    2: (to) => { shot(to, { def: 'try', team: 'foe', x: 8, z: 0, face: 3.1, speed: 9 }); shot(to, { team: 'foe', x: 6, z: 4, total: 0.8, tx: 0, tz: 0, data: { area: 1.5 } }); },
    5: (to) => { shot(to, { owner: to.hero.actor().id, face: 0.1, speed: 14, bounce: 3, maxDist: 20, data: { share: 0.5, radius: 4 } }); },
    8: (to) => { shot(to, { owner: to.hero.actor().id, face: 1, speed: 16, maxDist: 4, data: { back: 1, full: 2, wait: 0.5 } }); },
    12: (to) => { const o = to.w.shots.find((v) => v.team === 'foe' && !v.total); if (o) to.ranged.reflect(o, to.hero.actor()); },
  }), 'foe', 'hero', 'arc', 'hover', 'back', 'bounced');
});
