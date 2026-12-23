import type { Input } from '../../src/core/commands.ts';
import type { Command } from '../../src/core/commands.ts';
import { buttons } from '../../src/core/make.ts';
import type { Button, Difficulty } from '../../src/core/types.ts';

export const DIFFICULTIES: readonly Difficulty[] = ['dusk', 'night', 'dark'];

/** Что делают между шагами: команда с открытого экрана, выход из игры с возвратом, пауза, свёрнутое окно. */
export type Op = { op: 'command'; c: Command } | { op: 'reload' } | { op: 'pause' } | { op: 'hide' };
/** Один шаг игры: сначала ops, потом ввод. mark — отпечаток мира перед ходом, он есть только в записи и не у каждого хода. */
export interface Turn { ops: Op[]; input: Input; mark?: number }

/** С клавиатуры ходят в восемь сторон. 4 — стоять, строки по 3: вверх, на месте, вниз. */
const D = 0.7071067811865476;
export const DIRS: readonly { x: number; z: number }[] = [
  { x: -D, z: -D }, { x: 0, z: -1 }, { x: D, z: -D },
  { x: -1, z: 0 }, { x: 0, z: 0 }, { x: 1, z: 0 },
  { x: -D, z: D }, { x: 0, z: 1 }, { x: D, z: D },
];
export const STAY = 4;
const sign = (v: number): number => (v > 0.38 ? 1 : v < -0.38 ? -1 : 0);
export const dirOf = (x: number, z: number): number => sign(x) + 1 + (sign(z) + 1) * 3;

/** Прицел хранится в шестнадцатых метра: такие числа переживают запись точно. */
const GRAIN = 16;
export const grains = (v: number): number => Math.floor(v * GRAIN + 0.5);
export const metres = (n: number): number => n / GRAIN;

export const still = (aimX = 0, aimZ = 0): Input => ({ moveX: 0, moveZ: 0, aimX, aimZ, held: buttons(false), pressed: [], commands: [], assist: true });
export const makeInput = (dir: number, aimX: number, aimZ: number, held: readonly Button[] = [], pressed: Button[] = []): Input => {
  const i = still(metres(grains(aimX)), metres(grains(aimZ)));
  i.moveX = DIRS[dir].x; i.moveZ = DIRS[dir].z;
  for (const b of held) i.held[b] = true;
  i.pressed = pressed;
  return i;
};
/** Ввод человека перед шагом: в таком виде запись повторит его точно. */
export const tidy = (i: Input): Input => { const d = DIRS[dirOf(i.moveX, i.moveZ)]; return { ...i, moveX: d.x, moveZ: d.z, aimX: metres(grains(i.aimX)), aimZ: metres(grains(i.aimZ)) }; };
