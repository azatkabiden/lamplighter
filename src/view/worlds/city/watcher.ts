// Тот, кто ждёт на верху лестницы: Гасильщик в маске и с фонарём. Лица до финала не видно, поэтому модель босса, а не жителя.
import * as THREE from 'three';
import { Mob, type MobAct } from '../../anim/clips.ts';
import { ease, wrap } from '../../anim/vec.ts';
import { UP } from '../../boss/common/index.ts';
import { kind } from '../../boss/snuffer/finale.ts';
import type { Own, Thing, ThingLook } from '../../stage/types.ts';

const BODY = 'boss/snuffer/snuffer', LANTERN = 'hero/lantern';
/** Верх столпа лестницы, м; рост; с этой секунды после последнего слова накрывает огонь колпаком. */
const TOP = 4.05, SIZE = 1.1, COVER = 2.7, TURN = Math.PI * 0.45;
const v = new THREE.Vector3();

export const watcher: ThingLook = {
  uses: [BODY, LANTERN],
  lamp: { at: [0.3, TOP + 1.2, 0.5], color: '#ffa552', power: 16, range: 8, flicker: 0.12 },
  make(kit, t: Thing): Own<Thing> {
    const body = kit.copy(BODY, 'mob'), light = kit.copy(LANTERN, 'prop'), mob = new Mob(kind(kit, BODY), t.id), act: MobAct = { id: 'snuffer.snuff', t: 0, touch: 0.9, total: 1.5 }, hand = mob.kind.skeleton.index['hand.L'] * 12;
    let turn = 0.4;
    return {
      update(it, at, f) {
        const a = body.actor, l = light.actor, left = it.state === 'leave' ? f.time - it.since - COVER : -1;
        // Смотрит вслед герою, но спиной к камере не встаёт: маску видно всегда.
        const to = Math.max(-TURN, Math.min(TURN, wrap(Math.atan2(f.hero.x - at.x, f.hero.z - at.z))));
        turn += (to - turn) * ease(2, f.dt);
        act.t = left;
        mob.update(at.x, at.z, turn, left >= 0 ? act : null, f.dt); mob.write(body.bones, a.row);
        a.position.set(at.x, at.y + TOP, at.z); a.turn.setFromAxisAngle(UP, turn); a.scale = SIZE;
        const w = mob.world;
        l.position.copy(v.set(w[hand + 3], w[hand + 7], w[hand + 11]).multiplyScalar(SIZE).applyQuaternion(a.turn)).add(a.position);
        l.turn.copy(a.turn); l.scale = 1.15; l.visible = left < act.touch;
      },
      free() { body.free(); light.free(); },
    };
  },
};
