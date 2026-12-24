// Закрыт ли герой врагами от камеры. Считается по росту и месту каждого: вид врага не важен.

/** Враг, как он нарисован в этом кадре: середина, низ, радиус тела, верх. */
export interface Bulk { x: number; y: number; z: number; r: number; top: number }
type P3 = { readonly x: number; readonly y: number; readonly z: number };

/** Точки героя: высоты и полуширина плеч, м. */
const RISE = [0.35, 0.85, 1.35] as const, HALF = 0.24;
/** Плечи и голова уже бочки, поэтому верх берётся с запасом. Руки, шапка и оружие шире тела, м. */
const CROWN = 0.93, WIDE = 0.15;
/** Сколько точек из девяти закрыто: включить силуэт и отпустить его. Разница и выдержка (с) не дают ему мигать, когда мимо проходит толпа. */
const ON = 4, OFF = 2, WAIT = 0.3;
/** Появиться и погаснуть, с. */
const IN = 0.14, OUT = 0.3;
/** Стоит ли тело между местом и камерой: она всегда смотрит с юга, и чем выше тело, тем дальше оно достаёт. */
export const inFront = (f: Bulk, x: number, y: number, z: number): boolean => Math.abs(f.x - x) < f.r + 1 && f.z > z - f.r && f.z - z < f.r + 1 + (f.top - y) * 1.3;

/** Сколько из девяти точек героя не видно из eye за врагами. */
export function covered(me: P3, eye: P3, foes: readonly Bulk[], count = foes.length): number {
  const ex = eye.x - me.x, ez = eye.z - me.z, far = Math.hypot(ex, ez) || 1, ux = ex / far, uz = ez / far;
  let n = 0;
  for (const h of RISE) {
    const y = me.y + h, rise = (eye.y - y) / far;
    for (let s = -1; s <= 1; s++) for (let i = 0; i < count; i++) {
      const f = foes[i], dx = f.x - me.x, dz = f.z - me.z, along = dx * ux + dz * uz, side = dz * ux - dx * uz - s * HALF, w = (f.r + WIDE) ** 2 - side * side;
      if (w <= 0) continue;
      const half = Math.sqrt(w), to = along + half;
      if (to <= 0) continue;
      // луч входит в тело ниже макушки и выходит выше ног
      if (y + rise * Math.max(0, along - half) < f.y + (f.top - f.y) * CROWN && y + rise * to > f.y) { n++; break; }
    }
  }
  return n;
}

/** Сила силуэта 0…1 от кадра к кадру. */
export class Cover {
  level = 0;
  #hold = 0;
  step(points: number, dt: number): number {
    if (points >= ON || (this.#hold > 0 && points > OFF)) this.#hold = WAIT; else this.#hold = Math.max(0, this.#hold - dt);
    return (this.level = this.#hold > 0 ? Math.min(1, this.level + dt / IN) : Math.max(0, this.level - dt / OUT));
  }
}
