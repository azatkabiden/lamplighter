import type { Place } from './jobs.ts';
import type { Meter } from './meter.ts';
import type { Out } from './stands.ts';
import { est, ratio } from './stats.ts';
import type { Est } from './stats.ts';

/** law: bound from BALANCE; note: simulator's own measure; edge: inside, but no margin. */
export type Level = 'law' | 'note' | 'edge';
export interface Finding { id: string; level: Level; title: string; got: Est | null; text: string; lo: number; hi: number; off: number; repeat: string; advice: string }
/** Full table row. */
export interface Row { id: string; what: string; v: number; err: number; n: number; cv: number; lo: number; hi: number }

export interface Side { stand: string; build: string; field: string }
export interface Probe {
  id: string; what: string; law: boolean; lo?: number; hi?: number; place?: Place;
  a: Side;
  /** What to compare with. None: the value stands alone. */
  b?: Side;
  /** Less is better: the ratio flips. */
  flip?: boolean;
  n: number; max: number;
  repeat: string;
  /** What to change if the value went out. */
  advice?: (v: number, bound: number) => string;
}
/** First recheck seed number: it doesn't overlap the first runs. */
const FRESH = 50_000;
/** How many times to widen the 95% interval to get 99%. */
const WIDE = 1.31;
/** Numbers diverge this much from the 1/60 s step and rounding. */
const ROUND = 0.003;
/** Closer than this fraction to the bound means no margin. */
const CLOSE = 0.015;

export const pct = (v: number): string => `${v >= 0 ? '+' : '−'}${Math.abs(v * 100).toFixed(Math.abs(v) < 0.0995 ? 1 : 0)}%`;
export const num = (v: number, k = 2): string => v.toFixed(k).replace('-', '−');

export function makeDesk(m: Meter) {
  const rows: Row[] = [], findings: Finding[] = [];
  const pull = async (s: Side, n: number, place: Place, from: number): Promise<number[]> => (await m.runs(s.stand, s.build, n, place, from)).map((o: Out) => o[s.field]);
  async function measure(p: Probe, n: number, from = 0): Promise<Est> {
    const place = p.place ?? 'low', [a, b] = await Promise.all([pull(p.a, n, place, from), p.b ? pull(p.b, n, place, from) : null]);
    return b ? (p.flip ? ratio(b, a) : ratio(a, b)) : est(a);
  }
  const { lo: LO, hi: HI } = { lo: -Infinity, hi: Infinity };
  const side = (p: Probe, e: Est): -1 | 0 | 1 => (e.v + e.err * WIDE < (p.lo ?? LO) * (1 - ROUND) ? -1 : e.v - e.err * WIDE > (p.hi ?? HI) * (1 + ROUND) ? 1 : 0);
  /** Interval covers the bound: one measurement isn't enough. */
  const vague = (p: Probe, e: Est): boolean => [p.lo, p.hi].some((x) => x !== undefined && Math.abs(e.v - x) < e.err * WIDE && Math.abs(e.v - x) > CLOSE * x);

  function add(p: Pick<Probe, 'id' | 'what' | 'law' | 'lo' | 'hi' | 'repeat' | 'advice'>, e: Est, out: -1 | 0 | 1, text = ''): void {
    const bound = out < 0 ? p.lo! : out > 0 ? p.hi! : [p.lo, p.hi].filter((x) => x !== undefined).sort((x, y) => Math.abs(e.v - x!) - Math.abs(e.v - y!))[0]!;
    findings.push({ id: p.id, level: out ? (p.law ? 'law' : 'note') : 'edge', title: p.what, got: e, text, lo: p.lo ?? LO, hi: p.hi ?? HI, off: e.v / bound - 1, repeat: p.repeat, advice: (out && p.advice?.(e.v, bound)) || '' });
  }
  return {
    rows, findings, measure, add,
    log(p: Pick<Probe, 'id' | 'what' | 'lo' | 'hi'>, e: Est): void { rows.push({ id: p.id, what: p.what, ...e, lo: p.lo ?? LO, hi: p.hi ?? HI }); },
    /**
     * Measure and decide. Doubt is removed by new runs until the limit ends. A finding only when
     * the whole interval is past the bound and fresh seeds confirmed it: else one of a hundred honest measurements would always be "imba".
     */
    async judge(p: Probe): Promise<Est> {
      let n = p.n, e = await measure(p, n);
      while (vague(p, e) && n < p.max) e = await measure(p, n = Math.min(p.max, n * 2));
      let out = side(p, e);
      if (out && e.cv > 0) { const again = await measure(p, n, FRESH); if (side(p, again) !== out) out = 0; else e = { ...again, v: (e.v + again.v) / 2, err: again.err / Math.SQRT2, n: n * 2 }; }
      rows.push({ id: p.id, what: p.what, ...e, lo: p.lo ?? LO, hi: p.hi ?? HI });
      if (out) add(p, e, out);
      else if (p.law && e.err < e.v * 0.05 && [p.lo, p.hi].some((x) => x !== undefined && Math.abs(e.v / x - 1) <= CLOSE)) add(p, e, 0);
      return e;
    },
    FRESH,
  };
}
export type Desk = ReturnType<typeof makeDesk>;
