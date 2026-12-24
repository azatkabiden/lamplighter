import type { Actor, Id, Zone } from '../../core/types.ts';

/** Предмет карты, который может закрыть обзор. На земле круг r или отрезок толщиной r, вверх от y0 до y1. */
export interface Blocker {
  id: number;
  x: number; z: number;
  x2?: number; z2?: number;
  r: number;
  y0?: number; y1: number;
  /** Сужается к верхушке, как ель. */
  cone?: boolean;
  /** Силуэт: доля r на каждом этаже от y0 до y1. Важнее cone. */
  wide?: readonly number[];
  /** До какой доли бледнеет. Нет: SEEN. Угрозе нужно больше, иначе её самой не видно. */
  seen?: number;
}
/** Кого должно быть видно: y — высота груди, r — размах тела вокруг неё. */
export interface Target { x: number; y: number; z: number; r?: number }
/** 1 — обычный предмет. Чего нет в списке, то непрозрачно. */
export interface Fade { id: number; opacity: number }

/** Враг рядом: на таком расстоянии от героя его ещё показываем сквозь предметы. */
const NEAR = 8;
const SEEN = 0.25, HIDE = 0.18, SHOW = 0.4, WAIT = 0.25;
const TALL = { small: 0.45, normal: 0.9, heavy: 1.4 }, BODY = { small: 0.25, normal: 0.4, heavy: 0.7 };

/** Герой и враги рядом с ним, в сглаженных местах кадра. Список переиспользуется. */
export function sightTargets(actors: readonly Actor[], hero: Id, alpha: number, out: Target[] = []): Target[] {
  const me = actors.find((a) => a.id === hero);
  let n = 0;
  for (const a of actors) {
    if (!me || (a !== me && (a.team !== 'foe' || a.hidden || a.dead || a.layer === 'under' || Math.hypot(a.x - me.x, a.z - me.z) > NEAR))) continue;
    const t = (out[n++] ??= { x: 0, y: 0, z: 0 });
    t.x = a.px + (a.x - a.px) * alpha;
    t.z = a.pz + (a.z - a.pz) * alpha;
    t.r = BODY[a.weight];
    t.y = (a.rank === 'boss' ? 1.8 : TALL[a.weight]) + (a.layer === 'air' ? 1.5 : 0);
  }
  out.length = n;
  return out;
}

/** Красная зона: столько точек на ней должно быть видно, и не дальше стольких метров от героя. Точки лежат у земли. */
const MARKS = 40, AROUND = 13, GAP = 1.8, LOW = 0.15, SPOT = 0.35;
const marks: Target[] = [];

/** Добавить к out точки чужих зон, которые ещё ударят: за камнем или кроной их не увидеть. */
export function dangerTargets(zones: readonly Zone[], me: { x: number; z: number }, out: Target[]): Target[] {
  let n = 0;
  const put = (x: number, z: number): void => {
    if (n >= MARKS || Math.hypot(x - me.x, z - me.z) > AROUND) return;
    const t = (marks[n++] ??= { x: 0, y: LOW, z: 0, r: SPOT });
    t.x = x; t.z = z; out.push(t);
  };
  for (const o of zones) {
    if (o.dead || o.team === 'hero' || (o.hitAt <= 0 && o.data.run !== 1)) continue;
    const { kind, r, r0, len, arc } = o.shape;
    if (kind === 'line') {
      const c = Math.cos(o.face), s = Math.sin(o.face), near = (me.x - o.x) * c + (me.z - o.z) * s, from = Math.max(0, near - AROUND);
      for (let d = from + GAP / 2; d < Math.min(len, near + AROUND); d += GAP) put(o.x + c * d, o.z + s * d);
      continue;
    }
    if (kind === 'circle') put(o.x, o.z);
    const wide = kind === 'sector' ? arc : Math.PI * 2, far = kind === 'ring' ? (r + r0) / 2 : r * 0.75, count = Math.max(3, Math.min(12, Math.round((wide * far) / (GAP * 1.3))));
    for (let i = 0; i < count; i++) { const a = o.face + ((i + 0.5) / count - 0.5) * wide; put(o.x + Math.cos(a) * far, o.z + Math.sin(a) * far); }
  }
  return out;
}

/** Пересекает ли взгляд от цели к глазу предмет. */
export function covers(b: Blocker, t: Target, eye: Target): boolean {
  // Нулевая толщина дала бы бесконечное число шагов по лучу.
  const body = t.r ?? 0, thick = Math.max(b.r, 0.05) + body, y0 = b.y0 ?? 0, rise = eye.y - t.y;
  // Часть луча, что идёт на высоте предмета.
  const from = Math.max(0, (y0 - body - t.y) / rise), to = Math.min(1, (b.y1 + body - t.y) / rise);
  if (from >= to) return false;
  const dx = eye.x - t.x, dz = eye.z - t.z, x2 = b.x2 ?? b.x, z2 = b.z2 ?? b.z;
  const ax = t.x + dx * from, az = t.z + dz * from, bx = t.x + dx * to, bz = t.z + dz * to;
  if (Math.max(ax, bx) < Math.min(b.x, x2) - thick || Math.min(ax, bx) > Math.max(b.x, x2) + thick || Math.max(az, bz) < Math.min(b.z, z2) - thick || Math.min(az, bz) > Math.max(b.z, z2) + thick) return false;
  const wx = x2 - b.x, wz = z2 - b.z, ww = wx * wx + wz * wz;
  // Шаг по лучу не крупнее четверти радиуса: и край стены, и верхушка ели считаются одинаково.
  const n = Math.max(1, Math.ceil((Math.hypot(bx - ax, bz - az) / thick) * 4));
  for (let i = 0; i <= n; i++) {
    const k = i / n, x = ax + (bx - ax) * k, z = az + (bz - az) * k;
    const u = ww > 0 ? Math.max(0, Math.min(1, ((x - b.x) * wx + (z - b.z) * wz) / ww)) : 0;
    let r = thick;
    if (b.wide || b.cone) {
      const up = Math.min(1, Math.max(0, (t.y + rise * (from + (to - from) * k) - y0) / (b.y1 - y0))), part = b.wide ? b.wide[Math.min(b.wide.length - 1, Math.floor(up * b.wide.length))] : 1 - up;
      r = part > 0 ? b.r * part + body : 0;
    }
    if (r > 0 && Math.hypot(x - b.x - wx * u, z - b.z - wz * u) <= r) return true;
  }
  return false;
}

function hides(b: Blocker, targets: readonly Target[], eye: Target): boolean {
  for (const t of targets) if (covers(b, t, eye)) return true;
  return false;
}

/** Прозрачность преград. Уходят быстро, возвращаются медленнее и с задержкой, чтобы не мигать на краю. */
export function makeFader() {
  const live = new Map<number, Fade & { wait: number; low: number }>(), list: Fade[] = [];
  return {
    /** Рендеру: только предметы, которые сейчас не полностью непрозрачны. Список переиспользуется. */
    list: list as readonly Fade[],
    update(blockers: readonly Blocker[], targets: readonly Target[], eye: Target, dt: number): readonly Fade[] {
      for (const f of live.values()) f.wait -= dt;
      for (const b of blockers) {
        if (!hides(b, targets, eye)) continue;
        const f = live.get(b.id);
        const low = b.seen ?? SEEN;
        if (f) { f.wait = WAIT; f.low = low; } else live.set(b.id, { id: b.id, opacity: 1, wait: WAIT, low });
      }
      list.length = 0;
      for (const f of live.values()) {
        const to = f.wait > 0 ? f.low : 1, span = 1 - SEEN;
        f.opacity = f.opacity > to ? Math.max(to, f.opacity - (span / HIDE) * dt) : Math.min(to, f.opacity + (span / SHOW) * dt);
        if (f.wait <= 0 && f.opacity >= 1) live.delete(f.id); else list.push(f);
      }
      return list;
    },
    /** Новый уровень. */
    clear(): void { live.clear(); list.length = 0; },
  };
}
