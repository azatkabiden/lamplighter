// node tools/balance/run.ts                 быстро: каждая вещь, правила, пары чар одного оружия, короткий поиск
// node tools/balance/run.ts --full          всё: ещё все пары, поиск с боями ботов, уровни, элитные
// node tools/balance/run.ts item scythe     одна вещь, чара, артефакт, линза, зелье
// node tools/balance/run.ts pair frost venom
// node tools/balance/run.ts build "scythe+sharp3+tempo3 bow+aim3 shell bell drum heat"
// node tools/balance/run.ts champ maneken:light-shield,fast | rules | economy | levels | boss stump | proof heal cap (--full: каждая порча на всех вещах)
// node tools/balance/run.ts again --full    перерисовать последний полный отчёт, ничего не считая
// Ещё: --seed 1 --threads 3 --times 4 (вылазок бота на уровень) --set 'melee.scythe.hits.*.damage=*0.95' --plant raw --part solo,pairs,search,champs,bosses,levels
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { data } from '../../src/data/index.ts';
import { base, format, nameBuild, parse } from './build.ts';
import { draw } from './chart.ts';
import { champs } from './duels.ts';
import { frozen, OUT, runFrozen, version } from './freeze.ts';
import { PLACES, stands } from './jobs.ts';
import { makeMeter } from './meter.ts';
import type { Meter } from './meter.ts';
import { kit, pairs } from './pairs.ts';
import { plants } from './plant.ts';
import { makeDesk, num } from './probe.ts';
import type { Desk, Finding } from './probe.ts';
import { line, order, pack, table, unpack, write } from './report.ts';
import type { Report } from './report.ts';
import { FULL, ladder, QUICK, search } from './search.ts';
import type { Found } from './search.ts';
import { rules, shadowed, solo } from './solo.ts';
import { est, ratio } from './stats.ts';
import { bosses, trips } from './trips.ts';
import { waiting } from './waiting.ts';

const args = process.argv.slice(2), take = (key: string): string => { const i = args.indexOf(key); return i < 0 ? '' : args.splice(i, 2)[1] ?? ''; }, flag = (key: string): boolean => { const i = args.indexOf(key); if (i >= 0) args.splice(i, 1); return i >= 0; };
if (!frozen()) process.exit(await runFrozen(args));

const seed = Number(take('--seed') || 1), threads = Number(take('--threads') || 3), times = Number(take('--times') || 2), plant = take('--plant'), parts = take('--part').split(',').filter(Boolean), full = flag('--full'), sets: string[] = [];
for (let v = take('--set'); v; v = take('--set')) sets.push(v);
const [what = '', ...rest] = args, from = performance.now(), say = (t: string): void => { process.stderr.write(`${num((performance.now() - from) / 60_000, 1)} мин: ${t}\n`); };
const save = (name: string, text: string): string => { mkdirSync(OUT, { recursive: true }); const f = join(OUT, name); writeFileSync(f, text); return f; };
const open = (setup = { set: sets, plant }): { m: Meter; d: Desk } => { const m = makeMeter(threads, setup, seed); return { m, d: makeDesk(m) }; };

/** Все стенды для сборки рядом с мечом, луком и плащом. */
async function show(m: Meter, text: string, ref: string, place: 'low' | 'high'): Promise<void> {
  const fields: Record<string, string[]> = { one: ['all'], group: ['all'], crowd: ['all'], walk: ['all'], duel: ['far', 'all'], party: ['far', 'all'], chase: ['far'], volley: ['far'], flock: ['far'], boss: ['share'], heavy: ['share'], normal: ['share'], small: ['share'], siege: ['taken', 'healed', 'net', 'kills'], fight: ['time', 'deaths'] };
  const rows = await Promise.all(Object.entries(fields).flatMap(([stand, list]) => list.map(async (f) => {
    const n = stand === 'fight' ? 40 : ['group', 'party', 'crowd', 'flock'].includes(stand) ? 40 : 10, [a, b] = await Promise.all([text, ref].map(async (t) => (await m.runs(stand, t, n, place)).map((o) => o[f]))), e = est(a), r = ratio(a, b);
    return `| ${stands[stand].about}${{ far: ', только выстрелы', taken: ': урона в минуту', healed: ': лечения', net: ': потеряно за вычетом лечения', kills: ': убито', time: ': секунд', deaths: ': гибелей' }[f] ?? ''} | ${num(e.v)} ± ${num(e.err)} | ${Number.isFinite(r.v) ? `${num(r.v)} ± ${num(r.err)}` : '—'} | ${n} |`;
  })));
  console.log([`**${nameBuild(text)}** против «${nameBuild(ref)}», ${place === 'low' ? 'первые часы' : 'Тьма'}`, '', '| Стенд | Значение | К основе | Прогонов |', '|---|---|---|---|', ...rows, ''].join('\n'));
}

/** Лестницы двух лучших: против босса и в толпе. */
async function steps(m: Meter, f: Found, n: number): Promise<NonNullable<Report['steps']>> {
  const top = (by: 'boss' | 'quick'): string => [...f.rows].sort((a, b) => b[by] - a[by])[0].build;
  return Promise.all([...new Set([top('boss'), top('quick')])].map(async (build) => ({ build, rows: await ladder(m, build, n) })));
}

async function everything(deep: boolean, setup?: { set: string[]; plant: string }, only = parts): Promise<Report> {
  const { m, d } = open(setup), on = (p: string, quick: boolean): boolean => (only.length ? only.includes(p) : quick || deep), skipped: string[] = [];
  const report: Report = { title: deep ? 'Баланс: полный прогон' : 'Баланс: быстрый прогон', version: version(), seed, minutes: 0, runs: 0, findings: d.findings, rows: d.rows, pairs: 0, found: null, steps: null, trips: null, bosses: null, waiting: waiting(), skipped };
  const part = async (id: string, name: string, quick: boolean, run: () => Promise<void>): Promise<void> => { if (!on(id, quick)) { skipped.push(name); return; } await run(); say(`готово: ${name}`); };
  const tick = setInterval(() => say(`замеров ${m.done}, в очереди ${m.left}`), 60_000);
  try {
    // Части по очереди: отчёт прерванного прогона всё равно полезен, он пишется после каждой.
    const keep = async (): Promise<void> => { report.runs = m.done; report.minutes = (performance.now() - from) / 60_000; if (!setup) { const name = deep ? 'full' : 'quick'; save(`${name}.md`, write(report) + draw(OUT, name, report)); save(`${name}.tsv`, table(d.rows)); save(`${name}.json`, pack(report)); } };
    await part('solo', 'вещи по одной и правила', true, async () => { await Promise.all([solo(m, d, [], deep), shadowed(m, d, [], deep), rules(m, d, deep)]); }); await keep();
    await part('pairs', deep ? 'все пары' : 'пары чар одного оружия', true, async () => { report.pairs = await pairs(m, d, [], !deep); }); await keep();
    await part('search', deep ? 'поиск сборок с боями' : 'поиск сборок', true, async () => { report.found = await search(m, d, deep ? FULL : QUICK, seed, say); report.steps = await steps(m, report.found, deep ? 6 : 3); }); await keep();
    await part('champs', 'бот против элитных', true, () => champs(m, d, deep)); await keep();
    await part('bosses', 'бот против боссов', true, async () => { report.bosses = await bosses(d, threads, deep ? 6 : 3, seed); }); await keep();
    await part('levels', 'боты по уровням', false, async () => { report.trips = await trips(d, threads, times, seed, (n, all) => { if (n % 25 === 0) say(`вылазок ${n} из ${all}`); }); }); await keep();
  } finally { clearInterval(tick); await m.close(); }
  return report;
}

/** Проверка самого симулятора: каждую порчу он обязан назвать, а на честных данных с другими зёрнами не выдумать нового. */
async function proof(): Promise<void> {
  // Быстро: только вещи, которых касаются порчи, и правила. С --full каждая порча на всех вещах, это около десяти минут на каждую.
  const near = Object.values(plants).flatMap((p) => p.expect.includes('+') ? [] : [p.expect]).filter((id) => id && (data.melee[id] || data.ranged[id] || data.armor[id] || data.charms[id] || data.artifacts[id]));
  const measured = async (setup: { set: string[]; plant: string }): Promise<Pick<Report, 'findings'>> => {
    if (full) return everything(false, setup, ['solo', 'pairs']);
    const { m, d } = open(setup);
    try { await Promise.all([solo(m, d, near, false), shadowed(m, d, near, false), rules(m, d, false), pairs(m, d, ['frost', 'venom'], true)]); } finally { await m.close(); }
    return d;
  };
  const real = (r: Pick<Report, 'findings'>): Finding[] => r.findings.filter((f) => f.level !== 'edge'), clean = real(await measured({ set: sets, plant: '' })), rows: string[] = [];
  // Известная находка считается новой, если отошла от границы ещё на десятую долю.
  const isNew = (f: Finding): boolean => !clean.some((k) => k.id === f.id && k.title === f.title && Math.sign(k.off) === Math.sign(f.off) && Math.abs(f.off) < Math.abs(k.off) + 0.1);
  say(`честные данные: находок ${clean.length}`);
  let bad = 0;
  for (const [id, p] of Object.entries(plants)) {
    if (rest.length && !rest.includes(id)) continue;
    const r = await measured({ set: sets, plant: id }), fresh = order(real(r).filter(isNew)), hit = fresh.find((f) => f.id === p.expect), good = p.expect ? !!hit : !fresh.length, other = [...new Set(fresh.filter((f) => f.id !== p.expect).map((f) => f.id))];
    if (!good) bad++;
    rows.push(`| ${id} | ${p.about} | ${hit ? `да: ${line(hit).split('.')[0].replace(/^- /, '')}` : good ? 'удержана игрой, находок нет' : '**нет**'} | ${other.join(', ') || '—'} |`);
    say(`${id}: ${good ? (hit ? 'найдена' : 'удержана') : hit ? 'найдена' : 'НЕ НАЙДЕНА'}; ещё: ${other.join(', ') || 'ничего'}`);
  }
  const text = ['# Проверка симулятора', '', `Версия: ${version()}. Честный прогон: находок ${clean.length} (${[...new Set(clean.map((f) => f.id))].join(', ')}).`, '', '| Порча | Что испорчено | Найдена | Заодно изменилось |', '|---|---|---|---|', ...rows, ''].join('\n');
  save('proof.md', text);
  console.log(text);
  process.exitCode = bad ? 1 : 0;
}

if (what === '' || what === 'full') { const r = await everything(full || what === 'full'); console.log(write(r)); console.log(`Полная таблица: ${join('.cache/balance', full ? 'full.tsv' : 'quick.tsv')}`); }
else if (what === 'proof') await proof();
else if (what === 'again') { const name = full ? 'full' : 'quick', r = unpack(readFileSync(join(OUT, `${name}.json`), 'utf8')); if (r.found && flag('--steps')) { const { m } = open(); try { r.steps = await steps(m, r.found, 6); } finally { await m.close(); } save(`${name}.json`, pack(r)); } save(`${name}.md`, write(r) + draw(OUT, name, r)); }
else {
  const { m, d } = open();
  try {
    if (what === 'item') {
      const id = rest[0];
      await Promise.all([solo(m, d, [id], true), shadowed(m, d, [id], true), show(m, data.charms[id] ? kit(id) : format(parse(id)), format(base()), 'low')]);
    } else if (what === 'rules') { await rules(m, d, true); for (const r of d.rows) console.log(`- ${r.what}: ${num(r.v, 3)} ± ${num(r.err, 3)}`); } else if (what === 'pair') { await pairs(m, d, rest, false); for (const r of d.rows) console.log(`- ${r.what}: ${num(r.v, 3)} ± ${num(r.err, 3)}, порог ${num(r.hi)}`); }
    else if (what === 'build') { const text = format(parse(rest.join(' '))); await show(m, text, format(base()), 'high'); for (const x of await ladder(m, text, 6)) console.log(`- без «${nameBuild(x.id)}» слабее: босс ${num(x.boss.v)}, толпа ${num(x.pack.v)}, живучесть ${num(x.live.v)}`); }
    else if (what === 'champ') { const e = est((await m.runs('champ', rest.join(' '), 6, 'high')).map((o) => o.time)); console.log(`${rest.join(' ')}: ${num(e.v, 1)} ± ${num(e.err, 1)} с, Сила ${PLACES.high.power}`); }
    else if (what === 'economy') { for (const who of ['weak', 'medium', 'strong', 'miser']) { const l = await m.runs('purse', who, 12); console.log(`${who}: запас до ${num(est(l.map((o) => o.top)).v, 1)} ± ${num(est(l.map((o) => o.top)).err, 1)} доходов, к концу ${num(est(l.map((o) => o.last)).v, 1)}, выше 4 доходов ${num(est(l.map((o) => o.over)).v * 100, 0)}% вылазок, без денег подряд ${num(Math.max(...l.map((o) => o.dry)), 0)}`); } const [t] = await m.runs('trade', '', 1); console.log(`С одного уголька: купить и разобрать ${num(t.shop)}, улучшить и разобрать ${num(t.upgrade)}`); }
    else if (what === 'boss') { const b = await bosses(d, threads, times * 3, seed, rest); for (const r of b.rows) console.log(`- ${data.bosses[r.id].name}, ${r.diff}: ${r.wins} из ${r.runs}, ${num(r.seconds, 0)} с`); for (const x of b.broken) console.log(`- ${x}`); }
    else if (what === 'levels') { const t = await trips(d, threads, times, seed, (n, all) => say(`вылазок ${n} из ${all}`)); console.log(JSON.stringify(t, null, 1)); }
    else throw new Error(`Не знаю команды ${what}, см. начало tools/balance/run.ts`);
    for (const f of order(d.findings)) console.log(line(f));
  } finally { await m.close(); }
}
