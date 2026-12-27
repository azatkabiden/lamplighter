import { cos, hypot, sin } from '../../core/math.ts';
import type { Grid } from './grid.ts';
import { HERE } from './paths.ts';
import type { Agent } from './paths.ts';

/** An actor sees a collision this many seconds ahead. */
const AHEAD = 0.9;
/** Personal space beyond radii, m. */
const ELBOW = 0.08;
/** What we try: turn from desired direction, speed share, cost. Cheap first: the rest get cut off more often. */
const TRIES = [[0, 1], [0.45, 1], [-0.45, 1], [0, 0.5], [0.45, 0.5], [-0.45, 0.5], [0, 0], [0.9, 1], [-0.9, 1], [1.4, 1], [-1.4, 1], [2, 1], [-2, 1]].map(([a, k]) => {
  const c = cos(a), n = sin(a);
  // Standing is slightly worse than walking slowly. Equals are passed on the right, so two don't sway the same way.
  return { c, n, k, extra: Math.sqrt((c * k - 1) * (c * k - 1) + n * k * n * k) + (k ? 0 : 0.7) + (a < 0 ? 0.04 : 0) };
});

/** Tick bodies: numbers in columns, so pair loops don't walk objects. Lives one tick. */
export function makeCrowd() {
  let size = 0;
  const col = (): Float64Array => new Float64Array(size);
  const c = {
    n: 0,
    x: col(), z: col(), r: col(), vx: col(), vz: col(),
    /** Inverse mass: 0 can't be moved. */
    w: col(),
    /** 0: collides with nobody, 1: on the ground, 2: in the air. */
    layer: col(),
    /** Wants to walk, else stands and doesn't yield to others. */
    going: col(), dx: col(), dz: col(), gx: col(), gz: col(),
    /** Arrived or waits behind the arrived. */
    settled: col(), soft: col(),
  };
  const names = ['x', 'z', 'r', 'vx', 'vz', 'w', 'layer', 'going', 'dx', 'dz', 'gx', 'gz', 'settled', 'soft'] as const;
  return Object.assign(c, {
    reset(n: number): void {
      c.n = n;
      if (n <= size) return;
      size = n + 32;
      for (const k of names) c[k] = col();
    },
  });
}
export type Crowd = ReturnType<typeof makeCrowd>;

/** Arrived at its spot and stopped so far from the target that more fit ahead: it won't move, no point waiting behind it. */
export const aloof = (c: Crowd, i: number, j: number, left: number): boolean => c.settled[j] === HERE && left > c.r[j] + 2 * c.r[i] + 0.6;

/** ahead: how far each must go, near: closer than how many meters to the target an idle one takes a spot. Ahead stands one closer to the same target and going nowhere: the spot is taken, time to wait. */
export function mustQueue(c: Crowd, i: number, dx: number, dz: number, ahead: (j: number) => number, slack: number, near: (j: number) => number): boolean {
  const goalLeft = ahead(i) + slack;
  for (let j = 0; j < c.n; j++) {
    if (j === i || c.layer[j] !== c.layer[i]) continue;
    const px = c.x[j] - c.x[i], pz = c.z[j] - c.z[i], reach = c.r[i] + c.r[j] + 0.35, dd = px * px + pz * pz;
    if (dd > reach * reach || px * dx + pz * dz < 0.25 * Math.sqrt(dd)) continue;
    if (c.going[j] && !c.settled[j]) continue;
    if (c.going[j]) {
      const gx = c.gx[j] - c.gx[i], gz = c.gz[j] - c.gz[i];
      if (gx * gx + gz * gz >= 2.25) continue;
      const left = ahead(j);
      if (left < goalLeft && !aloof(c, i, j, left)) return true;
    } else {
      // One standing without a target (attacking, waiting) takes a spot by itself only if at the target.
      const tx = c.gx[i] - c.x[j], tz = c.gz[i] - c.z[j], d = Math.sqrt(tx * tx + tz * tz);
      if (d < goalLeft && d < near(j)) return true;
    }
  }
  return false;
}

/** Turning cost. */
const BACK = 1.5;
/** Neighbors of the one thinking now: offset from it, radius, speed. */
const MAX = 16;
const nx = new Float64Array(MAX), nz = new Float64Array(MAX), nc = new Float64Array(MAX), nvx = new Float64Array(MAX), nvz = new Float64Array(MAX), share = new Float64Array(MAX);
/**
 * Pick velocity: closest to desired, no collisions, no thrashing. Tries a dozen directions.
 * Head-on walkers split the turn, a stander is passed by the walker. patience: the longer stuck, the less it yields.
 */
export function steer(c: Crowd, g: Grid, i: number, ag: Agent, dx: number, dz: number, v: number, left: number, patience: number, fly: boolean): void {
  const x = c.x[i], z = c.z[i], r = c.r[i], vx = c.vx[i], vz = c.vz[i], near = v * AHEAD * 1.3 + r, layer = c.layer[i], goal = left < 1e8;
  let n = 0;
  for (let j = 0; j < c.n && n < MAX; j++) {
    const px = c.x[j] - x, pz = c.z[j] - z, R = c.r[j], reach = near + R;
    if (px > reach || px < -reach || pz > reach || pz < -reach || j === i || c.layer[j] !== layer) continue;
    const dd = px * px + pz * pz, sum = r + R + ELBOW;
    // One behind and not touching doesn't interfere.
    if (dd > reach * reach || (px * dx + pz * dz < -0.3 * R && dd > sum * sum)) continue;
    // Target inside another body: go to that body.
    const tx = c.gx[i] - c.x[j], tz = c.gz[i] - c.z[j];
    if ((goal && tx * tx + tz * tz < R * R) || (c.soft[i] && c.soft[j])) continue;
    const both = c.going[j] === 1 && c.settled[j] === 0;
    nx[n] = px; nz[n] = pz; nc[n] = dd - sum * sum;
    nvx[n] = both ? vx + c.vx[j] : c.vx[j]; nvz[n] = both ? vz + c.vz[j] : c.vz[j];
    share[n++] = both ? 2 : 1;
  }
  const walls = g.clear[g.cellAt(x, z)] <= r + v * 0.4 + 0.4, shore = !fly && g.risky(x, z);
  const wx = dx * v, wz = dz * v;
  // Nobody and nothing ahead: the usual case in open field.
  if (!n && !walls && !shore) { ag.tx = wx; ag.tz = wz; return; }
  const limit = Math.min(AHEAD, left / v + 0.1), urge = 2.6 * patience;
  let best = 1e9, bx = 0, bz = 0;
  for (let t = 0; t < TRIES.length; t++) {
    const { c: tc, n: tn, k, extra } = TRIES[t], cx = (wx * tc - wz * tn) * k, cz = (wx * tn + wz * tc) * k;
    const ox = cx - ag.tx, oz = cz - ag.tz;
    // Each try's deviation from desired is constant, so precomputed.
    let cost = extra + (0.3 * Math.sqrt(ox * ox + oz * oz)) / v;
    // Turning around on the move is costly: stand first. Otherwise it dashes back and forth in a crush.
    if (cx * ag.tx + cz * ag.tz < 0) cost += BACK;
    if (cost >= best) continue;
    if (k > 0 && (walls || shore)) {
      // Can't look farther than half a meter: the glance would jump a thin wall.
      const look = Math.min(0.3, 0.5 / (v * k)), qx = x + cx * look, qz = z + cz * look, room = walls ? g.room(qx, qz) - r : 1;
      if (room < 0) cost += Math.min(1.5, -room * 5);
      if (shore) { const cell = g.cellAt(qx, qz); if (g.deadly[g.top[cell]] === 1 && !g.deck[cell]) cost += 2; }
    }
    let worst = cost;
    for (let q = 0; q < n && worst < best; q++) {
      const rx = share[q] * cx - nvx[q], rz = share[q] * cz - nvz[q], b = nx[q] * rx + nz[q] * rz;
      if (b <= 0) continue;
      let at = 0;
      if (nc[q] > 0) {
        const a = rx * rx + rz * rz, disc = b * b - a * nc[q];
        if (disc <= 0) continue;
        at = (b - Math.sqrt(disc)) / a;
      }
      if (at < limit) worst = Math.max(worst, cost + urge * (1 - at / AHEAD));
    }
    if (worst < best) { best = worst; bx = cx; bz = cz; }
  }
  ag.tx = bx;
  ag.tz = bz;
}

/** How much overlap is fixed per pass: fast but without a jerk. */
const FIX = 0.06;
/** Tick's pairs in a row: i, j. */
const pairs: number[] = [];
/**
 * Separate overlapping in two steps: part finds pairs, push moves. New positions go into x, z at once so corrections from several neighbors don't add up to overshoot.
 * Velocity into a neighbor is damped, none of another's is added.
 */
export function part(c: Crowd): void {
  const { n, x, z, r } = c;
  let m = 0;
  // Close pairs are found once: distant ones can't meet within a tick.
  for (let i = 0; i < n; i++) {
    const layer = c.layer[i];
    if (!layer) continue;
    for (let j = i + 1; j < n; j++) {
      const dx = x[j] - x[i], dz = z[j] - z[i], R = r[i] + r[j] + 4 * FIX;
      if (dx * dx + dz * dz < R * R && c.layer[j] === layer) { pairs[m++] = i; pairs[m++] = j; }
    }
  }
  pairs.length = m;
}
/** Who's still squeezing through a neighbor: too early to solidify, or they'd be pushed out with a jerk. */
export function inside(c: Crowd, keep: (i: number) => void): void {
  for (let q = 0; q < pairs.length; q += 2) {
    const i = pairs[q], j = pairs[q + 1];
    if (c.soft[i] && c.soft[j] && hypot(c.x[j] - c.x[i], c.z[j] - c.z[i]) < c.r[i] + c.r[j]) { keep(i); keep(j); }
  }
}
/** One pass over found pairs. false: all in place. */
export function push(c: Crowd): boolean {
  const { x, z, r } = c;
  let any = false;
  for (let q = 0; q < pairs.length; q += 2) {
    const i = pairs[q], j = pairs[q + 1], dx = x[j] - x[i], dz = z[j] - z[i], R = r[i] + r[j], dd = dx * dx + dz * dz, sum = c.w[i] + c.w[j];
    if (dd >= R * R || !sum) continue;
    const d = Math.sqrt(dd), over = R * (c.soft[i] && c.soft[j] ? 0.45 : 1) - d;
    if (over <= 1e-4) continue;
    const ux = d > 1e-6 ? dx / d : 1, uz = d > 1e-6 ? dz / d : 0, k = Math.min(over, 2 * FIX) / sum;
    x[i] -= ux * k * c.w[i]; z[i] -= uz * k * c.w[i];
    x[j] += ux * k * c.w[j]; z[j] += uz * k * c.w[j];
    const vi = c.vx[i] * ux + c.vz[i] * uz, vj = c.vx[j] * ux + c.vz[j] * uz, ci = vi - Math.max(0, vj), cj = vj - Math.min(0, vi);
    if (ci > 0) { c.vx[i] -= ux * ci; c.vz[i] -= uz * ci; }
    if (cj < 0) { c.vx[j] -= ux * cj; c.vz[j] -= uz * cj; }
    any = true;
  }
  return any;
}
