import type { Sim } from '../../core/api.ts';
import { cos, sin } from '../../core/math.ts';
import type { Drop, Platform } from '../../core/types.ts';
import { state } from './state.ts';

/** Whether it lay on the platform before its step. Platforms don't turn while moving, face is constant. */
function aboard(p: Platform, d: Drop): boolean {
  const c = cos(p.face), n = sin(p.face), dx = d.x - p.px, dz = d.z - p.pz;
  return Math.abs(dx * c + dz * n) <= p.hw && Math.abs(dz * c - dx * n) <= p.hd;
}

/** Things lying ride with the platform, and retreat from the tide to the nearest dry spot. */
export function settleDrops(s: Sim): void {
  const { drops, platforms, navVersion } = s.w, mine = state(s);
  const going = platforms.filter((p) => !p.dead && (p.x !== p.px || p.z !== p.pz));
  if (going.length) for (const d of drops) {
    const p = d.dead ? undefined : going.find((it) => aboard(it, d));
    if (!p) continue;
    const dx = p.x - p.px, dz = p.z - p.pz;
    d.x += dx; d.z += dz;
    // Item still flying: the launch spot moves too.
    d.from.x += dx; d.from.z += dz;
  }
  if (mine.nav === navVersion) return;
  mine.nav = navVersion;
  for (const d of drops) if (!d.dead && s.nav.ground(d.x, d.z) === 'deep') { const at = s.nav.nearest(d.x, d.z, 0.3); d.x = at.x; d.z = at.z; }
}
