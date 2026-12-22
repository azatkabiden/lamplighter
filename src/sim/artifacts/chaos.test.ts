import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Content } from '../../core/api.ts';
import type { Input } from '../../core/commands.ts';
import { cos, sin, TAU } from '../../core/math.ts';
import { chance, int, makeRng, pick, range } from '../../core/rng.ts';
import type { Actor } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { emptyInput, quiet } from '../examples/fight.ts';
import { legends } from '../examples/legends.ts';
import { extra, IDS, kindle, wear } from './probe.test.ts';

const STEPS = 25_000, FOES = ['shoroh', 'shoroh', 'plevun', 'schitnik', 'svechkoduv'];
const BASE: Record<string, number> = Object.fromEntries(IDS.map((id) => [id, data.artifacts[id].cooldown]));
const more: Content[] = [...extra, legends];

/** Случайные тройки, ввод и враги. Каждые 10 с тройка новая, каждую минуту герой в мантии с «Созвездием лиса» или без неё. */
for (const seed of [1, 2, 3, 4]) test(`случайные сочетания трёх артефактов, ${STEPS} шагов, зерно ${seed}`, () => {
  const rng = makeRng(seed, 'chaos'), s = quiet({ extra: more }, { seed }), me = s.hero.actor(), i: Input = emptyInput(), at = new Map<number, { x: number; z: number; n: number }>();
  const used: Record<string, number> = {}, last: Record<string, number> = {};
  const raft = s.level.platform({ def: 'raft', path: [{ x: -6, z: 9 }, { x: 6, z: 9 }], hw: 2.5, hd: 2, speed: 2 });
  let foxed = false;
  wear(s, 'mantle', 'fox-stars', 40);
  const bag = [s.w.profile.bag[2].uid, s.w.profile.bag[3].uid];
  const spawn = (): void => {
    const p = s.nav.nearest(range(rng, -15, 15), range(rng, -11, 11), 0.8), a = s.ai.spawn(pick(rng, FOES), p.x, p.z, { rank: chance(rng, 0.08) ? 'guard' : 'plain' });
    if (a.rank === 'plain' && chance(rng, 0.15)) s.elite.make(a, []);
    if (chance(rng, 0.7)) a.ai.state = 'chase';
  };
  const inWall = (a: Actor): boolean => !s.nav.free(a.x, a.z, a.r * 0.85);
  let jam = 0;
  for (let n = 0; n < STEPS; n++) {
    if (n % 600 === 0) {
      const left = [...IDS];
      s.w.profile.artifactSlots = [0, 1, 2].map(() => left.splice(int(rng, 0, left.length - 1), 1)[0]) as [string, string, string];
    }
    if (n % 3600 === 1800) { s.command({ type: 'equip', uid: bag[int(rng, 0, 1)] }); s.w.hero.combatUntil = 0; }
    if (n % 400 === 0) { raft.at = 1 - raft.at; raft.moving = true; }
    if (n % 30 === 0 && s.ai.alive() < 9) spawn();
    if (n % 97 === 0) kindle(s, me.x + 3, me.z);
    if (n % 20 === 0) { const a = range(rng, 0, TAU); i.moveX = cos(a); i.moveZ = sin(a); i.aimX = me.x + range(rng, -11, 11); i.aimZ = me.z + range(rng, -11, 11); }
    i.held.melee = n % 240 < 120;
    i.pressed = [];
    if (chance(rng, 0.03)) i.pressed.push(pick(rng, ['art1', 'art2', 'art3'] as const));
    if (chance(rng, 0.01)) i.pressed.push('dodge');
    if (me.hp < me.maxHp * 0.3) me.hp = me.maxHp;
    s.step(i);
    for (const e of s.events) if (e.type === 'artifact') {
      const c = s.w.cooldowns[`artifact:${e.id}`], wait = c.ready - c.from;
      foxed ||= wait === 0;
      assert.ok(wait === 0 || (wait >= BASE[e.id] * 0.6 - 1e-9 && wait <= BASE[e.id] + 1e-9), `${e.id}: ${wait}`);
      // Раньше срока только после «Созвездия лиса».
      assert.ok(last[e.id] === undefined || s.w.time >= last[e.id] - 1e-6, `${e.id} применён до готовности`);
      last[e.id] = c.ready;
      used[e.id] = (used[e.id] ?? 0) + 1;
    }
    if (n % 10) continue;
    // Никто не сидит в стене и не ушёл с карты, поставленное не копится.
    jam = inWall(me) && !me.drive ? jam + 1 : 0;
    assert.ok(jam < 6, `герой в стене, шаг ${n}`);
    for (const a of s.w.actors) {
      const was = at.get(a.id);
      if (a.drive || a.layer !== 'ground' || !inWall(a)) at.delete(a.id);
      else if (!was) at.set(a.id, { x: a.x, z: a.z, n });
      else assert.ok(n - was.n < 90, `${a.def} в стене с шага ${was.n}, ${a.x} ${a.z}`);
      assert.ok(a.move.stuck < 14, `${a.def} застрял на ${a.move.stuck} с`);
    }
    const own = (d: string): boolean => d.startsWith('artifact.');
    assert.ok(s.w.zones.filter((z) => own(z.def)).length <= 12 && s.w.props.filter((p) => own(p.def)).length <= 4 && s.w.walls.length <= 1 && s.w.timers.length < 40);
    assert.ok(s.w.mod.artifacts.sand || (s.w.env.foeTempo === 1 && s.w.env.bossTempo === 1));
    if (n % 500 === 0) s.save();
  }
  s.save();
  // Все артефакты в деле, ни один не остался на вечной перезарядке.
  for (const id of IDS) assert.ok(used[id] > 0, `${id} ни разу не применён`);
  assert.ok(foxed, '«Созвездие лиса» сработало');
  for (const id of IDS) assert.ok((s.w.cooldowns[`artifact:${id}`]?.ready ?? 0) - s.w.time <= BASE[id]);
});
