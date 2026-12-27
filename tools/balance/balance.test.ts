import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { test } from 'node:test';
import { data } from '../../src/data/index.ts';
import { format, parse } from './build.ts';
import { draw } from './chart.ts';
import { purse } from './economy.ts';
import { runJob } from './jobs.ts';
import { makeMeter } from './meter.ts';
import { BUILDS, FAMILIES, HEAL, KILL, LEVELS, PURSE, RANGED } from './norms.ts';
import { bond, pairs } from './pairs.ts';
import { plants } from './plant.ts';
import { makeDesk, num } from './probe.ts';
import { pack, unpack, write } from './report.ts';
import { rules, solo } from './solo.ts';
import { agree, costOf, est, needed, ratio, share } from './stats.ts';

const doc = readFileSync(resolve(import.meta.dirname, '../../docs/BALANCE.md'), 'utf8');

test('limits are the same as in BALANCE', () => {
  /** The document writes a decimal point whatever the report uses. */
  const dot = (v: number, k = 2): string => num(v, k).replace(',', '.');
  const names: Record<string, string> = { sword: 'Sword', daggers: 'Daggers', hammer: 'Hammer', spear: 'Spear', scythe: 'Scythe', axe: 'Axe', censer: 'Chain Censer', gloves: 'Coal Gloves' };
  assert.deepEqual(Object.keys(names).sort(), Object.keys(data.melee).sort());
  for (const [id, name] of Object.entries(names)) assert.ok(doc.includes(`| ${name} | ${dot(FAMILIES[id].one)} | ${dot(FAMILIES[id].five)} |`), name);
  const dash = (l: readonly number[], k = 2): string => l.map((v) => dot(v, k)).join('–'), short = (l: readonly number[]): string => l.map(String).join('–');
  assert.ok(doc.includes(`| ${dash(RANGED.one)} | ${dash(RANGED.five)} |`));
  assert.ok(doc.includes(`at most ${dot(BUILDS.best, 1)} times stronger than the average, the worst sensible one is no weaker than ${dot(BUILDS.worst)}`));
  assert.ok(doc.includes(`${short(KILL.small)} s, ${short(KILL.normal)} s, ${short(KILL.heavy)} s`) && doc.includes(`${short(KILL.elite)} s`) && doc.includes(`${short(KILL.boss)} s`));
  assert.ok(doc.includes(`healing from hits ${HEAL.hits * 100}% of health per second, all healing except the potion and campfires ${HEAL.all * 100}%`));
  assert.ok(doc.includes(`at most ${PURSE.top} run incomes and it is not broke for more than ${PURSE.dry} runs`));
  const pass = ([a, b]: readonly number[]): string => `${a * 100}–${b * 100}%`;
  assert.ok(doc.includes(`Dusk ${pass(LEVELS.pass.dusk)}, Night ${pass(LEVELS.pass.night)}, Darkness ${pass(LEVELS.pass.dark)}`));
});

test('statistics: pairing removes shared noise, the interval covers the truth', () => {
  const noise = Array.from({ length: 40 }, (_, i) => 1 + Math.sin(i * 12.9898) * 0.3), a = noise.map((x) => x * 1.1);
  const r = ratio(a, noise);
  assert.ok(Math.abs(r.v - 1.1) < 1e-9 && r.err < 1e-9);
  assert.ok(est(noise).err > 0.04);
  assert.equal(needed(0.1), 32);
  assert.ok(costOf([{ time: 10, deaths: 0 }, { time: 10, deaths: 1 }]) > costOf([{ time: 10, deaths: 0 }, { time: 10, deaths: 0 }]));
  const s = share(9, 10);
  assert.ok(s.lo > 0.5 && s.lo < 0.6 && s.hi < 1);
  assert.equal(agree([1, 2, 3], [10, 20, 30]), 1);
});

test('build: string there and back, a foreign charm and a typo do not pass', () => {
  const text = 'scythe+coal3+sharp2 bow+aim1 shell bell drum heat boiler';
  assert.equal(format(parse(text)), text);
  assert.equal(format(parse('drum shell bell heat boiler bow+aim1 scythe+sharp2+coal3')), text);
  assert.throws(() => parse('sword+aim3'));
  assert.throws(() => parse('swrod'));
});

test('a measurement repeats by seed', () => {
  for (const stand of ['group', 'siege', 'fight']) {
    const job = { stand, build: 'sword+coal3 bow cloak bell', seed: 7, place: 'low' as const };
    assert.deepEqual(runJob(job), runJob(job), stand);
  }
  assert.deepEqual(purse('miser', 3), purse('miser', 3));
});

/** The checks themselves: only the sabotaged item. Full sabotage list: node tools/balance/run.ts proof. */
async function found(plant: string, ids: string[]): Promise<string[]> {
  const m = makeMeter(1, { set: [], plant }), d = makeDesk(m);
  try {
    if (plant === 'bond') await pairs(m, d, ['frost', 'venom'], true); else if (ids.length) await solo(m, d, ids, false); else await rules(m, d, false);
    return d.findings.filter((f) => f.level !== 'edge').map((f) => f.id);
  } finally { await m.close(); }
}
test('a spoiled Sharpness is found, an honest one is silent', async () => {
  const [clean, dull] = await Promise.all([found('', ['sharp']), found('dull', ['sharp'])]);
  assert.deepEqual(clean, []);
  assert.ok(dull.includes(plants.dull.expect));
});
test('charm pair: an honest pair just multiplies, a planted one shows', async () => {
  const m = makeMeter(1, { set: [], plant: 'bond' });
  try {
    const e = await bond(m, { stand: 'duo', field: 'boss', what: '', hi: 1.15, n: 2, sure: 4 } as never, 'frost', 'venom', 4);
    assert.ok(e.v - e.err > 1.15, `${e.v} ± ${e.err}`);
  } finally { await m.close(); }
});
test('charts: an outlier is red, an honest one blue, text does not break the picture, the report links to files', () => {
  const dir = mkdtempSync(join(tmpdir(), 'balance-'));
  try {
    const row = (id: string, v: number) => ({ id, what: 'one target, share of the sword', v, err: 0.01, n: 6, cv: 0.1, lo: 0.9, hi: 1.1 });
    const text = draw(dir, 'full', { findings: [], rows: [row('scythe', 1.4), row('axe', 1), row('<b>&', 1)], found: null, steps: null } as never), svg = readFileSync(join(dir, 'full/families.svg'), 'utf8');
    assert.ok(text.includes('](full/families.svg)'));
    assert.equal(svg.match(/<circle[^>]*#c8402f/g)?.length, 1);
    assert.equal(svg.match(/<circle[^>]*#2f6fb3/g)?.length, 2);
    assert.ok(svg.includes('&lt;b&gt;&amp;') && !svg.includes('<b>') && !svg.includes('NaN'));
  } finally { rmSync(dir, { recursive: true }); }
});
test('a report is saved and redrawn the same, an item with no trace on the stands is named', () => {
  const row = (id: string, v: number) => ({ id, what: 'boss against an empty slot', v, err: 0.01, n: 6, cv: 0, lo: -Infinity, hi: 1.3 });
  const r = { title: 'T', version: 'v', seed: 1, minutes: 1, runs: 1, findings: [{ id: 'bell', level: 'note', title: 't', got: est([2, 2]), text: '', lo: -Infinity, hi: 1.3, off: 0.5, repeat: 'item bell', advice: '' }], rows: [row('bell', 2), row('drum', 1)], pairs: 0, found: null, steps: null, trips: null, bosses: null, waiting: [], skipped: [] } as Parameters<typeof write>[0];
  assert.equal(write(unpack(pack(r))), write(r));
  assert.match(write(r), /Not visible on stands[^]*- Drum\./);
});
