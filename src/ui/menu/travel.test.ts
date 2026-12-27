// World map on a real camp: early, mid, late game, replay on three difficulties. The game itself opens the road.
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { go, page, press, problems, stand, text, top, topIs } from './stand.test.ts';

stand();
beforeEach(() => { problems.length = 0; });

/** Camp with these beacons, map open, on travel assembly closes the screen. */
const camp = (beacons: [number, number, number], difficulty = 'dusk'): Promise<void> => page.evaluate(async ([beacons, difficulty]) => {
  const w = window as any, m = w.__menu, load = (p: string): Promise<any> => import(p);
  const [{ createSim, newProfile }, { starter }, { openWorldMap }] = await Promise.all([load('/src/sim/sim.ts'), load('/src/sim/loot/index.ts'), load('/src/ui/menu/index.ts')]);
  const p = starter(newProfile());
  Object.assign(p.beacons, { dusk: beacons[0], night: beacons[1], dark: beacons[2] });
  if (beacons[0] > 14) p.unlocked.push('difficulty:night');
  if (beacons[1] > 14) p.unlocked.push('difficulty:dark');
  m.kit.screens.closeAll();
  w.__gone = [];
  const s = createSim({ kind: 'camp', level: 'camp', difficulty, power: 1, seed: 5, conditions: [] }, p, { listeners: [(e: any) => { if (e.type === 'travel') { w.__gone.push(e); m.kit.screens.closeAll(); } }] });
  m.kit.host.send = (c: unknown) => { s.command(c); };
  openWorldMap(s, m.kit);
}, [beacons, difficulty] as [number[], string]);
const gone = (): Promise<{ spec: { level: string; difficulty: string } }[]> => page.evaluate(() => (window as any).__gone);
const ways = (): Promise<Record<string, number>> => page.evaluate(() => { const n: Record<string, number> = { done: 0, next: 0, closed: 0 }; for (const p of document.querySelectorAll<HTMLElement>('.screen:not(.leaving) .pin')) n[p.dataset.way!]++; return n; });
const pin = (id: string): Promise<void> => page.locator('.screen:not(.leaving) .pin', { hasText: id }).focus();

const STAGES: [string, [number, number, number], string, Record<string, number>, string, string][] = [
  ['start', [1, 0, 0], 'dusk', { done: 1, next: 1, closed: 13 }, '1-2', '1 of 45'],
  ['middle', [7, 0, 0], 'dusk', { done: 7, next: 1, closed: 7 }, '3-2', '7 of 45'],
  ['before the Snuffer', [14, 0, 0], 'dusk', { done: 14, next: 1, closed: 0 }, '5-3', '14 of 45'],
  ['Night', [15, 4, 0], 'night', { done: 4, next: 1, closed: 10 }, '2-2', '19 of 45'],
  ['Darkness', [15, 15, 14], 'dark', { done: 14, next: 1, closed: 0 }, '5-3', '44 of 45'],
];
test('start, middle, end: focus further along the road, Enter carries off', async () => {
  await go('state=none');
  for (const [name, beacons, d, want, next, score] of STAGES) {
    await camp(beacons, d);
    assert.deepEqual(await ways(), want, name);
    assert.match(await text('.world .score'), new RegExp(`${score}$`), name);
    assert.equal(await page.evaluate(() => document.activeElement!.textContent), next, name);
    await press('Enter');
    await topIs('');
    assert.deepEqual((await gone()).map((e) => [e.spec.level, e.spec.difficulty]), [[next, d]], name);
  }
  assert.deepEqual(problems, []);
});

test('replay of passed ones on Dusk, Night and Darkness, all lit', async () => {
  await go('state=none');
  for (const [i, d] of ['dusk', 'night', 'dark'].entries()) {
    await camp([15, 15, 15]);
    for (let k = 0; k < i; k++) await press('KeyE');
    assert.deepEqual(await ways(), { done: 15, next: 0, closed: 0 }, d);
    await pin('2-1');
    assert.match(await text('.world .state'), /The beacon is lit, you can go again/);
    assert.match(await text('.world .rest'), /First-time rewards are already claimed/);
    await press('Enter');
    await topIs('');
    assert.deepEqual((await gone()).map((e) => [e.spec.level, e.spec.difficulty]), [['2-1', d]]);
  }
  // A closed difficulty takes nowhere and says why.
  await camp([9, 0, 0]);
  await press('KeyE');
  assert.match(await text('.world .state'), /beat The Snuffer on Dusk/);
  await pin('1-1');
  await press('Enter');
  assert.deepEqual(await gone(), []);
  assert.equal(await top(), 'world');
  assert.deepEqual(problems, []);
});

test('the map opens exactly the same roads as the campaign', async () => {
  await go('state=none');
  const got = await page.evaluate(async () => {
    const load = (p: string): Promise<any> => import(p), [{ levelOpen }, { newProfile }, { wayOf, hardest }, { LEVELS }] = await Promise.all([load('/src/sim/campaign/rules.ts'), load('/src/sim/sim.ts'), load('/src/ui/menu/world.ts'), load('/src/ui/menu/words.ts')]);
    const wrong: string[] = [], best: string[] = [];
    let seen = 0;
    for (const opened of [[], ['difficulty:night'], ['difficulty:night', 'difficulty:dark']]) {
      best.push(hardest({ ...newProfile(), unlocked: opened }));
      for (const d of ['dusk', 'night', 'dark']) for (let lit = 0; lit <= 15; lit++) {
        const p = newProfile();
        p.unlocked.push(...opened);
        p.beacons[d] = lit;
        for (const l of LEVELS) { seen++; const want = !levelOpen(p, l.id, d) ? 'closed' : l.number < lit ? 'done' : 'next'; if (wayOf(p, l.number, d) !== want) wrong.push(`${l.id} ${d} ${lit} ${opened}`); }
      }
    }
    return { wrong, best, seen };
  });
  assert.deepEqual(got, { wrong: [], best: ['dusk', 'night', 'dark'], seen: 3 * 3 * 16 * 15 });
});

test('level map: count and signs of opened places only', async () => {
  await go('state=none');
  const got = await page.evaluate(async () => {
    const { survey } = await import('/src/ui/menu/map.ts' as string), s = (window as any).__menu.stage.world({ level: '1-2' }, (p: any) => { p.beacons.dusk = 1; });
    const all = s.map.pieces.map((_: unknown, i: number) => i), chests = s.w.props.filter((x: any) => x.def === 'chest' && !x.dead), signs = (): string[] => survey(s).marks.map((m: any) => `${m.def}:${m.data.room ?? 0}`);
    s.w.mod.level.seen = [0];
    const start = { ...survey(s), marks: signs() };
    s.w.mod.level.seen = all;
    const end = { ...survey(s), marks: signs() };
    chests[0].uses = 1;
    s.w.run.secrets = 1;
    return { places: all.length, total: chests.length, start, end, after: { ...survey(s), marks: signs() } };
  });
  const { places, total, start, end, after } = got, boxes = (m: string[]): number => m.filter((t) => t.startsWith('chest')).length;
  assert.ok(places > 5 && total > 2);
  assert.deepEqual([start.rooms, start.chests], [[1, places], [0, total]]);
  assert.ok(start.marks.every((m: string) => m.endsWith(':0')), 'the map does not reveal closed places');
  assert.ok(end.marks.length > start.marks.length && end.marks.some((m: string) => m.startsWith('beacon')));
  assert.equal(boxes(end.marks), total);
  // Open chest with a count and no glyph.
  assert.deepEqual([after.chests, boxes(after.marks), after.secrets[0]], [[1, total], total - 1, 1]);
});
