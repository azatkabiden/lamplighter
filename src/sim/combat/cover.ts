import type { Sim } from '../../core/api.ts';
import { cos, hypot, sin } from '../../core/math.ts';
import type { Actor, Shape } from '../../core/types.ts';

/** Полоса у косой стены: ищет, откуда её край открыт, такими шагами. */
const STEP = 0.25;

/** Закрыт ли стеной от середины удара: не видно ни середины тела, ни боков. Низкая стена тоже держит. */
function hidden(s: Sim, x: number, z: number, a: Actor): boolean {
  const dx = a.x - x, dz = a.z - z, d = hypot(dx, dz), k = d > 0 ? (0.8 * a.r) / d : 0;
  for (let n = -1; n <= 1; n++) if (s.nav.ray(x, z, a.x - dz * k * n, a.z + dx * k * n, true) === 1) return false;
  return true;
}

/** Полоса бежит вперёд прямо, а не веером: за выступом у её края безопасно до самого конца. */
function besides(s: Sim, shape: Shape, x: number, z: number, face: number, a: Actor): boolean {
  const c = cos(face), n = sin(face), dx = a.x - x, dz = a.z - z, half = shape.w / 2, side = dz * c - dx * n, far = Math.max(0, Math.min(shape.len, dx * c + dz * n));
  for (let k = -1; k <= 1; k++) {
    const v = Math.max(-half, Math.min(half, side + k * 0.8 * a.r));
    let u = 0;
    while (u < shape.w && s.nav.ray(x + c * u, z + n * u, x + c * u - n * v, z + n * u + c * v, true) < 1) u += STEP;
    if (u >= far || s.nav.ray(x + c * u - n * v, z + n * u + c * v, x + c * far - n * v, z + n * far + c * v, true) === 1) return false;
  }
  return true;
}

/** Удар врага или зоны сквозь стену не проходит. Рисунок зоны обрезан так же: src/view/fx/shade.ts. */
export const walled = (s: Sim, shape: Shape, x: number, z: number, face: number, a: Actor): boolean => hidden(s, x, z, a) || (shape.kind === 'line' && besides(s, shape, x, z, face, a));
