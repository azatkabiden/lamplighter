// Projectiles with a model. Effects draw their tail, light and sparks; those without an entry are drawn wholly by effects.
import * as THREE from 'three';
import type { DeepReadonly, Shot, WorldView } from '../../core/types.ts';
import { DT } from '../../core/types.ts';
import type { Bank } from './bank.ts';
import { find } from './book.ts';
import type { Leads } from './muzzle.ts';
import type { Copy, Frame, Kit, Own, ShotLook } from './types.ts';

type Flying = { def: string; look: ShotLook | null; copy: Copy | null; own: Own<DeepReadonly<Shot>> | null; seen: number };
/** Arc apex above the straight line, m: as in effects. */
const ARC = 2, HIGH = 1.05;
export function makeShots(kit: Kit, bank: Bank, leads: Leads) {
  const all = new Map<number, Flying>(), at = { x: 0, y: 0, z: 0, turn: 0 }, q1 = new THREE.Quaternion(), e1 = new THREE.Euler(0, 0, 0, 'YXZ');
  let tick = 0;
  return {
    frame(w: WorldView, f: Frame, k: number): void {
      tick++;
      for (const s of w.shots) {
        if (s.dead) continue;
        let it = all.get(s.id);
        // Projectile changed name: new look too.
        if (it && it.def !== s.def) { it.copy?.free(); it.own?.free(); it = undefined; }
        if (!it) {
          const look = find('shots', s.def, kit.place) ?? null;
          all.set(s.id, (it = { def: s.def, look, copy: null, own: null, seen: tick }));
          if (look?.make) it.own = look.make(kit, s); else if (look) it.copy = bank.copy(look.model, 'prop');
        }
        it.seen = tick;
        const L = it.look;
        if (!L) continue;
        const x = s.px + (s.x - s.px) * k, z = s.pz + (s.z - s.pz) * k, part = s.total ? Math.min(1, Math.max(0, (s.t - (1 - k) * DT) / s.total)) : 0;
        const vx = s.total ? s.tx - s.x : s.vx, vz = s.total ? s.tz - s.z : s.vz, long = Math.hypot(vx, vz);
        at.x = x; at.z = z; at.y = kit.height(x, z) + (s.total ? 0.8 * (1 - part) + 0.12 + ARC * 4 * part * (1 - part) : L.y ?? HIGH); at.turn = Math.atan2(vx, vz);
        const lead = leads.get(s.id); if (lead) { at.x += lead.dx; at.y += lead.dy; at.z += lead.dz; at.turn = Math.atan2(vx * (s.total ? 1 / Math.max(DT, s.total - s.t) : 1) + lead.vx, vz * (s.total ? 1 / Math.max(DT, s.total - s.t) : 1) + lead.vz); }
        if (it.own) { it.own.update(s, at, f); continue; }
        const a = it.copy!.actor, spin = L.spin, r = spin ? s.t * spin.speed * Math.PI * 2 : 0;
        a.visible = true; a.scale = L.scale ?? 1; a.position.set(at.x, at.y, at.z);
        // on an arc the nose follows the tangent
        const pitch = s.total && !spin && long > 0.01 ? -Math.atan2(ARC * 4 * (1 - 2 * part), long / Math.max(0.05, 1 - part)) : 0;
        a.turn.setFromEuler(e1.set(pitch, at.turn, 0));
        if (spin) a.turn.multiply(q1.setFromAxisAngle(spin.how === 'roll' ? Z : spin.how === 'flat' ? Y : X, r));
      }
      for (const [id, it] of all) if (it.seen !== tick) { it.copy?.free(); it.own?.free(); all.delete(id); }
    },
    dispose(): void { for (const it of all.values()) { it.copy?.free(); it.own?.free(); } all.clear(); },
  };
}
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
