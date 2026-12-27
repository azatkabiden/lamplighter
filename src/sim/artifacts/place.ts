import type { Sim } from '../../core/api.ts';
import { cos, hypot, sin } from '../../core/math.ts';
import type { Actor, Id, Platform, Vec } from '../../core/types.ts';

const STEP = 0.2;

/** Where the aim points: unit vector and distance. Aim on the hero itself: facing direction. */
export function toward(me: Actor, aim: Vec): { x: number; z: number; d: number } {
  const x = aim.x - me.x, z = aim.z - me.z, d = hypot(x, z);
  return d > 0.05 ? { x: x / d, z: z / d, d } : { x: cos(me.face), z: sin(me.face), d: 0 };
}

/** Where a throw lands: not past a wall, and with r > 0 also on free ground. A low wall doesn't block a throw. */
export function toss(s: Sim, me: Actor, aim: Vec, reach: number, r = 0, least = 0): Vec {
  const to = toward(me, aim), far = Math.max(least, Math.min(reach, to.d));
  const open = s.nav.ray(me.x, me.z, me.x + to.x * far, me.z + to.z * far, false);
  const at = (d: number): Vec => ({ x: me.x + to.x * d, z: me.z + to.z * d });
  const top = open < 1 ? Math.max(0, far * open - 0.2) : far;
  if (!r) return at(top);
  for (let d = top; d > 0; d -= STEP) { const p = at(d); if (s.nav.free(p.x, p.z, r)) return p; }
  return at(0);
}

/** Farthest point on the line to (x, z) a body reaches without touching walls or objects, and can stand. Water and chasms en route don't matter. */
export function ride(s: Sim, a: Actor, x: number, z: number): Vec | null {
  const dx = x - a.x, dz = z - a.z, len = hypot(dx, dz);
  if (len < STEP) return null;
  const ux = dx / len, uz = dz / len;
  let open = len;
  for (const side of [0, 0.95, -0.95]) {
    const ox = a.x - uz * a.r * side, oz = a.z + ux * a.r * side;
    open = Math.min(open, len * s.nav.ray(ox, oz, ox + dx, oz + dz, true));
  }
  const solid = s.w.props.filter((p) => p.solid && !p.dead);
  let best: Vec | null = null;
  for (let i = 1, n = Math.floor(len / STEP) + 1; i <= n; i++) {
    const d = (len * i) / n, p = { x: a.x + ux * d, z: a.z + uz * d };
    if (d > open || solid.some((o) => hypot(o.x - p.x, o.z - p.z) < o.r + a.r && hypot(o.x - p.x, o.z - p.z) < hypot(o.x - a.x, o.z - a.z))) break;
    if (s.nav.free(p.x, p.z, a.r)) best = p;
  }
  return best;
}

/** Distance from a point to a segment. */
export function away(x: number, z: number, x1: number, z1: number, x2: number, z2: number): number {
  const dx = x2 - x1, dz = z2 - z1, len = dx * dx + dz * dz;
  const k = len > 0 ? Math.max(0, Math.min(1, ((x - x1) * dx + (z - z1) * dz) / len)) : 0;
  return hypot(x - x1 - dx * k, z - z1 - dz * k);
}

/** Platform under a point: placed things ride with it. */
export function raftAt(s: Sim, x: number, z: number): Id {
  const on = (p: Platform): boolean => {
    const c = cos(p.face), n = sin(p.face), dx = x - p.x, dz = z - p.z;
    return Math.abs(dx * c + dz * n) <= p.hw && Math.abs(dz * c - dx * n) <= p.hd;
  };
  return s.w.platforms.find((p) => !p.dead && on(p))?.id ?? 0;
}

/** Zones and objects don't ride platforms themselves, we move them. */
export function carry(s: Sim): void {
  if (!s.w.platforms.length) return;
  for (const list of [s.w.zones, s.w.props]) for (const it of list) {
    const p = !it.dead && it.data.raft ? s.platform(it.data.raft) : null;
    if (p) { it.x += p.x - p.px; it.z += p.z - p.pz; }
  }
}
