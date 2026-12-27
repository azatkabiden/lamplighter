// Each hint alone: without a cue it is absent, the cue holds wait seconds, it appears, the deed puts it out for good, time does not.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cases, DT, item, stage, story, tick, until, view } from './cases.test.ts';
import type { Stage } from './cases.test.ts';
import { emptyInput } from '../../sim/examples/fight.ts';
import { HINTS, PATIENCE, PAUSE } from './hints.ts';

test('every hint has its own check', () => { assert.deepEqual(Object.keys(cases).sort(), HINTS.map((h) => h.id).sort()); });
for (const h of HINTS) test(`${h.id}: in time, to the point, once`, () => {
  const c = cases[h.id], rest = HINTS.map((o) => o.id).filter((o) => o !== h.id), x = stage(h.id, c, [...rest]), part = (): string[] => x.p.parts.story!.done;
  if (c.almost) { c.almost(x); assert.equal(until(x, h.id, 3), -1, 'too early'); }
  c.cause(x);
  const at = until(x, h.id, 6);
  assert.ok(at >= h.wait - 0.15 && at < h.wait + 0.6, `after ${at.toFixed(2)} s instead of ${h.wait}`);
  if (c.other) { c.other(x); tick(x); tick(x); assert.ok(!part().includes(h.id), 'the wrong deed counted'); }
  assert.ok(!part().includes(h.id));
  c.deed(x);
  tick(x);
  for (let i = 0; i < 8; i++) tick(x);
  assert.ok(part().includes(h.id), 'deed not counted');
  assert.ok(!story.now.hint || story.now.hint.done, 'done, but the hint keeps asking');
  // The cue is the same again: no longer shown.
  until(x, '-', 1.2);
  c.cause(x);
  assert.equal(until(x, h.id, 8), -1, 'came back after the deed');
});
test('already knows how: did it before the hint, and there is none', () => {
  for (const h of HINTS) {
    const c = cases[h.id];
    if (h.id === 'use' || h.id === 'hold') continue;
    const x = stage(h.id, c, HINTS.map((o) => o.id).filter((o) => o !== h.id));
    if (h.id === 'walk') { x.me.vx = 0; }
    c.deed(x);
    c.cause(x);
    assert.equal(until(x, h.id, h.wait + 4), -1, h.id);
  }
});
test('did not do it: fades by itself, reminds less often and gives up, but does not count it as done', () => {
  const x = stage('melee', cases.melee, HINTS.map((o) => o.id).filter((o) => o !== 'melee')), shows: number[] = [];
  x.foe(2.5, 0);
  let was = false;
  for (let t = 0; t < 260; t += DT) { x.me.hp = x.me.maxHp; tick(x); const is = !!story.now.hint; if (is && !was) shows.push(t); was = is; }
  assert.equal(shows.length, PATIENCE.perPlace);
  assert.ok(shows[1] - shows[0] >= PATIENCE.show + PATIENCE.again[0] - 0.2 && shows[2] - shows[1] > shows[1] - shows[0], shows.join());
  assert.deepEqual(x.p.parts.story!.done.includes('melee'), false);
});

// ───────────── No cue, no hint

/** All ready for the hint, but one condition is not met. */
const fight = (x: Stage): void => { x.s.hero.inCombat = () => true; };
const foes = (x: Stage): Stage['s']['w']['actors'] => x.s.w.actors.filter((a) => a.team === 'foe');
const unseen: Record<string, (x: Stage) => void> = {
  'foe hidden': (x) => void x.keep.push(() => { for (const a of foes(x)) a.hidden = true; }),
  'foe underground': (x) => void x.keep.push(() => { for (const a of foes(x)) a.layer = 'under'; }),
  'foe dead': (x) => void x.keep.push(() => { for (const a of foes(x)) a.dead = true; }),
};
const away = (d: number) => (x: Stage): void => void x.keep.push(() => { for (const a of foes(x)) { a.x = a.px = a.ai.homeX = x.me.x + d; a.z = a.pz = a.ai.homeZ = x.me.z; } });
const cooling = (key: string) => (x: Stage): void => { x.s.w.cooldowns[key] = { from: 0, ready: 1e9 }; };
const forget = (id: string) => (x: Stage): void => { const { done } = x.p.parts.story!; done.splice(done.indexOf(id), 1); x.s.w.props.length = 0; };
const chests = (f: (p: Stage['s']['w']['props'][number]) => void) => (x: Stage): void => void x.keep.push(() => x.s.w.props.forEach(f));
const no: Record<string, Record<string, (x: Stage) => void>> = {
  potion: { 'more than half health': (x) => void x.keep.push(() => { x.me.hp = x.me.maxHp * 0.51; }), 'potion not ready yet': cooling('potion') },
  shelter: {
    'avalanche already came down': (x) => { x.s.w.props.find((p) => p.def === 'pass.avalanche')!.data.done = 1; }, 'no avalanche here': (x) => { x.s.w.props.length = 0; },
    'already behind shelter': (x) => void x.keep.push(() => { x.s.map.spots.find((p) => p.tags.includes('pass.refuge'))!.x = x.me.x - 1; }), 'shelter far away': (x) => void x.keep.push(() => { x.s.map.spots.find((p) => p.tags.includes('pass.refuge'))!.x = x.me.x + 17; }),
  },
  dodge: {
    ...unseen, 'no rolls left': (x) => void x.keep.push(() => { x.s.w.hero.dodge.charges = 0; }), 'not taught to strike yet': forget('melee'),
    'windup long past': (x) => { const hide = (): void => { for (const a of foes(x)) a.hidden = x.s.w.time < 2.5; }; x.keep.push(hide); },
  },
  flash: { ...unseen, 'charge not full': (x) => void x.keep.push(() => { x.s.w.hero.flash = 99; }), 'foes far away': away(6) },
  melee: { ...unseen, 'foe far away': away(5.5) },
  ranged: { ...unseen, 'no ammo': (x) => void x.keep.push(() => { x.s.w.hero.ammo = 0; }), 'foe nearby': away(4), 'foe too far': away(13.9), 'nothing to shoot with': (x) => { x.p.worn.ranged = ''; }, 'not taught to strike yet': forget('melee') },
  artifact: { ...unseen, 'artifact not ready': cooling('artifact:top'), 'slot empty': (x) => { x.p.artifactSlots = ['', '', '']; } },
  walk: { 'in combat': fight },
  hold: { 'object is opened by pressing': (x) => { x.s.w.props.length = 0; x.s.level.prop('chest', x.me.x + 1.1, x.me.z); }, 'object not at hand': chests((p) => { p.x += 3; }), 'already holding': (x) => void x.keep.push(() => { const h = x.s.w.hero; h.useLeft = h.useTime / 2; }) },
  use: {
    'in combat': fight, 'not taught to walk yet': forget('walk'), 'already open': chests((p) => { p.state = 'open'; p.uses = 1; }), 'broken': chests((p) => { p.dead = true; }),
    'object far away': (x) => void x.keep.push(() => x.s.w.props.forEach((p) => { p.x = x.me.x + 8; })), 'nothing to press': chests((p) => { p.def = 'logs'; }), 'room not seen': (x) => { x.s.w.mod.level.seen = [0]; chests((p) => { p.data.room = 5; })(x); }, 'point-blank: the combat screen draws the key': (x) => { const [p] = x.s.w.props; x.me.x = x.me.px = p.x - 1.1; },
  },
  wear: { 'in combat': fight, 'item is old': (x) => { for (const it of x.p.bag) it.fresh = false; }, 'item is weaker': (x) => { for (const it of x.p.bag) it.power = 1; }, 'already worn': (x) => { x.p.worn.melee = x.p.bag.at(-1)!.uid; } },
  slot: { 'in combat': fight, 'no artifact': (x) => { x.p.artifacts = []; }, 'slot taken': (x) => { x.p.artifactSlots[1] = 'top'; } },
  charm: { 'in combat': fight, 'no points': (x) => { x.p.level = 1; }, 'no charms on items': (x) => { for (const k of ['melee', 'ranged', 'armor'] as const) x.s.hero.weapon(k)!.charms = []; } },
  map: { 'in combat': fight, 'beacon already lit': (x) => { x.s.w.run.done = true; }, 'too early in the run': (x) => { x.s.w.tick = 60 * 60; }, 'map almost empty': (x) => { x.s.w.mod.level.seen = [0, 1, 2]; } },
  forge: { 'deed not open yet': (x) => { x.p.unlocked = ['person:zahar']; }, 'Zahar not in the clearing': (x) => { const { spots } = x.s.map; for (let i = spots.length - 1; i >= 0; i--) if (spots[i].tags.includes('zahar')) spots.splice(i, 1); } },
  road: { 'no board in the clearing': (x) => { x.s.w.props = x.s.w.props.filter((p) => p.def !== 'camp.board'); }, 'forge not shown yet': (x) => { x.s.campaign.unlocked = () => false; const { done } = x.p.parts.story!; done.splice(done.indexOf('forge'), 1); } },
};
test('every hint has its refusals', () => assert.deepEqual(Object.keys(no).sort(), HINTS.map((h) => h.id).sort()));
for (const h of HINTS) for (const [why, spoil] of Object.entries(no[h.id])) test(`${h.id}: ${why}, and there is no hint`, () => {
  const c = cases[h.id], x = stage(h.id, c, HINTS.map((o) => o.id).filter((o) => o !== h.id));
  c.cause(x);
  spoil(x);
  assert.equal(until(x, h.id, h.wait + 1.5), -1);
});
test('a windup far away: roll is irrelevant, though someone is near', () => {
  for (const far of [8, 3]) {
    const x = stage('dodge', cases.dodge, HINTS.map((o) => o.id).filter((o) => o !== 'dodge'));
    x.foe(2.5, 0);
    x.emit({ type: 'windup', actor: 0, def: 'rustle', id: 'rustle.bite', time: 1, x: x.me.x + far, z: x.me.z } as never);
    assert.equal(until(x, 'dodge', 2) >= 0, far === 3);
  }
});
test('a run has no camp hints, the camp no trail hints', () => {
  for (const id of ['forge', 'road', 'walk', 'use', 'wear', 'map']) {
    const h = HINTS.find((o) => o.id === id)!, c = { ...cases[id], camp: !cases[id].camp }, x = stage(id, c, HINTS.map((o) => o.id).filter((o) => o !== id));
    c.cause(x);
    x.p.unlocked.push('service:upgrade');
    if (id === 'wear') x.p.bag.push(item(x, 9));
    assert.equal(until(x, id, h.wait + 1.5), -1, id);
  }
});
test('none blocks the next: shown, gave up or a minute passed', () => {
  for (const [id, before] of [['road', 'forge'], ['dodge', 'melee'], ['ranged', 'melee'], ['use', 'walk']]) {
    const c = cases[id], h = HINTS.find((o) => o.id === id)!, all = HINTS.map((o) => o.id).filter((o) => o !== id && o !== before);
    const ready = (shown: number): Stage => { const x = stage(id, c, all); x.p.parts.story!.shown = { [before]: shown }; if (before === 'forge') x.s.campaign.unlocked = () => false; return x; };
    // Shown but not done: its show limit ran out.
    const x = ready(PATIENCE.total);
    c.cause(x);
    assert.ok(until(x, id, h.wait + 1.5) >= 0, `${id} waits for ${before}, but it gave up`);
    // The former one had no cue at all.
    const y = ready(0);
    for (let t = 0; t < 61; t += DT) tick(y);
    c.cause(y);
    y.keep.push(() => { const i = y.p.parts.story!.shown; if (story.now.hint?.id === before) i[before] = PATIENCE.total; });
    assert.ok(until(y, id, 14) >= 0, `${id} waits for ${before} forever`);
  }
});
test('pause: next new one no sooner than seven seconds, potion and find do not wait', () => {
  const only = (...but: string[]): string[] => HINTS.map((o) => o.id).filter((o) => !but.includes(o)), hurt = (x: Stage): void => void x.keep.push(() => { x.me.hp = x.me.maxHp * 0.4; });
  const fight = (...but: string[]): Stage => { const x = stage('melee', cases.melee, only('melee', ...but)); x.foe(2.5, 0); assert.ok(until(x, 'melee', 2) >= 0); return x; };
  const x = fight('flash');
  cases.melee.deed(x);
  x.s.w.hero.flash = 100;
  const gap = until(x, 'flash', PAUSE + 2);
  assert.ok(gap > PAUSE - 0.3 && gap < PAUSE + 0.5, `after ${gap.toFixed(1)} s`);
  const y = fight('potion');
  hurt(y);
  assert.ok(until(y, 'potion', 2.5) >= 0, 'potion waits');
  const z = fight('wear');
  for (const a of z.s.w.actors) if (a.team === 'foe') a.dead = true;
  cases.wear.cause(z);
  assert.ok(until(z, 'wear', 2.5) >= 0, 'first find waits');
});
test('campfire at the entrance: right after the first steps, before any fight', () => {
  const x = stage('use', cases.use, HINTS.map((o) => o.id).filter((o) => o !== 'walk' && o !== 'use'));
  x.s.level.prop('forest.firepit', x.me.x + 6, x.me.z);
  assert.ok(until(x, 'walk', 3) >= 0);
  cases.walk.deed(x);
  assert.ok(until(x, 'use', 2) >= 0);
  assert.equal(view.seen.hint!.parts.at(-1), 'Light the campfire');
});
test('forge shown, did not upgrade: the road is mentioned on the same visit', () => {
  const x = stage('forge', cases.forge, HINTS.map((o) => o.id).filter((o) => o !== 'forge' && o !== 'road'));
  cases.forge.cause(x);
  assert.ok(until(x, 'forge', 3) >= 0);
  assert.ok(until(x, 'road', PATIENCE.show + 6) >= 0);
});
test('artifact: key and slot of the one that is ready', () => {
  const x = stage('artifact', cases.artifact, HINTS.map((o) => o.id).filter((o) => o !== 'artifact'));
  x.p.artifacts = ['top', 'bell'];
  x.p.artifactSlots = ['top', 'bell', ''];
  cooling('artifact:top')(x);
  x.foe(4, 0);
  assert.ok(until(x, 'artifact', 3) >= 0);
  const [key] = view.seen.hint!.parts;
  assert.equal(typeof key === 'string' ? key : typeof key.key === 'string' ? key.key : key.key(), 'art2');
  assert.deepEqual(view.seen.spot, { on: 'slot', slot: 'art2' });
});

test('new mechanic: each has its own hint, though E is long familiar', () => {
  const known = HINTS.map((o) => o.id), x = stage('use', cases.use, [...known]);
  for (const [n, def] of ['watchfire', 'swamp.bell', 'mines.switch'].entries()) {
    x.s.w.props.length = 0;
    x.s.level.prop(def, x.me.x + 5, x.me.z);
    assert.ok(until(x, `to.${def}`, PAUSE + 1) >= 0, def);
    assert.equal(x.p.parts.story!.done.filter((id) => id.startsWith('to.')).length, n, 'earlier ones learned, this one not yet');
    const [p] = x.s.w.props, input = { ...emptyInput(), held: { ...emptyInput().held, use: true } };
    x.me.x = x.me.px = p.x - 1.1; tick(x);
    tick(x, { ...input, pressed: ['use'] });
    for (let t = 0; t < 1.2; t += DT) tick(x, input);
    assert.ok(x.p.parts.story!.done.includes(`to.${def}`), `${def} learned`);
    until(x, '-', 1.5);
  }
  // A second same one: the key is already known.
  x.s.level.prop('swamp.bell', x.me.x + 5, x.me.z);
  assert.equal(until(x, 'to.swamp.bell', 4), -1);
});
