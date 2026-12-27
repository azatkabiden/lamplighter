// node tools/bot/campaign.ts [--seeds 5] [--threads 3] [--until 9] [--diff dusk] [--bot medium] [--scene campaign|abyss|trial] [--save folder] [--keep folder] [--heroes folder] [--out folder]
// --keep: put progress of those who made it into folder; --save: start with progress from it, seed to seed. Abyss and trials don't start without --save.
// --heroes: heroes entering each level, folder/level-difficulty/seed.json, for tools/balance/climb.ts heroes=folder.
// Campaign in a row with one profile: levels with camp between. Growth table vs docs/BALANCE.md in .cache/campaign/report.md.
// The watchdog checks items and embers aren't lost; here also the save at each transition. Draft of T92.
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


/** Level and camp after it. */
interface Row {
  level: string; need: number; tries: number; minutes: number; deaths: number;
  /** On level entry. */
  power: number;
  /** Before leaving camp. */
  hero: number; embers: number; stage: number; people: string[];
  items: { common: number; rare: number; legendary: number; stronger: number };
  /** Embers: where they came from and went. */
  got: Record<string, number>; spent: Record<string, number>;
}
export interface Trace { seed: number; rows: Row[]; result: Result; found: Found[]; saves: string[]; charms: { picked: number; levels: number }; /** Progress at the end, as text. */ profile: string; /** What the hero was leaving camp for each level, as text. */ heroes: Record<string, string> }

const people = (s: Sim): string[] => s.w.profile.unlocked.filter((id) => id.startsWith('person:')).map((id) => id.slice(7));
/** Without those awaiting salvage: on the way they'd rightly melt. */
const owned = (s: Sim): string[] => [...s.w.profile.bag, ...s.w.profile.chest, ...s.w.profile.wagon].map((it) => it.uid).filter((uid) => !s.w.profile.parts.loot?.scrap?.uids.includes(uid));
const blank = (s: Sim): Row => ({ level: s.w.run.level, need: s.w.run.power, tries: 0, minutes: 0, deaths: 0, power: s.hero.power(), hero: 0, embers: 0, stage: 0, people: [], items: { common: 0, rare: 0, legendary: 0, stronger: 0 }, got: {}, spent: {} });

/** Closed the game at a transition and reopened: world and progress the same. */
function saved(s: Sim): string {
  const back = resume(JSON.parse(capture(s)) as Body, options()).sim;
  if (!back) return 'the run did not resume';
  // After load the hero gets a couple of seconds of protection, and how they enter the boss is rewritten every tick: not losses.
  const plain = (it: Sim): string => it.save().replace(/"wardUntil":[\d.]+|"enter":\{[^}]*\}/g, '');
  if (plain(back) === plain(s)) return '';
  const a = s.w.profile as unknown as Record<string, unknown>, b = back.w.profile as unknown as Record<string, unknown>;
  const lost = Object.keys(a).filter((k) => JSON.stringify(a[k]) !== JSON.stringify(b[k]));
  return `after loading ${lost.join(', ') || 'peace'} differs`;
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
  // The first run starts without a transition.
  if (play.game.s.w.run.kind === 'campaign') row = blank(play.game.s);
  let worlds = play.game.worlds, last: GameEvent | null = null;
  while (play.step()) {
    const s = play.game.s;
    for (const e of play.game.events) {
      if (e.type === 'beacon' && e.level === '5-3' && e.first) last = e;
      if (e.type === 'travel' && e.spec.kind === 'campaign') {
        // Same level again: the run failed, the row continues.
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
      // Camp after level: what came and what didn't.
      if (e.type === 'travel' && e.spec.kind === 'camp') { row.hero = s.w.profile.level; row.embers = s.w.profile.embers; }
    }
    if (s.w.run.kind === 'camp') { if (row) Object.assign(row, { hero: s.w.profile.level, embers: s.w.profile.embers, stage: s.w.mod.campaign.stage, people: people(s) }); }
    if (play.game.worlds !== worlds) {
      worlds = play.game.worlds;
      const now = { items: owned(s), beacons: s.w.profile.beacons[plan.diff], level: s.w.profile.level };
      const gone = before.items.filter((id) => !now.items.includes(id));
      if (gone.length || now.beacons < before.beacons || now.level < before.level) saves.push(`transition to ${s.w.run.level}: ${gone.length} items lost, beacons ${before.beacons} → ${now.beacons}`);
      const bad = saved(s);
      if (bad) saves.push(`transition to ${s.w.run.level}: ${bad}`);
    }
    before = { items: owned(s), beacons: s.w.profile.beacons[plan.diff], level: s.w.profile.level };
  }
  if (row && play.game.s.w.run.kind === 'camp') shut(); else if (row) rows.push(row);
  // Finale: credits await in camp, debt survives exit, and everything promised for the last beacon is open.
  if (last && play.result.win) {
    const s = play.game.s;
    owe(s, last);
    if (plan.diff === 'dusk' && !owed(s)) saves.push('after the finale the credits are not waiting');
    const back = resume(JSON.parse(capture(s)) as Body, options()).sim;
    if (!back || owed(back) !== owed(s)) saves.push('the credits debt did not survive quitting');
    for (const { level, difficulty, gives } of unlocks) if (difficulty === plan.diff && data.levels[level]) for (const id of gives) if (!s.w.profile.unlocked.includes(id)) saves.push(`after the finale ${id} is not unlocked`);
  }
  const p = play.game.s.w.profile, worn = Object.values(p.worn).map((uid) => play.game.s.loot.find(uid)).flatMap((it) => it?.charms ?? []);
  if (play.result.found) found.push(play.result.found);
  return { seed: plan.seed, rows, result: play.result, found, saves, charms: { picked: worn.filter((c) => c.pick >= 0).length, levels: worn.reduce((v, c) => v + c.level, 0) }, profile: JSON.stringify(p), heroes };
}

const mid = (list: number[]): number => (list.length ? [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)] : 0);
const sum = (o: Record<string, number>): number => Object.values(o).reduce((a, b) => a + b, 0);
const range = (list: number[]): string => (Math.min(...list) === Math.max(...list) ? `${Math.round(list[0])}` : `${Math.round(Math.min(...list))}–${Math.round(Math.max(...list))}`);
const SPEND = ['upgrade', 'shop', 'refresh', 'recut', 'transfer', 'decor'];

/** Report limits from docs/BALANCE.md. The bot doesn't read and pick items, so on Dusk it's faster than a human; weak doesn't detour to all chests. */
const LIMITS = { behind: 2, stronger: [2, 4], minutes: { dusk: [6, 10], night: [8, 12], dark: [8, 12] }, found: { weak: [4, 9], other: [6, 9] }, income: { dusk: [0.7, 1.45], night: [1, 1.6], dark: [1, 1.6] } };

export function table(traces: Trace[], bot = 'medium', diff: Difficulty = 'dusk'): string {
  const { behind, stronger, minutes: { [diff]: minutes }, income: { [diff]: income } } = LIMITS, finds = bot.startsWith('weak') ? LIMITS.found.weak : LIMITS.found.other;
  const out = (v: number, [a, b]: number[]): boolean => v < a - 0.05 || v > b + 0.05;
  const levels = [...new Set(traces.flatMap((t) => t.rows.map((r) => r.level)))].sort();
  const lines = [
    '| Level | Power needed | Power on entry | Runs | Min. per level | Deaths | Hero level (expected) | Items: com./rare/leg. (stronger) | Embers: came / D | Spent | In hand / D | Camp stage |',
    '|---|---|---|---|---|---|---|---|---|---|---|---|',
  ];
  const off: string[] = [];
  for (const level of levels) {
    // No camp after the last level: purchases and stock aren't measured there.
    const end = level === levels.at(-1);
    const list = traces.flatMap((t) => t.rows.filter((r) => r.level === level)), need = list[0].need, d = incomePerRun(need);
    const per = (f: (r: Row) => number): number => mid(list.map(f)), tries = list.reduce((v, r) => v + r.tries, 0);
    const items = (k: keyof Row['items']): number => list.reduce((v, r) => v + r.items[k], 0) / Math.max(1, tries);
    const got = per((r) => sum(r.got) / Math.max(1, r.tries)), found = items('common') + items('rare') + items('legendary');
    lines.push(`| ${level} | ${need} | ${range(list.map((r) => r.power))} | ${(tries / list.length).toFixed(1)} | ${per((r) => r.minutes).toFixed(1)} | ${(list.reduce((v, r) => v + r.deaths, 0) / list.length).toFixed(1)} | ${range(list.map((r) => r.hero))} (${expectedLevel(need).toFixed(0)}) | ${items('common').toFixed(1)}/${items('rare').toFixed(1)}/${items('legendary').toFixed(1)} (${items('stronger').toFixed(1)}) | ${Math.round(got)} / ${Math.round(d)} | ${end ? '—' : Math.round(per((r) => sum(r.spent)))} | ${end ? '—' : (per((r) => r.embers) / d).toFixed(1)} | ${range(list.map((r) => r.stage))} |`);
    if (per((r) => r.power) < need - behind) off.push(`${level}: Power on entry ${per((r) => r.power).toFixed(0)} below the needed ${need}`);
    if (out(found, finds)) off.push(`${level}: items per run ${found.toFixed(1)}, in the document ${finds.join('–')}`);
    if (out(items('stronger'), stronger)) off.push(`${level}: stronger than equipped ${items('stronger').toFixed(1)}, in the document ${stronger.join('–')}`);
    if (out(got / d, income)) off.push(`${level}: embers per run ${(got / d).toFixed(2)} D, in the document ${income.join('–')}`);
    const most = Math.max(...list.map((r) => r.embers));
    if (!end && most > 4 * d) off.push(`${level}: reserve up to ${(most / d).toFixed(1)} incomes, in the document no more than 4`);
    const time = per((r) => r.minutes / Math.max(1, r.tries));
    if (out(time, minutes)) off.push(`${level}: run ${time.toFixed(1)} min, in the document ${minutes.join('–')}`);
  }
  for (const t of traces) {
    let dry = 0;
    for (const r of t.rows.slice(0, -1)) { dry = r.embers ? 0 : dry + 1; if (dry === 3) off.push(`seed ${t.seed}: at zero three levels in a row, ${r.level} each`); }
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
    return `| ${t.seed} | ${t.result.win ? 'yes' : 'none'} | ${(t.result.seconds / 3600).toFixed(2)} | ${slow.level}: ${slow.minutes.toFixed(0)} | ${t.rows.reduce((v, r) => v + r.tries, 0)} | ${last.hero} | ${last.people.join(', ')} | ${last.stage} | ${t.charms.picked} / ${t.charms.levels} | ${t.saves.length ? t.saves.join('; ') : 'intact'} |`;
  });
  return `${lines.join('\n')}

Numbers in a row: median over seeds, “came” is per run. D = 1000 × 1.03^P.

${Math.round((100 * all.filter((r) => r.tries === 1).length) / all.length)}% of levels cleared on the first try (the document says 80–90% for the average bot on Dusk).
Rarity of everything found: common ${pct(total('common'))}, rare ${pct(total('rare'))}, legendary ${pct(total('legendary'))} (${found} items). Elites and guardians drop rare in 9 cases out of 10, so the share of common is below the table 70%.
Embers came from: ${Object.entries(came).map(([k, v]) => `${k} ${Math.round((100 * v) / whole)}%`).join(', ')}.
Spent (${Math.round((100 * paid) / whole)}% of income): ${spent.map(([k, v]) => `${k} ${Math.round((100 * v) / Math.max(1, paid))}%`).join(', ')}.

| Seed | Reached | Hours | Longest, min | Runs | Level | Folks | Stage | Equipped charms: chosen / ranks | Save |
|---|---|---|---|---|---|---|---|---|---|
${seeds.join('\n')}

## Beyond the numbers of docs/BALANCE.md

${off.length ? off.map((o) => `- ${o}`).join('\n') : 'none'}`;
}

/** Abyss and trials: a row per run. */
export function trips(traces: Trace[]): string {
  return `| Seed | Reached | Where | Outcome | Min | Deaths to | Save |\n|---|---|---|---|---|---|---|\n${traces.flatMap((t) => t.result.runs.map((r, i) => `| ${t.seed} | ${t.result.win ? 'yes' : 'none'} | ${r.level} ${r.diff}, L ${Math.round(r.need)}, P ${Math.round(r.power)} | ${r.over} | ${(r.seconds / 60).toFixed(0)} | ${i ? '' : Object.entries(t.result.deaths).map(([k, n]) => `${k} ${n}`).join(', ')} | ${t.saves.join('; ') || 'intact'} |`)).join('\n')}`;
}

if (!isMainThread && parentPort) {
  const port = parentPort;
  port.on('message', (plan: Plan) => port.postMessage(trace(plan)));
}

if (isMainThread && import.meta.main) {
  const { values: o } = parseArgs({ options: { seeds: { type: 'string', default: '5' }, threads: { type: 'string', default: '3' }, until: { type: 'string', default: '9' }, diff: { type: 'string', default: 'dusk' }, bot: { type: 'string', default: 'medium' }, scene: { type: 'string', default: 'campaign' }, save: { type: 'string', default: '' }, heroes: { type: 'string', default: '' }, keep: { type: 'string', default: '' }, out: { type: 'string', default: '.cache/campaign' } } });
  const plans = Array.from({ length: Number(o.seeds) }, (_, i) => readPlan([`scene=${o.scene}`, ...(o.save ? [`save=${o.save}/${i + 1}.json`] : []), `diff=${o.diff}`, `bot=${o.bot}`, `seed=${i + 1}`, `until=${o.until}`])).filter((p) => !p.save || existsSync(p.save) || void console.log(`seed ${p.seed}: no ${p.save}`));
  const traces: Trace[] = [];
  let at = 0;
  const line = (): Promise<void> => new Promise((ok, fail) => {
    const w = new Worker(new URL(import.meta.url));
    const next = (): void => { if (at < plans.length) w.postMessage(plans[at++]); else { ok(); void w.terminate(); } };
    w.on('message', (t: Trace) => { traces.push(t); if (o.keep && t.result.win) writeFileSync(`${o.keep}/${t.seed}.json`, t.profile); if (o.heroes) for (const [level, hero] of Object.entries(t.heroes)) { const dir = `${o.heroes}/${level}-${o.diff}`; mkdirSync(dir, { recursive: true }); writeFileSync(`${dir}/${t.seed}.json`, hero); } console.log(`seed ${t.seed}: ${t.result.win ? 'reached' : 'none'}, ${(t.result.seconds / 3600).toFixed(2)} h, finds ${t.found.length}, saves with an error ${t.saves.length}`); next(); });
    w.on('error', fail);
    next();
  });
  if (o.keep) mkdirSync(o.keep, { recursive: true });
  await Promise.all(Array.from({ length: Math.min(Number(o.threads), plans.length) }, line));
  traces.sort((a, b) => a.seed - b.seed);
  // run.ts in a thread listens for tasks itself, so imported only here.
  const { faultsOf } = await import('./run.ts');
  const bad = traces.flatMap((t) => t.found.map((f): Result => ({ ...t.result, found: f, steps: f.step })));
  const text = `# Campaign in a row: ${o.bot}, ${o.diff}, ${o.scene === 'campaign' ? `${o.until} beacons` : o.scene}, seeds 1–${o.seeds}\n\n${o.scene === 'campaign' ? table(traces, o.bot, o.diff as Difficulty) : trips(traces)}\n\n## Errors\n\n${faultsOf(bad) || 'none'}\n`;
  mkdirSync(o.out, { recursive: true });
  writeFileSync(`${o.out}/report.md`, text);
  // Run summary for a machine: reports are built from it.
  writeFileSync(`${o.out}/runs.json`, JSON.stringify(traces.map(({ profile: _, heroes: __, ...t }) => ({ ...t, result: { ...t.result, record: '', met: {} } }))));
  console.log(text);
  process.exitCode = bad.length || traces.some((t) => t.saves.length) ? 1 : 0;
}
