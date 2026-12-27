// Sound measurements without ears: loudness per ITU-R BS.1770, peaks, spectrum shares, envelope. Computed by pure Node.
export interface Report { lufs: number; peak: number; crest: number; low: number; harsh: number; air: number; centre: number; pure: number; attack: number; tail: number; head: number; end: number; seconds: number }

const db = (x: number): number => 10 * Math.log10(Math.max(x, 1e-12));

/** Second-order section. */
function biquad(x: Float32Array, b0: number, b1: number, b2: number, a1: number, a2: number): Float32Array {
  const y = new Float32Array(x.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) { const v = b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v; }
  return y;
}
/** K-weighting: the ear hears lows quieter and highs louder. */
export function weigh(x: Float32Array, rate: number): Float32Array {
  let k = Math.tan((Math.PI * 1681.9745) / rate), q = 0.7071752, vh = 10 ** (3.99984385 / 20), vb = vh ** 0.4996667741, a = 1 + k / q + k * k;
  const y = biquad(x, (vh + (vb * k) / q + k * k) / a, (2 * (k * k - vh)) / a, (vh - (vb * k) / q + k * k) / a, (2 * (k * k - 1)) / a, (1 - k / q + k * k) / a);
  k = Math.tan((Math.PI * 38.13547) / rate); q = 0.5003270373; a = 1 + k / q + k * k;
  return biquad(y, 1, -2, 1, (2 * (k * k - 1)) / a, (1 - k / q + k * k) / a);
}
/** Loudness over window seconds with step step. Channels add by power. */
export function loudness(channels: Float32Array[], rate: number, window = 0.4, step = 0.1): number[] {
  const n = Math.round(window * rate), hop = Math.round(step * rate), sums = channels.map((c) => { const w = weigh(c, rate), s = new Float64Array(w.length + 1); for (let i = 0; i < w.length; i++) s[i + 1] = s[i] + w[i] * w[i]; return s; });
  const out: number[] = [], len = channels[0].length;
  for (let from = 0; from === 0 || from + n <= len; from += hop) out.push(-0.691 + db(sums.reduce((v, s) => v + s[Math.min(len, from + n)] - s[from], 0) / n));
  return out;
}
/** Integrated loudness with −70 and −10 gates. */
export function integrated(blocks: number[]): number {
  const mean = (l: number[]): number => (l.length ? db(l.reduce((s, v) => s + 10 ** (v / 10), 0) / l.length) : -70), loud = blocks.filter((v) => v > -70);
  return mean(loud.filter((v) => v > mean(loud) - 10));
}

/** Power by frequency, step rate / size. */
export function spectrum(x: Float32Array, size = 2048, hop = size / 2): Float64Array {
  const total = new Float64Array(size / 2);
  for (let from = -size / 2; from < x.length; from += hop) { const p = frame(x, from, size); for (let i = 0; i < p.length; i++) total[i] += p[i]; }
  return total;
}
export function frame(x: Float32Array, from: number, size: number): Float64Array {
  const re = new Float64Array(size), im = new Float64Array(size);
  for (let i = 0, j = 0; i < size; i++) { re[j] = (x[from + i] ?? 0) * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / size)); let bit = size / 2; while (j & bit) { j ^= bit; bit >>= 1; } j |= bit; }
  for (let s = 1; s < size; s *= 2) for (let j = 0; j < s; j++) {
    const c = Math.cos((Math.PI * j) / s), d = Math.sin((Math.PI * j) / s);
    for (let a = j; a < size; a += 2 * s) { const b = a + s, u = re[b] * c + im[b] * d, v = im[b] * c - re[b] * d; re[b] = re[a] - u; im[b] = im[a] - v; re[a] += u; im[a] += v; }
  }
  return Float64Array.from({ length: size / 2 }, (_, i) => re[i] * re[i] + im[i] * im[i]);
}

export function report(x: Float32Array, rate: number): Report {
  let peak = 0, at = 0, sum = 0;
  for (let i = 0; i < x.length; i++) { const v = Math.abs(x[i]); sum += v * v; if (v > peak) { peak = v; at = i; } }
  const p = spectrum(x), hz = rate / 2 / p.length, all = p.reduce((s, v) => s + v, 0), share = (from: number, to: number): number => { let s = 0; for (let i = Math.ceil(from / hz); i < Math.min(p.length, to / hz); i++) s += p[i]; return s / all; };
  let centre = 0; p.forEach((v, i) => (centre += v * i * hz));
  const top = [...p].sort((a, b) => b - a).slice(0, 4).reduce((s, v) => s + v, 0);
  // 5 ms envelope: how long it rises to half peak and when it falls 30 dB.
  const hop = Math.round(rate * 0.005), env: number[] = []; for (let i = 0; i < x.length; i += hop) { let m = 0; for (let j = i; j < Math.min(x.length, i + hop); j++) m = Math.max(m, Math.abs(x[j])); env.push(m); }
  const rise = env.findIndex((v) => v > peak / 2), last = env.reduce((l, v, i) => (v > peak * 0.0316 ? i : l), 0), edge = Math.round(rate * 0.003);
  return {
    lufs: Math.max(...loudness([x], rate)), peak: 2 * db(peak) / 1, crest: 2 * db(peak) - db(sum / x.length), low: share(0, 80), harsh: share(2000, 5000), air: share(5000, rate / 2), centre: centre / all, pure: top / all,
    attack: rise * 5, tail: (last - at / hop) * 5, head: Math.abs(x[0]) / peak, end: x.subarray(-edge).reduce((m, v) => Math.max(m, Math.abs(v)), 0) / peak, seconds: x.length / rate,
  };
}
