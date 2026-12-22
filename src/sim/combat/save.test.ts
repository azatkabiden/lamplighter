import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Sim } from '../../core/api.ts';
import { status } from '../../core/make.ts';
import { chance, int, makeRng, pick, range } from '../../core/rng.ts';
import type { StatusId } from '../../core/types.ts';
import { emptyInput, quiet } from '../examples/fight.ts';
import { fingerprint, loadSim } from '../sim.ts';
import type { SimOptions } from '../sim.ts';
import { dummy, mine, plain, theirs } from './probe.test.ts';

const extra: SimOptions = { extra: [{
  bosses: { dummy: { phases: [], think() {} } },
  perks: {
    buff: { mods: (_s, _me, _p, m) => { m.damage += 0.3; m.critChance += 0.2; m.statusTime += 0.2; } },
    echo: { dealt(s, me, _p, h, a) { if (!h.secondary) s.combat.hit(a, plain({ base: 3, secondary: true }), { source: me.id, team: me.team, x: me.x, z: me.z }); s.combat.heal(me, 5, 'hit'); } },
  },
}] };
const IDS: StatusId[] = ['fire', 'cold', 'frozen', 'poison', 'stun', 'slow', 'light', 'smolder'];

/** Случайная драка: всё, что умеет бой. Решает только мир, поэтому обе копии делают одно и то же. */
function brawl(s: Sim): void {
  const r = makeRng(s.w.tick, 'brawl'), me = s.hero.actor(), foes = s.w.actors.filter((a) => a !== me && !a.dead);
  if (me.hp < 40) s.combat.heal(me, 60, 'potion');
  while (foes.length < 12) foes.push(dummy(s, range(r, -8, 8), range(r, -8, 8), { hp: 400, maxHp: 400, power: int(r, 1, 40), rank: pick(r, ['plain', 'plain', 'elite', 'guard'] as const) }));
  const a = pick(r, foes), b = plain({ base: range(r, 2, 40), scale: pick(r, ['raw', 'foe', 'melee', 'percent'] as const), critBonus: 0, push: range(r, -1, 2), kind: pick(r, ['melee', 'ranged', 'flash', 'zone'] as const), statuses: [status({ id: pick(r, IDS), chance: 0.7, stacks: int(r, 1, 3) })] });
  if (b.scale === 'percent') b.base = 0.1;
  if (chance(r, 0.4)) s.combat.hit(a, b, mine(s, { swing: 1e6 + Math.floor(s.w.tick / 20), mul: range(r, 0.3, 1) }));
  if (chance(r, 0.2)) s.combat.hit(me, { ...b, base: b.scale === 'percent' ? 0.05 : 3 }, theirs({ source: a.id }));
  if (chance(r, 0.05)) s.combat.shield(a, 30, 1);
  if (chance(r, 0.05)) s.combat.heal(me, me.maxHp * 0.06, 'spark');
  if (chance(r, 0.03) && a.perks.length === 0) s.addPerk(a, 'buff');
  if (chance(r, 0.06)) {
    const own = chance(r, 0.5) ? a : me, ring = chance(r, 0.5);
    s.addZone({ def: 'try', owner: own.id, team: own.team, x: own.x, z: own.z, shape: ring ? { kind: 'ring', r: 1, r0: 0.5, gaps: [0, 1] } : { r: 3 }, grow: ring ? 5 : 0, hits: ring ? [] : null, every: ring ? 0 : 0.35, hitAt: ring ? 0 : s.w.time + 0.3, tempo: range(r, 0.5, 1), blow: { ...b, scale: 'foe', base: 3, kind: 'zone' }, until: s.w.time + 2 });
  }
}

test('сохранение посреди любых состояний: загруженный бой идёт точно так же', () => {
  const a = quiet(extra), seen = new Set<string>();
  for (const id of ['buff', 'echo']) a.addPerk(a.hero.actor(), id);
  let b = loadSim(a.save(), extra), ghosts = 0;
  for (let n = 1; n <= 6000; n++) {
    for (const s of [a, b]) { brawl(s); s.step(emptyInput()); }
    for (const it of a.w.actors) for (const st of it.statuses) seen.add(st.id);
    ghosts += a.w.mod.combat.ghosts.length;
    if (n % 23 !== 0) continue;
    assert.equal(fingerprint(b), fingerprint(a), `шаг ${n}`);
    b = loadSim(b.save(), extra);
    assert.equal(b.save(), a.save(), `шаг ${n}: загрузка сама ничего не меняет`);
  }
  assert.deepEqual([...seen].sort(), [...IDS, 'chill-immune'].sort());
  assert.ok(ghosts > 0 && a.w.run.kills > 50);
});
