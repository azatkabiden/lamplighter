import assert from 'node:assert/strict';
import { test } from 'node:test';
import { arena, doll, FAMILIES, perSecond, tune } from './probe.test.ts';

const SWORD = 40;

const ONE: Record<string, number> = { sword: 1, daggers: 1.2, hammer: 0.95, spear: 1.1, scythe: 0.85, axe: 1.05, censer: 0.8, gloves: 1.15 };
for (const id of FAMILIES) {
  test(`${id}: damage per second on the dummy matches BALANCE within 3%, at any speed up to the cap`, () => {
    for (const speed of [0, 0.05, 0.17, 0.31, 0.5, 0.9]) {
      const s = arena(id);
      tune(s, 'speed', speed);
      const got = perSecond(s, [doll(s, 1.3)], 12) / (1 + Math.min(0.5, speed));
      assert.ok(Math.abs(got / SWORD / ONE[id] - 1) < 0.03, `+${speed}: ${(got / SWORD).toFixed(3)} instead of ${ONE[id]}`);
    }
  });
}
