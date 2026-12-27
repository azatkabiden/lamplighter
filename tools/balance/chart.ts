import { join } from 'node:path';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { nameBuild, nameOf } from './build.ts';
import type { Finding, Row } from './probe.ts';
import { num } from './probe.ts';
import type { Report } from './report.ts';

/** Report charts: SVG beside it, as pictures in the report. Bound band gray, point red when the whole error is outside. */
const W = 860, LEFT = 390, RIGHT = 70, LINE = 22, TOP = 54, INK = '#26323d', DIM = '#6b7884', IN = '#2f6fb3', OUT = '#c8402f', BAND = '#dfe5ea';
const esc = (t: string): string => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const cut = (t: string, n = 58): string => (t.length > n ? `${t.slice(0, n - 1)}…` : t);
const text = (x: number, y: number, t: string, o = ''): string => `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" ${o}>${esc(t)}</text>`;
/** Round axis step so there are about five ticks. */
function step(range: number): number { const p = 10 ** Math.floor(Math.log10(range / 5)), k = range / 5 / p; return p * (k > 5 ? 10 : k > 2 ? 5 : k > 1 ? 2 : 1); }

export interface Dot { name: string; v: number; err: number; lo?: number; hi?: number }
const has = (x?: number): x is number => x !== undefined && Number.isFinite(x);
/** Points with error bars and own bound in each row. */
export function dots(title: string, about: string, list: readonly Dot[]): string {
  const ends = list.flatMap((d) => [d.v - Math.min(d.err, d.v), d.v + Math.min(d.err, d.v), ...[d.lo, d.hi].filter(has)]), low = Math.min(...ends), high = Math.max(...ends), pad = (high - low || 1) * 0.06, a = Math.max(0, low - pad), b = high + pad;
  const x = (v: number): number => LEFT + ((Math.min(b, Math.max(a, v)) - a) / (b - a)) * (W - LEFT - RIGHT), H = TOP + list.length * LINE + 30, s = step(b - a), out: string[] = [];
  for (let v = Math.ceil(a / s) * s; v <= b; v += s) out.push(`<path d="M${x(v).toFixed(1)} ${TOP - 6}V${H - 24}" stroke="#eef1f4"/>`, text(x(v), H - 8, num(v, s < 0.1 ? 2 : s < 1 ? 1 : 0), `fill="${DIM}" text-anchor="middle"`));
  list.forEach((d, i) => {
    const y = TOP + i * LINE + LINE / 2, bad = (has(d.lo) && d.v + d.err < d.lo) || (has(d.hi) && d.v - d.err > d.hi), c = bad ? OUT : IN;
    if (has(d.lo) || has(d.hi)) out.push(`<rect x="${x(has(d.lo) ? d.lo : a).toFixed(1)}" y="${y - 7}" width="${Math.max(2, x(has(d.hi) ? d.hi : b) - x(has(d.lo) ? d.lo : a)).toFixed(1)}" height="14" fill="${BAND}"/>`);
    out.push(`<path d="M${x(d.v - d.err).toFixed(1)} ${y}H${x(d.v + d.err).toFixed(1)}" stroke="${c}" stroke-width="2"/>`, `<circle cx="${x(d.v).toFixed(1)}" cy="${y}" r="4.5" fill="${c}"/>`, text(LEFT - 10, y + 4, cut(d.name), `text-anchor="end" fill="${INK}"`), text(W - RIGHT + 8, y + 4, num(d.v), `fill="${c}" font-weight="600"`));
  });
  return page(H, title, about, out);
}
export interface Spot { x: number; y: number; name: string; mark: boolean }
/** Builds: two skills at once, the rectangle is the corridor. */
export function cloud(title: string, about: string, axes: readonly [string, string], list: readonly Spot[], box: readonly [number, number]): string {
  const S = 470, H = TOP + S + 44, top = Math.max(box[1], ...list.map((p) => Math.max(p.x, p.y))) * 1.06, low = Math.min(box[0], ...list.map((p) => Math.min(p.x, p.y))) * 0.9, k = (v: number): number => (v - low) / (top - low), x = (v: number): number => 60 + k(v) * (W - 90), y = (v: number): number => TOP + S - k(v) * S, out: string[] = [], s = step(top - low);
  out.push(`<rect x="${x(box[0]).toFixed(1)}" y="${y(box[1]).toFixed(1)}" width="${(x(box[1]) - x(box[0])).toFixed(1)}" height="${(y(box[0]) - y(box[1])).toFixed(1)}" fill="${BAND}"/>`);
  for (let v = Math.ceil(low / s) * s; v <= top; v += s) out.push(text(x(v), TOP + S + 16, num(v, 1), `fill="${DIM}" text-anchor="middle"`), text(50, y(v) + 4, num(v, 1), `fill="${DIM}" text-anchor="end"`));
  out.push(text(W - 30, TOP + S + 36, axes[0], `fill="${INK}" text-anchor="end"`), text(60, TOP - 4, axes[1], `fill="${INK}"`));
  for (const p of list) out.push(`<circle cx="${x(p.x).toFixed(1)}" cy="${y(p.y).toFixed(1)}" r="${p.mark ? 7 : 4.5}" fill="${p.mark ? OUT : IN}" fill-opacity="0.8"><title>${esc(p.name)}</title></circle>`);
  // Labels don't overlap: number at the point, names in the "Builds" table.
  list.filter((p) => p.mark).forEach((p, i) => out.push(text(x(p.x) + 10, y(p.y) + 4 + (i % 2) * 11, String(i + 1), `fill="${OUT}" font-weight="700"`)));
  return page(H, title, about, out);
}
const page = (h: number, title: string, about: string, body: string[]): string => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${h}" width="${W}" height="${h}" font-family="system-ui, sans-serif" font-size="12"><rect width="100%" height="100%" fill="#fff"/>${text(14, 20, title, `font-size="15" font-weight="700" fill="${INK}"`)}${text(14, 37, about, `fill="${DIM}"`)}${body.join('')}</svg>\n`;

const about = (f: Finding): string => { const n = f.id.split('+').map(nameOf).join(' + '); return n === f.id ? f.title : `${n}: ${f.title}`; };
/** What to draw from a finished report: [file, caption, picture]. */
export function charts(r: Report): [string, string, string][] {
  const out: [string, string, string][] = [], put = (id: string, title: string, about: string, l: Dot[]): void => { if (l.length) out.push([id, title, dots(title, about, l)]); }, dot = (x: Row, name = nameOf(x.id)): Dot => ({ name, v: x.v, err: x.err, lo: x.lo, hi: x.hi }), by = (a: Dot, b: Dot): number => b.v - a.v;
  const rows = r.rows.filter((x) => Number.isFinite(x.v) && Number.isFinite(x.err)), pick = (rx: RegExp): Row[] => rows.filter((x) => rx.test(x.what));
  // Findings are in different measures, so the departure from the nearest bound is drawn.
  const far = [...r.findings].filter((f) => f.level !== 'edge' && f.got && Number.isFinite(f.off)).sort((a, b) => Math.abs(b.off) - Math.abs(a.off)).slice(0, 30);
  put('findings', 'Outliers: how many times past the limit', 'One is the limit itself. Right is stronger than needed, left is weaker.', far.map((f: Finding) => ({ name: about(f), v: Math.min(4, 1 + f.off), err: 0, lo: f.off > 0 ? undefined : 1, hi: f.off > 0 ? 1 : undefined })));
  put('families', 'Families: share of the sword', 'The gray band is the BALANCE limit.', pick(/, share of the sword/).sort((a, b) => a.what.localeCompare(b.what) || b.v - a.v).map((x) => dot(x, `${nameOf(x.id)}: ${x.what.split(', share')[0]}`)));
  put('charms', 'Third-rank charms on the best stand', 'How many times stronger the hero is with the charm than without it.', pick(/^charm III/).map((x) => dot(x)).sort(by));
  put('legends', 'Legendaries against a common item of the same family', 'The best stand of each.', best(pick(/against its own family/)).map((x) => dot(x)).sort(by));
  put('single', 'Artifacts, lenses, potions against an empty slot', 'The best stand of each item.', best(pick(/against an empty slot/)).map((x) => dot(x)).sort(by));
  put('pairs', 'The strongest pairs', 'How many times better the two are together than each one alone promises.', best(pick(/ together, /)).sort((a, b) => b.v - a.v).slice(0, 25).map((x) => dot(x, x.id.split('+').map(nameOf).join(' + '))));
  if (r.found) {
    const { rows: l, medianBoss: mb, medianQuick: mq } = r.found, top = new Set(l.filter((x) => x.how !== 'random'));
    out.push(['builds', 'Builds', cloud('Builds: crowd and boss against the median', 'Blue are random sensible ones, red were found by the search. The gray square is the 0.75–1.30 corridor.', ['crowd and survivability', 'a boss'], l.map((x) => ({ x: x.quick / mq, y: x.boss / mb, name: nameBuild(x.build), mark: top.has(x) })), [0.75, 1.3])]);
  }
  put('bosses', 'Bosses: seconds to victory', 'Average bot on a flat arena. The gray band is 90–150 s.', pick(/average bot's winning fight/).map((x) => dot(x, x.what.split(':')[0])));
  r.steps?.forEach((s, i) => put(`ladder-${i + 1}`, `Ladder ${i + 1}: what each item is worth`, `${cut(nameBuild(s.build), 70)} Boss, crowd and survivability, multiplied.`, s.rows.map((x) => ({ name: nameOf(x.id), v: x.boss.v * x.pack.v * x.live.v, err: 0 }))));
  return out;
}
/** One row per item: where it's strongest. */
function best(l: Row[]): Row[] { const m = new Map<string, Row>(); for (const x of l) if (!m.has(x.id) || m.get(x.id)!.v < x.v) m.set(x.id, x); return [...m.values()]; }

/** Writes pictures to folder name beside the report, returns a report section. */
export function draw(dir: string, name: string, r: Report): string {
  const list = charts(r);
  if (!list.length) return '';
  // Pictures from the last run mustn't stay next to new ones.
  rmSync(join(dir, name), { recursive: true, force: true });
  mkdirSync(join(dir, name), { recursive: true });
  for (const [id, , svg] of list) writeFileSync(join(dir, name, `${id}.svg`), svg);
  return `\n## Charts\n\n${list.map(([id, title]) => `![${title}](${name}/${id}.svg)`).join('\n\n')}\n`;
}
