import type { Sim } from '../../core/api.ts';
import { cos, hypot, sin } from '../../core/math.ts';
import type { GameMap, Ground, GroundKind, Platform, Wall } from '../../core/types.ts';

/** Клетка поиска пути, м. */
export const CELL = 0.5;
/** Клетка списка стен: 4 × 4 клетки пути. */
const BLOCK = 4, SIDE = BLOCK * CELL, HALF = SIDE * 0.7072;
/** Дальше этого расстояние до стены не считается. Самое большое существо (1,8 м, элитных боссов нет) меньше. */
const REACH = 2.6;
/** До центра своей клетки не дальше половины диагонали. */
const HALF_CELL = CELL * 0.7072;
/** Насколько вокруг опасной земли берег считается точно, м. */
const SHORE = 0.7;

export const isDeadly = (k: GroundKind): boolean => k === 'deep' || k === 'pit' || k === 'lava';

export function onPlatform(p: Platform, x: number, z: number, px = p.x, pz = p.z): boolean {
  const c = cos(p.face), n = sin(p.face), dx = x - px, dz = z - pz;
  return Math.abs(dx * c + dz * n) <= p.hw && Math.abs(dz * c - dx * n) <= p.hd;
}

/** Стоит ли точка на едущей платформе. Без замыкания: зовётся на каждый предмет каждый шаг. */
function riding(platforms: readonly Platform[], x: number, z: number): boolean {
  for (const it of platforms) if (it.moving && !it.dead && onPlatform(it, x, z)) return true;
  return false;
}

interface Edge { x: number; z: number; ux: number; uz: number; len: number; r: number; low: boolean }
const blank = (): Edge => ({ x: 0, z: 0, ux: 1, uz: 0, len: 0, r: 0, low: false });
function edge(w: Wall, e = blank()): Edge {
  const dx = w.x2 - w.x, dz = w.z2 - w.z, len = hypot(dx, dz);
  e.x = w.x; e.z = w.z; e.ux = len ? dx / len : 1; e.uz = len ? dz / len : 0; e.len = len; e.r = w.r; e.low = w.low;
  return e;
}
/** Черновик для временной стены в луче: лучей десятки на шаг. */
const TEMP = blank();
/** Расстояние до поверхности, внутри стены отрицательное. */
function gap(e: Edge, x: number, z: number): number {
  const dx = x - e.x, dz = z - e.z, t = dx * e.ux + dz * e.uz, k = t < 0 ? 0 : t > e.len ? e.len : t;
  const qx = dx - e.ux * k, qz = dz - e.uz * k;
  return Math.sqrt(qx * qx + qz * qz) - e.r;
}

/** Точка, которую двигают. Объект один на модуль: после вызова прочитать сразу. */
export interface Point { x: number; z: number; /** Нормаль последней встреченной стены. */ nx: number; nz: number; hit: boolean; /** Не выбраться самому. */ jammed: boolean }

export type Grid = ReturnType<typeof makeGrid>;

/**
 * Проходимость уровня. Неподвижное считается один раз из карты, временные стены, предметы и стоящие платформы накладываются сверху в sync.
 * Всё здесь выводится из s.map и s.w, поэтому в сохранение не входит.
 */
export function makeGrid(s: Sim, map: GameMap) {
  const { x0, z0, x1, z1 } = map.bounds;
  const cols = Math.floor((x1 - x0) / CELL - 1e-9) + 1, rows = Math.floor((z1 - z0) / CELL - 1e-9) + 1, count = cols * rows;
  const bCols = Math.floor((cols - 1) / BLOCK) + 1, bRows = Math.floor((rows - 1) / BLOCK) + 1;
  const wallCount = map.walls.length, groundCount = map.grounds.length;
  const side = (x: number, z: number, x2: number, z2: number): Wall => ({ x, z, x2, z2, r: 0, low: false });
  const edges = [...map.walls, side(x0, z0, x1, z0), side(x0, z1, x1, z1), side(x0, z0, x0, z1), side(x1, z0, x1, z1)].map((w) => edge(w));

  /** Свободный радиус вокруг центра клетки: по карте и вместе с временным. */
  const base = new Float32Array(count).fill(REACH);

  const inX = (x: number): number => { const c = Math.floor((x - x0) / CELL); return c < 0 ? 0 : c >= cols ? cols - 1 : c; };
  const inZ = (z: number): number => { const c = Math.floor((z - z0) / CELL); return c < 0 ? 0 : c >= rows ? rows - 1 : c; };
  const cellAt = (x: number, z: number): number => inZ(z) * cols + inX(x);
  const blockAt = (x: number, z: number): number => Math.floor(inZ(z) / BLOCK) * bCols + Math.floor(inX(x) / BLOCK);
  const cellX = (c: number): number => x0 + ((c % cols) + 0.5) * CELL;
  const cellZ = (c: number): number => z0 + (Math.floor(c / cols) + 0.5) * CELL;

  function stamp(e: Edge, into: Float32Array): void {
    const m = e.r + REACH, ex = e.x + e.ux * e.len, ez = e.z + e.uz * e.len;
    const cx1 = inX(Math.max(e.x, ex) + m), cz1 = inZ(Math.max(e.z, ez) + m), cx0 = inX(Math.min(e.x, ex) - m);
    for (let cz = inZ(Math.min(e.z, ez) - m); cz <= cz1; cz++) {
      const z = z0 + (cz + 0.5) * CELL;
      for (let cx = cx0, c = cz * cols + cx0; cx <= cx1; cx++, c++) {
        const d = gap(e, x0 + (cx + 0.5) * CELL, z);
        if (d < into[c]) into[c] = d;
      }
    }
  }
  for (const e of edges) stamp(e, base);
  const clear = base.slice();

  /** Списки по блокам подряд в одном массиве: from[b] … from[b + 1]. */
  function lists(n: number, box: (i: number) => [number, number, number, number], touches: (i: number, x: number, z: number) => boolean) {
    const from = new Int32Array(bCols * bRows + 1), found: number[] = [];
    for (let i = 0; i < n; i++) {
      const [ax, az, bx, bz] = box(i);
      const cx1 = Math.floor(inX(bx) / BLOCK), cz1 = Math.floor(inZ(bz) / BLOCK);
      for (let cz = Math.floor(inZ(az) / BLOCK); cz <= cz1; cz++) for (let cx = Math.floor(inX(ax) / BLOCK); cx <= cx1; cx++) {
        if (!touches(i, x0 + (cx + 0.5) * SIDE, z0 + (cz + 0.5) * SIDE)) continue;
        const b = cz * bCols + cx;
        from[b + 1]++;
        found.push(b, i);
      }
    }
    for (let b = 0; b < bCols * bRows; b++) from[b + 1] += from[b];
    const at = from.slice(), items = new Int32Array(found.length / 2);
    for (let k = 0; k < found.length; k += 2) items[at[found[k]]++] = found[k + 1];
    return { from, items };
  }
  const near = lists(edges.length, (i) => {
    const e = edges[i], m = e.r + REACH, ex = e.x + e.ux * e.len, ez = e.z + e.uz * e.len;
    return [Math.min(e.x, ex) - m, Math.min(e.z, ez) - m, Math.max(e.x, ex) + m, Math.max(e.z, ez) + m];
  }, (i, x, z) => gap(edges[i], x, z) < REACH + HALF);

  // ───────────── Земля. Прямоугольник, что позже в списке, лежит сверху.

  const lands = map.grounds.map((g: Ground) => ({ g, c: cos(g.face), n: sin(g.face), kind: g.kind }));
  const covers = (i: number, x: number, z: number, m: number): boolean => {
    const { g, c, n } = lands[i], dx = x - g.x, dz = z - g.z;
    return Math.abs(dx * c + dz * n) <= g.hw + m && Math.abs(dz * c - dx * n) <= g.hd + m;
  };
  const span = (i: number, m: number): [number, number, number, number] => {
    const { g, c, n } = lands[i], w = Math.abs(c) * g.hw + Math.abs(n) * g.hd + m, h = Math.abs(n) * g.hw + Math.abs(c) * g.hd + m;
    return [g.x - w, g.z - h, g.x + w, g.z + h];
  };
  const soil = lists(lands.length, (i) => span(i, 0), (i, x, z) => covers(i, x, z, HALF));
  /** Верхний прямоугольник клетки, 0: просто пол. */
  const top = new Uint16Array(count);
  /** Записать value в клетки, чей центр не дальше m от прямоугольника. */
  function mark(into: Uint16Array | Uint8Array, i: number, m: number, value: number): void {
    const [ax, az, bx, bz] = span(i, m), cx0 = inX(ax), cx1 = inX(bx), cz1 = inZ(bz);
    for (let cz = inZ(az); cz <= cz1; cz++) for (let cx = cx0; cx <= cx1; cx++) if (covers(i, x0 + (cx + 0.5) * CELL, z0 + (cz + 0.5) * CELL, m)) into[cz * cols + cx] = value;
  }
  for (let i = 0; i < lands.length; i++) mark(top, i, 0, i + 1);
  /** Опасен ли сейчас прямоугольник (номер + 1). */
  const deadly = new Uint8Array(lands.length + 1);
  /** Клетка не дальше SHORE от опасной земли: только там берег проверяется точно. */
  const coast = new Uint8Array(count);
  /** Клетка под стоящей платформой: по ней можно пройти над водой. */
  const deck = new Uint8Array(count);
  let wet = false;

  function flood(): void {
    let changed = false;
    lands.forEach((it, i) => {
      const { kind, level } = it.g, depth = s.w.env.water - level;
      it.kind = isDeadly(kind) || depth <= 0 ? kind : depth > 1 ? 'deep' : 'shallow';
      const now = isDeadly(it.kind) ? 1 : 0;
      if (deadly[i + 1] !== now) { deadly[i + 1] = now; changed = true; }
    });
    if (!changed) return;
    wet = deadly.includes(1);
    coast.fill(0);
    for (let i = 0; i < lands.length; i++) if (deadly[i + 1]) mark(coast, i, SHORE + HALF_CELL, 1);
  }

  // ───────────── Временное

  /** Стены, стоящие предметы и платформы шага: числа подряд. Сверяются с прошлым, чтобы не строить лишний раз. */
  let was: number[] = [], now: number[] = [];
  let extra: Edge[] = [], movers: Edge[] = [];
  let water = -1e9, sign = 0, signed = -1;

  const grid = {
    map, cols, rows, count, clear, top, deadly, deck, cellAt, cellX, cellZ,
    /** Растёт, когда сменилась проходимость. Только для этого объекта, в сохранение нельзя. */
    version: 0,
    /** Те ли ещё стены и земля: карту могли поправить на месте. */
    fits: (m: GameMap): boolean => m === map && m.walls.length === wallCount && m.grounds.length === groundCount,

    sync(): void {
      const { walls, props, platforms, env } = s.w;
      // Пишем поверх: очищенный список каждый шаг выделял бы место заново.
      let n = 0;
      const put = (a: number, b: number, c: number, d: number, e: number): void => { now[n++] = a; now[n++] = b; now[n++] = c; now[n++] = d; now[n++] = e; };
      movers.length = 0;
      for (const w of walls) if (!w.dead) put(w.x, w.z, w.x2, w.z2, w.r);
      for (const p of props) {
        if (!p.solid || p.dead) continue;
        if (p.vx || p.vz || p.x !== p.px || p.z !== p.pz || riding(platforms, p.x, p.z)) movers.push({ x: p.x, z: p.z, ux: 1, uz: 0, len: 0, r: p.r, low: true });
        else put(p.x, p.z, p.x, p.z, p.r);
      }
      const decks = n;
      for (const p of platforms) if (!p.dead && !p.moving) put(p.x, p.z, p.hw, p.hd, p.face);
      now.length = n;
      let same = now.length === was.length && water === env.water;
      for (let i = 0; same && i < now.length; i++) same = now[i] === was[i];
      if (same) return;
      const deadlyBefore = deadly.join();
      if (water !== env.water) { water = env.water; flood(); }
      let moved = now.length !== was.length || deadlyBefore !== deadly.join();
      for (let i = 0; !moved && i < now.length; i++) moved = now[i] !== was[i];
      if (!moved) return;
      grid.version++;
      clear.set(base);
      deck.fill(0);
      extra = [];
      for (let i = 0; i < now.length; i += 5) {
        if (i < decks) {
          const e = edge({ x: now[i], z: now[i + 1], x2: now[i + 2], z2: now[i + 3], r: now[i + 4], low: true });
          extra.push(e);
          stamp(e, clear);
          continue;
        }
        const [x, z, hw, hd, face] = now.slice(i, i + 5), c = cos(face), n = sin(face), m = hypot(hw, hd), cx1 = inX(x + m), cz1 = inZ(z + m);
        for (let cz = inZ(z - m); cz <= cz1; cz++) for (let cx = inX(x - m); cx <= cx1; cx++) {
          const dx = x0 + (cx + 0.5) * CELL - x, dz = z0 + (cz + 0.5) * CELL - z;
          if (Math.abs(dx * c + dz * n) <= hw && Math.abs(dz * c - dx * n) <= hd) deck[cz * cols + cx] = 1;
        }
      }
      [was, now] = [now, was];
    },
    /** Отпечаток временного: по нему после загрузки видно, сменилась ли проходимость с прошлого шага. */
    sign(): number {
      if (signed === grid.version) return sign;
      signed = grid.version;
      sign = 17;
      for (const v of was) sign = (sign * 16807 + Math.floor(v * 1024) + 2147483647) % 2147483647;
      for (const v of deadly) sign = (sign * 16807 + v) % 2147483647;
      return sign;
    },

    // ───────────── Вопросы про место

    /** Едут ли сейчас твёрдые предметы: их нет в clear. */
    busy: (): boolean => movers.length > 0,

    groundAt(x: number, z: number): GroundKind {
      const b = blockAt(x, z);
      for (let k = soil.from[b + 1] - 1; k >= soil.from[b]; k--) if (covers(soil.items[k], x, z, 0)) return lands[soil.items[k]].kind;
      return 'floor';
    },
    /** Есть ли рядом хоть какая-то земля, кроме пола. */
    plain(x: number, z: number): boolean { if (!lands.length) return true; const b = blockAt(x, z); return soil.from[b] === soil.from[b + 1]; },
    risky: (x: number, z: number): boolean => wet && coast[cellAt(x, z)] === 1,
    /** Ось прямоугольника под точкой: вдоль него скользят по берегу. */
    axis(x: number, z: number): { c: number; n: number } | null {
      const b = blockAt(x, z);
      for (let k = soil.from[b + 1] - 1; k >= soil.from[b]; k--) if (covers(soil.items[k], x, z, 0)) return lands[soil.items[k]];
      return null;
    },
    /** Свободный радиус в точке с точностью до выпуклых углов (там завышен до 0,1 м). */
    room(x: number, z: number): number {
      const u = (x - x0) / CELL - 0.5, v = (z - z0) / CELL - 0.5;
      if (u < 0 || v < 0 || u >= cols - 1 || v >= rows - 1) return 0;
      const cx = Math.floor(u), cz = Math.floor(v), a = u - cx, b = v - cz, c = cz * cols + cx;
      return (clear[c] * (1 - a) + clear[c + 1] * a) * (1 - b) + (clear[c + cols] * (1 - a) + clear[c + cols + 1] * a) * b;
    },
    /** Точное расстояние до ближайшей стены или предмета, не больше limit. */
    gapAt(x: number, z: number, limit: number): number {
      let best = limit;
      const b = blockAt(x, z);
      for (let k = near.from[b]; k < near.from[b + 1]; k++) best = Math.min(best, gap(edges[near.items[k]], x, z));
      for (const e of extra) best = Math.min(best, gap(e, x, z));
      for (const e of movers) best = Math.min(best, gap(e, x, z));
      return x < x0 || x > x1 || z < z0 || z > z1 ? -1 : best;
    },
    /** Пройдёт ли существо радиуса r по прямой. */
    open(ax: number, az: number, bx: number, bz: number, r: number, fly: boolean): boolean {
      const len = hypot(bx - ax, bz - az), ux = len ? (bx - ax) / len : 0, uz = len ? (bz - az) / len : 0, land = wet && !fly;
      for (let d = Math.min(0.35, len); ; ) {
        const x = ax + ux * d, z = az + uz * d, c = cellAt(x, z), spare = clear[c] - r - HALF_CELL;
        if (spare < 0 && grid.room(x, z) < r - 0.02) return false;
        if (land && deadly[top[c]] === 1 && deck[c] === 0) return false;
        if (d >= len) break;
        // В пустом месте шагаем на весь свободный радиус, у берега мельче.
        d = Math.min(len, d + Math.max(0.35, land ? Math.min(coast[c] ? 0 : SHORE, spare) : spare));
      }
      return true;
    },

    // ───────────── Движение

    /** Сдвинуть круг r из P на (dx, dz), скользя вдоль стен. Мелкими шагами: так не проскочить стену ни на какой скорости. */
    slide(P: Point, r: number, dx: number, dz: number): void {
      const n = Math.floor(hypot(dx, dz) / Math.max(0.05, r * 0.4)) + 1, sx = dx / n, sz = dz / n;
      P.hit = P.jammed = false;
      for (let k = 0; k < n; k++) {
        const ox = P.x, oz = P.z;
        P.x += sx;
        P.z += sz;
        if (clear[cellAt(P.x, P.z)] >= r + HALF_CELL) continue;
        if (grid.settle(P, r)) {
          if (!through(P, ox, oz, r)) continue;
          P.jammed = true;
          break;
        }
        // Клин: сюда не влезть. Остаться на прошлом месте, если оно было свободно.
        const before = grid.gapAt(ox, oz, r) - r;
        if (before > -0.01 || before > grid.gapAt(P.x, P.z, r) - r) { P.x = ox; P.z = oz; }
        P.jammed = before <= -0.01;
        break;
      }
      for (const e of movers) if (gap(e, P.x, P.z) < r) {
        const ox = P.x, oz = P.z;
        push(P, e, r);
        if (!grid.settle(P, r) || through(P, ox, oz, r)) P.jammed = true;
      }
      if (P.x < x0 || P.x > x1 || P.z < z0 || P.z > z1) P.jammed = true;
    },
    /** Вытолкнуть из стен. false: за несколько проходов не вышло. */
    settle(P: Point, r: number): boolean {
      const b = blockAt(P.x, P.z);
      for (let pass = 0; pass < 8; pass++) {
        let deep = 0;
        for (let k = near.from[b]; k < near.from[b + 1]; k++) deep = Math.max(deep, push(P, edges[near.items[k]], r));
        for (const e of extra) deep = Math.max(deep, push(P, e, r));
        if (deep < 1e-3) return true;
      }
      return false;
    },

    /** Стоит ли на отрезке постоянная стена. */
    blocked: (ax: number, az: number, bx: number, bz: number): boolean => grid.ray(ax, az, bx, bz, true, SIDEWAYS, false) < 1,
    /** Доля отрезка до первой стены и её нормаль в N. */
    ray(ax: number, az: number, bx: number, bz: number, low: boolean, N: { x: number; z: number }, temporary = true): number {
      const dx = bx - ax, dz = bz - az, len = hypot(dx, dz);
      let best = 1;
      // Край карты не стена, а сторона: стоящий ровно на нём внутрь идёт свободно. В углу отвечает та сторона, в которую бьют прямее.
      const rim = (d: number, t: number, nx: number, nz: number): void => {
        t = Math.max(0, t);
        if (!d || t > best || (t === best && (best === 1 || Math.abs(d) <= Math.abs(dx * N.x + dz * N.z)))) return;
        best = t; N.x = nx; N.z = nz;
      };
      rim(dx, ((dx < 0 ? x0 : x1) - ax) / dx, dx < 0 ? 1 : -1, 0);
      rim(dz, ((dz < 0 ? z0 : z1) - az) / dz, 0, dz < 0 ? 1 : -1);
      const test = (e: Edge): void => {
        if (e.low && !low) return;
        const t = cross(e, ax, az, dx, dz, best);
        if (t < best) { best = t; N.x = HIT.x; N.z = HIT.z; }
      };
      // Список блока знает всё в REACH вокруг, поэтому точек через 4 м хватает на весь отрезок.
      for (let d = Math.min(2, len / 2); d <= len + 2; d += 4) {
        const k = len ? Math.min(1, d / len) : 0;
        if (len && d - 2 > best * len) break;
        const b = blockAt(ax + dx * k, az + dz * k);
        for (let i = near.from[b]; i < near.from[b + 1]; i++) if (near.items[i] < wallCount) test(edges[near.items[i]]);
      }
      if (temporary) for (const w of s.w.walls) if (!w.dead) test(edge(w, TEMP));
      return best;
    },
  };

  /** Перекинуло ли P из (ox, oz) сквозь постоянную стену: так далеко за шажок сдвигает только выросшее на существе. */
  const through = (P: Point, ox: number, oz: number, r: number): boolean => hypot(P.x - ox, P.z - oz) > r && grid.blocked(ox, oz, P.x, P.z);

  function push(P: Point, e: Edge, r: number): number {
    const dx = P.x - e.x, dz = P.z - e.z, t = dx * e.ux + dz * e.uz, k = t < 0 ? 0 : t > e.len ? e.len : t;
    const qx = dx - e.ux * k, qz = dz - e.uz * k, m = r + e.r, dd = qx * qx + qz * qz;
    if (dd >= m * m) return 0;
    const d = Math.sqrt(dd), over = m - d;
    // Ровно на оси стены: наружу поперёк неё.
    const nx = d > 1e-9 ? qx / d : -e.uz, nz = d > 1e-9 ? qz / d : e.ux;
    P.x += nx * over;
    P.z += nz * over;
    if (over > 1e-6) { P.nx = nx; P.nz = nz; P.hit = true; }
    return over;
  }

  grid.sync();
  grid.version = 1;
  return grid;
}

/** Нормаль последнего найденного входа. */
const HIT = { x: 0, z: 0 }, SIDEWAYS = { x: 0, z: 0 };
/** Где отрезок P + D·t входит в стену раньше best. Начало внутри стены мешает, только если лететь глубже. */
function cross(e: Edge, px: number, pz: number, dx: number, dz: number, best: number): number {
  const ox = px - e.x, oz = pz - e.z, R = e.r;
  const along = ox * e.ux + oz * e.uz, k = along < 0 ? 0 : along > e.len ? e.len : along;
  const qx = ox - e.ux * k, qz = oz - e.uz * k, d = Math.sqrt(qx * qx + qz * qz);
  if (d <= R) {
    if (qx * dx + qz * dz >= 0 && d > 0) return best;
    // Из самой середины стены нормали нет: назад, откуда шёл.
    const l = d || Math.sqrt(dx * dx + dz * dz) || 1;
    HIT.x = (d ? qx : -dx) / l; HIT.z = (d ? qz : -dz) / l;
    return 0;
  }
  let t = best;
  const s0 = oz * e.ux - ox * e.uz, ds = dz * e.ux - dx * e.uz, sign = s0 > 0 ? 1 : -1;
  if (Math.abs(s0) >= R && ds * sign < 0) {
    const at = (sign * R - s0) / ds, u = along + (dx * e.ux + dz * e.uz) * at;
    if (at < t && u >= 0 && u <= e.len) { t = at; HIT.x = -e.uz * sign; HIT.z = e.ux * sign; }
  }
  const a = dx * dx + dz * dz;
  if (a > 0) for (let end = 0; end < 2; end++) {
    const cx = ox - e.ux * e.len * end, cz = oz - e.uz * e.len * end, b = cx * dx + cz * dz, disc = b * b - a * (cx * cx + cz * cz - R * R);
    if (b >= 0 || disc < 0) continue;
    const at = (-b - Math.sqrt(disc)) / a;
    if (at < t && at >= 0) { t = at; HIT.x = R ? (cx + dx * at) / R : -dx / Math.sqrt(a); HIT.z = R ? (cz + dz * at) / R : -dz / Math.sqrt(a); }
  }
  return t;
}
