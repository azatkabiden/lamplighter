// Damage numbers: small, short and rare. Nearby hits add into one number, a crowd gets one total, the important isn't lost.
import type * as THREE from 'three';
import { language } from '../../core/text.ts';
import { ADVANCE } from './atlas.ts';
import type { Engine } from './engine.ts';
import type { Ink } from './inks.ts';

/** At most this many numbers on screen. Damage to the hero and crits take slots from ordinary ones. */
const SLOTS = 16, LIFE = 0.75, CROWD = 4, NEAR = 1.3;
/** How long to wait for more and the longest to accumulate. */
const JOIN = 0.4, LONG = 1.2, SLOW_JOIN = 0.8, SLOW_LONG = 3;
const PLUS = 10, ALERT = 11, COMMA = 12, DOT = 13, SPACE = -1, RU = language() === 'ru',
  GROUP = RU ? SPACE : COMMA, POINT = RU ? COMMA : DOT, THOUSAND = RU ? [SPACE, 14, 15, 16, DOT] : [22], MILLION = RU ? [SPACE, 17, 18, 19] : [23], BILLION = RU ? [SPACE, 17, 18, 20, 21] : [24], SPACE_WIDTH = 0.2;
type Mark = '' | '+' | '!';
type Num = { target: number; value: number; ink: Ink; mark: Mark; big: boolean; born: number; hitAt: number; serial: number; x: number; y: number; z: number; side: number; /** How much it is raised so it doesn't land on a neighbor. */ lift: number; u: number; v: number; wide: number; tall: number };
const RANK: Partial<Record<Ink, number>> = { tick: 0, number: 1, guard: 1, cure: 2, crit: 3, alert: 3, wound: 4 };
const SIZE: Partial<Record<Ink, number>> = { tick: 0.15, number: 0.2, guard: 0.17, cure: 0.19, crit: 0.27, alert: 0.46, wound: 0.25 };
const rank = (n: Num): number => RANK[n.ink] ?? 1;
const blank = (): Num => ({ target: 0, value: 0.5, ink: 'number', mark: '', big: false, born: -9.5, hitAt: -9.5, serial: 0, x: 0.5, y: 0.5, z: 0.5, side: 0.5, lift: 0.5, u: 0.5, v: 0.5, wide: 0.5, tall: 0.5 });
/** Hero's face: above ground and half-sizes on screen, m. */
const FACE = { y: 1.42, wide: 0.34, tall: 0.36 };

const glyphs = new Int8Array(16);
/** Number in atlas glyphs: 9 999, 12.4K, 1.3M. Rounded down and short, like the UI's short(). Returns glyph count. */
export function compose(value: number, out: Int8Array = glyphs): number {
  const v = Math.round(value), unit = v < 10_000 ? 1 : v < 1e6 ? 1e3 : v < 1e9 ? 1e6 : 1e9, step = unit > 1 && v / unit < 100 ? 10 : 1, cut = Math.floor((v / unit) * step), whole = Math.floor(cut / step), part = cut % step;
  let digits = 1, n = 0;
  for (let t = whole; t >= 10; t = Math.floor(t / 10)) digits++;
  for (let i = digits - 1; i >= 0; i--) { out[n++] = Math.floor(whole / 10 ** i) % 10; if (i && i % 3 === 0) out[n++] = GROUP; }
  if (part) { out[n++] = POINT; out[n++] = part; }
  if (unit === 1) return n;
  const word = unit === 1e3 ? THOUSAND : unit === 1e6 ? MILLION : BILLION;
  for (let i = 0; i < word.length; i++) out[n++] = word[i];
  return n;
}

export function makeNumbers(fx: Engine) {
  const list = Array.from({ length: SLOTS }, blank), order = list.slice(), { pen } = fx;
  /** This frame's hits, summed by target and kind: whether it's a crowd is decided once all are collected. */
  const fresh = Array.from({ length: 64 }, blank), sums = [blank(), blank()] as const;
  let n = 0, serial = 0, over = 0;
  const out = { on: true };

  function copy(to: Num, f: Num): void { to.target = f.target; to.value = f.value; to.ink = f.ink; to.mark = f.mark; to.big = f.big; to.x = f.x; to.y = f.y; to.z = f.z; }
  /** A free slot, otherwise the least important and oldest. All more important than the new one: null. */
  function free(f: Num): Num | null {
    let o = list[0];
    for (let i = 1; i < SLOTS; i++) {
      const it = list[i], dead = fx.now - it.hitAt >= LIFE, was = fx.now - o.hitAt >= LIFE;
      if (dead !== was ? dead : !dead && rank(it) !== rank(o) ? rank(it) < rank(o) : it.hitAt < o.hitAt) o = it;
    }
    return fx.now - o.hitAt >= LIFE || rank(o) <= rank(f) ? o : null;
  }
  function show(f: Num): void {
    const { now } = fx, slow = f.ink === 'tick' || f.ink === 'cure' || f.ink === 'guard', join = slow ? SLOW_JOIN : JOIN, long = slow ? SLOW_LONG : LONG;
    // Crits and hero damage are read separately, the rest nearby adds up even across targets.
    if (f.ink !== 'crit' && f.mark !== '!') for (let i = 0; i < SLOTS; i++) {
      const it = list[i];
      if (it.ink !== f.ink || now - it.hitAt >= join || now - it.born >= long) continue;
      if (it.target !== f.target && (f.ink === 'wound' || f.ink === 'cure' || Math.abs(it.x - f.x) > NEAR || Math.abs(it.z - f.z) > NEAR)) continue;
      it.value += f.value; it.hitAt = now;
      return;
    }
    const o = free(f);
    if (!o) return;
    copy(o, f);
    o.born = o.hitAt = now; o.serial = ++serial; o.lift = 0; o.side = ((serial % 3) - 1) * 0.1;
  }
  /** Raise a number while it lies on already placed ones or on the hero's face. Only up: otherwise numbers jitter. */
  function settle(o: Num, at: number, faceU: number, faceV: number): void {
    for (let tries = 0; tries <= at + 1; tries++) {
      let up = 0;
      const v = o.v + o.lift;
      if (Math.abs(o.u - faceU) < o.wide + FACE.wide && Math.abs(v - faceV) < o.tall + FACE.tall) up = faceV + FACE.tall + o.tall - v;
      for (let i = 0; i < at; i++) { const p = order[i]; if (Math.abs(o.u - p.u) < o.wide + p.wide && Math.abs(v - p.v - p.lift) < o.tall + p.tall) up = Math.max(up, p.v + p.lift + p.tall + o.tall - v); }
      if (up <= 0) return;
      o.lift += up + 0.02;
    }
  }
  return Object.assign(out, {
    /** Number's place: x, y, z at the pen. */
    add(target: number, value: number, ink: Ink, mark: Mark = ''): void {
      if (!out.on || !(value > 0)) return;
      const crit = ink === 'crit';
      if (crit || ink === 'number') { const all = sums[crit ? 1 : 0]; all.value += value; all.x += pen.x; all.z += pen.z; all.y = Math.max(all.y, pen.y); all.side += 1; }
      for (let i = 0; i < n; i++) { const f = fresh[i]; if (f.target === target && f.ink === ink) { f.value += value; return; } }
      // More targets than slots: that's surely a crowd, and the total above counted them.
      if (n === fresh.length) { over++; return; }
      const f = fresh[n++];
      f.target = target; f.value = value; f.x = pen.x; f.y = pen.y; f.z = pen.z; f.ink = ink; f.big = crit; f.mark = mark;
    },
    clear(): void { n = over = 0; for (const o of list) o.hitAt = o.born = -9; for (const o of sums) o.value = o.x = o.z = o.y = o.side = 0; },
    frame(eye: THREE.Vector3, heroX: number, heroY: number, heroZ: number): void {
      if (n) {
        let crowd = over;
        for (let i = 0; i < n; i++) if (fresh[i].ink === 'number' || fresh[i].ink === 'crit') {
          let first = true;
          for (let k = 0; k < i && first; k++) if (fresh[k].target === fresh[i].target && (fresh[k].ink === 'number' || fresh[k].ink === 'crit')) first = false;
          if (first) crowd++;
        }
        for (let i = 0; i < n; i++) { const f = fresh[i]; if (crowd < CROWD || (f.ink !== 'number' && f.ink !== 'crit')) show(f); }
        // Crowd: ordinary hits in one total, crits in their own. One crit doesn't color others.
        for (let k = 0; k < 2; k++) {
          const all = sums[k];
          if (crowd >= CROWD && all.side) { all.target = -1; all.ink = k ? 'crit' : 'number'; all.big = true; all.x /= all.side; all.z /= all.side; all.y += 0.3 + k * 0.3; show(all); }
          all.value = all.x = all.z = all.y = all.side = 0;
        }
        n = over = 0;
      }
      // New ones in front: they get their place, old ones give way upward.
      for (let i = 1; i < SLOTS; i++) { const o = order[i]; let k = i; for (; k > 0 && order[k - 1].serial < o.serial; k--) order[k] = order[k - 1]; order[k] = o; }
      const { now } = fx, still = fx.tuning.still, ey = eye.y - heroY, ez = eye.z - heroZ, far = Math.sqrt(ey * ey + ez * ez) || 1, c = ez / far, s = ey / far, faceV = (heroY + FACE.y) * c - heroZ * s;
      let placed = 0;
      for (let i = 0; i < SLOTS; i++) {
        const o = order[i];
        if (now - o.hitAt >= LIFE || o.value < 0.5) continue;
        const size = (SIZE[o.ink] ?? 0.2) * (o.big && o.ink === 'number' ? 1.2 : 1), count = o.mark === '!' ? 0 : compose(o.value);
        let wide = o.mark === '!' ? ADVANCE[ALERT] : o.mark === '+' ? ADVANCE[PLUS] : 0;
        for (let k = 0; k < count; k++) wide += glyphs[k] < 0 ? SPACE_WIDTH : ADVANCE[glyphs[k]];
        o.wide = (wide * size) / 2; o.tall = size * 0.5; o.u = o.x + o.side; o.v = (o.y + (still ? 0 : 0.4 * (1 - Math.exp((o.born - now) * 3.2)))) * c - o.z * s;
        settle(o, placed, heroX, faceV);
        order[i] = order[placed]; order[placed++] = o;
        const age = now - o.hitAt, pop = still || o.ink === 'tick' ? 1 : 1 + 0.15 * Math.exp(-age * 16);
        pen.x = o.x; pen.z = o.z; pen.y = o.y; pen.size = size * pop; pen.alpha = Math.min(1, (1 - age / LIFE) * 3) * 0.9; pen.lean = o.ink === 'crit' ? 0.12 : 0;
        // The lift is computed in the screen plane: so it goes straight up even at the frame edge.
        pen.oy = (o.v + o.lift - o.y * c + o.z * s) / size;
        let left = -wide / 2 + o.side / size;
        if (o.mark) { const g = o.mark === '!' ? ALERT : PLUS; pen.ox = left + ADVANCE[g] / 2; left += ADVANCE[g]; fx.digit(g, o.ink); }
        for (let k = 0; k < count; k++) { const g = glyphs[k]; if (g < 0) { left += SPACE_WIDTH; continue; } pen.ox = left + ADVANCE[g] / 2; left += ADVANCE[g]; fx.digit(g, o.ink); }
      }
    },
    /** For tests: what is shown now and where on screen, m. */
    shown(): { value: number; big: boolean; ink: Ink; u: number; v: number; wide: number; tall: number }[] { return list.filter((o) => fx.now - o.hitAt < LIFE && o.value >= 0.5).map((o) => ({ value: Math.round(o.value), big: o.big, ink: o.ink, u: o.u, v: o.v + o.lift, wide: o.wide, tall: o.tall })); },
  });
}
export { FACE };
