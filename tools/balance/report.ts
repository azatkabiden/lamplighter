import { data } from '../../src/data/index.ts';
import { nameBuild, nameOf } from './build.ts';
import { DIFF } from './trips.ts';
import type { BossRow, Trip } from './trips.ts';
import { num, pct } from './probe.ts';
import type { Finding, Row } from './probe.ts';
import type { Found, Rung } from './search.ts';
import { needed } from './stats.ts';

export interface Report {
  title: string; version: string; seed: number; minutes: number; runs: number;
  findings: Finding[]; rows: Row[]; pairs: number; found: Found | null; steps: { build: string; rows: Rung[] }[] | null;
  trips: { trips: Trip[]; long: string[]; broken: string[] } | null; bosses: { rows: BossRow[]; broken: string[] } | null; waiting: string[]; skipped: string[];
}
const range = (f: Finding): string => (f.lo > -Infinity && f.lo && f.hi < Infinity ? `${num(f.lo)}–${num(f.hi)}` : f.hi < Infinity && f.hi ? `up to ${num(f.hi)}` : f.lo > -Infinity && f.lo ? `from ${num(f.lo)}` : '');
const how = (repeat: string): string => (repeat.startsWith('node ') ? repeat : `node tools/balance/run.ts ${repeat}`);
export const order = (l: Finding[]): Finding[] => [...l].sort((a, b) => Math.abs(b.off) - Math.abs(a.off));
export function line(f: Finding): string {
  const value = f.got ? `**${num(f.got.v, 3)}**${f.got.err > 0 ? ` ± ${num(f.got.err, 3)}` : ''}, limit ${range(f)}, ${f.off > 0 ? 'more' : 'less'} by ${pct(Math.abs(f.off)).slice(1)}` : f.text;
  const names = f.id.split('+').map(nameOf).join(' + ');
  return `- ${names === f.id ? '' : `**${names}** (\`${f.id}\`), `}${f.title}: ${value}.${f.advice ? ` Suggestion: ${f.advice}.` : ''} \`${how(f.repeat)}\``;
}

export function write(r: Report): string {
  const part = (level: Finding['level']): Finding[] => order(r.findings.filter((f) => f.level === level)), out: string[] = [`# ${r.title}`, ''];
  const law = part('law'), note = part('note'), edge = part('edge');
  out.push(`Version: ${r.version}. Seed ${r.seed}. Measurements ${r.runs} in ${num(r.minutes, 1)} min. Numbers checked: ${r.rows.length}, pairs: ${r.pairs}.`, '');
  out.push(`Outside BALANCE limits: ${law.length}. Remarks by own measures: ${note.length}. Right on the limit: ${edge.length}. Each finding is confirmed by a second measurement on other seeds.`, '');
  const block = (title: string, about: string, list: string[]): void => { if (list.length) out.push(`## ${title}`, '', ...(about ? [about, ''] : []), ...list, ''); };
  block('Outside BALANCE limits', '', law.map(line));
  block('Remarks', 'BALANCE has no limit for them, the measure is our own (`tools/balance/norms.ts`, OWN).', note.map(line));
  block('No margin', 'Inside the limit, but closer than 1.5% to it: any nearby tweak will break it.', edge.map(line));
  if (r.found) {
    const { rows, medianBoss, medianQuick } = r.found, top = (l: typeof rows, by: 'quick' | 'boss'): typeof rows => [...l].sort((a, b) => b[by] - a[by]).slice(0, 3), row = (x: (typeof rows)[number]): string => `| ${nameBuild(x.build)} | ${x.how} | ${num(x.quick / medianQuick)} | ${num(x.boss / medianBoss)} | ${x.cost ? `${num(x.cost.v)} ± ${num(x.cost.err)}` : '—'} | ${x.alive === undefined ? '—' : `${num(x.alive * 100, 0)}%`} |`;
    const list = [...new Set([...top(rows, 'quick'), ...top(rows, 'boss'), ...rows.filter((x) => x.cost).sort((a, b) => b.cost!.v - a.cost!.v).slice(0, 3)])];
    out.push('## Builds', '', `The search checked ${r.found.tried} builds. Median: ${rows.filter((x) => x.how === 'random').length} random sensible ones. Limit: the best up to 1.30, the worst sensible from 0.75.${r.found.agree === null ? '' : ` The quick measure agrees with bot fights at ${num(r.found.agree)} (1 fully, 0 not at all).`}`, '', '| Build | Source | Crowd and survivability, stand | Boss, stand | Bot fights | Survived |', '|---|---|---|---|---|---|', ...list.map(row), '');
  }
  for (const s of r.steps ?? []) out.push('## Ladder', '', `How many times weaker “${nameBuild(s.build)}” is if one item is taken out.`, '', '| Item | Boss | Crowd | Survivability under siege |', '|---|---|---|---|', ...s.rows.map((x) => `| ${nameOf(x.id)} | ${num(x.boss.v)} | ${num(x.pack.v)} | ${num(x.live.v)} |`), '');
  if (r.bosses) {
    out.push('## Bosses', '', 'Average bot on a flat arena. Limit 90–150 s.', '', '| Boss | Difficulty | Wins | Seconds |', '|---|---|---|---|', ...r.bosses.rows.map((b) => `| ${data.bosses[b.id].name} | ${DIFF[b.diff]} | ${b.wins} of ${b.runs} | ${b.wins ? num(b.seconds, 0) : '—'} |`), '');
    block('Boss fights cut off by the watchdog', 'Not counted.', r.bosses.broken.map((x) => `- ${x}`));
  }
  if (r.trips) {
    out.push('## Bots by level', '', '| Who | Runs | Reached | No deaths, 95% | Minutes |', '|---|---|---|---|---|', ...r.trips.trips.map((t) => `| ${t.bot}, ${DIFF[t.diff]}${t.gear ? `, Power ${t.gear}` : ''} | ${t.runs} | ${t.wins} | ${t.range} | ${num(t.minutes, 1)} |`), '');
    block('Long fights with a single foe', '', r.trips.long.map((x) => `- ${x}`));
    block('Runs cut off by the watchdog', 'Not counted.', r.trips.broken.slice(0, 8).map((x) => `- ${x}`));
  }
  // Item with the same number as an empty slot: stands don't see it, and wouldn't see imba in it.
  const alone = r.rows.filter((x) => /against (its own family|an empty slot)/.test(x.what)), blind = [...new Set(alone.map((x) => x.id))].filter((id) => alone.every((x) => x.id !== id || Math.abs(x.v - 1) < 0.003));
  block('Not visible on stands', 'Numbers are the same as without the item: its job is in running, rolling, shooting or a special case. Overpowered ones are not ruled out here, judge by bot fights and by hand.', blind.length ? [`- ${blind.map(nameOf).join(', ')}.`] : []);
  block('What is not in the game yet', 'Not measured, this is not zero.', r.waiting.map((x) => `- ${x}.`));
  block('Not counted in this run', '', r.skipped.map((x) => `- ${x}`));
  const noisy = [...r.rows].filter((x) => x.cv > 0.01 && Number.isFinite(x.cv)).sort((a, b) => b.cv - a.cv), pick = noisy.filter((x, i) => noisy.findIndex((y) => y.what.split(':')[0].split(',')[0] === x.what.split(':')[0].split(',')[0]) === i).slice(0, 6);
  block('How many runs are needed', 'So that a 5% difference is not noise. The noisiest measures, fewer is enough for the rest.', pick.map((x) => `- ${x.what.slice(0, 90)}: run spread ${num(x.cv * 100, 0)}%, needs ${needed(x.cv)}, had ${x.n}`));
  return `${out.join('\n').trimEnd()}\n`;
}
/** Report round trip: redraw a finished run without recomputing. */
export const pack = (r: Report): string => JSON.stringify(r);
export function unpack(text: string): Report {
  const r = JSON.parse(text) as Report;
  // No bound: in JSON infinity becomes null.
  for (const x of [...r.rows, ...r.findings]) { x.lo ??= -Infinity; x.hi ??= Infinity; }
  return r;
}
export const table = (rows: Row[]): string => ['what	measurement	value	error	runs	spread	from	to	needed for 5%', ...rows.map((r) => [r.id, r.what, r.v.toFixed(4), r.err.toFixed(4), r.n, r.cv.toFixed(4), Number.isFinite(r.lo ?? NaN) ? r.lo.toFixed(3) : '', Number.isFinite(r.hi ?? NaN) ? r.hi.toFixed(3) : '', r.cv ? needed(r.cv) : 1].join('\t'))].join('\n');
