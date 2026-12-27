// Motion fitting: node tools/bake/fit-path.ts <motion> [seconds] [model, if not <family>]. Nudges arms in keys until the path itself,
// without in-flight corrections, is clean: arms within limits and jerk-free, items clear of body, ground and each other. Prints new numbers for moves.ts.
import { pathToFileURL } from 'node:url';
import { CAPSULES, Hero, RIG, type HeroInput } from '../../src/view/hero/body.ts';
import { BIT, LAMP_BODY } from '../../src/view/hero/arms.ts';
import { dent, dentBall, dentOf, guard, type Guard } from '../../src/view/hero/avoid.ts';
import { C, track, type Key } from '../../src/view/hero/track.ts';
import { HOLDS, take } from '../../src/view/hero/holds.ts';
import { moveOf, sourceOf } from '../../src/view/hero/moves.ts';
import { segment } from './check-grip.ts';
import { loadMoves } from './moves.ts';
import { readBaked, targetOf } from './store.ts';
import { heroTiming } from './timing.ts';
import { HERO } from '../../src/data/rules.ts';
import { melee } from '../../src/data/weapons.ts';

type P3 = [number, number, number];
type Grip = { at: P3; dir: P3; face?: P3 };
const unit = (v: readonly number[]): P3 => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
/** Finished model points; a clear error if missing. */
export function pointsOf(name: string): Guard {
  const m = readBaked(targetOf(`models/${name}.model.ts`));
  if (!m) throw new Error(`no ready model “${name}”. Build it: node tools/bake/run.ts ${name}. If the model is named differently, give the name as the third argument: node tools/bake/fit-path.ts <motion> 40 melee/sword-frost`);
  return guard(m);
}
const D = dent(), GAP = 0.02;
/** Paired item in the left hand: where it is deepest in body, ground or first item. */
function second(h: Hero, g: Guard): [string, number] {
  const P = g.points, [rx, , rz, sin, cos] = h.root, place = (o: { at: ArrayLike<number>; turn: ArrayLike<number> }, i: number): P3 => { const [x, y, z, w] = [0, 1, 2, 3].map((k) => o.turn[k]), X = P[i], Y = P[i + 1], Z = P[i + 2], a = 2 * (y * Z - z * Y), b = 2 * (z * X - x * Z), c = 2 * (x * Y - y * X), wx = o.at[0] + X + w * a + y * c - z * b - rx, wz = o.at[2] + Z + w * c + x * b - y * a - rz; return [wx * cos - wz * sin, o.at[1] + Y + w * b + z * a - x * c, wx * sin + wz * cos]; };
  let deep = 0, what = '';
  const see = (n: string, d: number): void => { if (d > deep) { deep = d; what = n; } };
  // blades don't pass through each other: right item's axis as a capsule
  const top = g.points.reduce((m, v, i) => (i % 3 === 1 ? Math.max(m, v) : m), 0), axis = (y: number): P3 => { const q = h.weapon.turn, w = h.weapon.at, d = [2 * (q[0] * q[1] - q[3] * q[2]), 1 - 2 * (q[0] ** 2 + q[2] ** 2), 2 * (q[1] * q[2] + q[3] * q[0])], x = w[0] + d[0] * y - rx, z = w[2] + d[2] * y - rz; return [x * cos - z * sin, w[1] + d[1] * y, x * sin + z * cos]; }, A = axis(-0.12), B = axis(top);
  const la = h.lantern.at, ld = h.lantern.turn, down = [-2 * (ld[0] * ld[1] - ld[3] * ld[2]), 2 * (ld[0] ** 2 + ld[2] ** 2) - 1, -2 * (ld[1] * ld[2] + ld[3] * ld[0])], hang = (y: number): P3 => { const x = la[0] + down[0] * y - rx, z = la[2] + down[2] * y - rz; return [x * cos - z * sin, la[1] + down[1] * y, x * sin + z * cos]; }, LA = hang(LAMP_BODY[0]), LB = hang(LAMP_BODY[1]);
  for (let i = 0; i < P.length; i += 3) {
    const p = place(h.offhand, i), far = P[i] ** 2 + P[i + 1] ** 2 + P[i + 2] ** 2 > 0.17 ** 2;
    see('in the ground', GAP - p[1]); see('in the lantern', LAMP_BODY[2] + GAP - segment(...p, LA, LB)); see('in another item', 0.05 - segment(...p, A, B));
    CAPSULES.forEach((c, k) => { if (far || !/^fore\.L/.test(RIG.bones[c.a].name)) see(`in ${RIG.bones[c.a].name}`, c.r + GAP - segment(...p, h.body.at[k], h.body.to[k])); });
  }
  return [what, deep];
}
/** How the hero walks while the motion is checked: [vx, vz, weight]. */
const WALKS: readonly [number, number, number][] = [[0, 0, 1], [0, 1, 0.6], [1, 0, 0.5], [-1, -1, 0.4]];
/** Cost of the whole motion base+keys; what gets violation descriptions. */
export function pathCost(id: string, base: Key, keys: readonly Key[], weapon: Guard, lantern: Guard, what?: Map<string, number>): number {
  const family = id.split('.')[0], move = moveOf(id) as { track: unknown }, was = move.track, dt = 1 / 60, { touch, total } = heroTiming(id), own = HOLDS[family], built = track(RIG, base, keys, own?.second);
  let cost = 0;
  const add = (n: string, c: number): void => { cost += c; if (what && c > 0.05) what.set(n, Math.max(what.get(n) ?? 0, c)); };
  built.cost.forEach(([r, l], i) => { if (keys[i].right) add(`key ${keys[i].at}: right is out of limits`, Math.max(0, r - 1)); if (keys[i].left || keys[i].second) add(`key ${keys[i].at}: left is out of limits`, Math.max(0, l - 1)); });
  move.track = built;
  try {
    for (const [wx, wz, weight] of WALKS) {
      const h = new Hero(), i: HeroInput = { x: 0, z: 0, face: 0, vx: 0, vz: 0, act: null }, speed = id.endsWith('dodge') ? HERO.dodge.distance / HERO.dodge.time : id === 'flash' ? HERO.run : HERO.run * HERO.attackWalk, prev: number[][] = [];
      if (own) take(h, family);
      for (let k = 0; k < 14; k++) h.update(i, dt);
      i.vx = wx * speed; i.vz = wz * speed;
      for (let t = dt; t <= total + 0.1; t += dt) {
        i.act = t <= total ? { id, t, touch, total } : null; i.x += i.vx * dt; i.z += i.vz * dt;
        h.update(i, dt);
        const a = h.arms, s = h.state, both = a.both(), when = `${t.toFixed(2)} (${wx}, ${wz})`, hit = (n: string, yes: boolean): void => { if (yes) add(`${when} ${n} ${D.on < 0 ? 'in the ground' : `in capsule ${D.on}`} ${(D.deep[0] * 1000).toFixed(0)} mm`, weight * (0.15 + D.deep[0] * 25)); };
        if (own?.right !== 'string') hit('weapon', dentOf(D, weapon, a.right.palm, a.turn, a.room, BIT.hard | BIT.left | BIT.lamp, BIT.right, GAP, both > 0.5 ? h.second : -10, BIT.left));
        if (own?.offhand) { const [what, deep] = second(h, weapon); if (deep > 0) add(`${when} item in the left hand ${what} ${(deep * 1000).toFixed(0)} mm`, weight * (0.15 + deep * 25)); }
        if (!h.hung) hit('lantern', dentOf(D, lantern, a.lampAt, a.lampTurn, a.room, BIT.hard | BIT.right, BIT.left, GAP));
        else if (a.lamp.n[0] === 0) { const yes = dentOf(D, lantern, a.lampAt, a.lampTurn, a.room, BIT.right | BIT.left, 0, GAP); hit('arm in the hanging lantern:', yes && D.on >= 0); } // ground has nothing to do with it: the arm can't fix it
        for (const [n, r] of [['right', a.right], ['left', a.left]] as const) { hit(`${n} hand`, dentBall(D, r.palm, 0.12, a.room, BIT.trunk)); hit(`${n} wrist`, dentBall(D, r.wrist, 0.09, a.room, BIT.head)); hit(`${n} elbow`, dentBall(D, r.elbow, 0.09, a.room, BIT.head)); }
        // jerk: hands and elbows in chest axes move without kinks
        prev.push([...a.right.palm, ...a.right.elbow, ...a.left.palm, ...a.left.elbow]); if (prev.length > 3) prev.shift();
        if (prev.length === 3) for (let o = 0; o < 12; o += 3) { const j = Math.hypot(...[0, 1, 2].map((c) => prev[2][o + c] - 2 * prev[1][o + c] + prev[0][o + c])); if (j > 0.05) add(`${when} jerk ${['right hand', 'right elbow', 'left hand', 'left elbow'][o / 3]} ${(j * 1000).toFixed(0)} mm`, weight * (j - 0.05) * 14); }
      }
    }
  } finally { move.track = was; }
  return cost;
}

/** Coordinate descent over hand places. Keys without own arms aren't touched. */
export function fitPath(id: string, base: Key, source: readonly Key[], weapon: Guard, lantern: Guard, seconds: number): { keys: Key[]; from: number; to: number; left: Map<string, number> } {
  const keys = structuredClone(source) as (Key & { right?: Grip; left?: Grip })[], end = Date.now() + seconds * 1000;
  // ends taken from the stance don't move
  const free = (i: number, side: 'right' | 'left'): boolean => source[i][side] !== undefined && source[i][side] !== base[side];
  keys.forEach((k, i) => { for (const side of ['right', 'left'] as const) if (free(i, side)) { const g = k[side]!; g.dir = unit(g.dir); if (g.face) g.face = unit(g.face); } });
  const orig = structuredClone(keys), dist = (a: readonly number[], b: readonly number[]): number => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
  const price = (): number => {
    let c = pathCost(id, base, keys, weapon, lantern);
    keys.forEach((k, i) => { const o = orig[i], w = k.at === 0 ? 8 : 1; if (free(i, 'right')) c += w * (dist(k.right!.at, o.right!.at) * 12 + dist(unit(k.right!.dir), o.right!.dir) * 2.5 + (o.right!.face ? dist(unit(k.right!.face!), o.right!.face) * 0.5 : 0)); if (free(i, 'left')) c += dist(k.left!.at, o.left!.at) * 5 + dist(unit(k.left!.dir), o.left!.dir) * 0.6; });
    return c;
  };
  const vars: [number[], number][] = [];
  keys.forEach((k, i) => { if (free(i, 'right')) for (const v of [k.right!.at, k.right!.dir, ...(k.right!.face ? [k.right!.face] : [])]) for (let c = 0; c < 3; c++) vars.push([v, c]); if (free(i, 'left')) for (const [v, c] of [[k.left!.at, 0], [k.left!.at, 1], [k.left!.at, 2], [k.left!.dir, 0], [k.left!.dir, 2]] as [number[], number][]) vars.push([v, c]); });
  const from = price(); let best = from;
  const size = vars.map(() => 0.1);
  for (let round = 0; round < 60 && Date.now() < end; round++) {
    let moved = false;
    for (let j = 0; j < vars.length && Date.now() < end; j++) {
      const [v, c] = vars[j], was = v[c];
      if (size[j] < 0.006) continue;
      let ok = false;
      for (const e of [size[j], -size[j]]) { v[c] = was + e; const p = price(); if (p < best - 1e-3) { best = p; ok = true; break; } v[c] = was; }
      size[j] *= ok ? 1.4 : 0.5; moved ||= ok || size[j] >= 0.006;
    }
    if (!moved) break;
  }
  const left = new Map<string, number>(); pathCost(id, base, keys, weapon, lantern, left);
  return { keys, from, to: best, left };
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await loadMoves();
  const id = process.argv[2] ?? '', k = sourceOf(id), family = id.includes('.') ? id.split('.')[0] : 'hammer';
  if (!k) throw new Error(`no motion “${id}”: add it to KEYS (moves.ts) or via addMoves in any file of src/view/hero`);
  const r = fitPath(id, k.base, k.keys, pointsOf(process.argv[4] ?? `${family in melee ? 'melee' : 'ranged'}/${family}`), pointsOf('hero/lantern'), Number(process.argv[3] ?? 40)), n = (v: readonly number[], d = 2): string => `[${v.map((x) => +x.toFixed(d)).join(', ')}]`;
  console.log(`# price ${r.from.toFixed(1)} → ${r.to.toFixed(1)}`);
  for (const [w, c] of [...r.left].sort((a, b) => b[1] - a[1]).slice(0, 14)) console.log(`# ${w} (${c.toFixed(1)})`);
  for (const [i, q] of r.keys.entries()) { const own = k.keys[i], right = own.right && own.right !== k.base.right, left = own.left && own.left !== k.base.left; console.log(`${q.at}: ${right ? `right: { at: ${n(q.right!.at)}, dir: ${n(unit(q.right!.dir))}${q.right!.face ? `, face: ${n(unit(q.right!.face))}` : ''} }` : ''}${left ? `${right ? ', ' : ''}left: { at: ${n(q.left!.at)}, dir: ${n(unit(q.left!.dir))} }` : ''}`); }
}
