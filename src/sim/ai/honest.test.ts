import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { HitFrom, Sim } from '../../core/api.ts';
import { inside } from '../../core/make.ts';
import { cos, sin } from '../../core/math.ts';
import type { Actor, Shape, Zone } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { reach } from '../combat/zones.ts';
import { hurt, run } from '../elite/probe.test.ts';
import { quiet } from '../examples/fight.ts';

/** How far a hit may go past what is drawn, m. And the grid step this is checked with. */
const SPARE = 0.2, STEP = 0.15;

/** Clean arena without stones. */
function arena(seed: number): Sim {
  const s = quiet({}, { seed });
  s.map.walls.length = 0; s.w.navVersion++;
  return s;
}

/** Warnings already shown: something rolling must stay in its strip even after it went out. */
type Told = Map<number, Zone>;
const copy = (z: Zone): Zone => ({ ...z, shape: { ...z.shape } });
const rolls = (z: Zone | null): boolean => !!z && (z.vx !== 0 || z.vz !== 0);

/** First point where this shape's hit would reach the hero more than SPARE past what was drawn at that moment. */
function leak(s: Sim, told: Told, f: Shape, x: number, z: number, face: number, from: HitFrom): string {
  const via = s.w.zones.find((o) => o.id === from.via) ?? null, r = s.hero.actor().r, far = reach(f) + r;
  const drawn = rolls(via) ? [...told.values()] : s.w.zones.filter((o) => !o.dead && !o.data.decoy && o.owner === from.source && !rolls(o) && (o === via || o.hitAt > 0 || o.data.run === 1 || o.blow));
  for (let px = x - far; px <= x + far; px += STEP) for (let pz = z - far; pz <= z + far; pz += STEP) {
    if (inside(f, x, z, face, px, pz, r) && !drawn.some((o) => inside(o.shape, o.x, o.z, o.face, px, pz, r + SPARE))) return `hero ${(px - x).toFixed(1)}, ${(pz - z).toFixed(1)} from the hit, zones ${drawn.length}`;
  }
  return '';
}

interface Case { def: string; id: string }
/** Putting out lamps, summoning and dropping under the floor are fine without a target: these do not hit and do not start by themselves. */
function cases(): Case[] {
  const own = Object.keys(quiet().reg.attacks), list = (all: Record<string, { id: string; attacks: string[] }>): Case[] => Object.values(all).flatMap((f) => f.attacks.map((id) => ({ def: f.id, id })));
  return [...list(data.foes), ...list(data.guards), ...Object.keys(data.bosses).flatMap((def) => own.filter((id) => id.startsWith(`${def}.`)).map((id) => ({ def, id })))].filter((c) => own.includes(c.id));
}

/** Foe one on one with a hero dist meters away at angle way. Boss in the last phase. */
function duel(def: string, dist: number, way: number, seed: number): { s: Sim; me: Actor; hero: Actor } {
  const s = arena(seed), hero = s.hero.actor(), big = !!data.guards[def] || !!data.bosses[def];
  const me = big ? s.boss.start(def, 0, 0) : s.ai.spawn(def, 0, 0);
  const still = (): void => { hero.hp = hero.maxHp; me.restUntil = s.w.time + 1; if (me.action && !me.drive) s.ai.interrupt(me); };
  if (big) run(s, 3.1, {}, still); else me.ai.state = 'chase';
  if (data.bosses[def]) for (let i = 0; i < 2; i++) { hurt(s, me, 1e7); run(s, 3.4, {}, still); }
  for (const a of s.w.actors) if (a !== me && a !== hero) a.dead = true;
  for (const l of [s.w.zones, s.w.shots, s.w.timers]) for (const o of l) o.dead = true;
  me.perks = me.perks.filter((p) => !p.id.startsWith('elite.'));
  me.action = null; me.data.comboAt = 0; me.layer = 'ground'; me.wardUntil = 0;
  s.place(me, 0, 0); s.place(hero, cos(way) * dist, sin(way) * dist);
  run(s, 1 / 60, {}, still);
  return { s, me, hero };
}

/** Watch every hit of me. Returns the list of dishonest ones and the number checked. */
function watch(s: Sim, me: Actor): { bad: string[]; seen: number; tick(): void } {
  const told: Told = new Map(), hit = s.combat.strike, out = { bad: [] as string[], seen: 0, tick(): void { for (const z of s.w.zones) if (z.owner === me.id && !z.dead && z.hitAt > 0) told.set(z.id, copy(z)); } };
  s.combat.strike = (f, x, z, face, blow, from) => {
    // A projectile is visible itself, and has its own zone only where it falls.
    if (from.source === me.id && !s.w.shots.some((o) => o.id === from.via)) {
      out.seen++;
      const why = leak(s, told, f, x, z, face, from);
      if (why) out.bad.push(`${blow.tag}: ${why}`);
    }
    return hit(f, x, z, face, blow, from);
  };
  return out;
}

test('every attack of every foe, guard and boss hits where drawn and when visible', () => {
  let seen = 0;
  for (const { def, id } of cases()) for (const [n, dist] of [1.8, 3, 6, 8.5].entries()) {
    const { s, me, hero } = duel(def, dist, 0.2 + n * 0.8, 11 + n), eye = watch(s, me);
    me.restUntil = 0;
    assert.ok(s.ai.attack(me, id), `${def}: ${id} did not start`);
    eye.tick();
    // Hero leaves in an arc: the dash goes past, a swing keeps turning.
    run(s, 4, { moveX: -sin(n), moveZ: cos(n) }, () => { hero.hp = hero.maxHp; eye.tick(); });
    assert.deepEqual(eye.bad.slice(0, 2), [], `${def}: ${id}, hero at ${dist} m`);
    seen += eye.seen;
  }
  assert.ok(seen > 3000, `strikes checked: ${seen}`);
});

/** Body dashes: who and with what. */
const RUNS = [['antlerback', 'antlerback.charge'], ['bruin', 'antlerback.charge'], ['conductor', 'conductor.run'], ['stump', 'stump.roll'], ['drill', 'drill.rush'], ['owl', 'owl.dive'], ['owl', 'owl.cross'], ['snuffer', 'snuffer.dive']] as const;

test('dash: safe past the end of the strip and beside it, reaches on the strip, visible until the dash ends', () => {
  for (const [def, id] of RUNS) for (const where of ['end', 'side', 'in'] as const) {
    const { s, me, hero } = duel(def, 6, 0.4, 5);
    me.restUntil = 0;
    assert.ok(s.ai.attack(me, id));
    const swing = me.action!.swing, lane = s.w.zones.find((z) => z.swing === swing && z.shape.kind === 'line' && !z.data.decoy)!, key = lane.id;
    const lying = (): boolean => s.zone(key)?.dead === false;
    let hits = 0, dark = 0, away = 0;
    const put = (): void => {
      const c = cos(lane.face), n = sin(lane.face), off = hero.r + SPARE, along = where === 'end' ? lane.shape.len + off : lane.shape.len * 0.3, side = where === 'side' ? lane.shape.w / 2 + off : 0;
      s.place(hero, lane.x + c * along - n * side, lane.z + n * along + c * side);
      hero.safeUntil = 0;
    };
    run(s, 2.2, {}, () => {
      hero.hp = hero.maxHp;
      if (me.action?.swing !== swing) return;
      hits += s.events.filter((e) => e.type === 'hit' && e.target === hero.id && e.tag === id).length;
      const { drive } = me;
      if (me.action.phase !== 'tail') put();
      else if (drive && drive.t < drive.time) {
        if (!lying()) dark++;
        away = Math.max(away, Math.abs((me.z - lane.z) * cos(lane.face) - (me.x - lane.x) * sin(lane.face)));
      }
    });
    assert.deepEqual([hits, dark], [where === 'in' ? 1 : 0, 0], `${def}: ${id}, ${where}`);
    assert.ok(away < SPARE, `${def}: ${id} left the strip by ${away.toFixed(2)}`);
    assert.ok(!lying(), `${def}: ${id}, strip left lying`);
  }
});

test('a stone knocked it off line: body returns to the strip and does not hit beside it', () => {
  const { s, me, hero } = duel('bruin', 8, 0, 3);
  // A stone edge grazes the side: the dash goes at a glance.
  s.map.walls.push({ x: 3, z: -1.7, x2: 3.6, z2: -1.55, r: 0.6, low: false }); s.w.navVersion++;
  const eye = watch(s, me);
  me.restUntil = 0;
  assert.ok(s.ai.attack(me, 'antlerback.charge', { x: 8, z: 0 }));
  let most = 0, last = 0;
  run(s, 2, {}, () => { hero.hp = hero.maxHp; if (me.drive) { most = Math.max(most, Math.abs(me.z)); last = Math.abs(me.z); } });
  assert.ok(most > 0.1, `not touched: ${most}`);
  assert.ok(last < 0.1, `did not return: ${last}`);
  assert.deepEqual(eye.bad, []);
});

test('Bellringer: bell circle visible the whole windup', () => {
  const { s, me } = duel('bellringer', 4, 0, 1);
  me.restUntil = 0;
  assert.ok(s.ai.attack(me, 'bellringer.bell'));
  run(s, me.action!.windup - 0.05, {}, () => { const z = s.zone(me.action?.zone ?? 0); assert.ok(z && z.hitAt > 0 && z.shape.r === data.attacks['bellringer.bell'].numbers.radius); });
});

test('echo: the repeat hits by its own zone, whether the foe is free or busy with another strike', () => {
  let echoes = 0;
  for (const { def, id } of cases()) for (const busy of [false, true]) {
    const { s, me, hero } = duel(def, 4, 0.8, 7), eye = watch(s, me);
    me.restUntil = 0;
    assert.ok(s.ai.attack(me, id), `${def}: ${id} did not start`);
    const { swing } = me.action!;
    let asked = false;
    eye.tick();
    run(s, 5, { moveX: -0.7, moveZ: 0.7 }, () => {
      hero.hp = hero.maxHp;
      eye.tick();
      if (!asked && me.action?.swing === swing && me.action.phase === 'tail') { asked = true; s.ai.repeat(me, me.action, 0.8); }
      if (!asked) return;
      if (s.w.mod.ai.echoes.some((e) => e.go)) echoes++;
      // A busy one starts the next strike itself, a free one waits for the echo.
      if (!busy) me.restUntil = s.w.time + 1; else if (!me.action && !me.drive) { me.restUntil = 0; s.ai.attack(me, id); }
    });
    assert.deepEqual(eye.bad.slice(0, 2), [], `${def}: ${id}, ${busy ? 'busy' : 'free'}`);
  }
  assert.ok(echoes > 500, `busy echo ticks: ${echoes}`);
});

test('elites: big body strikes and fire trail stay within the drawing', () => {
  let burns = 0;
  for (const f of Object.values(data.foes)) for (const trait of ['fire-trail', 'teleport']) {
    const s = arena(21), hero = s.hero.actor(), me = s.ai.spawn(f.id, 5, 0, { elite: [`elite.${trait}`] }), eye = watch(s, me);
    me.ai.state = 'chase';
    // The hero walks in circles: they follow leaving a trail, and the hero steps into it.
    for (let n = 0; n < 12 * 60; n++) {
      run(s, 1 / 60, { moveX: cos(n / 50), moveZ: sin(n / 50) }, () => { hero.hp = hero.maxHp; eye.tick(); });
      burns += s.events.filter((e) => e.type === 'hit' && e.tag === 'elite.fire-trail').length;
    }
    assert.deepEqual(eye.bad.slice(0, 2), [], `${f.id}, ${trait}`);
  }
  assert.ok(burns > 5, `burns: ${burns}`);
});

test('teleport: the spot is visible the whole time, appears only in it and does not strike at once', () => {
  const s = arena(22), hero = s.hero.actor(), me = s.ai.spawn('shieldbearer', 8, 0, { elite: ['elite.teleport'] }), { windup } = data.elites.teleport.numbers;
  me.ai.state = 'chase';
  let mark: Zone | null = null, from = 0, jumps = 0;
  run(s, 40, {}, () => {
    hero.hp = hero.maxHp;
    const z = s.w.zones.find((o) => o.def === 'elite.blink' && o.owner === me.id && !o.dead && o.hitAt > 0);
    if (z && mark?.id !== z.id) { mark = copy(z); from = s.w.time; }
    if (!s.events.some((e) => e.type === 'cue' && e.id === 'elite.blink' && e.value === 1)) return;
    jumps++;
    assert.ok(mark && inside(mark.shape, mark.x, mark.z, 0, me.x, me.z, 0), 'appeared elsewhere than shown');
    assert.ok(s.w.time - from >= windup - 0.05, `shown for ${(s.w.time - from).toFixed(2)} s`);
    assert.equal(me.action, null);
  });
  assert.ok(jumps >= 3, `jumps: ${jumps}`);
});
