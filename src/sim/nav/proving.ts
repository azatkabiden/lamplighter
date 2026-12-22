import type { Apis, Module, Sim } from '../../core/api.ts';
import { emptyMods } from '../../core/make.ts';
import { cos, hypot, sin, TAU } from '../../core/math.ts';
import { int, makeRng, range } from '../../core/rng.ts';
import type { RngState } from '../../core/rng.ts';
import type { Actor, GameMap, Ground, Platform, Prop, TempWall, Wall, Weight } from '../../core/types.ts';
import { FOREVER } from '../../core/types.ts';
import { nav } from './index.ts';

/** Полигон для проверок nav: карта, стены, предметы и платформы без остальных модулей. */

export const wall = (x: number, z: number, x2: number, z2: number, r = 0.3, low = false): Wall => ({ x, z, x2, z2, r, low });
export const water = (x: number, z: number, hw: number, hd: number, o: Partial<Ground> = {}): Ground => ({ kind: 'deep', x, z, hw, hd, face: 0, level: 0, ...o });
export const mapOf = (w: number, d: number, walls: Wall[] = [], grounds: Ground[] = []): GameMap =>
  ({ version: 1, world: 'forest', bounds: { x0: -w / 2, z0: -d / 2, x1: w / 2, z1: d / 2 }, walls, grounds, spots: [], pieces: [] });

const part = <K extends keyof Apis>(name: K, api: (s: Sim) => Partial<Apis[K]>, rest: Partial<Module> = {}): Module => ({ name, api, ...rest }) as unknown as Module;

/** drive двигает врагов вместо ai: зовётся каждый шаг до nav. */
export function yard(map: GameMap, lead: (s: Sim) => void = () => {}): Module[] {
  return [
    part('level', (s) => ({
      build: () => structuredCopy(map),
      prop(def, x, z, o = {}) {
        const p: Prop = { id: s.newId(), def, x, z, face: 0, px: x, pz: z, vx: 0, vz: 0, r: 0.5, state: '', since: 0, until: FOREVER, hp: 0, uses: 0, light: 0, solid: true, spot: '', dead: false, data: {}, ...o };
        s.w.props.push(p);
        return p;
      },
      platform(o) {
        const p: Platform = { id: s.newId(), x: o.path[0].x, z: o.path[0].z, px: 0, pz: 0, hw: 2, hd: 2, face: 0, speed: 2, at: 1, moving: false, closed: false, dead: false, data: {}, ...o };
        s.w.platforms.push(p);
        return p;
      },
      wall(o) {
        const w: TempWall = { id: s.newId(), owner: 0, until: FOREVER, r: 0.4, low: false, dead: false, ...o };
        s.w.walls.push(w);
        return w;
      },
      dropWall(id) { for (const w of s.w.walls) if (w.id === id) w.dead = true; },
    }), {
      steps: {
        world(s, dt) {
          for (const p of s.w.props) { p.x += p.vx * dt; p.z += p.vz * dt; }
          for (const p of s.w.platforms) {
            const to = p.path[p.at];
            if (!p.moving || !to) continue;
            const dx = to.x - p.x, dz = to.z - p.z, d = hypot(dx, dz), m = Math.min(d, p.speed * dt);
            if (d > 1e-9) { p.x += (dx / d) * m; p.z += (dz / d) * m; }
            if (m === d) { p.at = (p.at + 1) % p.path.length; }
          }
          lead(s);
        },
      },
    }),
    part('combat', (s) => ({
      kill(a) { a.dead = true; s.emit('cue', { id: 'dead', actor: a.id, x: a.x, z: a.z, value: 0 }); },
      hit(a, blow) { a.hp = Math.max(a.hpFloor, a.hp - a.maxHp * blow.base); return 0; },
    })),
    part('hero', (s) => ({ actor: () => s.actor(s.w.hero.id)! }), {
      start(s) { s.w.hero.id = put(s, 0, 0, { def: 'hero', team: 'hero', speed: 5.2, r: 0.4 }).id; },
    }),
    nav as Module,
  ];
}
const structuredCopy = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

export function put(s: Sim, x: number, z: number, o: Partial<Actor> = {}): Actor {
  const a = s.addActor(o.def ?? 'foe', x, z);
  Object.assign(a, { speed: 3.5, r: 0.45, hp: 100, maxHp: 100, mods: emptyMods() }, o);
  if (o.def === undefined) a.def = 'foe';
  return a;
}

// ───────────── Случайные места

/** Камни, стенки и колонны вразброс, проход между любыми двумя от 3 м. */
export function arena(rng: RngState): GameMap {
  const w = range(rng, 24, 44), d = range(rng, 20, 34), walls: Wall[] = [];
  for (let i = 0; i < 200 && walls.length < 14; i++) {
    const x = range(rng, -w / 2 + 4, w / 2 - 4), z = range(rng, -d / 2 + 4, d / 2 - 4), a = range(rng, 0, TAU), len = int(rng, 0, 2) ? range(rng, 1, 8) : 0;
    const it = wall(x, z, x + cos(a) * len, z + sin(a) * len, range(rng, 0.2, len ? 0.8 : 1.6));
    const far = (k: number): boolean => {
      const px = it.x + (it.x2 - it.x) * k, pz = it.z + (it.z2 - it.z) * k;
      return Math.abs(px) < w / 2 - it.r - 3 && Math.abs(pz) < d / 2 - it.r - 3 && walls.every((o) => distance(o, px, pz) > o.r + it.r + 3);
    };
    let ok = true;
    for (let k = 0; k <= 16; k++) ok &&= far(k / 16);
    if (ok) walls.push(it);
  }
  return mapOf(w, d, walls);
}
/** Лабиринт: сетка комнатушек с проходами от 3 м, стены повёрнуты на случайный угол вместе с картой нельзя, поэтому углы дают косые простенки. */
export function maze(rng: RngState): GameMap {
  const nx = int(rng, 4, 7), nz = int(rng, 3, 5), step = range(rng, 3.8, 5.5), w = nx * step, d = nz * step, walls: Wall[] = [];
  const root = Array.from({ length: nx * nz }, (_, i) => i);
  const top = (i: number): number => { while (root[i] !== i) i = root[i]; return i; };
  const sides: [number, number][] = [];
  for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) { const i = z * nx + x; if (x + 1 < nx) sides.push([i, i + 1]); if (z + 1 < nz) sides.push([i, i + nx]); }
  for (let i = sides.length - 1; i > 0; i--) { const j = int(rng, 0, i); [sides[i], sides[j]] = [sides[j], sides[i]]; }
  for (const [a, b] of sides) {
    const ra = top(a), rb = top(b);
    // Часть лишних стен убрана: есть петли.
    if (ra !== rb || int(rng, 0, 3) === 0) { root[ra] = rb; continue; }
    const x = (b % nx) * step - w / 2, z = Math.floor(b / nx) * step - d / 2;
    walls.push(b === a + 1 ? wall(x, z, x, z + step, 0.3) : wall(x, z, x + step, z, 0.3));
  }
  return mapOf(w, d, walls);
}

/** Мир крупной вылазки: ряд кусков 36 × 28 с воротами по 4 м и мелочью внутри. */
export function level(rng: RngState, pieces = 12): GameMap {
  const cols = Math.min(4, pieces), rows = Math.floor((pieces - 1) / cols) + 1, W = 36, D = 28, w = cols * W, d = rows * D, walls: Wall[] = [], grounds: Ground[] = [];
  for (let z = 0; z < rows; z++) for (let x = 0; x < cols; x++) {
    const cx = x * W - w / 2 + W / 2, cz = z * D - d / 2 + D / 2;
    for (let i = 0; i < 45; i++) {
      const px = cx + range(rng, -W / 2 + 2, W / 2 - 2), pz = cz + range(rng, -D / 2 + 2, D / 2 - 2), a = range(rng, 0, TAU), len = i % 3 ? 0 : range(rng, 1, 5);
      const it = wall(px, pz, px + cos(a) * len, pz + sin(a) * len, range(rng, 0.2, 1));
      if (walls.every((o) => distance(o, it.x, it.z) > o.r + it.r + 2.4 && distance(o, it.x2, it.z2) > o.r + it.r + 2.4)) walls.push(it);
    }
    if (x + 1 < cols) { walls.push(wall(cx + W / 2, cz - D / 2, cx + W / 2, cz - 2.3), wall(cx + W / 2, cz + 2.3, cx + W / 2, cz + D / 2)); }
    if (z + 1 < rows) { walls.push(wall(cx - W / 2, cz + D / 2, cx - 2.3, cz + D / 2), wall(cx + 2.3, cz + D / 2, cx + W / 2, cz + D / 2)); }
    for (let i = 0; i < 6; i++) grounds.push(water(cx + range(rng, -14, 14), cz + range(rng, -10, 10), range(rng, 1, 3), range(rng, 1, 2), { kind: i % 2 ? 'shallow' : 'pit', face: range(rng, 0, TAU) }));
  }
  return mapOf(w, d, walls, grounds);
}

/** Независимая от nav формула: расстояние от точки до оси стены. */
export function distance(w: Wall, x: number, z: number): number {
  const dx = w.x2 - w.x, dz = w.z2 - w.z, len = dx * dx + dz * dz, t = len > 0 ? Math.max(0, Math.min(1, ((x - w.x) * dx + (z - w.z) * dz) / len)) : 0;
  return hypot(x - w.x - dx * t, z - w.z - dz * t);
}

const SIZES: [Weight, number, number][] = [['small', 0.35, 4.2], ['small', 0.35, 5], ['normal', 0.45, 3], ['normal', 0.45, 4.6], ['heavy', 0.75, 2.4], ['heavy', 0.94, 2.6]];
/** count существ разного размера на свободных местах. */
export function crowdIn(s: Sim, rng: RngState, count: number): Actor[] {
  const out: Actor[] = [], b = s.map.bounds;
  for (let i = 0; out.length < count && i < 20000; i++) {
    const [weight, r, speed] = SIZES[out.length % SIZES.length], x = range(rng, b.x0, b.x1), z = range(rng, b.z0, b.z1);
    if (s.nav.free(x, z, r) && s.w.actors.every((a) => hypot(a.x - x, a.z - z) > a.r + r + 0.05)) out.push(put(s, x, z, { weight, r, speed }));
  }
  return out;
}
