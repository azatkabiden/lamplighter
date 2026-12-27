import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Sim } from '../../core/api.ts';
import { blow, shape } from '../../core/make.ts';
import type { Blow, StatusId } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { arena, arrow, dealt, foe, held, item, mine, near, run, swing, wear } from './probe.test.ts';

const LEVELS = [1, 2, 3];
const table = (id: string, stat: string): number[] => data.charms[id].levels[stat];
/** Same check for three ranks: charm on an item of the right slot, then the number. */
function each(id: string, family: string, check: (s: Sim, level: number) => void): void {
  for (const level of LEVELS) { const s = arena(); wear(s, data.charms[id].slot, family, { [id]: level }); check(s, level); }
}
/** How many times the charm changes one hit. */
function gain(s: Sim, b: Blow, prepare: (s: Sim) => ReturnType<typeof foe>): number {
  const bare = arena();
  return s.combat.hit(prepare(s), b, mine(s)) / bare.combat.hit(prepare(bare), b, mine(bare));
}
/** Share of hits that applied a status, and the first one's strength. */
function rate(s: Sim, b: Blow, id: StatusId): { share: number; power: number } {
  let count = 0, power = 0;
  for (let n = 0; n < 4000; n++) {
    const a = foe(s, 3);
    s.combat.hit(a, b, mine(s));
    const st = a.statuses.find((it) => it.id === id);
    if (st) { count++; power ||= st.power; }
    a.dead = true;
    if (n % 100 === 99) run(s, 1);
  }
  return { share: count / 4000, power };
}

test('each of the 30 charms has behavior, none extra', () => {
  const s = arena(), ids = Object.keys(s.reg.perks).filter((id) => id.startsWith('charm.')).map((id) => id.slice(6));
  assert.equal(ids.length, 30);
  assert.deepEqual(ids.sort(), Object.keys(data.charms).sort());
});

// ───────────── Melee

test('Sharpness and Sweep: melee damage, shot unchanged', () => {
  for (const id of ['sharp', 'sweep']) each(id, 'sword', (s, n) => {
    assert.ok(near(gain(s, swing(), (it) => foe(it, 3)), 1 + table(id, 'damage')[n - 1]), `${id} ${n}`);
    assert.ok(near(gain(s, arrow(), (it) => foe(it, 3)), 1));
  });
});

test('Sweep: hit area larger by exactly the rank share', () => {
  each('sweep', 'sword', (s, n) => {
    const reach = data.melee.sword.hits[0].reach * Math.sqrt(1 + table('sweep', 'area')[n - 1]);
    const inner = foe(s, reach + 0.4 - 0.02), outer = foe(s, 0, 0);
    s.place(outer, reach + 0.4 + 0.02, 0);
    inner.r = outer.r = 0.4;
    outer.layer = inner.layer = 'ground';
    s.place(inner, reach + 0.4 - 0.02, 0);
    // They stand inside each other, jostling would spread them: hit one at a time.
    outer.dead = true;
    const hit = run(s, 30, { pressed: ['melee'], assist: false });
    assert.ok(dealt(hit, inner.id) > 0, `rank ${n}: reached`);
    const s2 = arena();
    wear(s2, 'melee', 'sword', { sweep: n });
    const far = foe(s2, reach + 0.4 + 0.02, 0, { r: 0.4 });
    assert.equal(dealt(run(s2, 30, { pressed: ['melee'], assist: false }), far.id), 0, `rank ${n}: did not reach`);
  });
});

test('Tempo: more strikes in the same time by the rank share', () => {
  const swings = (n: number): number => {
    const s = arena();
    wear(s, 'melee', 'sword', n ? { tempo: n } : {});
    return run(s, 3600, { held: held('melee') }).filter((e) => e.type === 'swing').length;
  };
  const bare = swings(0);
  for (const n of LEVELS) assert.ok(Math.abs(swings(n) / bare - 1 - table('tempo', 'speed')[n - 1]) < 0.02, `rank ${n}: ${swings(n) / bare}`);
});

test('Precision: melee crit chance, shot unchanged', () => {
  const crits = (s: Sim, b: Blow): number => {
    const a = foe(s, 3, 0, { hp: 1e9, maxHp: 1e9 });
    let n = 0;
    for (let i = 0; i < 8000; i++) if (s.combat.hit(a, b, mine(s)) > 101 * 1.04) n++;
    return n / 8000;
  };
  each('precise', 'sword', (s, n) => {
    assert.ok(Math.abs(crits(s, swing({ critBonus: 0 })) - 0.05 - table('precise', 'crit')[n - 1]) < 0.02);
    assert.ok(Math.abs(crits(s, arrow({ critBonus: 0 })) - 0.05) < 0.015);
  });
});

test('Finale: only the last hit of the combo', () => {
  each('finale', 'sword', (s, n) => {
    assert.ok(near(gain(s, swing({ last: true }), (it) => foe(it, 3)), 1 + table('finale', 'damage')[n - 1]));
    assert.ok(near(gain(s, swing(), (it) => foe(it, 3)), 1));
  });
});

test('Coal, Frost, Venom: hit share and status power', () => {
  const hit = 100 * 2 ** (1 / 20);
  for (const [id, status, power] of [['coal', 'fire', (0.9 * hit) / 3], ['frost', 'cold', 0], ['venom', 'poison', 0.08 * hit]] as const) each(id, 'sword', (s, n) => {
    const got = rate(s, swing(), status);
    assert.ok(Math.abs(got.share - table(id, 'chance')[n - 1]) < 0.03, `${id} ${n}: ${got.share}`);
    assert.ok(near(got.power, power, 1e-5), `${id} ${n}: ${got.power} instead of ${power}`);
  });
});

test('Coal: fire power does not depend on Light on the target or a shield, and the censer counts from the full hit', () => {
  const s = arena();
  wear(s, 'melee', 'sword', { coal: 3 });
  const power = (prepare: (a: ReturnType<typeof foe>) => void): number => {
    for (;;) {
      const a = foe(s, 3);
      prepare(a);
      s.combat.hit(a, swing(), mine(s));
      const st = a.statuses.find((it) => it.id === 'fire');
      if (st) return st.power;
    }
  };
  const base = power(() => {});
  assert.ok(near(power((a) => s.combat.status(a, { id: 'light', chance: 1, stacks: 1, time: 0, power: 0, scripted: false }, 0, 0)), base));
  assert.ok(near(power((a) => s.combat.shield(a, 1e5, 9)), base));
  // Armor applies on every tick by itself.
  assert.ok(near(power((a) => { a.mods.taken = 0.5; }), base));
  const smolder = { id: 'smolder' as const, chance: 1, stacks: 1, time: 3, power: 0.4 / 0.6, scripted: false };
  for (;;) {
    const a = foe(s, 3);
    s.combat.hit(a, swing({ statuses: [smolder] }), mine(s, { mul: 0.6 }));
    const st = a.statuses.find((it) => it.id === 'fire');
    if (!st) continue;
    assert.ok(near(st.power, base));
    break;
  }
});

test('Life Spark: heals once per swing that hit a foe, an empty swing and a crowd change nothing', () => {
  each('life-spark', 'hammer', (s, n) => {
    const me = s.hero.actor();
    me.hp = me.maxHp * 0.5;
    const before = me.hp;
    run(s, 50, { pressed: ['melee'] });
    assert.ok(near(me.hp, before), 'in vain');
    for (const z of [-0.5, 0, 0.5]) foe(s, 1.8, z);
    run(s, 50, { pressed: ['melee'] });
    assert.ok(near((me.hp - before) / me.maxHp, table('life-spark', 'heal')[n - 1]), `rank ${n}`);
  });
});

test('Execution below 30% health, Opening Strike above 80%, shared health counts the total', () => {
  for (const [id, yes, no] of [['execute', 0.29, 0.31], ['opener', 0.81, 0.79]] as const) each(id, 'sword', (s, n) => {
    const at = (share: number) => (it: Sim) => foe(it, 3, 0, { hp: 1e6 * share });
    assert.ok(near(gain(s, swing(), at(yes)), 1 + table(id, 'damage')[n - 1]), `${id} ${n}`);
    assert.ok(near(gain(s, swing(), at(no)), 1), `${id} ${n} miss`);
    assert.ok(near(gain(s, swing(), at(id === 'execute' ? 0.3 : 0.8)), 1), `${id} ${n} exactly at the border`);
    const twin = (it: Sim) => { const body = foe(it, 5, 0, { hp: 1e6 * yes }); return foe(it, 3, 0, { hp: 1e6 * no, body: body.id }); };
    assert.ok(near(gain(s, swing(), twin), 1 + table(id, 'damage')[n - 1]), `${id} ${n} shared body`);
  });
});

test('Lantern Steel: flash builds faster, 5 s after it more damage', () => {
  each('lantern-steel', 'sword', (s, n) => {
    s.w.hero.flash = 0;
    s.hero.addFlash(10);
    assert.ok(near(s.w.hero.flash, 10 * (1 + 0.15 + table('lantern-steel', 'gain')[n - 1])), 'with the cloak');
    assert.ok(near(gain(s, swing(), (it) => foe(it, 9)), 1));
    s.w.hero.flash = 100;
    assert.ok(s.enchants.flash());
    run(s, 298);
    assert.ok(near(gain(s, swing(), (it) => foe(it, 9)), 1 + table('lantern-steel', 'damage')[n - 1]));
    assert.ok(near(gain(s, arrow(), (it) => foe(it, 9)), 1));
    run(s, 3);
    assert.ok(near(gain(s, swing(), (it) => foe(it, 9)), 1));
  });
});

// ───────────── Ranged

test('Marksmanship and Farsight: shot damage, melee unchanged', () => {
  each('aim', 'bow', (s, n) => {
    assert.ok(near(gain(s, arrow(), (it) => foe(it, 3)), 1 + table('aim', 'damage')[n - 1]));
    assert.ok(near(gain(s, swing(), (it) => foe(it, 3)), 1));
  });
  each('farsight', 'bow', (s, n) => {
    assert.ok(near(gain(s, arrow(), (it) => foe(it, 6.1)), 1 + table('farsight', 'damage')[n - 1]));
    assert.ok(near(gain(s, arrow(), (it) => foe(it, 5.9)), 1));
    assert.ok(near(gain(s, arrow(), (it) => foe(it, 6)), 1), 'exactly 6 m');
  });
});

test("Farsight counts the projectile path, not the hero's position", () => {
  for (const def of ['bow', 'sling', 'disc']) for (const [x, step, far] of [[8, 5, true], [4, -5, false]] as const) {
    const damage = (level: number): number => {
      const s = arena(), a = foe(s, x);
      wear(s, 'ranged', def, { farsight: level });
      s.addPerk(s.hero.actor(), 'try.steady');
      if (def === 'sling') lob(s, x); else shoot(s, { def });
      // Hero stepped away while the projectile flies: the target got closer or farther.
      s.place(s.hero.actor(), step, 0);
      return dealt(run(s, 55), a.id);
    };
    assert.ok(near(damage(3) / damage(0), far ? 1 + table('farsight', 'damage')[2] : 1), `${def}, target at ${x} m: ${damage(3) / damage(0)}`);
  }
});

test('disc bounce and shard do not return a charge', () => {
  const ammo = (charms: Record<string, number>): { back: number; second: number } => {
    const s = arena();
    wear(s, 'ranged', 'disc', charms);
    for (const z of [0, 1.6, -1.6]) foe(s, 5, z);
    let second = 0, back = 0;
    for (let i = 0; i < 40; i++) {
      s.w.hero.ammo = 1;
      for (const e of run(s, 1, { held: held('ranged'), aimX: 5 })) if (e.type === 'hit' && e.secondary) second++;
      for (let n = 0; n < 200; n++) {
        for (const e of run(s, 1, { aimX: 5 })) if (e.type === 'hit' && e.secondary) second++;
        for (const it of s.w.shots) if (it.def.startsWith('ricochet')) assert.ok(it.data.part === undefined && it.data.paid === undefined);
      }
      back = Math.max(back, s.w.hero.ammo);
    }
    return { back, second };
  };
  const bare = ammo({}), full = ammo({ ricochet: 3, pierce: 3 });
  assert.ok(full.second > bare.second);
  assert.equal(full.back, bare.back);
});

test('Stockpile: more ammo and faster return', () => {
  each('stock', 'crossbow', (s, n) => {
    assert.equal(s.w.hero.ammoMax, Math.floor(8 * (1 + table('stock', 'ammo')[n - 1]) + 0.5));
    assert.equal(s.w.hero.ammo, s.w.hero.ammoMax);
    s.w.hero.ammo = 2;
    s.ranged.addAmmo(1);
    assert.ok(near(s.w.hero.ammo, 3 + table('stock', 'back')[n - 1]), 'faster return');
  });
});

test('Quick Hands: bonus to tempo and draw', () => {
  each('quick-hands', 'bow', (s, n) => assert.ok(near(s.hero.actor().mods.shotSpeed, table('quick-hands', 'speed')[n - 1])));
});

test('Fuel, Ice Tip, Mark: share of hits', () => {
  for (const [id, status] of [['fuel', 'fire'], ['ice-tip', 'cold'], ['mark', 'light']] as const) each(id, 'bow', (s, n) => {
    const { share, power } = rate(s, arrow(), status);
    if (id === 'fuel') assert.ok(near(power, (0.4 * 100 * 2 ** (1 / 20)) / 3, 1e-5), `fire ${power}`);
    assert.ok(Math.abs(share - table(id, 'chance')[n - 1]) < 0.03, `${id} ${n}: ${share}`);
  });
});

/** A real hero projectile. */
const shoot = (s: Sim, o: Parameters<Sim['ranged']['fire']>[0] | object = {}) => {
  const me = s.hero.actor();
  return s.ranged.fire({ def: 'try', owner: me.id, team: me.team, x: me.x, z: me.z, face: 0, speed: 24, maxDist: 16, blow: arrow(), ...o });
};
/** Bomb at point (x, 0). */
const lob = (s: Sim, x = 6) => shoot(s, { total: 0.5, tx: x, tz: 0, r: 2.5, data: { area: 2.5 }, blow: arrow({ area: true }) });

test('Ricochet: share of shots, bounce hits a neighbor for 50%, no bounce without a neighbor', () => {
  each('ricochet', 'bow', (s, n) => {
    const a = foe(s, 4), b = foe(s, 4, 3);
    let one = 0, two = 0;
    for (let i = 0; i < 600; i++) {
      s.place(a, 4, 0);
      s.place(b, 4, 3);
      shoot(s);
      const seen = run(s, 24), first = dealt(seen, a.id), second = dealt(seen, b.id);
      assert.ok(first > 0);
      if (second > 0) { two++; assert.ok(near(second / first, 0.5)); }
      one++;
    }
    assert.ok(Math.abs(two / one - table('ricochet', 'chance')[n - 1]) < 0.06, `rank ${n}: ${two / one}`);
    b.dead = true;
    run(s, 1);
    for (let i = 0; i < 30; i++) shoot(s);
    run(s, 30);
    assert.equal(s.w.shots.length, 0);
  });
});

test('Ricochet of bomb and beam: reaches one that was missed', () => {
  each('ricochet', 'sling', (s, n) => {
    const a = foe(s, 6), b = foe(s, 6, 4.5);
    let hops = 0;
    for (let i = 0; i < 400; i++) {
      s.place(a, 6, 0);
      s.place(b, 6, 4.5);
      lob(s);
      const seen = run(s, 55), first = dealt(seen, a.id), second = dealt(seen, b.id);
      if (second > 0) { hops++; assert.ok(near(second / first, 0.5), `${second / first}`); }
    }
    assert.ok(Math.abs(hops / 400 - table('ricochet', 'chance')[n - 1]) < 0.08, `bomb ${n}: ${hops / 400}`);
  });
  each('ricochet', 'wand', (s, n) => {
    const a = foe(s, 4), b = foe(s, 4, 4.5);
    let ticks = 0, hops = 0;
    for (let i = 0; i < 1500; i++) {
      s.w.hero.ammo = 4;
      s.place(a, 4, 0);
      s.place(b, 4, 4.5);
      const seen = run(s, 1, { held: held('ranged') }), first = dealt(seen, a.id), second = dealt(seen, b.id);
      if (first > 0) ticks++;
      if (second > 0) hops++;
    }
    // The beam takes its neighbors within 4 m, so only a bounce reaches the far one.
    assert.ok(ticks > 100 && Math.abs(hops / ticks - table('ricochet', 'chance')[n - 1]) < 0.12, `beam ${n}: ${hops / ticks}`);
  });
});

test('bomb Ricochet: up to 5 m from the blast edge, not its center', () => {
  for (const [z, reached] of [[7.2, true], [8.2, false]] as const) {
    const s = arena(), b = foe(s, 6, z);
    wear(s, 'ranged', 'sling', { ricochet: 3 });
    for (let i = 0; i < 40; i++) { s.place(b, 6, z); lob(s); run(s, 55); }
    assert.equal(b.hp < 1e6, reached, `neighbor at ${z} m`);
  }
});

test('Pierce: one more target past its own last, a third gets none', () => {
  each('pierce', 'bow', (s, n) => {
    const row = [2, 4, 6, 8].map((x) => foe(s, x)), share = table('pierce', 'share')[n - 1];
    shoot(s);
    let got = run(s, 40);
    const full = dealt(got, row[0].id);
    assert.deepEqual(row.map((a) => Math.floor((dealt(got, a.id) / full) * 100 + 0.5)), [100, Math.floor(share * 100 + 0.5), 0, 0]);
    shoot(s, { pierce: 1 });
    got = run(s, 40);
    assert.deepEqual(row.map((a) => Math.floor((dealt(got, a.id) / full) * 100 + 0.5)), [100, 100, Math.floor(share * 100 + 0.5), 0]);
  });
});

test('Pierce of bomb and disc: a shard into the nearest untouched', () => {
  for (const family of ['sling', 'disc']) each('pierce', family, (s, n) => {
    const a = foe(s, 6), b = foe(s, 6, 4.5), c = foe(s, 6, -4.8);
    if (family === 'sling') lob(s); else shoot(s, { def: 'disc' });
    run(s, 40);
    assert.ok(near((1e6 - b.hp) / (1e6 - a.hp), table('pierce', 'share')[n - 1]), `${family} ${n}: ${(1e6 - b.hp) / (1e6 - a.hp)}`);
    assert.equal(c.hp, 1e6);
  });
});

test('beam Pierce: the second on the line', () => {
  each('pierce', 'wand', (s, n) => {
    // Farther than 4 m from the first: not entitled to be the next in the chain.
    const a = foe(s, 1.5), b = foe(s, 6.5);
    let first = 0, second = 0;
    for (let i = 0; i < 600; i++) { s.w.hero.ammo = 4; const seen = run(s, 1, { held: held('ranged') }); first += dealt(seen, a.id); second += dealt(seen, b.id); }
    assert.ok(Math.abs(second / first - table('pierce', 'share')[n - 1]) < 0.06, `rank ${n}: ${second / first}`);
  });
});

/** What targets got from the beam over a few ticks. No crit. */
function beam(charms: Record<string, number>, spots: [number, number][]): number[] {
  const s = arena();
  wear(s, 'ranged', 'wand', charms);
  s.addPerk(s.hero.actor(), 'try.steady');
  const list = spots.map(([x, z]) => foe(s, x, z));
  for (let i = 0; i < 60; i++) { s.w.hero.ammo = 4; list.forEach((a, n) => s.place(a, ...spots[n])); run(s, 1, { held: held('ranged') }); }
  return list.map((a) => 1e6 - a.hp);
}

test('Pierce does not weaken the wand: the pierced gets the larger of the two shares, neighbors unchanged', () => {
  const spots: [number, number][] = [[2, 0], [4, 0], [2, 2]], bare = beam({}, spots), { share } = data.ranged.wand.numbers;
  assert.ok(near(bare[1] / bare[0], share) && near(bare[2] / bare[0], share));
  for (const n of LEVELS) {
    const got = beam({ pierce: n }, spots);
    assert.ok(near(got[0], bare[0]) && near(got[2], bare[2]), `rank ${n}: ${got} vs ${bare}`);
    assert.ok(near(got[1] / got[0], Math.max(share, table('pierce', 'share')[n - 1])), `rank ${n}: ${got[1] / got[0]}`);
    const far = beam({ pierce: n }, [[1.5, 0], [6.5, 0]]);
    assert.ok(near(far[1] / far[0], table('pierce', 'share')[n - 1]), `beyond 4 m, rank ${n}`);
  }
});

test('Ricochet and Pierce: charm order on the item changes nothing', () => {
  for (const family of ['bow', 'wand']) {
    const line = (charms: Record<string, number>): number[] => {
      const s = arena(), out: number[] = [];
      wear(s, 'ranged', family, charms);
      s.addPerk(s.hero.actor(), 'try.steady');
      const spots: [number, number][] = [[2, 0], [2, 4.5], [2, -4.8]], list = spots.map(([x, z]) => foe(s, x, z));
      for (let i = 0; i < 300; i++) {
        s.w.hero.ammo = 4;
        list.forEach((a, n) => s.place(a, ...spots[n]));
        if (family === 'bow' && i % 30 === 0) shoot(s);
        run(s, 1, family === 'wand' ? { held: held('ranged') } : {});
        for (const e of s.events) if (e.type === 'hit') out.push(e.amount);
      }
      return out;
    };
    const one = line({ ricochet: 3, pierce: 1 }), two = line({ pierce: 1, ricochet: 3 }), full = Math.max(...one);
    assert.ok(one.length === two.length && one.every((v, i) => near(v, two[i])), `${family}: ${two.map((v) => v / full)}`);
    assert.ok(one.some((v) => near(v / full, 0.5)), `${family}: no bounces`);
  }
});

test("Farsight on the wand: the neighbor's bonus is by distance from the hero, not the beam end", () => {
  for (const [x, far] of [[2, false], [5.9, true]] as const) {
    const spots: [number, number][] = [[x, 0], [x, 2.5]], share = 1 + table('farsight', 'damage')[2];
    assert.ok(near(beam({ pierce: 3, farsight: 3 }, spots)[1] / beam({ pierce: 3 }, spots)[1], far ? share : 1), `neighbor at ${x} m`);
  }
});

test('wall: neither bounce nor shard passes through it', () => {
  for (const family of ['bow', 'sling', 'wand', 'disc']) for (const wall of [false, true]) {
    const s = arena(), a = foe(s, 5), b = foe(s, 5, 4.5);
    if (wall) s.map.walls.push({ x: 1, z: 2.7, x2: 12, z2: 2.7, r: 0.2, low: false });
    wear(s, 'ranged', family, { ricochet: 3, pierce: 3 });
    for (let i = 0; i < 40; i++) {
      s.w.hero.ammo = 4;
      s.place(a, 5, 0);
      s.place(b, 5, 4.5);
      if (family === 'sling') lob(s, 5); else if (family === 'wand') run(s, 14, { held: held('ranged') }); else shoot(s, { def: family });
      run(s, 40);
    }
    assert.ok(a.hp < 1e6);
    assert.equal(b.hp < 1e6, !wall, `${family}, wall: ${wall}`);
  }
});

test('swapped items mid-flight: shard and bounce hit with the old power', () => {
  for (const family of ['sling', 'disc', 'bow']) {
    const id = family === 'bow' ? 'ricochet' : 'pierce', share = family === 'bow' ? 0.5 : table('pierce', 'share')[2];
    let seen = 0;
    for (let i = 0; i < 20; i++) {
      const s = arena({ seed: i + 1 }), a = foe(s, 5), b = foe(s, 5, 4.5);
      wear(s, 'ranged', family, { [id]: 3 });
      s.addPerk(s.hero.actor(), 'try.steady');
      const next = item(s, 'ranged', family, { [id]: 3, aim: 3 }, 'legendary', 40);
      if (family === 'sling') lob(s, 5); else shoot(s, { def: family });
      run(s, 2);
      s.command({ type: 'equip', uid: next.uid });
      s.addPerk(s.hero.actor(), 'try.steady');
      // The disc's return doesn't count: the first hit is compared.
      let first = 0, second = 0;
      for (let n = 0; n < 60 && !second; n++) { const got = run(s, 1); first ||= dealt(got, a.id); second ||= dealt(got, b.id); }
      if (!second) continue;
      seen++;
      assert.ok(near(first, 100 * 2 ** (1 / 20)) && near(second / first, share), `${family}: ${first}, ${second / first}`);
    }
    assert.ok(seen > 3, `${family}: no shards`);
  }
});

// ───────────── Armor

test('Toughness and Temper', () => {
  each('tough', 'cloak', (s, n) => assert.ok(near(s.hero.actor().maxHp, 100 * 2 ** (1 / 20) * (1 + table('tough', 'health')[n - 1]), 1e-5)));
  each('temper', 'cloak', (s, n) => {
    const got = s.combat.hit(s.hero.actor(), blow({ tag: 'try', scale: 'raw', base: 10 }), { source: 0, team: 'foe', x: 3, z: 0 });
    assert.ok(near(got, 10 * (1 - table('temper', 'taken')[n - 1])));
  });
});

test('Light Step: longer path per second', () => {
  const path = (n: number): number => { const s = arena(); wear(s, 'armor', 'cloak', n ? { 'light-step': n } : {}); run(s, 30, { moveX: 1 }); const { x } = s.hero.actor(); run(s, 60, { moveX: 1 }); return s.hero.actor().x - x; };
  const bare = path(0);
  for (const n of LEVELS) assert.ok(near(path(n) / bare, 1 + table('light-step', 'move')[n - 1], 1e-3));
});

test('Nimbleness: roll charge returns faster', () => {
  each('nimble', 'cloak', (s, n) => {
    run(s, 1, { pressed: ['dodge'] });
    let steps = 0;
    while (s.w.hero.dodge.charges < 2) { run(s, 1); steps++; }
    assert.ok(Math.abs(steps / 60 - 2.5 / (1 + table('nimble', 'rate')[n - 1])) < 0.05, `rank ${n}: ${steps / 60}`);
  });
});

test('Second Wind: heals only out of combat, a spark heals more', () => {
  each('second-wind', 'cloak', (s, n) => {
    const me = s.hero.actor();
    me.hp = me.maxHp * 0.2;
    const before = me.hp;
    s.w.hero.combatUntil = s.w.time + 5;
    run(s, 240);
    assert.equal(me.hp, before);
    s.w.hero.combatUntil = 0;
    run(s, 600);
    assert.ok(near((me.hp - before) / me.maxHp, 10 * table('second-wind', 'regen')[n - 1], 1e-3), `rank ${n}`);
    assert.ok(near(me.mods.sparkHeal, table('second-wind', 'spark')[n - 1]));
  });
});

test('Thorns: share of melee damage to the attacker, arrows and fire do not count', () => {
  each('thorns', 'cloak', (s, n) => {
    const a = foe(s, 2), me = s.hero.actor(), by = { source: a.id, team: 'foe' as const, x: 2, z: 0 };
    const got = s.combat.hit(me, blow({ tag: 'bite', scale: 'raw', base: 12 }), by);
    assert.ok(near(1e6 - a.hp, got * table('thorns', 'share')[n - 1], 1e-5), `rank ${n}`);
    run(s, 60);
    s.combat.shield(me, 5, 9);
    const before = a.hp, rest = s.combat.hit(me, blow({ tag: 'bite', scale: 'raw', base: 12 }), by);
    assert.ok(rest < got && near(before - a.hp, got * table('thorns', 'share')[n - 1], 1e-5), `rank ${n}: shield ${before - a.hp}`);
    const left = a.hp;
    run(s, 60);
    for (const kind of ['ranged', 'status', 'zone'] as const) { s.combat.hit(me, blow({ tag: 'x', kind, scale: 'raw', base: 5 }), by); run(s, 30); }
    assert.equal(a.hp, left);
  });
});

test('Mastery: artifact ready sooner', () => {
  each('mastery', 'cloak', (s, n) => {
    s.w.profile.artifacts = ['bell'];
    s.w.profile.artifactSlots[0] = 'bell';
    assert.ok(s.artifacts.use(0));
    const c = s.w.cooldowns['artifact:bell'];
    assert.ok(near(c.ready - c.from, data.artifacts.bell.cooldown * (1 - table('mastery', 'rate')[n - 1])));
  });
});

test('Bounty: ember bonus in hero stats', () => {
  each('bounty', 'cloak', (s, n) => assert.ok(near(s.hero.actor().mods.embers, table('bounty', 'embers')[n - 1])));
});

test('Calm: statuses on the hero are shorter', () => {
  each('calm', 'cloak', (s, n) => {
    s.combat.status(s.hero.actor(), { id: 'slow', chance: 1, stacks: 1, time: 0, power: 0, scripted: false }, 0, 0);
    assert.ok(near(s.hero.actor().statuses[0].until - s.w.time, 3 * (1 - table('calm', 'time')[n - 1])));
  });
});

// ───────────── Secondary

test('a secondary hit wakes no charm', () => {
  const s = arena();
  wear(s, 'melee', 'sword', { coal: 3, frost: 3, venom: 3 }, 'legendary');
  wear(s, 'ranged', 'wand', { ricochet: 3, pierce: 3, mark: 3 }, 'legendary');
  wear(s, 'armor', 'cloak', { thorns: 3 });
  const a = foe(s, 3), b = foe(s, 3, 3);
  for (const base of [swing({ secondary: true }), arrow({ secondary: true })]) for (let i = 0; i < 300; i++) s.combat.hit(a, base, mine(s));
  assert.equal(a.statuses.length, 0);
  assert.equal(b.hp, 1e6);
  const thorn = { source: a.id, team: 'foe' as const, x: 3, z: 0, secondary: true }, left = a.hp;
  s.combat.hit(s.hero.actor(), blow({ tag: 'echo', scale: 'raw', base: 5 }), thorn);
  assert.equal(a.hp, left);
});

test('ricochet, pierce and shard are marked secondary and do not multiply further', () => {
  for (const family of ['bow', 'disc', 'sling']) {
    const s = arena();
    wear(s, 'ranged', family, { ricochet: 3, pierce: 3, fuel: 3 }, 'legendary');
    for (let i = 0; i < 12; i++) foe(s, 3 + (i % 4) * 2, Math.floor(i / 4) * 3 - 3);
    for (let i = 0; i < 60; i++) {
      if (family === 'sling') lob(s); else shoot(s, { def: family });
      const seen = run(s, 60).filter((e) => e.type === 'hit' && e.kind === 'ranged');
      const second = seen.filter((e) => e.type === 'hit' && e.secondary);
      // Bomb: shard and bounce with their own circle. Arrow: bounce only. Disc: bounce and shard.
      assert.ok(second.length <= (family === 'sling' ? 8 : 2), `${family}: ${second.length}`);
    }
    assert.equal(s.w.shots.length, 0);
  }
});

test('one target gets at most 120% from a shot with shards', () => {
  for (const family of ['bow', 'crossbow', 'sling', 'wand', 'disc']) {
    const s = arena(), unit = data.ranged[family].damage * 2 ** (1 / 20) * 1.06 * (family === 'disc' ? 2 : 1);
    wear(s, 'ranged', family, { ricochet: 3, pierce: 3 }, 'rare');
    s.addPerk(s.hero.actor(), 'try.steady');
    for (const [x, z] of [[4, 0], [4, 1.5], [5.5, 0], [5.5, 1.5], [4, 4]]) foe(s, x, z);
    const sums = new Map<string, number>();
    s.fire = ((old) => (a, hook, ...args) => {
      if (hook === 'dealt') { const h = args[0] as { swing: number; target: number; amount: number }; const k = `${h.swing}:${h.target}`; sums.set(k, (sums.get(k) ?? 0) + h.amount); }
      old(a, hook, ...args);
    })(s.fire) as Sim['fire'];
    for (let i = 0; i < 900; i++) { s.w.hero.ammo = Math.max(s.w.hero.ammo, 1); run(s, 1, { held: held('ranged'), aimX: 4 }); }
    const top = Math.max(...sums.values()) / unit;
    assert.ok(sums.size > 10 && top <= 1.2 * (family === 'bow' ? 42 / 20 : 1) + 1e-6, `${family}: ${top}`);
  }
});

test('a charm works only while the item is worn; an option without points is silent', () => {
  const s = arena(), old = s.w.profile.worn.melee;
  wear(s, 'melee', 'sword', { sharp: 3, tempo: 0 });
  const has = (id: string): boolean => s.hero.actor().perks.some((p) => p.id === id);
  assert.ok(has('charm.sharp') && !has('charm.tempo'));
  s.command({ type: 'equip', uid: old });
  assert.ok(!has('charm.sharp'));
  item(s, 'melee', 'sword', { sharp: 3 });
  run(s, 1);
  assert.equal(s.hero.actor().mods.meleeDamage, 0);
  assert.equal(s.combat.strike(shape({ r: 1 }), 0, 0, 0, swing(), mine(s)), 0);
});
