// Подгонка движения целиком: node tools/bake/fit-path.ts <движение> [секунд] [модель, если не <семейство>]. Чуть сдвигает руки в ключах, пока весь путь, а не только ключи,
// не станет чистым: руки в пределах, вещи мимо тела, земли и друг друга. Печатает новые числа для moves.ts.
import { CAPSULES, Hero, RIG, type HeroInput } from '../../src/view/hero/body.ts';
import { guard } from '../../src/view/hero/avoid.ts';
import { inside, type Arm } from '../../src/view/hero/arm.ts';
import { C, track, type Key } from '../../src/view/hero/track.ts';
import { HOLDS, take } from '../../src/view/hero/holds.ts';
import { moveOf, sourceOf } from '../../src/view/hero/moves.ts';
import { readBaked, targetOf } from './store.ts';
import { heroTiming } from './timing.ts';
import { melee } from '../../src/data/weapons.ts';

type P3 = [number, number, number];
type Grip = { at: P3; dir: P3; face?: P3 };
const NAMES = CAPSULES.map((c) => RIG.bones[c.a].name), unit = (v: readonly number[]): P3 => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const get = (n: string): Float32Array => guard(readBaked(targetOf(`models/${n}.model.ts`))!);

/** Цена всего движения base+keys; what получает описание нарушений. */
export function pathCost(id: string, base: Key, keys: readonly Key[], weapon: Float32Array, lantern: Float32Array, what?: Map<string, number>, vz = 0, vx = 0): number {
  const move = moveOf(id) as { track: unknown }, was = move.track, h = new Hero(), dt = 1 / 60, { touch, total } = heroTiming(id), i: HeroInput = { x: 0, z: 0, face: 0, vx: 0, vz: 0, act: null };
  move.track = track(RIG, base, keys);
  if (HOLDS[id.split('.')[0]]) take(h, id.split('.')[0]);
  h.weaponGuard = weapon; h.lanternGuard = lantern;
  for (let k = 0; k < 26; k++) h.update(i, dt);
  let cost = 0;
  i.vz = vz; i.vx = vx;
  const elbow = [0, 0, 0], add = (n: string, c: number): void => { cost += c; if (what && c > 0.05) what.set(n, Math.max(what.get(n) ?? 0, c)); };
  for (let t = dt; t <= total + 0.2; t += dt) {
    i.act = t <= total ? { id, t, touch, total } : null;
    i.z += i.vz * dt; i.x += i.vx * dt;
    h.update(i, dt);
    const s = h.state, hit = s[C.hit] > 0.02, hook = s[C.hook], second = s[C.second], when = t.toFixed(2);
    const hand = (a: Arm, n: string): void => { add(`${when} ${n} рука`, (inside(a.angles, hit, 6) ? 0 : 1 + a.cost * 0.02) + 400 * Math.max(0, a.stretch - 0.97) ** 2 + (a.stretch > 1 ? 2 : 0)); };
    hand(h.right, 'правая'); if (second > 0.98 || hook < 0.02) hand(h.left, 'левая');
    const jump = Math.hypot(h.right.elbow[0] - elbow[0], h.right.elbow[1] - elbow[1], h.right.elbow[2] - elbow[2]); if (t > dt * 1.5) add(`${when} рывок локтя`, 60 * Math.max(0, jump - 0.09) ** 2); for (let c = 0; c < 3; c++) elbow[c] = h.right.elbow[c];
    // запас 2 см: в игре герой идёт и дышит, а здесь проверяется только два случая
    const [rx, , rz] = h.root, thing = (n: string, p: Float32Array, at: readonly number[], q: readonly number[], skip: string, other: number[][] | null): void => {
      const [x, y, z, w] = q; let deep = 0, where = '';
      for (let k = 0; k < p.length; k += 3) {
        const X = p[k], Y = p[k + 1], Z = p[k + 2], a = 2 * (y * Z - z * Y), b = 2 * (z * X - x * Z), c = 2 * (x * Y - y * X), P = [at[0] - rx + X + w * a + y * c - z * b, at[1] + Y + w * b + z * a - x * c, at[2] - rz + Z + w * c + x * b - y * a];
        const near = (u: readonly number[], v: readonly number[], r: number, name: string): void => { const dx = v[0] - u[0], dy = v[1] - u[1], dz = v[2] - u[2], e = Math.max(0, Math.min(1, ((P[0] - u[0]) * dx + (P[1] - u[1]) * dy + (P[2] - u[2]) * dz) / (dx * dx + dy * dy + dz * dz || 1))), d = r - Math.hypot(P[0] - u[0] - dx * e, P[1] - u[1] - dy * e, P[2] - u[2] - dz * e); if (d > deep) { deep = d; where = name; } };
        for (let m = 0; m < CAPSULES.length; m++) if (NAMES[m] !== skip && !(second > 0.5 && NAMES[m] === 'fore.L')) near(h.body.at[m], h.body.to[m], CAPSULES[m].r + 0.02, NAMES[m]);
        if (other) near(other[0], other[1], 0.185, 'фонарь');
        if (0.015 - P[1] > deep) { deep = 0.015 - P[1]; where = 'земля'; }
      }
      if (deep > 0.004) add(`${when} ${n} в ${where} ${(deep * 1000).toFixed(0)}`, 0.5 + deep * 30);
    };
    const L = h.lantern.at, q = h.lantern.turn, d = [2 * (q[0] * q[1] - q[3] * q[2]), 1 - 2 * (q[0] ** 2 + q[2] ** 2), 2 * (q[1] * q[2] + q[3] * q[0])];
    const tip = (e: number): number[] => [L[0] - d[0] * e - rx, L[1] - d[1] * e, L[2] - d[2] * e - rz];
    thing('оружие', weapon, h.weapon.at, h.weapon.turn, 'fore.R', [tip(0.36), tip(0.7)]);
    if (hook < 0.02 || hook > 0.98) thing('фонарь', lantern, L, q, 'fore.L', null);
  }
  move.track = was;
  return cost;
}

/** Покоординатный спуск по местам рук. Ключи без своих рук не трогаются. */
export function fitPath(id: string, base: Key, source: readonly Key[], weapon: Float32Array, lantern: Float32Array, seconds: number): { keys: Key[]; from: number; to: number; left: Map<string, number> } {
  const keys = structuredClone(source) as (Key & { right?: Grip; left?: Grip })[], end = Date.now() + seconds * 1000, orig = structuredClone(keys);
  for (const list of [keys, orig]) list.forEach((k, i) => { if (i === list.length - 1 && k.at === 1) return; for (const g of [k.right, k.left]) if (g) { g.dir = unit(g.dir); if (g.face) g.face = unit(g.face); } });
  const dist = (a: readonly number[], b: readonly number[]): number => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
  const price = (): number => {
    let c = pathCost(id, base, keys, weapon, lantern) + 0.8 * pathCost(id, base, keys, weapon, lantern, undefined, 2.1) + 0.6 * pathCost(id, base, keys, weapon, lantern, undefined, 0, 2.1);
    keys.forEach((k, i) => { const o = orig[i], w = k.at === 0 ? 12 : 1; if (k.right) c += w * (dist(k.right.at, o.right!.at) * 12 + dist(unit(k.right.dir), o.right!.dir) * 2.5 + dist(unit(k.right.face!), o.right!.face!) * 0.7); if (k.left) c += dist(k.left.at, o.left!.at) * 12 + dist(unit(k.left.dir), unit(o.left!.dir)); });
    return c;
  };
  const vars: [number[], number][] = [];
  keys.forEach((k, i) => { if (source[i].right === base.right && source[i].left === base.left) return; if (k.right) for (const v of [k.right.at, k.right.dir, k.right.face!]) for (let c = 0; c < 3; c++) vars.push([v, c]); if (k.left) for (const [v, c] of [[k.left.at, 0], [k.left.at, 1], [k.left.at, 2], [k.left.dir, 0], [k.left.dir, 2]] as [number[], number][]) vars.push([v, c]); });
  const from = price(); let best = from;
  const size = vars.map(() => 0.1);
  for (let round = 0; round < 40 && Date.now() < end; round++) {
    let moved = false;
    for (let j = 0; j < vars.length && Date.now() < end; j++) {
      const [v, c] = vars[j], was = v[c];
      if (size[j] < 0.008) continue;
      let ok = false;
      for (const e of [size[j], -size[j]]) { v[c] = was + e; const p = price(); if (p < best - 1e-3) { best = p; ok = true; break; } v[c] = was; }
      size[j] *= ok ? 1.4 : 0.5; moved ||= ok || size[j] >= 0.008;
    }
    if (!moved) break;
  }
  const left = new Map<string, number>(); for (const [z, x] of [[0, 0], [2.1, 0], [0, 2.1]]) pathCost(id, base, keys, weapon, lantern, left, z, x);
  return { keys, from, to: best, left };
}
if (process.argv[1]?.endsWith('fit-path.ts')) {
  const id = process.argv[2] ?? '', k = sourceOf(id), family = id.includes('.') ? id.split('.')[0] : 'hammer';
  if (!k) throw new Error(`нет движения «${id}»: его добавляют в KEYS (moves.ts) или через addMoves`);
  const r = fitPath(id, k.base, k.keys, get(process.argv[4] ?? `${family in melee ? 'melee' : 'ranged'}/${family}`), get('hero/lantern'), Number(process.argv[3] ?? 40)), n = (v: readonly number[], d = 2): string => `[${v.map((x) => +x.toFixed(d)).join(', ')}]`;
  console.log(`# цена ${r.from.toFixed(1)} → ${r.to.toFixed(1)}`);
  for (const [w, c] of [...r.left].slice(0, 25)) console.log(`# ${w} (${c.toFixed(1)})`);
  for (const q of r.keys) console.log(`${q.at}: ${q.right ? `right: { at: ${n(q.right.at)}, dir: ${n(unit(q.right.dir))}, face: ${n(unit(q.right.face!))} }` : ''}${q.left ? `${q.right ? ', ' : ''}left: { at: ${n(q.left.at)}, dir: ${n(unit(q.left.dir))} }` : ''}`);
}
