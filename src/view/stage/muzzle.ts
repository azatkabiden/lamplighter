// Откуда вылетел снаряд героя: в мире он начинается от груди, а в кадре от конца вещи в руке и за TIME с сходится со своим путём. Мир этого не знает.
import type { GameEvent } from '../../core/events.ts';
import type { WorldView } from '../../core/types.ts';
import type { Lead } from '../fx/moment.ts';

export type Leads = ReadonlyMap<number, Lead>;
type Own = { -readonly [K in keyof Lead]: Lead[K] } & { born: number; x0: number; y0: number; z0: number };
/** За сколько снаряд сходится с путём, с. */
const TIME = 0.12;
/** Дальше от героя, м, снаряд родился не в руке: осколок, рикошет. */
const NEAR = 1.2;
/** Высота пути в миг вылета: прямой и по дуге, как в shots.ts. */
const HIGH = 1.05, LOB = 0.92;

export function makeMuzzle(height: (x: number, z: number) => number) {
  const leads = new Map<number, Own>(), fresh: number[] = [];
  return {
    leads: leads as Leads,
    /** Свой выстрел: место узнаем, когда рука встанет. Ответ: ждать ли его. */
    hear(e: GameEvent, me: { id: number; x: number; z: number }, family: string | undefined): boolean {
      if (e.type !== 'shot' || e.owner !== me.id || e.def !== family || Math.hypot(e.x - me.x, e.z - me.z) > NEAR) return false;
      fresh.push(e.shot); return true;
    },
    /** После героя, до снарядов. at: точка вылета в мире. */
    frame(w: WorldView, k: number, time: number, at: ArrayLike<number> | null): void {
      if (fresh.length) {
        if (at) for (const s of w.shots) if (fresh.includes(s.id)) {
          const x = s.px + (s.x - s.px) * k, z = s.pz + (s.z - s.pz) * k, x0 = at[0] - x, y0 = at[1] - height(x, z) - (s.total ? LOB : HIGH), z0 = at[2] - z;
          leads.set(s.id, { x: at[0], y: at[1], z: at[2], x0, y0, z0, born: time, dx: 0, dy: 0, dz: 0, vx: 0, vz: 0 });
        }
        fresh.length = 0;
      }
      if (leads.size) for (const [id, l] of leads) {
        const part = 1 - (time - l.born) / TIME;
        if (part <= 0) { leads.delete(id); continue; }
        l.dx = l.x0 * part; l.dy = l.y0 * part; l.dz = l.z0 * part; l.vx = -l.x0 / TIME; l.vz = -l.z0 / TIME;
      }
    },
  };
}
