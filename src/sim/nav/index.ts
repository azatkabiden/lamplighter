import type { Module, NavApi, Sim } from '../../core/api.ts';
import { cos, exp, hypot, sin } from '../../core/math.ts';
import { inside } from '../../core/make.ts';
import type { Actor, GroundKind, Platform, Wall } from '../../core/types.ts';
import { FOREVER } from '../../core/types.ts';

/** Наименьшее расстояние от точки до отрезка стены, в near — ближайшая точка. */
const near = { x: 0, z: 0 };
function gap(w: Wall, x: number, z: number): number {
  const dx = w.x2 - w.x, dz = w.z2 - w.z, len = dx * dx + dz * dz;
  const t = len > 0 ? Math.max(0, Math.min(1, ((x - w.x) * dx + (z - w.z) * dz) / len)) : 0;
  near.x = w.x + dx * t;
  near.z = w.z + dz * t;
  return hypot(x - near.x, z - near.z);
}

function onPlatform(p: Platform, x: number, z: number): boolean {
  const c = cos(p.face), n = sin(p.face), dx = x - p.x, dz = z - p.z;
  return Math.abs(dx * c + dz * n) <= p.hw && Math.abs(dz * c - dx * n) <= p.hd;
}

function keepAboard(p: Platform, a: Actor): void {
  const c = cos(p.face), n = sin(p.face), dx = a.x - p.x, dz = a.z - p.z;
  // Чуть внутрь: иначе погрешность поворота ставит за борт.
  const w = p.hw - 0.01, h = p.hd - 0.01;
  const u = Math.max(-w, Math.min(w, dx * c + dz * n)), v = Math.max(-h, Math.min(h, dz * c - dx * n));
  a.x = p.x + u * c - v * n;
  a.z = p.z + u * n + v * c;
}

/** Вытолкнуть из стен и предметов. Возвращает, насколько сдвинуло. */
function push(s: Sim, a: Actor): number {
  let moved = 0;
  const out = (px: number, pz: number, min: number): void => {
    const dx = a.x - px, dz = a.z - pz, d = hypot(dx, dz);
    if (d >= min) return;
    moved += min - d;
    a.x = d > 0 ? px + (dx / d) * min : px + min;
    a.z = d > 0 ? pz + (dz / d) * min : pz;
  };
  for (const list of [s.map.walls, s.w.walls] as Wall[][]) for (const w of list) {
    const m = a.r + w.r;
    if (a.x < Math.min(w.x, w.x2) - m || a.x > Math.max(w.x, w.x2) + m || a.z < Math.min(w.z, w.z2) - m || a.z > Math.max(w.z, w.z2) + m) continue;
    if (gap(w, a.x, a.z) < m) out(near.x, near.z, m);
  }
  for (const p of s.w.props) if (p.solid) out(p.x, p.z, a.r + p.r);
  const b = s.map.bounds;
  const x = Math.max(b.x0 + a.r, Math.min(b.x1 - a.r, a.x)), z = Math.max(b.z0 + a.r, Math.min(b.z1 - a.r, a.z));
  moved += Math.abs(x - a.x) + Math.abs(z - a.z);
  a.x = x;
  a.z = z;
  return moved;
}

function drive(s: Sim, a: Actor, dt: number): void {
  const d = a.drive!;
  d.t = Math.min(d.time, d.t + dt * a.tempo);
  const k = d.time > 0 ? d.t / d.time : 1;
  a.x = d.x0 + (d.x - d.x0) * k;
  a.z = d.z0 + (d.z - d.z0) * k;
  if (d.mode === 'leap') {
    if (d.t >= d.time) { a.layer = 'ground'; s.emit('layer', { actor: a.id, layer: 'ground' }); }
  } else if (push(s, a) > 0.02) { d.hitWall = true; d.t = d.time; }
}

function walk(s: Sim, a: Actor, dt: number): void {
  const m = a.move;
  let dx = m.x, dz = m.z, len = hypot(dx, dz);
  if (m.mode === 'to') {
    dx -= a.x; dz -= a.z; len = hypot(dx, dz);
    if (len <= m.stop) len = 0;
  } else if (m.mode === 'stay') len = 0;
  const wet = s.nav.ground(a.x, a.z) === 'shallow' ? 0.75 : 1;
  const speed = len > 0 ? a.speed * m.speed * wet * Math.max(0.1, 1 + Math.min(0.3, a.mods.move)) * a.tempo : 0;
  const share = m.mode === 'dir' ? Math.min(1, len) : 1;
  a.vx = len > 0 ? (dx / len) * speed * share : 0;
  a.vz = len > 0 ? (dz / len) * speed * share : 0;
  const x = a.x, z = a.z;
  a.x += (a.vx + a.fx + a.kx) * dt;
  a.z += (a.vz + a.fz + a.kz) * dt;
  push(s, a);
  m.stuck = speed > 0 && hypot(a.x - x, a.z - z) < speed * dt * 0.2 ? m.stuck + dt : 0;
}

const FALL = { small: 1, normal: 0.25, heavy: 0.25 };
function fall(s: Sim, a: Actor): void {
  const kind = s.nav.ground(a.x, a.z);
  const deadly = kind === 'deep' || kind === 'pit' || kind === 'lava';
  if (!deadly) { a.safeX = a.x; a.safeZ = a.z; return; }
  s.emit('fall', { actor: a.id, ground: kind, x: a.x, z: a.z });
  const share = a.id === s.w.hero.id ? 0.1 : a.rank === 'elite' ? 0.1 : a.rank === 'plain' ? FALL[a.weight] : 0;
  s.place(a, a.safeX, a.safeZ);
  if (share >= 1) s.combat.kill(a, 0, 'fall');
  else a.hp = Math.max(1, a.hp - a.maxHp * share);
}

function stepMove(s: Sim, dt: number): void {
  const fade = exp(-8 * dt);
  for (const a of s.w.actors) {
    if (a.dead) continue;
    // Законченный drive живёт до следующего шага, чтобы хозяин увидел hitWall.
    if (a.drive && a.drive.t >= a.drive.time) a.drive = null;
    const p = a.platform ? s.platform(a.platform) : null;
    if (p) {
      a.x += p.x - p.px; a.z += p.z - p.pz;
      if (a.drive) { a.drive.x0 += p.x - p.px; a.drive.x += p.x - p.px; a.drive.z0 += p.z - p.pz; a.drive.z += p.z - p.pz; }
    }
    if (a.drive) drive(s, a, dt);
    else if (a.layer !== 'under' || a.move.mode !== 'stay') walk(s, a, dt);
    a.kx *= fade; a.kz *= fade;
    if (Math.abs(a.kx) + Math.abs(a.kz) < 0.01) a.kx = a.kz = 0;
  }
  for (const a of s.w.actors) {
    if (a.dead || a.layer !== 'ground' || a.drive?.ghost) continue;
    for (const b of s.near(a.x, a.z, a.r)) {
      if (b.id <= a.id || b.layer !== 'ground' || b.drive?.ghost) continue;
      const dx = b.x - a.x, dz = b.z - a.z, d = hypot(dx, dz), over = a.r + b.r - d;
      if (over <= 0) continue;
      const k = (over * 0.5) / (d || 1), ux = d ? dx : 1;
      a.x -= ux * k; a.z -= dz * k; b.x += ux * k; b.z += dz * k;
    }
  }
  // После толкотни: борт и берег считаются по итоговому месту.
  for (const a of s.w.actors) {
    if (a.dead) continue;
    const p = a.platform ? s.platform(a.platform) : null;
    if (p?.closed && p.moving) keepAboard(p, a);
    a.platform = s.w.platforms.find((it) => !it.dead && onPlatform(it, a.x, a.z))?.id ?? 0;
    if (a.layer === 'ground' && !a.drive) fall(s, a);
  }
}

/** Ветер и вдох: складываются в fx, fz. */
function stepForces(s: Sim): void {
  for (const z of s.w.zones) {
    if (z.dead || z.from > s.w.time || (!z.windX && !z.windZ && !z.pull)) continue;
    for (const a of s.near(z.x, z.z, Math.max(z.shape.r, z.shape.len))) {
      if (a.id === z.owner || (z.team !== 'none' && a.team === z.team) || a.layer === 'under' || !inside(z.shape, z.x, z.z, z.face, a.x, a.z, a.r)) continue;
      const dx = z.x - a.x, dz = z.z - a.z, d = hypot(dx, dz) || 1;
      a.fx += z.windX + (dx / d) * z.pull;
      a.fz += z.windZ + (dz / d) * z.pull;
    }
  }
}

function api(s: Sim): NavApi {
  const normal = { x: 0, z: 0 };
  const go = (a: Actor, mode: 'dash' | 'leap' | 'pull', x: number, z: number, time: number, ghost: boolean): void => {
    a.drive = { mode, x0: a.x, z0: a.z, x, z, t: 0, time, ghost, hitWall: false, passed: [] };
  };
  const it: NavApi = {
    free(x, z, r) {
      for (const list of [s.map.walls, s.w.walls] as Wall[][]) for (const w of list) if (gap(w, x, z) < r + w.r) return false;
      for (const p of s.w.props) if (p.solid && hypot(p.x - x, p.z - z) < r + p.r) return false;
      const b = s.map.bounds, g = it.ground(x, z);
      return x - r >= b.x0 && x + r <= b.x1 && z - r >= b.z0 && z + r <= b.z1 && g !== 'deep' && g !== 'pit' && g !== 'lava';
    },
    nearest(x, z, r) {
      for (let d = 0; d < 20; d += 0.5) for (let i = 0; i < 12; i++) {
        const a = (i / 12) * 6.283185307179586, px = x + cos(a) * d, pz = z + sin(a) * d;
        if (it.free(px, pz, r)) return { x: px, z: pz };
        if (d === 0) break;
      }
      return { x, z };
    },
    ray(x, z, x2, z2, low) {
      const len = hypot(x2 - x, z2 - z), steps = Math.max(1, Math.floor(len / 0.2));
      for (const list of [s.map.walls, s.w.walls] as Wall[][]) for (const w of list) {
        if (w.low && !low) continue;
        const m = w.r + 0.01;
        if (Math.max(x, x2) < Math.min(w.x, w.x2) - m || Math.min(x, x2) > Math.max(w.x, w.x2) + m || Math.max(z, z2) < Math.min(w.z, w.z2) - m || Math.min(z, z2) > Math.max(w.z, w.z2) + m) continue;
        for (let i = 0; i <= steps; i++) {
          const px = x + ((x2 - x) * i) / steps, pz = z + ((z2 - z) * i) / steps, d = gap(w, px, pz);
          if (d < m) { normal.x = d ? (px - near.x) / d : 1; normal.z = d ? (pz - near.z) / d : 0; return i / steps; }
        }
      }
      return 1;
    },
    normal: () => normal,
    sees: (a, b) => it.ray(a.x, a.z, b.x, b.z, false) === 1,
    ground(x, z) {
      for (const p of s.w.platforms) if (!p.dead && onPlatform(p, x, z)) return 'floor';
      let kind: GroundKind = 'floor';
      for (const g of s.map.grounds) {
        const c = cos(g.face), n = sin(g.face), dx = x - g.x, dz = z - g.z;
        if (Math.abs(dx * c + dz * n) > g.hw || Math.abs(dz * c - dx * n) > g.hd) continue;
        const depth = s.w.env.water - g.level;
        kind = g.kind === 'pit' || g.kind === 'lava' || g.kind === 'deep' || depth <= 0 ? g.kind : depth > 1 ? 'deep' : 'shallow';
      }
      return kind;
    },
    dash: (a, x, z, time, ghost = false) => go(a, 'dash', x, z, time, ghost),
    leap(a, x, z, time) { go(a, 'leap', x, z, time, true); a.layer = 'air'; s.emit('layer', { actor: a.id, layer: 'air' }); },
    pull: (a, x, z, time) => go(a, 'pull', x, z, time, true),
    distance: (from, to) => (it.ray(from.x, from.z, to.x, to.z, true) === 1 ? hypot(to.x - from.x, to.z - from.z) : FOREVER),
  };
  return it;
}

/** Заглушка T14: идёт по прямой, скользит вдоль стен, пути в обход нет. */
export const nav: Module<'nav'> = { name: 'nav', api, steps: { zones: stepForces, move: stepMove } };
