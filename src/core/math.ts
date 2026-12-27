// Engines compute sine, power and the like differently, so only simple arithmetic here.
export const PI = 3.141592653589793;
export const TAU = PI * 2;
const HALF = PI / 2;
const LN2 = 0.6931471805599453;

export const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const round = (v: number): number => Math.floor(v + 0.5);
export const hypot = (x: number, z: number): number => Math.sqrt(x * x + z * z);

/** Angle within −π…π. */
export function wrap(a: number): number {
  return a - TAU * Math.floor((a + PI) / TAU);
}

export function sin(a: number): number {
  let x = wrap(a);
  if (x > HALF) x = PI - x;
  else if (x < -HALF) x = -PI - x;
  const q = x * x;
  return x * (1 + q * (-1 / 6 + q * (1 / 120 + q * (-1 / 5040 + q * (1 / 362880 + q * (-1 / 39916800 + q * (1 / 6227020800 - q / 1307674368000)))))));
}

export const cos = (a: number): number => sin(a + HALF);

export function atan(v: number): number {
  if (v < 0) return -atan(-v);
  if (v > 1) return HALF - atan(1 / v);
  // Halve the angle twice, then the series converges fast.
  let x = v / (1 + Math.sqrt(1 + v * v));
  x = x / (1 + Math.sqrt(1 + x * x));
  const q = x * x;
  let sum = 0;
  for (let k = 21; k >= 1; k -= 2) sum = 1 / k - q * sum;
  return 4 * x * sum;
}

/** Vector angle: atan2(z, x). Direction of angle a: (cos a, sin a). */
export function atan2(y: number, x: number): number {
  if (x > 0) return atan(y / x);
  if (x < 0) return y >= 0 ? atan(y / x) + PI : atan(y / x) - PI;
  return y > 0 ? HALF : y < 0 ? -HALF : 0;
}

export function exp(v: number): number {
  const k = Math.floor(v / LN2 + 0.5);
  const r = v - k * LN2;
  let sum = 1;
  for (let n = 14; n >= 1; n--) sum = 1 + (r * sum) / n;
  const step = k < 0 ? 0.5 : 2;
  for (let n = Math.abs(k); n > 0; n--) sum *= step;
  return sum;
}

export function log(v: number): number {
  if (!(v > 0)) throw new Error(`log(${v})`);
  let m = v;
  let k = 0;
  while (m > 1.5) { m /= 2; k++; }
  while (m < 0.75) { m *= 2; k--; }
  const y = (m - 1) / (m + 1);
  const q = y * y;
  let sum = 0;
  for (let n = 23; n >= 1; n -= 2) sum = 1 / n + q * sum;
  return 2 * y * sum + k * LN2;
}

export function pow(base: number, e: number): number {
  if (e === 0) return 1;
  if (base === 0) return 0;
  if (e === Math.floor(e) && Math.abs(e) <= 64) {
    let out = 1;
    for (let n = Math.abs(e); n > 0; n--) out *= base;
    return e < 0 ? 1 / out : out;
  }
  return exp(e * log(base));
}

/** Shortest angle difference: how far to turn from to get to. */
export const turn = (from: number, to: number): number => wrap(to - from);

/** Share of the way in a tick dt at approach speed k: the same for any tick. */
export const damp = (k: number, dt: number): number => 1 - exp(-k * dt);
