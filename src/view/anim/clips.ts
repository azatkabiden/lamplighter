// Движения врагов. Ключи пишет автор, при загрузке они разворачиваются в дорожки 60 точек, в кадре остаются выборка и смешивание. Память в кадре не выделяется.
import { blend, euler, multiply, pose, reset, solve, STEP, world, write, type BoneSink, type Pose, type Skeleton, type World } from './skeleton.ts';
import { clamp, smooth } from './vec.ts';

/** Кость в ключе: наклон вперёд, поворот влево, завал (рад), сдвиг x, y, z (м), растяжение по высоте. Хвост можно не писать. */
export type Bend = readonly [number, number, number, number?, number?, number?, number?];
/** Ключ: at как у героя, −1 начало замаха, 0 касание, 1 конец; у круговых движений 0…1. Кость без записи берётся из прошлого ключа. */
export type ClipKey = { at: number } & { [bone: string]: Bend | number };
export type ClipDef = { keys: readonly ClipKey[]; /** Круговое: стойка, шаг. */ loop?: boolean; /** Переход из прошлого, с. */ fade?: number };
export type Clip = { readonly data: Float32Array; readonly loop: boolean; readonly from: number; readonly fade: number };
const POINTS = 60, FULL: Bend = [0, 0, 0, 0, 0, 0, 1];

export function clip(s: Skeleton, d: ClipDef): Clip {
  const N = s.count * 7, rows: Float32Array[] = [], at = d.keys.map((k) => k.at), row = new Float32Array(N);
  for (let b = 0; b < s.count; b++) row[b * 7 + 6] = 1;
  for (const k of d.keys) {
    for (const [name, v] of Object.entries(k)) {
      if (name === 'at') continue;
      const b = s.index[name];
      if (b === undefined) throw new Error(`в движении кость «${name}», а в скелете её нет`);
      for (let c = 0; c < 7; c++) row[b * 7 + c] = (v as Bend)[c] ?? FULL[c]!;
    }
    rows.push(row.slice());
  }
  if (d.loop) { rows.push(rows[0]); at.push(1 + at[0]); }
  const n = rows.length, slope = rows.map((r, i) => {
    const o = new Float32Array(N), wrap = d.loop && (i === 0 || i === n - 1), a = i ? i - 1 : wrap ? n - 2 : 0, b = i < n - 1 ? i + 1 : wrap ? 1 : n - 1, p = wrap && !i ? n - 1 : i, q = wrap && i ? 0 : i, h0 = at[p] - at[a], h1 = at[b] - at[q];
    if (h0 > 0 && h1 > 0) for (let c = 0; c < N; c++) { const l = (rows[p][c] - rows[a][c]) / h0, m = (rows[b][c] - r[c]) / h1; if (l * m > 0) o[c] = (3 * (h0 + h1)) / ((2 * h1 + h0) / l + (h1 + 2 * h0) / m); }
    return o;
  });
  const from = d.loop ? 0 : -1, data = new Float32Array((POINTS + 1) * s.count * STEP), e = new Float32Array(N);
  for (let i = 0; i <= POINTS; i++) {
    const u = clamp(from + (i / POINTS) * (1 - from), at[0], at[n - 1]);
    let k = 0;
    while (k < n - 2 && u > at[k + 1]) k++;
    const h = at[k + 1] - at[k] || 1, x = n > 1 ? (u - at[k]) / h : 0, x2 = x * x, x3 = x2 * x, j = Math.min(n - 1, k + 1);
    for (let c = 0; c < N; c++) e[c] = rows[k][c] * (2 * x3 - 3 * x2 + 1) + slope[k][c] * (x3 - 2 * x2 + x) * h + rows[j][c] * (3 * x2 - 2 * x3) + slope[j][c] * (x3 - x2) * h;
    for (let b = 0; b < s.count; b++) { const o = (i * s.count + b) * STEP, q = b * 7; euler(data, o, e[q], e[q + 1], e[q + 2]); data[o + 4] = e[q + 3]; data[o + 5] = e[q + 4]; data[o + 6] = e[q + 5]; data[o + 7] = e[q + 6]; }
  }
  return { data, loop: !!d.loop, from, fade: d.fade ?? 0.12 };
}
/** Поза в точке u: у обычных −1…1, у круговых по кругу. */
export function play(out: Pose, c: Clip, u: number): void {
  const size = out.length, x = (c.loop ? u - Math.floor(u) : clamp((u - c.from) / (1 - c.from))) * POINTS, i = Math.min(POINTS - 1, Math.floor(x)), t = x - i, a = i * size, b = a + size, d = c.data;
  for (let o = 0; o < size; o += STEP) {
    const A = a + o, B = b + o, s = d[A] * d[B] + d[A + 1] * d[B + 1] + d[A + 2] * d[B + 2] + d[A + 3] * d[B + 3] < 0 ? -t : t, u1 = 1 - t, qx = d[A] * u1 + d[B] * s, qy = d[A + 1] * u1 + d[B + 1] * s, qz = d[A + 2] * u1 + d[B + 2] * s, qw = d[A + 3] * u1 + d[B + 3] * s, l = 1 / Math.sqrt(qx * qx + qy * qy + qz * qz + qw * qw);
    out[o] = qx * l; out[o + 1] = qy * l; out[o + 2] = qz * l; out[o + 3] = qw * l;
    for (let k = 4; k < 8; k++) out[o + k] = d[A + k] * u1 + d[B + k] * t;
  }
}

/** Лапа, которая не уходит под землю. on: доли круга бега, когда она стоит (второе число может быть больше 1). Пока стоит, на месте в мире, поэтому не скользит. */
export type Paw = { bone: string; /** Точки подошвы в покое: носок, пятка, когти. На земле самая низкая, на месте в мире первая. */ at: readonly (readonly [number, number, number])[]; on?: readonly [number, number] };
/** Поправить дорожку: подошвы на земле. Считается один раз при загрузке, лапа дотягивается сдвигом своей кости. */
function plant(s: Skeleton, c: Clip, paws: readonly Paw[], stride: number): void {
  const w = world(s), size = s.count * STEP, p = new Float32Array(size), R = s.rest;
  for (let i = 0; i <= POINTS; i++) {
    p.set(c.data.subarray(i * size, (i + 1) * size)); solve(s, p, w);
    for (const paw of paws) {
      const b = s.index[paw.bone], par = s.parent[b], t = b * 12, l = b * 3, [x, y, z] = [0, 1, 2].map((k) => paw.at[0][k] - R[l + k]), Z = w[t + 8] * x + w[t + 9] * y + w[t + 10] * z + w[t + 11];
      const Y = Math.min(...paw.at.map((q) => w[t + 4] * (q[0] - R[l]) + w[t + 5] * (q[1] - R[l + 1]) + w[t + 6] * (q[2] - R[l + 2]) + w[t + 7]));
      let dy = Math.max(0, -Y), dz = 0;
      if (paw.on && stride > 0) {
        const [a, e] = paw.on, mid = (a + e) / 2, half = (e - a) / 2, u = i / POINTS - mid, near = u - Math.round(u), k = 1 - smooth(half, half + 0.1, Math.abs(near)); // near: сколько круга до середины опоры
        dy += (-Y - dy) * k; dz = (paw.at[0][2] - near * stride - Z) * k;
      }
      if (!dy && !dz) continue;
      // сдвиг из мира в оси родителя: у него свой поворот и растяжение
      const m = par * 12, A = w[m], B = w[m + 1], C = w[m + 2], D = w[m + 4], E = w[m + 5], F = w[m + 6], G = w[m + 8], H = w[m + 9], I = w[m + 10], det = A * (E * I - F * H) - B * (D * I - F * G) + C * (D * H - E * G), o = i * size + b * STEP;
      c.data[o + 4] += ((C * H - B * I) * dy + (B * F - C * E) * dz) / det; c.data[o + 5] += ((A * I - C * G) * dy + (C * D - A * F) * dz) / det; c.data[o + 6] += ((B * G - A * H) * dy + (A * E - B * D) * dz) / det;
    }
  }
}
/** Вид врага: скелет и движения. Обязательны idle и run, остальные зовутся как атаки в данных (shoroh.bite), и ещё death. */
export type MobKind = { readonly skeleton: Skeleton; readonly clips: Readonly<Record<string, Clip>>; /** Метров на круг бега, секунд на круг стойки. */ readonly stride: number; readonly breath: number; /** Кость, которая вздрагивает от удара. */ readonly flinch: number };
export function mobKind(skeleton: Skeleton, defs: Readonly<Record<string, ClipDef>>, o: { stride: number; breath?: number; flinch?: string; paws?: readonly Paw[] }): MobKind {
  if (!defs.idle?.loop || !defs.run?.loop) throw new Error('врагу нужны круговые движения idle и run');
  const clips = Object.fromEntries(Object.entries(defs).map(([k, d]) => [k, clip(skeleton, d)]));
  if (o.paws) for (const [k, c] of Object.entries(clips)) plant(skeleton, c, o.paws, k === 'run' ? o.stride : 0);
  return { skeleton, clips, stride: o.stride, breath: o.breath ?? 1.8, flinch: skeleton.index[o.flinch ?? skeleton.bones[0].name] };
}
/** Что враг делает: движение и время. touch когда касание, total всё движение, с. */
export type MobAct = { id: string; t: number; touch: number; total: number };

/** Поза одного врага между кадрами. */
export class Mob {
  readonly kind: MobKind; readonly pose: Pose; readonly world: World;
  /** Доля бега 0…1 и круг шага: по ним ставят пыль и звук. */
  walk = 0; phase: number;
  readonly #from: Pose; readonly #tmp: Pose;
  #act = ''; #since = 9; #time: number; #hitX = 0; #hitZ = 0; #hit = 0; #px = NaN; #pz = 0; #last = 0;
  /** seed разводит соседей по фазе. */
  constructor(kind: MobKind, seed = 0) { this.kind = kind; this.pose = pose(kind.skeleton); this.#from = pose(kind.skeleton); this.#tmp = pose(kind.skeleton); this.world = world(kind.skeleton); this.phase = (seed * 0.618) % 1; this.#time = this.phase * kind.breath; }
  /** Удар: отшатнуться. dx, dz направление толчка в мире, face куда смотрит, force 1 обычный. */
  flinch(dx: number, dz: number, face: number, force = 1): void { const s = Math.sin(face), c = Math.cos(face), l = Math.hypot(dx, dz) || 1; this.#hitX = (dx * c - dz * s) / l; this.#hitZ = (dx * s + dz * c) / l; this.#hit = Math.min(1.6, force); this.#last = 0; }
  /** Вернуть в покой для нового врага из запаса. */
  clear(): void { reset(this.pose); reset(this.#from); this.#act = ''; this.#since = 9; this.#hit = this.#last = 0; this.#px = NaN; this.#pz = 0; this.walk = 0; solve(this.kind.skeleton, this.pose, this.world); }

  update(x: number, z: number, face: number, act: MobAct | null, dt: number): void {
    const k = this.kind, p = this.pose, moved = !(Math.abs(x - this.#px) < Infinity) ? 0 : (x - this.#px) * Math.sin(face) + (z - this.#pz) * Math.cos(face), way = Math.sqrt((x - this.#px) ** 2 + (z - this.#pz) ** 2), side = way < Infinity ? way : 0, speed = dt > 0 ? side / dt : 0;
    this.#px = x; this.#pz = z; this.#time += dt; this.#since += dt; this.#last += dt;
    const id = act && k.clips[act.id] ? act.id : '';
    if (id !== this.#act) { this.#from.set(p); this.#act = id; this.#since = 0; }
    // телепорт не раскручивает лапы
    if (side < 1) this.phase += (moved < -0.3 * side ? -side : side) / k.stride;
    this.walk += (smooth(0.15, 1.2, speed) - this.walk) * (1 - Math.exp(-12 * dt));
    if (id) { const u = act!.t < act!.touch ? act!.t / Math.max(1e-3, act!.touch) - 1 : (act!.t - act!.touch) / Math.max(1e-3, act!.total - act!.touch); play(p, k.clips[id], u); }
    else {
      play(p, k.clips.idle, this.#time / k.breath);
      if (this.walk > 0.01) { play(this.#tmp, k.clips.run, this.phase); blend(p, this.#tmp, this.walk); }
    }
    const fade = id ? k.clips[id].fade : 0.16;
    if (this.#since < fade) blend(p, this.#from, 1 - smooth(0, fade, this.#since));
    if (this.#hit > 0) {
      const h = this.#hit * Math.exp(-this.#last * 9) * Math.sin(Math.min(1, this.#last * 26 + 0.35) * 1.5708), o = k.flinch * STEP;
      euler(Q, 0, this.#hitZ * 0.55 * h, 0, -this.#hitX * 0.55 * h); multiply(p, o, Q, 0, p, o); p[o + 7] *= 1 - 0.16 * h;
      if (this.#last > 0.7) this.#hit = 0;
    }
    solve(k.skeleton, p, this.world);
  }
  write(sink: BoneSink, row: number): void { write(this.kind.skeleton, this.world, sink, row); }
}
const Q = new Float32Array(4);
