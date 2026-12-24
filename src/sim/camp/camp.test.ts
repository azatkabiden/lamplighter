import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { GameEvent } from '../../core/events.ts';
import { data } from '../../data/index.ts';
import { emptyInput } from '../examples/fight.ts';
import { starter } from '../loot/index.ts';
import { createSim, loadSim, newProfile } from '../sim.ts';
import { CATS } from './index.ts';

function camp(beacons: number) {
  const p = starter(newProfile()), seen: GameEvent[] = [];
  p.beacons.dusk = beacons;
  const s = createSim({ kind: 'camp', level: 'camp', difficulty: 'dusk', power: 1, seed: 7, conditions: [] }, p, { listeners: [(e) => seen.push(e)] });
  s.step(emptyInput());
  /** Подойти к предмету и нажать E. */
  const use = (def: string): GameEvent | undefined => {
    const q = s.w.props.find((it) => it.def === def);
    if (!q) return undefined;
    // к предмету подходят с той стороны, где есть место и подальше соседи
    const far = (x: number, z: number): number => Math.min(...s.w.props.filter((o) => o !== q && s.reg.props[o.def]?.use).map((o) => Math.hypot(o.x - x, o.z - z) - o.r));
    const at = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => ({ x: q.x + Math.cos(k * 0.785) * (q.r + 0.7), z: q.z + Math.sin(k * 0.785) * (q.r + 0.7) }))
      .filter((a) => { const n = s.nav.nearest(a.x, a.z, 0.4); return Math.hypot(n.x - a.x, n.z - a.z) < 0.05; }).sort((a, b) => far(b.x, b.z) - far(a.x, a.z))[0];
    assert.ok(at, `${def}: не подойти`);
    s.place(s.hero.actor(), at.x, at.z);
    s.step(emptyInput());
    seen.length = 0;
    const i = emptyInput(); i.pressed = ['use']; i.held.use = true;
    s.step(i);
    return seen.find((e) => e.type === 'cue' || e.type === 'say');
  };
  return { s, use };
}

test('всё в лагере открывается по E после своего открытия', () => {
  const { use } = camp(15);
  for (const id of ['camp.chest', 'camp.board', 'camp.trials', 'camp.abyss', 'camp.book', 'camp.decor']) { const e = use(id); assert.equal(e?.type === 'cue' && e.id, id); }
  for (const who of ['zahar', 'galka', 'myata', 'iskra', 'tihon']) { const e = use(`camp.talk.${who}`); assert.deepEqual(e?.type === 'say' && [e.who, e.id], [who, 'talk']); }
});

test('до открытия предмета нет или он молчит, жителя до спасения нет', () => {
  const { s, use } = camp(1);
  assert.equal(use('camp.trials'), undefined);
  assert.ok(s.w.props.some((p) => p.def === 'camp.talk.zahar'));
  assert.ok(!s.w.props.some((p) => p.def === 'camp.talk.galka'));
});

test('после загрузки разговоры не двоятся', () => {
  const { s } = camp(15), again = loadSim(s.save(), { resume: true });
  again.step(emptyInput());
  assert.equal(again.w.props.filter((p) => p.def.startsWith('camp.talk.')).length, s.w.props.filter((p) => p.def.startsWith('camp.talk.')).length);
});

test('у каждого из двенадцати украшений есть своё место на поляне', () => {
  const { s } = camp(0);
  const placed = s.map.spots.flatMap((p) => p.tags.filter((t) => t.startsWith('decor.')).map((t) => t.slice(6)));
  assert.deepEqual(placed.sort(), Object.keys(data.decor).sort());
  assert.equal(placed.length, 12);
});

test('котов гладят по E, каждый считается один раз, ещё не пришедшего нет', () => {
  const late = camp(15);
  for (const c of [...CATS, CATS[0]]) {
    const e = late.use(`camp.cat.${c}`);
    assert.equal(e?.type === 'cue' && e.id, `camp.cat.${c}`);
  }
  assert.equal(late.s.w.profile.counters.cats, 4);
  assert.equal(camp(3).s.w.props.filter((p) => p.def.startsWith('camp.cat.')).length, 1);
});
