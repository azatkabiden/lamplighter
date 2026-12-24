// Вода по карте: дно, берег и сетка поверхности. Чистый расчёт, без Three.
import { FOREVER, type GameMap, type Ground } from '../../core/types.ts';

/** Поверхность при env.water = 0 и подъём на единицу уровня, м. sim: до 1 мелко, дальше глубоко. */
export const SURFACE = -0.14, STEP = 0.3;
export const levelY = (level: number): number => SURFACE + level * STEP;
/** Насколько вода при подъёме заходит за свой берег, м: дальше картинка и depth сухие. */
export const BRINK = 0.35;
/** Вода ушла ниже нуля: пруд оседает за ней, но не до дна, в sim омут остаётся омутом. */
export const SINK = 0.55;
export const sunk = (water: number): number => Math.max(-SINK, Math.min(0, levelY(water) - SURFACE));
const CELL = 0.5, MARGIN = 2.5, DRY = -50;
/** Глубина дна под поверхностью, м. */
const BED: Partial<Record<Ground['kind'], number>> = { shallow: 0.17, deep: 0.95, ice: 0.6 };
/** Ширина откоса, м. */
const BANK = 0.9;

export type Sheet = {
  /** x, z, дно, своя поверхность (−50: её нет, воду даёт только подъём) */
  place: Float32Array;
  /** 0 вода, 1 лёд; расстояние до берега внутрь, м */
  kind: Float32Array;
  index: Uint32Array;
};
export type Shores = {
  sheet: Sheet | null;
  /** Высота дна: по ней вырезают землю. На суше 0, пол с level выше 0 приподнят. */
  bed: (x: number, z: number) => number;
  /** До нарисованного берега, м: в воде меньше нуля. На суше дальше метра с четвертью не меряет. */
  edge: (x: number, z: number) => number;
  /** Куда ставить ноги: дно, а на льду его поверхность. */
  stand: (x: number, z: number) => number;
  /** Глубина в этом месте при уровне env.water, на суше и на льду 0. Как на картинке: у берега сходит на нет и за него не идёт. */
  depth: (x: number, z: number, water: number) => number;
  /** Высота воды при уровне env.water: сюда ложатся круги. Смотреть только там, где depth больше 0. */
  surface: (x: number, z: number, water: number) => number;
  /** Куда течёт: вдоль самого длинного русла, единичный. */
  flow: [number, number];
};

/** Плавный шум без таблиц: ломает прямые края прямоугольников. */
const wobble = (x: number, z: number): number => (Math.sin(x * 1.13 + Math.sin(z * 0.71) * 1.7) + Math.sin(z * 1.27 + Math.sin(x * 0.83) * 1.9)) * 0.17 + Math.sin(x * 2.9 + z * 2.3) * 0.06;

/** level: FOREVER значит «подъём воды это место не трогает»: пол сухой всегда, у воды обычная поверхность. */
const own = (g: Ground): number => (g.level >= FOREVER ? 0 : g.level);
const isWet = (g: Ground): boolean => BED[g.kind] !== undefined || (g.kind === 'floor' && g.level < FOREVER);
const smooth = (a: number, b: number, v: number): number => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Крупная волна берега, 0…1: стороны пруда выгибаются наружу, прямых не остаётся. */
const sway = (x: number, z: number): number => 0.5 + 0.25 * (Math.sin(x * 0.61 + Math.sin(z * 0.37) * 1.4) + Math.sin(z * 0.67 + 1.3 + Math.sin(x * 0.41) * 1.6));

/** Скругление углов, м, и насколько весь берег отодвинут наружу: так срез угла не прячет глубину, которую sim считает водой. */
const ROUND = 2.6, OUT = 0.2;
/** Расстояние до края прямоугольника со скруглением: внутри меньше нуля. wave ломает прямую, на углах она слабее, иначе заостряет их обратно. */
function edge(g: Ground, x: number, z: number, wave = 0): number {
  const c = Math.cos(g.face), s = Math.sin(g.face), dx = x - g.x, dz = z - g.z, r = Math.min(ROUND, g.hw * 0.85, g.hd * 0.85);
  const a = Math.abs(dx * c + dz * s) - g.hw + r, b = Math.abs(dz * c - dx * s) - g.hd + r;
  return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - r - (isWet(g) ? OUT : 0) - wave * (1 - 0.8 * smooth(-1.2, 0.6, Math.min(a, b)));
}

/** Радиус размытия берега, м. */
const SOFT = 1.3;
/** Доля прямоугольника вокруг точки, 0…1: на берегу половина. Из долей складывается берег пруда, набранного полосами: щелей на стыках нет. */
const share = (g: Ground, inside: number): number => Math.min(1, Math.max(0, inside / (2 * Math.min(SOFT, g.hw, g.hd)) + 0.5));

/** Пруд леса круглый: размытие всего пруда разом, м, вынос берега наружу и предел расхождения с прямоугольниками sim, м. */
const POND = { blur: 1.9, out: 0.15, wave: 0.55, in: 0.7, over: 0.95 };
/** Плавная ступень: доля размытого луча слева от t. */
const step = (t: number): number => 0.5 + 0.5 * Math.tanh((1.2 * t) / POND.blur);
/** Размытый прямоугольник. Соседние полосы складываются без швов, поэтому углы ступенек пруда скругляются и внутрь, и наружу. */
function blob(g: Ground, x: number, z: number): number {
  const c = Math.cos(g.face), s = Math.sin(g.face), dx = x - g.x, dz = z - g.z, u = dx * c + dz * s, v = dz * c - dx * s;
  return (step(u + g.hw) - step(u - g.hw)) * (step(v + g.hd) - step(v - g.hd));
}
/** Сколько до края прямоугольника как в sim, м: внутри больше нуля. */
function plain(g: Ground, x: number, z: number): number {
  const c = Math.cos(g.face), s = Math.sin(g.face), dx = x - g.x, dz = z - g.z, a = Math.abs(dx * c + dz * s) - g.hw, b = Math.abs(dz * c - dx * s) - g.hd;
  return -Math.hypot(Math.max(a, 0), Math.max(b, 0)) - Math.min(Math.max(a, b), 0);
}
/** soft: берег пруда круглый, как в лесу. */
export function makeShores(map: Pick<GameMap, 'grounds'>, soft = false): Shores {
  // Кто позже в списке, лежит сверху: суша поверх воды это остров или насыпь.
  const all = map.grounds, wet = all.filter(isWet);
  const top = all.map((g) => (g.kind === 'floor' ? DRY : levelY(own(g))));
  const bottom = all.map((g) => (g.kind === 'floor' ? levelY(own(g)) + 0.02 : levelY(own(g)) - (BED[g.kind] ?? 0)));
  const hit = { bed: 0, base: DRY, ice: 0, shore: -9 };
  /** Доля воды мягкого пруда в той же мере, что share: на нарисованном берегу половина. */
  const pond = (x: number, z: number, w: number, deep: boolean): number => {
    let sum = 0, near = -99;
    for (const g of wet) {
      if (g.kind === 'floor' || (deep && g.kind !== 'deep')) continue;
      const d = plain(g, x, z);
      if (d < -6) continue;
      sum += blob(g, x, z); near = Math.max(near, d);
    }
    const d = Math.max(near - POND.in, Math.min(near + POND.over, (sum - 0.5) * 1.65 * POND.blur + POND.out + w));
    return Math.min(1, Math.max(0, 0.5 + d / (2 * SOFT)));
  };
  function probe(x: number, z: number): typeof hit {
    const w = wobble(x, z);
    // доли воды вокруг точки: любая, с поверхностью, глубокая; и сколько до берега, если считать прямоугольники по одному
    let any = 0, face = 0, low = 0, cold = 0, inner = -9, thin = 0, deep = 0, ice = 0;
    hit.bed = 0; hit.base = DRY; hit.ice = 0; hit.shore = -9;
    // весь пруд сразу, потом острова и мосты поверх
    if (soft) { const v = w * 0.6 + POND.wave * (sway(x, z) - 0.4); any = face = pond(x, z, v, false); low = pond(x, z, v, true); }
    for (let i = 0; i < all.length; i++) {
      const g = all[i];
      if (Math.abs(x - g.x) + Math.abs(z - g.z) > (g.hw + g.hd) * 1.42 + MARGIN) continue;
      const inside = -edge(g, x, z, w);
      if (inside < -MARGIN) continue;
      if (!isWet(g)) {
        const t = smooth(-BANK * 0.6, BANK * 0.4, inside);
        hit.bed *= 1 - t;
        const left = 1 - share(g, inside);
        any *= left; face *= left; low *= left; cold *= left;
        inner = Math.min(inner, -inside);
        continue;
      }
      // пол, который затопит позже, приподнят: иначе он намок бы раньше, чем в sim. Дно прудов ниже, по общему берегу
      if (top[i] === DRY) { const h = bottom[i] * smooth(-0.25, BANK, inside); hit.bed = h < 0 || hit.bed < 0 ? Math.min(hit.bed, h) : Math.max(hit.bed, h); }
      inner = Math.max(inner, inside);
      const k = soft && top[i] > DRY ? 0 : share(g, inside);
      any += (1 - any) * k;
      if (top[i] > DRY) { face += (1 - face) * k; thin = Math.min(thin, levelY(own(g)) - 0.17); } else face *= 1 - k;
      if (g.kind === 'deep') { low += (1 - low) * k; deep = Math.min(deep, bottom[i]); } else low *= 1 - k;
      if (g.kind === 'ice') { cold += (1 - cold) * k; ice = Math.min(ice, bottom[i]); } else cold *= 1 - k;
      // дорога по дну пруда: своя вода только от уровня, иначе пруд закрывал бы её и после спуска
      if (top[i] === DRY && g.level < 0) { if (inside > 0) hit.base = DRY; } else hit.base = Math.max(hit.base, top[i]);
      if (g.kind === 'ice') hit.ice = Math.max(hit.ice, smooth(-0.5, 0.2, inside));
    }
    const rim = (v: number): number => (v - 0.5) * 2 * SOFT;
    if (thin < 0) hit.bed = Math.min(hit.bed, thin * smooth(-0.25, BANK, rim(face)));
    if (deep < 0) hit.bed = Math.min(hit.bed, deep * smooth(-0.25, BANK, rim(low)));
    if (ice < 0) hit.bed = Math.min(hit.bed, ice * smooth(-0.25, BANK, rim(cold)));
    hit.shore = rim(any) + Math.max(0, inner - SOFT);
    return hit;
  }

  let long: Ground | null = null;
  for (const g of wet) if (g.kind !== 'floor' && (!long || Math.max(g.hw, g.hd) > Math.max(long.hw, long.hd))) long = g;
  const turn = long ? long.face + (long.hd > long.hw ? Math.PI / 2 : 0) : 0;
  return {
    sheet: wet.length ? grid(wet, probe) : null,
    bed: (x, z) => probe(x, z).bed, edge: (x, z) => -probe(x, z).shore,
    stand(x, z) { const h = probe(x, z); return h.ice > 0.5 ? h.base : h.bed; },
    depth(x, z, water) { const h = probe(x, z); return h.ice > 0.5 ? 0 : Math.max(0, Math.min(Math.max(h.base + sunk(water), levelY(water)) - h.bed, (h.shore + BRINK) * 0.5)); },
    surface(x, z, water) { const h = probe(x, z); return Math.max(h.base + (h.ice > 0.5 ? 0 : sunk(water)), levelY(water)); },
    flow: [Math.cos(turn), Math.sin(turn)],
  };
}

function grid(wet: Ground[], probe: (x: number, z: number) => { bed: number; base: number; ice: number; shore: number }): Sheet {
  const cells = new Set<string>(), nodes = new Map<string, number>(), place: number[] = [], kind: number[] = [], index: number[] = [];
  for (const g of wet) {
    const r = Math.hypot(g.hw, g.hd) + MARGIN;
    for (let i = Math.floor((g.x - r) / CELL); i <= (g.x + r) / CELL; i++) for (let j = Math.floor((g.z - r) / CELL); j <= (g.z + r) / CELL; j++) if (edge(g, (i + 0.5) * CELL, (j + 0.5) * CELL) < MARGIN - 1) cells.add(`${i},${j}`);
  }
  const node = (i: number, j: number): number => {
    const key = `${i},${j}`, old = nodes.get(key);
    if (old !== undefined) return old;
    const h = probe(i * CELL, j * CELL), n = nodes.size;
    nodes.set(key, n);
    place.push(i * CELL, j * CELL, h.bed, h.base);
    kind.push(h.ice, h.shore);
    return n;
  };
  for (const c of cells) {
    const [i, j] = c.split(',').map(Number), a = node(i, j), b = node(i + 1, j), d = node(i, j + 1), e = node(i + 1, j + 1);
    index.push(a, d, b, b, d, e);
  }
  return { place: Float32Array.from(place), kind: Float32Array.from(kind), index: Uint32Array.from(index) };
}
