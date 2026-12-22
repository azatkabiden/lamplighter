import type { Sim } from '../../core/api.ts';
import { cos, hypot, sin } from '../../core/math.ts';
import type { Actor, Id, Platform, Vec } from '../../core/types.ts';

const STEP = 0.2;

/** Куда смотрит прицел: единичный вектор и расстояние. Прицел на самом герое: по взгляду. */
export function toward(me: Actor, aim: Vec): { x: number; z: number; d: number } {
  const x = aim.x - me.x, z = aim.z - me.z, d = hypot(x, z);
  return d > 0.05 ? { x: x / d, z: z / d, d } : { x: cos(me.face), z: sin(me.face), d: 0 };
}

/** Куда упадёт брошенное: не за стену, а с r > 0 ещё и на свободную землю. Низкая стена броску не мешает. */
export function toss(s: Sim, me: Actor, aim: Vec, reach: number, r = 0, least = 0): Vec {
  const to = toward(me, aim), far = Math.max(least, Math.min(reach, to.d));
  const open = s.nav.ray(me.x, me.z, me.x + to.x * far, me.z + to.z * far, false);
  const at = (d: number): Vec => ({ x: me.x + to.x * d, z: me.z + to.z * d });
  const top = open < 1 ? Math.max(0, far * open - 0.2) : far;
  if (!r) return at(top);
  for (let d = top; d > 0; d -= STEP) { const p = at(d); if (s.nav.free(p.x, p.z, r)) return p; }
  return at(0);
}

/** Самое дальнее место на прямой к (x, z), куда тело доедет, не задев стен и предметов, и где может встать. Вода и пропасть по пути не мешают. */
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

/** Расстояние от точки до отрезка. */
export function away(x: number, z: number, x1: number, z1: number, x2: number, z2: number): number {
  const dx = x2 - x1, dz = z2 - z1, len = dx * dx + dz * dz;
  const k = len > 0 ? Math.max(0, Math.min(1, ((x - x1) * dx + (z - z1) * dz) / len)) : 0;
  return hypot(x - x1 - dx * k, z - z1 - dz * k);
}

/** Платформа под точкой: поставленное едет вместе с ней. */
export function raftAt(s: Sim, x: number, z: number): Id {
  const on = (p: Platform): boolean => {
    const c = cos(p.face), n = sin(p.face), dx = x - p.x, dz = z - p.z;
    return Math.abs(dx * c + dz * n) <= p.hw && Math.abs(dz * c - dx * n) <= p.hd;
  };
  return s.w.platforms.find((p) => !p.dead && on(p))?.id ?? 0;
}

/** Зоны и предметы сами с платформой не едут, их двигаем мы. */
export function carry(s: Sim): void {
  if (!s.w.platforms.length) return;
  for (const list of [s.w.zones, s.w.props]) for (const it of list) {
    const p = !it.dead && it.data.raft ? s.platform(it.data.raft) : null;
    if (p) { it.x += p.x - p.px; it.z += p.z - p.pz; }
  }
}
