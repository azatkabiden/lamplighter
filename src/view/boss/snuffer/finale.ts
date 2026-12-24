// Конец истории. Тепло фонаря доходит до маски, она лопается, тьма сходит, и в той же позе стоит усталый старик. Он смотрит, как загораются лампы, и садится.
import * as THREE from 'three';
import { Mob, type MobAct } from '../../anim/clips.ts';
import type { Copy, Kit, Own, Thing, ThingLook } from '../../stage/types.ts';
import { kindOf, UP } from '../common/index.ts';
import { snufferKind } from './moves.ts';

const B = 'boss/snuffer/', IGNAT = 'people/ignat';
export const kind = kindOf(snufferKind);
/** Вспышка: на этой секунде после поднесённого фонаря маска лопается. Весь путь до «сел» столько же, сколько сцена в sim. */
export const FLASH = 0.9, SAT = 6.4;
/** Рост Гасильщика против Игната. */
export const BIG = 1.35;
const q1 = new THREE.Quaternion(), e1 = new THREE.Euler();

type Bit = { model: string; /** Откуда: вбок, вверх, вперёд от ног. */ at: readonly [number, number, number]; /** Где лёг и как. */ to: readonly [number, number]; rest: number; lie: readonly [number, number, number]; time: number; hop: number };
/** Что слетело: колпак катится набок, половины маски падают к ногам, гасило валится плашмя. */
const BITS: readonly Bit[] = [
  { model: B + 'hat', at: [0, 2.7, -0.05], to: [-1.35, -0.75], rest: 0.33, lie: [1.75, 0.6, 0.2], time: 0.95, hop: 0.8 },
  { model: B + 'mask-l', at: [0.12, 2.28, 0.25], to: [0.62, 0.95], rest: 0.05, lie: [-1.5, 0.5, 0.1], time: 0.7, hop: 0.45 },
  { model: B + 'mask-r', at: [-0.12, 2.28, 0.25], to: [-0.4, 1.15], rest: 0.05, lie: [-1.6, -0.7, -0.1], time: 0.78, hop: 0.3 },
  { model: B + 'staff', at: [-0.75, 1.4, 0.3], to: [-1.15, 0.5], rest: 0.12, lie: [1.5, -0.5, 0], time: 0.6, hop: 0.05 },
];
/** Обломки в секунде s после вспышки. */
export function litter(kit: Kit): { set(x: number, y: number, z: number, turn: number, s: number): void; free(): void } {
  const list: Copy[] = BITS.map((b) => kit.copy(b.model, 'prop'));
  return {
    set(x, y, z, turn, s) {
      const sin = Math.sin(turn), cos = Math.cos(turn);
      list.forEach((c, i) => {
        const b = BITS[i], a = c.actor, u = Math.min(1, Math.max(0, s / b.time)), bump = s > b.time ? Math.abs(Math.sin((s - b.time) * 11)) * 0.14 * Math.exp((b.time - s) * 7) : 0;
        a.visible = s >= 0;
        if (!a.visible) return;
        const X = b.at[0] + (b.to[0] - b.at[0]) * u, Z = b.at[2] + (b.to[1] - b.at[2]) * u, Y = b.at[1] + (b.rest * BIG - b.at[1]) * u * u + b.hop * 4 * u * (1 - u) * 0.6 + bump;
        a.position.set(x + cos * X + sin * Z, y + Y, z - sin * X + cos * Z);
        a.scale = BIG; a.tint.setScalar(1);
        a.turn.setFromAxisAngle(UP, turn).multiply(q1.setFromEuler(e1.set(b.lie[0] * u, b.lie[1] * u, b.lie[2] * u)));
      });
    },
    free() { for (const c of list) c.free(); },
  };
}

/** Игнат сидит посреди зала среди обломков. Он дома. */
export const asleep: ThingLook = {
  uses: [IGNAT, ...BITS.map((b) => b.model)], lamp: { at: [0.3, 1.5, 0.9], color: '#ffc98a', power: 15, range: 8, flicker: 0.05 },
  make(kit, t: Thing): Own<Thing> {
    const body = kit.copy(IGNAT, 'mob'), mob = new Mob(kind(kit, IGNAT), t.id), act: MobAct = { id: 'kind', t: 0, touch: 6, total: 12 }, bits = litter(kit);
    return {
      update(_it, at, f) {
        const a = body.actor;
        act.t += f.dt; mob.update(at.x, at.z, at.turn, act, f.dt); mob.write(body.bones, a.row);
        a.position.set(at.x, at.y, at.z); a.turn.setFromAxisAngle(UP, at.turn); a.scale = 1; a.tint.setScalar(1);
        bits.set(at.x, at.y, at.z, at.turn, 9);
      },
      free() { body.free(); bits.free(); },
    };
  },
};
export const USES = asleep.uses!;
