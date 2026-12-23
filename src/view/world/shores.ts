// Вода по карте: дно, берег и сетка поверхности. Чистый расчёт, без Three.
import { FOREVER, type GameMap, type Ground } from '../../core/types.ts';

/** Поверхность при env.water = 0 и подъём на единицу уровня, м. sim: до 1 мелко, дальше глубоко. */
export const SURFACE = -0.14, STEP = 0.3;
export const levelY = (level: number): number => SURFACE + level * STEP;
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
  /** Куда ставить ноги: дно, а на льду его поверхность. */
  stand: (x: number, z: number) => number;
  /** Глубина в этом месте при уровне env.water, на суше и на льду 0. */
  depth: (x: number, z: number, water: number) => number;
  /** Куда течёт: вдоль самого длинного русла, единичный. */
  flow: [number, number];
};

/** Плавный шум без таблиц: ломает прямые края прямоугольников. */
const wobble = (x: number, z: number): number => (Math.sin(x * 1.13 + Math.sin(z * 0.71) * 1.7) + Math.sin(z * 1.27 + Math.sin(x * 0.83) * 1.9)) * 0.17 + Math.sin(x * 2.9 + z * 2.3) * 0.06;

/** level: FOREVER значит «подъём воды это место не трогает»: пол сухой всегда, у воды обычная поверхность. */
const own = (g: Ground): number => (g.level >= FOREVER ? 0 : g.level);
const isWet = (g: Ground): boolean => BED[g.kind] !== undefined || (g.kind === 'floor' && g.level < FOREVER);
const smooth = (a: number, b: number, v: number): number => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Расстояние до края прямоугольника со скруглением: внутри меньше нуля. */
function edge(g: Ground, x: number, z: number): number {
  const c = Math.cos(g.face), s = Math.sin(g.face), dx = x - g.x, dz = z - g.z, r = Math.min(1.8, g.hw * 0.75, g.hd * 0.75);
  const a = Math.abs(dx * c + dz * s) - g.hw + r, b = Math.abs(dz * c - dx * s) - g.hd + r;
  return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - r;
}

export function makeShores(map: Pick<GameMap, 'grounds'>): Shores {
  // Кто позже в списке, лежит сверху: суша поверх воды это остров или насыпь.
  const all = map.grounds, wet = all.filter(isWet);
  const top = all.map((g) => (g.kind === 'floor' ? DRY : levelY(own(g))));
  const bottom = all.map((g) => (g.kind === 'floor' ? levelY(own(g)) + 0.02 : levelY(own(g)) - (BED[g.kind] ?? 0)));
  const hit = { bed: 0, base: DRY, ice: 0, shore: -9 };
  function probe(x: number, z: number): typeof hit {
    const w = wobble(x, z);
    // общий берег соседних вод скругляется: прямоугольники не должны читаться
    let joint = -9, thin = 0;
    hit.bed = 0; hit.base = DRY; hit.ice = 0; hit.shore = -9;
    for (let i = 0; i < all.length; i++) {
      const g = all[i];
      if (Math.abs(x - g.x) + Math.abs(z - g.z) > (g.hw + g.hd) * 1.42 + MARGIN) continue;
      const inside = -edge(g, x, z) + w;
      if (inside < -MARGIN) continue;
      if (!isWet(g)) {
        const t = smooth(-BANK * 0.6, BANK * 0.4, inside);
        hit.bed *= 1 - t;
        hit.shore = Math.min(hit.shore, -inside);
        joint = Math.min(joint, -inside);
        continue;
      }
      const h = bottom[i] * smooth(-0.25, BANK, inside);
      // пол, который затопит позже, приподнят: иначе он намок бы раньше, чем в sim
      hit.bed = h < 0 || hit.bed < 0 ? Math.min(hit.bed, h) : Math.max(hit.bed, h);
      hit.shore = Math.max(hit.shore, inside);
      if (top[i] > DRY) { const h = Math.max(0, 1.6 - Math.abs(joint - inside)) / 1.6; joint = Math.max(joint, inside) + h * h * 0.4; thin = Math.min(thin, levelY(own(g)) - 0.17); }
      hit.base = Math.max(hit.base, top[i]);
      if (g.kind === 'ice') hit.ice = Math.max(hit.ice, smooth(-0.5, 0.2, inside));
    }
    if (thin < 0) hit.bed = Math.min(hit.bed, thin * smooth(-0.25, BANK, joint));
    return hit;
  }

  let long: Ground | null = null;
  for (const g of wet) if (g.kind !== 'floor' && (!long || Math.max(g.hw, g.hd) > Math.max(long.hw, long.hd))) long = g;
  const turn = long ? long.face + (long.hd > long.hw ? Math.PI / 2 : 0) : 0;
  return {
    sheet: wet.length ? grid(wet, probe) : null,
    bed: (x, z) => probe(x, z).bed,
    stand(x, z) { const h = probe(x, z); return h.ice > 0.5 ? h.base : h.bed; },
    depth(x, z, water) { const h = probe(x, z); return h.ice > 0.5 ? 0 : Math.max(0, Math.max(h.base, levelY(water)) - h.bed) * (h.shore > -MARGIN ? 1 : 0); },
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
