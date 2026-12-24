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

test('границы те же, что в BALANCE', () => {
  const names: Record<string, string> = { sword: 'Меч', daggers: 'Кинжалы', hammer: 'Молот', spear: 'Копьё', scythe: 'Коса', axe: 'Топор', censer: 'Кадило', gloves: 'Перчатки' };
  assert.deepEqual(Object.keys(names).sort(), Object.keys(data.melee).sort());
  for (const [id, name] of Object.entries(names)) assert.ok(doc.includes(`| ${name} | ${num(FAMILIES[id].one)} | ${num(FAMILIES[id].five)} |`), name);
  const dash = (l: readonly number[], k = 2): string => l.map((v) => num(v, k)).join('–'), short = (l: readonly number[]): string => l.map((v) => String(v).replace('.', ',')).join('–');
  assert.ok(doc.includes(`| ${dash(RANGED.one)} | ${dash(RANGED.five)} |`));
  assert.ok(doc.includes(`в ${num(BUILDS.best, 1)} раза, худшая разумная не слабее ${num(BUILDS.worst)}`));
  assert.ok(doc.includes(`${short(KILL.small)} с, ${short(KILL.normal)} с, ${short(KILL.heavy)} с`) && doc.includes(`${short(KILL.elite)} с`) && doc.includes(`${short(KILL.boss)} с`));
  assert.ok(doc.includes(`от ударов ${HEAL.hits * 100}% здоровья в секунду, всё лечение кроме зелья и привалов ${HEAL.all * 100}%`));
  assert.ok(doc.includes(`не больше ${PURSE.top} доходов вылазки и не на нуле дольше ${PURSE.dry} вылазок`));
  const pass = ([a, b]: readonly number[]): string => `${a * 100}–${b * 100}%`;
  assert.ok(doc.includes(`Сумерки ${pass(LEVELS.pass.dusk)}, Ночь ${pass(LEVELS.pass.night)}, Тьма ${pass(LEVELS.pass.dark)}`));
});

test('статистика: парность убирает общий шум, интервал накрывает правду', () => {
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

test('сборка: строка туда и обратно, чужая чара и опечатка не проходят', () => {
  const text = 'scythe+coal3+sharp2 bow+aim1 shell bell drum heat boiler';
  assert.equal(format(parse(text)), text);
  assert.equal(format(parse('drum shell bell heat boiler bow+aim1 scythe+sharp2+coal3')), text);
  assert.throws(() => parse('sword+aim3'));
  assert.throws(() => parse('swrod'));
});

test('замер повторяется по зерну', () => {
  for (const stand of ['group', 'siege', 'fight']) {
    const job = { stand, build: 'sword+coal3 bow cloak bell', seed: 7, place: 'low' as const };
    assert.deepEqual(runJob(job), runJob(job), stand);
  }
  assert.deepEqual(purse('miser', 3), purse('miser', 3));
});

/** Сами проверки: только вещь, которую испортили. Полный список порч: node tools/balance/run.ts proof. */
async function found(plant: string, ids: string[]): Promise<string[]> {
  const m = makeMeter(1, { set: [], plant }), d = makeDesk(m);
  try {
    if (plant === 'bond') await pairs(m, d, ['frost', 'venom'], true); else if (ids.length) await solo(m, d, ids, false); else await rules(m, d, false);
    return d.findings.filter((f) => f.level !== 'edge').map((f) => f.id);
  } finally { await m.close(); }
}
test('испорченная «Острота» находится, честная молчит', async () => {
  const [clean, dull] = await Promise.all([found('', ['sharp']), found('dull', ['sharp'])]);
  assert.deepEqual(clean, []);
  assert.ok(dull.includes(plants.dull.expect));
});
test('связка чар: честная пара просто перемножается, подложенная видна', async () => {
  const m = makeMeter(1, { set: [], plant: 'bond' });
  try {
    const e = await bond(m, { stand: 'duo', field: 'boss', what: '', hi: 1.15, n: 2, sure: 4 } as never, 'frost', 'venom', 4);
    assert.ok(e.v - e.err > 1.15, `${e.v} ± ${e.err}`);
  } finally { await m.close(); }
});
test('графики: выброс красный, честный синий, текст не ломает картинку, в отчёте ссылки на файлы', () => {
  const dir = mkdtempSync(join(tmpdir(), 'balance-'));
  try {
    const row = (id: string, v: number) => ({ id, what: 'одна цель, доля меча', v, err: 0.01, n: 6, cv: 0.1, lo: 0.9, hi: 1.1 });
    const text = draw(dir, 'full', { findings: [], rows: [row('scythe', 1.4), row('axe', 1), row('<b>&', 1)], found: null, steps: null } as never), svg = readFileSync(join(dir, 'full/families.svg'), 'utf8');
    assert.ok(text.includes('](full/families.svg)'));
    assert.equal(svg.match(/<circle[^>]*#c8402f/g)?.length, 1);
    assert.equal(svg.match(/<circle[^>]*#2f6fb3/g)?.length, 2);
    assert.ok(svg.includes('&lt;b&gt;&amp;') && !svg.includes('<b>') && !svg.includes('NaN'));
  } finally { rmSync(dir, { recursive: true }); }
});
test('отчёт сохраняется и перерисовывается тем же, вещь без следа на стендах названа', () => {
  const row = (id: string, v: number) => ({ id, what: 'босс против пустого места', v, err: 0.01, n: 6, cv: 0, lo: -Infinity, hi: 1.3 });
  const r = { title: 'Т', version: 'в', seed: 1, minutes: 1, runs: 1, findings: [{ id: 'bell', level: 'note', title: 'т', got: est([2, 2]), text: '', lo: -Infinity, hi: 1.3, off: 0.5, repeat: 'item bell', advice: '' }], rows: [row('bell', 2), row('drum', 1)], pairs: 0, found: null, steps: null, trips: null, bosses: null, waiting: [], skipped: [] } as Parameters<typeof write>[0];
  assert.equal(write(unpack(pack(r))), write(r));
  assert.match(write(r), /Не видно на стендах[^]*- Барабан\./);
});
