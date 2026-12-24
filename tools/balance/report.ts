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
const range = (f: Finding): string => (f.lo > -Infinity && f.lo && f.hi < Infinity ? `${num(f.lo)}–${num(f.hi)}` : f.hi < Infinity && f.hi ? `до ${num(f.hi)}` : f.lo > -Infinity && f.lo ? `от ${num(f.lo)}` : '');
const how = (repeat: string): string => (repeat.startsWith('node ') ? repeat : `node tools/balance/run.ts ${repeat}`);
export const order = (l: Finding[]): Finding[] => [...l].sort((a, b) => Math.abs(b.off) - Math.abs(a.off));
export function line(f: Finding): string {
  const value = f.got ? `**${num(f.got.v, 3)}**${f.got.err > 0 ? ` ± ${num(f.got.err, 3)}` : ''}, граница ${range(f)}, ${f.off > 0 ? 'больше' : 'меньше'} на ${pct(Math.abs(f.off)).slice(1)}` : f.text;
  const names = f.id.split('+').map(nameOf).join(' + ');
  return `- ${names === f.id ? '' : `**${names}** (\`${f.id}\`), `}${f.title}: ${value}.${f.advice ? ` Предложение: ${f.advice}.` : ''} \`${how(f.repeat)}\``;
}

export function write(r: Report): string {
  const part = (level: Finding['level']): Finding[] => order(r.findings.filter((f) => f.level === level)), out: string[] = [`# ${r.title}`, ''];
  const law = part('law'), note = part('note'), edge = part('edge');
  out.push(`Версия: ${r.version}. Зерно ${r.seed}. Замеров ${r.runs} за ${num(r.minutes, 1)} мин. Проверено чисел: ${r.rows.length}, пар: ${r.pairs}.`, '');
  out.push(`Вне границ BALANCE: ${law.length}. Замечаний по своим меркам: ${note.length}. На самой границе: ${edge.length}. Каждая находка подтверждена вторым замером на других зёрнах.`, '');
  const block = (title: string, about: string, list: string[]): void => { if (list.length) out.push(`## ${title}`, '', ...(about ? [about, ''] : []), ...list, ''); };
  block('Вне границ BALANCE', '', law.map(line));
  block('Замечания', 'Границы для них в BALANCE нет, мерка своя (`tools/balance/norms.ts`, OWN).', note.map(line));
  block('Без запаса', 'Внутри границы, но ближе 1,5% к ней: любая правка рядом её сломает.', edge.map(line));
  if (r.found) {
    const { rows, medianBoss, medianQuick } = r.found, top = (l: typeof rows, by: 'quick' | 'boss'): typeof rows => [...l].sort((a, b) => b[by] - a[by]).slice(0, 3), row = (x: (typeof rows)[number]): string => `| ${nameBuild(x.build)} | ${x.how} | ${num(x.quick / medianQuick)} | ${num(x.boss / medianBoss)} | ${x.cost ? `${num(x.cost.v)} ± ${num(x.cost.err)}` : '—'} | ${x.alive === undefined ? '—' : `${num(x.alive * 100, 0)}%`} |`;
    const list = [...new Set([...top(rows, 'quick'), ...top(rows, 'boss'), ...rows.filter((x) => x.cost).sort((a, b) => b.cost!.v - a.cost!.v).slice(0, 3)])];
    out.push('## Сборки', '', `Поиск проверил ${r.found.tried} сборок. Середина: ${rows.filter((x) => x.how === 'случайная').length} случайных разумных. Граница: лучшая до 1,30, худшая разумная от 0,75.${r.found.agree === null ? '' : ` Быстрая мерка согласуется с боями ботов на ${num(r.found.agree)} (1 полностью, 0 никак).`}`, '', '| Сборка | Откуда | Толпа и живучесть, стенд | Босс, стенд | Бои бота | Выжил |', '|---|---|---|---|---|---|', ...list.map(row), '');
  }
  for (const s of r.steps ?? []) out.push('## Лестница', '', `Во сколько раз слабее «${nameBuild(s.build)}», если вынуть одну вещь.`, '', '| Вещь | Босс | Толпа | Живучесть в осаде |', '|---|---|---|---|', ...s.rows.map((x) => `| ${nameOf(x.id)} | ${num(x.boss.v)} | ${num(x.pack.v)} | ${num(x.live.v)} |`), '');
  if (r.bosses) {
    out.push('## Боссы', '', 'Средний бот на ровной арене. Граница 90–150 с.', '', '| Босс | Сложность | Победы | Секунд |', '|---|---|---|---|', ...r.bosses.rows.map((b) => `| ${data.bosses[b.id].name} | ${DIFF[b.diff]} | ${b.wins} из ${b.runs} | ${b.wins ? num(b.seconds, 0) : '—'} |`), '');
    block('Бои с боссами, прерванные сторожем', 'В счёт не вошли.', r.bosses.broken.map((x) => `- ${x}`));
  }
  if (r.trips) {
    out.push('## Боты по уровням', '', '| Кто | Вылазок | Дошёл | Без гибели, 95% | Минут |', '|---|---|---|---|---|', ...r.trips.trips.map((t) => `| ${t.bot}, ${DIFF[t.diff]}${t.gear ? `, Сила ${t.gear}` : ''} | ${t.runs} | ${t.wins} | ${t.range} | ${num(t.minutes, 1)} |`), '');
    block('Долгие бои с одним врагом', '', r.trips.long.map((x) => `- ${x}`));
    block('Прогоны, прерванные сторожем', 'В счёт не вошли.', r.trips.broken.slice(0, 8).map((x) => `- ${x}`));
  }
  // Вещь с тем же числом, что и пустое место: стенды её не видят, и имбу в ней тоже не увидели бы.
  const alone = r.rows.filter((x) => /против (своего семейства|пустого места)/.test(x.what)), blind = [...new Set(alone.map((x) => x.id))].filter((id) => alone.every((x) => x.id !== id || Math.abs(x.v - 1) < 0.003));
  block('Не видно на стендах', 'Числа те же, что без вещи: её дело в беге, перекате, выстрелах или особом случае. Имбы здесь не исключены, судить по боям ботов и руками.', blind.length ? [`- ${blind.map(nameOf).join(', ')}.`] : []);
  block('Чего ещё нет в игре', 'Не измерено, это не ноль.', r.waiting.map((x) => `- ${x}.`));
  block('Не считалось в этом прогоне', '', r.skipped.map((x) => `- ${x}`));
  const noisy = [...r.rows].filter((x) => x.cv > 0.01 && Number.isFinite(x.cv)).sort((a, b) => b.cv - a.cv), pick = noisy.filter((x, i) => noisy.findIndex((y) => y.what.split(':')[0].split(',')[0] === x.what.split(':')[0].split(',')[0]) === i).slice(0, 6);
  block('Сколько прогонов нужно', 'Чтобы отличие в 5% не было шумом. Самые шумные мерки, остальным хватает меньше.', pick.map((x) => `- ${x.what.slice(0, 90)}: разброс прогона ${num(x.cv * 100, 0)}%, нужно ${needed(x.cv)}, было ${x.n}`));
  return `${out.join('\n').trimEnd()}\n`;
}
/** Отчёт туда и обратно: перерисовать готовый прогон, не считая его заново. */
export const pack = (r: Report): string => JSON.stringify(r);
export function unpack(text: string): Report {
  const r = JSON.parse(text) as Report;
  // Нет границы: в JSON бесконечность становится null.
  for (const x of [...r.rows, ...r.findings]) { x.lo ??= -Infinity; x.hi ??= Infinity; }
  return r;
}
export const table = (rows: Row[]): string => ['что\tзамер\tзначение\tпогрешность\tпрогонов\tразброс\tот\tдо\tнужно для 5%', ...rows.map((r) => [r.id, r.what, r.v.toFixed(4), r.err.toFixed(4), r.n, r.cv.toFixed(4), Number.isFinite(r.lo ?? NaN) ? r.lo.toFixed(3) : '', Number.isFinite(r.hi ?? NaN) ? r.hi.toFixed(3) : '', r.cv ? needed(r.cv) : 1].join('\t'))].join('\n');
