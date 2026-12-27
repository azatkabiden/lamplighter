// Water by map: bed, shore and surface mesh. Pure computation, no Three.
import { FOREVER, type GameMap, type Ground } from '../../core/types.ts';

/** Surface at env.water = 0 and rise per level unit, m. sim: up to 1 shallow, beyond deep. */
export const SURFACE = -0.14, STEP = 0.3;
export const levelY = (level: number): number => SURFACE + level * STEP;
/** How far rising water goes past its shore, m: beyond, picture and depth are dry. */
export const BRINK = 0.35;
/** Water fell below zero: the pond sinks with it, but not to the bed, in sim a pool stays a pool. */
export const SINK = 0.55;
export const sunk = (water: number): number => Math.max(-SINK, Math.min(0, levelY(water) - SURFACE));
const CELL = 0.5, MARGIN = 2.5, DRY = -50;
/** Bed depth below surface, m. */
const BED: Partial<Record<Ground['kind'], number>> = { shallow: 0.17, deep: 0.95, ice: 0.6 };
/** Slope width, m. */
const BANK = 0.9;

export type Sheet = {
  /** x, z, bed, own surface (−50: none, only the rise gives water) */
  place: Float32Array;
  /** 0 water, 1 ice; distance inward to the shore, m */
  kind: Float32Array;
  index: Uint32Array;
};
export type Shores = {
  sheet: Sheet | null;
  /** Bed height: ground is cut by it. 0 on land, floor with level above 0 is raised. */
  bed: (x: number, z: number) => number;
  /** To the drawn shore, m: below zero in water. On land measures no farther than a meter and a quarter. */
  edge: (x: number, z: number) => number;
  /** Where to put feet: the bed, on ice its surface. */
  stand: (x: number, z: number) => number;
  /** Depth here at env.water level, 0 on land and ice. As drawn: fades out at the shore and doesn't go past. */
  depth: (x: number, z: number, water: number) => number;
  /** Water height at env.water level: rings lie here. Read only where depth is above 0. */
  surface: (x: number, z: number, water: number) => number;
  /** Flow direction: along the longest channel, unit. */
  flow: [number, number];
};

/** Smooth noise without tables: breaks straight rectangle edges. */
const wobble = (x: number, z: number): number => (Math.sin(x * 1.13 + Math.sin(z * 0.71) * 1.7) + Math.sin(z * 1.27 + Math.sin(x * 0.83) * 1.9)) * 0.17 + Math.sin(x * 2.9 + z * 2.3) * 0.06;

/** level: FOREVER means "water rise doesn't touch this spot": floor always dry, water has a normal surface. */
const own = (g: Ground): number => (g.level >= FOREVER ? 0 : g.level);
const isWet = (g: Ground): boolean => BED[g.kind] !== undefined || (g.kind === 'floor' && g.level < FOREVER);
const smooth = (a: number, b: number, v: number): number => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Large shore wave, 0…1: pond sides bulge out, no straights remain. */
const sway = (x: number, z: number): number => 0.5 + 0.25 * (Math.sin(x * 0.61 + Math.sin(z * 0.37) * 1.4) + Math.sin(z * 0.67 + 1.3 + Math.sin(x * 0.41) * 1.6));

/** Corner rounding, m, and how far the whole shore is pushed out: so the cut corner doesn't hide depth sim counts as water. */
const ROUND = 2.6, OUT = 0.2;
/** Distance to a rounded rectangle edge: below zero inside. wave breaks the straight, weaker at corners or it sharpens them back. */
function edge(g: Ground, x: number, z: number, wave = 0): number {
  const c = Math.cos(g.face), s = Math.sin(g.face), dx = x - g.x, dz = z - g.z, r = Math.min(ROUND, g.hw * 0.85, g.hd * 0.85);
  const a = Math.abs(dx * c + dz * s) - g.hw + r, b = Math.abs(dz * c - dx * s) - g.hd + r;
  return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - r - (isWet(g) ? OUT : 0) - wave * (1 - 0.8 * smooth(-1.2, 0.6, Math.min(a, b)));
}

/** Shore blur radius, m. */
const SOFT = 1.3;
/** Share of a rectangle around a point, 0…1: half at the shore. Shares add up into the shore of a pond made of strips: no gaps at joints. */
const share = (g: Ground, inside: number): number => Math.min(1, Math.max(0, inside / (2 * Math.min(SOFT, g.hw, g.hd)) + 0.5));

/** Forest pond is round: blur of the whole pond at once, m, shore pushed out and limit of divergence from sim rectangles, m. */
const POND = { blur: 1.9, out: 0.15, wave: 0.55, in: 0.7, over: 0.95 };
/** Smooth step: share of the blurred ray left of t. */
const step = (t: number): number => 0.5 + 0.5 * Math.tanh((1.2 * t) / POND.blur);
/** Blurred rectangle. Neighbor strips add seamlessly, so pond step corners round both inward and outward. */
function blob(g: Ground, x: number, z: number): number {
  const c = Math.cos(g.face), s = Math.sin(g.face), dx = x - g.x, dz = z - g.z, u = dx * c + dz * s, v = dz * c - dx * s;
  return (step(u + g.hw) - step(u - g.hw)) * (step(v + g.hd) - step(v - g.hd));
}
/** Distance to the rectangle edge as in sim, m: above zero inside. */
function plain(g: Ground, x: number, z: number): number {
  const c = Math.cos(g.face), s = Math.sin(g.face), dx = x - g.x, dz = z - g.z, a = Math.abs(dx * c + dz * s) - g.hw, b = Math.abs(dz * c - dx * s) - g.hd;
  return -Math.hypot(Math.max(a, 0), Math.max(b, 0)) - Math.min(Math.max(a, b), 0);
}
/** soft: round pond shore, as in the forest. */
export function makeShores(map: Pick<GameMap, 'grounds'>, soft = false): Shores {
  // Later in the list lies on top: land over water is an island or embankment.
  const all = map.grounds, wet = all.filter(isWet);
  const top = all.map((g) => (g.kind === 'floor' ? DRY : levelY(own(g))));
  const bottom = all.map((g) => (g.kind === 'floor' ? levelY(own(g)) + 0.02 : levelY(own(g)) - (BED[g.kind] ?? 0)));
  const hit = { bed: 0, base: DRY, ice: 0, shore: -9 };
  /** Water share of a soft pond in the same measure as share: half on the drawn shore. */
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
    // water shares around the point: any, with surface, deep; and distance to shore counting rectangles one by one
    let any = 0, face = 0, low = 0, cold = 0, inner = -9, thin = 0, deep = 0, ice = 0;
    hit.bed = 0; hit.base = DRY; hit.ice = 0; hit.shore = -9;
    // the whole pond at once, then islands and bridges on top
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
      // floor that floods later is raised: else it'd get wet earlier than in sim. Pond beds are lower, along the shared shore
      if (top[i] === DRY) { const h = bottom[i] * smooth(-0.25, BANK, inside); hit.bed = h < 0 || hit.bed < 0 ? Math.min(hit.bed, h) : Math.max(hit.bed, h); }
      inner = Math.max(inner, inside);
      const k = soft && top[i] > DRY ? 0 : share(g, inside);
      any += (1 - any) * k;
      if (top[i] > DRY) { face += (1 - face) * k; thin = Math.min(thin, levelY(own(g)) - 0.17); } else face *= 1 - k;
      if (g.kind === 'deep') { low += (1 - low) * k; deep = Math.min(deep, bottom[i]); } else low *= 1 - k;
      if (g.kind === 'ice') { cold += (1 - cold) * k; ice = Math.min(ice, bottom[i]); } else cold *= 1 - k;
      // road on a pond bed: own water only from level, else the pond would cover it even after draining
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
