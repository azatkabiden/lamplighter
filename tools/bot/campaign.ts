// node tools/bot/campaign.ts [--seeds 5] [--threads 3] [--until 9] [--diff dusk] [--bot medium] [--scene campaign|abyss|trial] [--save папка] [--keep папка] [--heroes папка] [--out папка]
// --keep: сложить прогресс дошедших в папку; --save: начать с прогресса из неё, зерно к зерну. Бездна и испытания без --save не начнутся.
// --heroes: герои на входе в каждый уровень, папка/уровень-сложность/зерно.json, для tools/balance/climb.ts heroes=папка.
// Кампания подряд одним профилем: уровни с лагерем между ними. Таблица роста против docs/BALANCE.md в .cache/campaign/report.md.
// Что вещи и угольки не пропадают, сверяет сторож; здесь ещё и сохранение на каждом переходе. Заготовка T92.
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { isMainThread, parentPort, Worker } from 'node:worker_threads';
import { parseArgs } from 'node:util';
import { capture, resume } from '../../src/app/save/world.ts';
import type { Difficulty } from '../../src/core/types.ts';
import type { Body } from '../../src/app/save/world.ts';
import type { Sim } from '../../src/core/api.ts';
import type { GameEvent } from '../../src/core/events.ts';
import { data } from '../../src/data/index.ts';
import { unlocks } from '../../src/data/levels.ts';
import { expectedLevel, incomePerRun } from '../../src/data/formulas.ts';
import { makePlay } from './play.ts';
import type { Result } from './play.ts';
import type { Found } from './guard.ts';
import { owe, owed } from '../../src/app/game/credits.ts';
import { readSave } from './save.ts';
import { options, readPlan } from './scene.ts';
import type { Plan } from './scene.ts';


/** Уровень и лагерь после него. */
interface Row {
  level: string; need: number; tries: number; minutes: number; deaths: number;
  /** На входе в уровень. */
  power: number;
  /** Перед выходом из лагеря. */
  hero: number; embers: number; stage: number; people: string[];
  items: { common: number; rare: number; legendary: number; stronger: number };
  /** Угольки: откуда пришли и куда ушли. */
  got: Record<string, number>; spent: Record<string, number>;
}
export interface Trace { seed: number; rows: Row[]; result: Result; found: Found[]; saves: string[]; charms: { picked: number; levels: number }; /** Прогресс в конце, текстом. */ profile: string; /** Каким герой вышел из лагеря на каждый уровень, текстом. */ heroes: Record<string, string> }

const people = (s: Sim): string[] => s.w.profile.unlocked.filter((id) => id.startsWith('person:')).map((id) => id.slice(7));
/** Без тех, что ждут разбора: в дороге они расплавятся по праву. */
const owned = (s: Sim): string[] => [...s.w.profile.bag, ...s.w.profile.chest, ...s.w.profile.wagon].map((it) => it.uid).filter((uid) => !s.w.profile.parts.loot?.scrap?.uids.includes(uid));
const blank = (s: Sim): Row => ({ level: s.w.run.level, need: s.w.run.power, tries: 0, minutes: 0, deaths: 0, power: s.hero.power(), hero: 0, embers: 0, stage: 0, people: [], items: { common: 0, rare: 0, legendary: 0, stronger: 0 }, got: {}, spent: {} });

/** Закрыл игру на переходе и открыл снова: мир и прогресс те же. */
function saved(s: Sim): string {
  const back = resume(JSON.parse(capture(s)) as Body, options()).sim;
  if (!back) return 'вылазка не продолжилась';
  // После загрузки герою дают пару секунд защиты, а каким он входит к боссу, пишется заново каждый шаг: это не потери.
  const plain = (it: Sim): string => it.save().replace(/"wardUntil":[\d.]+|"enter":\{[^}]*\}/g, '');
  if (plain(back) === plain(s)) return '';
  const a = s.w.profile as unknown as Record<string, unknown>, b = back.w.profile as unknown as Record<string, unknown>;
  const lost = Object.keys(a).filter((k) => JSON.stringify(a[k]) !== JSON.stringify(b[k]));
  return `после загрузки отличается ${lost.join(', ') || 'мир'}`;
}

export function trace(plan: Plan): Trace {
  readSave(plan.save);
  const found: Found[] = [], play = makePlay(plan, null, '', found), rows: Row[] = [], saves: string[] = [], heroes: Record<string, string> = {};
  let row: Row | null = null, before = { items: [] as string[], beacons: 0, level: 1 };
  const shut = (): void => {
    if (!row) return;
    const s = play.game.s;
    Object.assign(row, { hero: s.w.profile.level, embers: s.w.profile.embers, stage: s.w.mod.campaign.stage, people: people(s) });
    rows.push(row);
    row = null;
  };
  // Первая вылазка начинается без перехода.
  if (play.game.s.w.run.kind === 'campaign') row = blank(play.game.s);
  let worlds = play.game.worlds, last: GameEvent | null = null;
  while (play.step()) {
    const s = play.game.s;
    for (const e of play.game.events) {
      if (e.type === 'beacon' && e.level === '5-3' && e.first) last = e;
      if (e.type === 'travel' && e.spec.kind === 'campaign') {
        // Тот же уровень ещё раз: вылазка не удалась, строка продолжается.
        if (row?.level !== e.spec.level) { if (row) rows.push(row); row = blank(s); heroes[row.level] = JSON.stringify(s.w.profile); }
      }
      if (!row) continue;
      if (e.type === 'embers') { const to = e.amount > 0 ? row.got : row.spent; to[e.why] = (to[e.why] ?? 0) + Math.abs(e.amount); }
      if (e.type === 'pickup' && e.item) {
        const worn = s.loot.find(s.w.profile.worn[e.item.slot]);
        row.items[e.item.rarity]++;
        if (worn && e.item.power > worn.power) row.items.stronger++;
      }
      if (e.type === 'runOver' && s.w.run.kind === 'campaign') {
        const run = play.result.runs.at(-1)!;
        row.tries++;
        row.minutes += run.seconds / 60;
        row.deaths += run.deaths;
      }
      // Лагерь после уровня: что в нём стало и чего в нём не стало.
      if (e.type === 'travel' && e.spec.kind === 'camp') { row.hero = s.w.profile.level; row.embers = s.w.profile.embers; }
    }
    if (s.w.run.kind === 'camp') { if (row) Object.assign(row, { hero: s.w.profile.level, embers: s.w.profile.embers, stage: s.w.mod.campaign.stage, people: people(s) }); }
    if (play.game.worlds !== worlds) {
      worlds = play.game.worlds;
      const now = { items: owned(s), beacons: s.w.profile.beacons[plan.diff], level: s.w.profile.level };
      const gone = before.items.filter((id) => !now.items.includes(id));
      if (gone.length || now.beacons < before.beacons || now.level < before.level) saves.push(`переход в ${s.w.run.level}: пропало ${gone.length} вещей, маяков ${before.beacons} → ${now.beacons}`);
      const bad = saved(s);
      if (bad) saves.push(`переход в ${s.w.run.level}: ${bad}`);
    }
    before = { items: owned(s), beacons: s.w.profile.beacons[plan.diff], level: s.w.profile.level };
  }
  if (row && play.game.s.w.run.kind === 'camp') shut(); else if (row) rows.push(row);
  // Финал: в лагере ждут титры, долг переживает выход, и открыто всё, что обещано за последний маяк.
  if (last && play.result.win) {
    const s = play.game.s;
    owe(s, last);
    if (plan.diff === 'dusk' && !owed(s)) saves.push('после финала титры не ждут');
    const back = resume(JSON.parse(capture(s)) as Body, options()).sim;
    if (!back || owed(back) !== owed(s)) saves.push('долг титров не пережил выход');
    for (const { level, difficulty, gives } of unlocks) if (difficulty === plan.diff && data.levels[level]) for (const id of gives) if (!s.w.profile.unlocked.includes(id)) saves.push(`после финала не открыто ${id}`);
  }
  const p = play.game.s.w.profile, worn = Object.values(p.worn).map((uid) => play.game.s.loot.find(uid)).flatMap((it) => it?.charms ?? []);
  if (play.result.found) found.push(play.result.found);
  return { seed: plan.seed, rows, result: play.result, found, saves, charms: { picked: worn.filter((c) => c.pick >= 0).length, levels: worn.reduce((v, c) => v + c.level, 0) }, profile: JSON.stringify(p), heroes };
}

const mid = (list: number[]): number => (list.length ? [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)] : 0);
const sum = (o: Record<string, number>): number => Object.values(o).reduce((a, b) => a + b, 0);
const range = (list: number[]): string => (Math.min(...list) === Math.max(...list) ? `${Math.round(list[0])}` : `${Math.round(Math.min(...list))}–${Math.round(Math.max(...list))}`);
const SPEND = ['upgrade', 'shop', 'refresh', 'recut', 'transfer', 'decor'];

/** Пределы отчёта из docs/BALANCE.md. Бот не читает и не выбирает вещи, поэтому на Сумерках быстрее человека; слабый сворачивает не ко всем сундукам. */
const LIMITS = { behind: 2, stronger: [2, 4], minutes: { dusk: [6, 10], night: [8, 12], dark: [8, 12] }, found: { weak: [4, 9], other: [6, 9] }, income: { dusk: [0.7, 1.45], night: [1, 1.6], dark: [1, 1.6] } };

export function table(traces: Trace[], bot = 'medium', diff: Difficulty = 'dusk'): string {
  const { behind, stronger, minutes: { [diff]: minutes }, income: { [diff]: income } } = LIMITS, finds = bot.startsWith('weak') ? LIMITS.found.weak : LIMITS.found.other;
  const out = (v: number, [a, b]: number[]): boolean => v < a - 0.05 || v > b + 0.05;
  const levels = [...new Set(traces.flatMap((t) => t.rows.map((r) => r.level)))].sort();
  const lines = [
    '| Уровень | С нужная | С на входе | Вылазок | Мин. за уровень | Гибелей | Уровень героя (ждём) | Вещей: об./редк./лег. (сильнее) | Угольки: пришло / Д | Потрачено | На руках / Д | Этап лагеря |',
    '|---|---|---|---|---|---|---|---|---|---|---|---|',
  ];
  const off: string[] = [];
  for (const level of levels) {
    // За последним уровнем лагеря нет: покупок и запаса там не меряют.
    const end = level === levels.at(-1);
    const list = traces.flatMap((t) => t.rows.filter((r) => r.level === level)), need = list[0].need, d = incomePerRun(need);
    const per = (f: (r: Row) => number): number => mid(list.map(f)), tries = list.reduce((v, r) => v + r.tries, 0);
    const items = (k: keyof Row['items']): number => list.reduce((v, r) => v + r.items[k], 0) / Math.max(1, tries);
    const got = per((r) => sum(r.got) / Math.max(1, r.tries)), found = items('common') + items('rare') + items('legendary');
    lines.push(`| ${level} | ${need} | ${range(list.map((r) => r.power))} | ${(tries / list.length).toFixed(1)} | ${per((r) => r.minutes).toFixed(1)} | ${(list.reduce((v, r) => v + r.deaths, 0) / list.length).toFixed(1)} | ${range(list.map((r) => r.hero))} (${expectedLevel(need).toFixed(0)}) | ${items('common').toFixed(1)}/${items('rare').toFixed(1)}/${items('legendary').toFixed(1)} (${items('stronger').toFixed(1)}) | ${Math.round(got)} / ${Math.round(d)} | ${end ? '—' : Math.round(per((r) => sum(r.spent)))} | ${end ? '—' : (per((r) => r.embers) / d).toFixed(1)} | ${range(list.map((r) => r.stage))} |`);
    if (per((r) => r.power) < need - behind) off.push(`${level}: Сила на входе ${per((r) => r.power).toFixed(0)} ниже нужной ${need}`);
    if (out(found, finds)) off.push(`${level}: вещей за вылазку ${found.toFixed(1)}, в документе ${finds.join('–')}`);
    if (out(items('stronger'), stronger)) off.push(`${level}: сильнее надетой ${items('stronger').toFixed(1)}, в документе ${stronger.join('–')}`);
    if (out(got / d, income)) off.push(`${level}: угольков за вылазку ${(got / d).toFixed(2)} Д, в документе ${income.join('–')}`);
    const most = Math.max(...list.map((r) => r.embers));
    if (!end && most > 4 * d) off.push(`${level}: запас до ${(most / d).toFixed(1)} доходов, в документе не больше 4`);
    const time = per((r) => r.minutes / Math.max(1, r.tries));
    if (out(time, minutes)) off.push(`${level}: вылазка ${time.toFixed(1)} мин, в документе ${minutes.join('–')}`);
  }
  for (const t of traces) {
    let dry = 0;
    for (const r of t.rows.slice(0, -1)) { dry = r.embers ? 0 : dry + 1; if (dry === 3) off.push(`зерно ${t.seed}: на нуле три уровня подряд, по ${r.level}`); }
  }
  const all = traces.flatMap((t) => t.rows), total = (k: keyof Row['items']): number => all.reduce((v, r) => v + r.items[k], 0);
  const found = total('common') + total('rare') + total('legendary'), pct = (n: number): string => `${Math.round((100 * n) / Math.max(1, found))}%`;
  const spent = SPEND.map((why) => [why, all.reduce((v, r) => v + (r.spent[why] ?? 0), 0)] as const);
  const came: Record<string, number> = {};
  for (const r of all) for (const [k, v] of Object.entries(r.got)) came[k] = (came[k] ?? 0) + v;
  const whole = sum(came), paid = spent.reduce((v, [, n]) => v + n, 0);
  const seeds = traces.map((t) => {
    const last = t.rows.at(-1)!;
    const slow = t.rows.reduce((a, b) => (b.minutes > a.minutes ? b : a));
    return `| ${t.seed} | ${t.result.win ? 'да' : 'нет'} | ${(t.result.seconds / 3600).toFixed(2)} | ${slow.level}: ${slow.minutes.toFixed(0)} | ${t.rows.reduce((v, r) => v + r.tries, 0)} | ${last.hero} | ${last.people.join(', ')} | ${last.stage} | ${t.charms.picked} / ${t.charms.levels} | ${t.saves.length ? t.saves.join('; ') : 'цело'} |`;
  });
  return `${lines.join('\n')}

Числа в строке: середина по зёрнам, «пришло» на одну вылазку. Д = 1000 × 1,03^С.

С первой попытки пройдено ${Math.round((100 * all.filter((r) => r.tries === 1).length) / all.length)}% уровней (в документе у среднего бота на Сумерках 80–90%).
Редкость всего найденного: обычных ${pct(total('common'))}, редких ${pct(total('rare'))}, легендарных ${pct(total('legendary'))} (${found} вещей). У элитных и стражей редкая выпадает в 9 случаях из 10, поэтому доля обычных меньше табличных 70%.
Угольки пришли: ${Object.entries(came).map(([k, v]) => `${k} ${Math.round((100 * v) / whole)}%`).join(', ')}.
Потрачены (${Math.round((100 * paid) / whole)}% пришедшего): ${spent.map(([k, v]) => `${k} ${Math.round((100 * v) / Math.max(1, paid))}%`).join(', ')}.

| Зерно | Дошёл | Часов | Дольше всего, мин | Вылазок | Уровень | Жители | Этап | Чары надетого: выбрано / ступеней | Сохранение |
|---|---|---|---|---|---|---|---|---|---|
${seeds.join('\n')}

## Вне чисел docs/BALANCE.md

${off.length ? off.map((o) => `- ${o}`).join('\n') : 'нет'}`;
}

/** Бездна и испытания: строка на вылазку. */
export function trips(traces: Trace[]): string {
  return `| Зерно | Дошёл | Где | Исход | Мин | Гибель от | Сохранение |\n|---|---|---|---|---|---|---|\n${traces.flatMap((t) => t.result.runs.map((r, i) => `| ${t.seed} | ${t.result.win ? 'да' : 'нет'} | ${r.level} ${r.diff}, Р ${Math.round(r.need)}, С ${Math.round(r.power)} | ${r.over} | ${(r.seconds / 60).toFixed(0)} | ${i ? '' : Object.entries(t.result.deaths).map(([k, n]) => `${k} ${n}`).join(', ')} | ${t.saves.join('; ') || 'цело'} |`)).join('\n')}`;
}

if (!isMainThread && parentPort) {
  const port = parentPort;
  port.on('message', (plan: Plan) => port.postMessage(trace(plan)));
}

if (isMainThread && import.meta.main) {
  const { values: o } = parseArgs({ options: { seeds: { type: 'string', default: '5' }, threads: { type: 'string', default: '3' }, until: { type: 'string', default: '9' }, diff: { type: 'string', default: 'dusk' }, bot: { type: 'string', default: 'medium' }, scene: { type: 'string', default: 'campaign' }, save: { type: 'string', default: '' }, heroes: { type: 'string', default: '' }, keep: { type: 'string', default: '' }, out: { type: 'string', default: '.cache/campaign' } } });
  const plans = Array.from({ length: Number(o.seeds) }, (_, i) => readPlan([`scene=${o.scene}`, ...(o.save ? [`save=${o.save}/${i + 1}.json`] : []), `diff=${o.diff}`, `bot=${o.bot}`, `seed=${i + 1}`, `until=${o.until}`])).filter((p) => !p.save || existsSync(p.save) || void console.log(`зерно ${p.seed}: нет ${p.save}`));
  const traces: Trace[] = [];
  let at = 0;
  const line = (): Promise<void> => new Promise((ok, fail) => {
    const w = new Worker(new URL(import.meta.url));
    const next = (): void => { if (at < plans.length) w.postMessage(plans[at++]); else { ok(); void w.terminate(); } };
    w.on('message', (t: Trace) => { traces.push(t); if (o.keep && t.result.win) writeFileSync(`${o.keep}/${t.seed}.json`, t.profile); if (o.heroes) for (const [level, hero] of Object.entries(t.heroes)) { const dir = `${o.heroes}/${level}-${o.diff}`; mkdirSync(dir, { recursive: true }); writeFileSync(`${dir}/${t.seed}.json`, hero); } console.log(`зерно ${t.seed}: ${t.result.win ? 'дошёл' : 'нет'}, ${(t.result.seconds / 3600).toFixed(2)} ч, находок ${t.found.length}, сохранений с ошибкой ${t.saves.length}`); next(); });
    w.on('error', fail);
    next();
  });
  if (o.keep) mkdirSync(o.keep, { recursive: true });
  await Promise.all(Array.from({ length: Math.min(Number(o.threads), plans.length) }, line));
  traces.sort((a, b) => a.seed - b.seed);
  // run.ts в потоке сам слушает задания, поэтому берётся только здесь.
  const { faultsOf } = await import('./run.ts');
  const bad = traces.flatMap((t) => t.found.map((f): Result => ({ ...t.result, found: f, steps: f.step })));
  const text = `# Кампания подряд: ${o.bot}, ${o.diff}, ${o.scene === 'campaign' ? `${o.until} маяков` : o.scene}, зёрна 1–${o.seeds}\n\n${o.scene === 'campaign' ? table(traces, o.bot, o.diff as Difficulty) : trips(traces)}\n\n## Ошибки\n\n${faultsOf(bad) || 'нет'}\n`;
  mkdirSync(o.out, { recursive: true });
  writeFileSync(`${o.out}/report.md`, text);
  // Сводка прогона машине: по ней собирают отчёт.
  writeFileSync(`${o.out}/runs.json`, JSON.stringify(traces.map(({ profile: _, heroes: __, ...t }) => ({ ...t, result: { ...t.result, record: '', met: {} } }))));
  console.log(text);
  process.exitCode = bad.length || traces.some((t) => t.saves.length) ? 1 : 0;
}
