// Всё, что он делает с полом: бугор, под которым он идёт, ямы от нырков, трещина рывка, камни с потолка, ложные бугры Ночи.
import * as THREE from 'three';
import type { Kit, Own, Thing, ThingLook } from '../../stage/types.ts';
import { stick, UP } from '../common/index.ts';

const B = 'boss/drill/', MOUND = B + 'mound', PEEK = B + 'peek', PIT = B + 'pit', FAULT = B + 'fault', ROCK = B + 'rock';
export const RUBBLE = [MOUND, PEEK, PIT];
const noise = (i: number): number => { const v = Math.sin(i * 127.1) * 43758.5; return v - Math.floor(v); };

/** Бугор с каской. up: насколько вылез, 0…1. shake: перед вылетом его трясёт. */
export function makeMound(kit: Kit) {
  const heap = kit.copy(MOUND, 'prop'), hat = kit.copy(PEEK, 'prop');
  return {
    set(x: number, y: number, z: number, turn: number, up: number, shake: number, clock: number): void {
      const jolt = 0.09 * shake * Math.sin(clock * 47), size = 1 + 0.16 * shake;
      stick(heap, x + jolt, y + 0.06 * Math.abs(Math.sin(clock * 11)), z - jolt, turn + 0.12 * Math.sin(clock * 9), up, size, 0.9);
      stick(hat, x + jolt, y + 0.05 + 0.12 * Math.abs(Math.sin(clock * 11 + 0.5)) + 0.18 * shake, z - jolt, turn, up, 1.12, 1.2);
      if (up > 0.02) hat.actor.turn.setFromAxisAngle(UP, turn + 0.15 * Math.sin(clock * 6.3));
    },
    free() { heap.free(); hat.free(); },
  };
}

/** Ямы: три последних, каждая затягивается через LAST секунд. */
const LAST = 5;
export function makePits(kit: Kit) {
  const list = [0, 1, 2].map(() => ({ c: kit.copy(PIT, 'prop'), x: 0, z: 0, at: -99 }));
  let next = 0;
  return {
    dig(x: number, z: number, time: number): void { const p = list[next++ % list.length]; p.x = x; p.z = z; p.at = time; },
    update(time: number): void {
      for (const p of list) { const s = time - p.at, out = s < 0.12 ? s / 0.12 : Math.min(1, (LAST - s) / 1.1); stick(p.c, p.x, kit.height(p.x, p.z), p.z, p.x * 7 + p.z, s < 0 ? 0 : out, 1.05, 0.6); }
    },
    free() { for (const p of list) p.c.free(); },
  };
}

/** Трещина рывка: в замахе ползёт от него через зал, когда он пробегает, куски подскакивают. */
const PIECE = 2.5, DASH = 0.9, REST = 0.5;
export const fault: ThingLook = { uses: [FAULT], make(kit: Kit): Own<Thing> {
  const list = Array.from({ length: 12 }, () => kit.copy(FAULT, 'prop'));
  return {
    update(it, at, f) {
      const hit = it.until - DASH - REST, s = f.time - hit, k = Math.min(1, (f.time - it.since) / Math.max(0.1, hit - it.since)), dx = Math.sin(at.turn), dz = Math.cos(at.turn);
      list.forEach((c, i) => {
        const along = (i + 0.5) * PIECE, u = k * 1.7 - i / list.length, past = s / DASH - (i + 0.5) / list.length, jump = past > 0 && past < 0.25 ? 0.35 * Math.sin((past / 0.25) * Math.PI) : 0;
        stick(c, at.x + dx * along, at.y + jump, at.z + dz * along, at.turn + (i % 2 ? Math.PI : 0), Math.min(1, u / 0.25, (it.until - f.time) / 0.35), 1.05, 0.75);
        c.actor.tint.setScalar(s < 0 ? 0.65 + 0.5 * k + 0.15 * Math.sin(f.clock * 18 + i) : 1.3 - 0.4 * Math.min(1, s));
      });
    },
    free() { for (const c of list) c.free(); },
  };
} };

/** Камень с потолка: падает остриём вниз последние полсекунды, встаёт торчком и уходит в крошку. */
const FALL = 0.45, STAND = 1.2, SIDE = new THREE.Vector3(), TILT = new THREE.Quaternion();
export const rock: ThingLook = { uses: [ROCK], make(kit: Kit, t: Thing): Own<Thing> {
  const c = kit.copy(ROCK, 'prop'), size = 1.15 + 0.35 * noise(t.id), lean = 0.3 * (noise(t.id + 3) - 0.5);
  return {
    update(it, at, f) {
      const left = it.until - STAND - f.time, h = Math.min(1, Math.max(0, left / FALL)), a = c.actor, sink = Math.max(0, 1 - (it.until - f.time) / 0.4);
      a.visible = left < FALL;
      if (!a.visible) return;
      a.scale = size;
      a.position.set(at.x, at.y + 0.3 * size + 12 * (1 - (1 - h) ** 2) - 1.9 * size * sink, at.z);
      a.turn.setFromAxisAngle(UP, at.turn + h * 2);
      if (!h) { SIDE.set(Math.cos(at.turn), 0, Math.sin(at.turn)); a.turn.premultiply(TILT.setFromAxisAngle(SIDE, lean + 0.06 * Math.exp(left * 9) * Math.sin(left * 60))); }
    },
    free() { c.free(); },
  };
} };

/** Ложный бугор: такой же, но без каски. */
export const lie: ThingLook = { uses: [MOUND], make(kit: Kit): Own<Thing> {
  const c = kit.copy(MOUND, 'prop');
  let puff = 0;
  return {
    update(it, at, f) {
      stick(c, at.x, at.y + 0.06 * Math.abs(Math.sin(f.clock * 11 + it.id)), at.z, at.turn + 0.12 * Math.sin(f.clock * 9 + it.id), Math.min(1, (f.time - it.since) / 0.25, (it.until - f.time) / 0.3), 1, 0.9);
      if (f.time - puff > 0.12) { puff = f.time; kit.fx.play('drill.trail', at.x, at.z); }
    },
    free() { c.free(); },
  };
} };
