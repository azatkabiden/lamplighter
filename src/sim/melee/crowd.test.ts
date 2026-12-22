import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cos, hypot, sin, TAU } from '../../core/math.ts';
import { makeRng, range } from '../../core/rng.ts';
import type { RngState } from '../../core/rng.ts';
import type { Vec } from '../../core/types.ts';
import { arena, doll, FAMILIES, perSecond, run } from './probe.test.ts';

const LIST = 400;
/** Случайные пятёрки без наложений. one: угол и расстояние i-го от героя. */
function crowds(name: string, one: (rng: RngState, i: number) => [number, number]): Vec[][] {
  const rng = makeRng(5, name), list: Vec[][] = [];
  while (list.length < LIST) {
    const all = Array.from({ length: 5 }, (_, i) => { const [a, d] = one(rng, i); return { x: cos(a) * d, z: sin(a) * d }; });
    if (all.every((p, i) => all.every((o, j) => j <= i || hypot(o.x - p.x, o.z - p.z) >= 0.85))) list.push(all);
  }
  return list;
}

/** Урон в секунду одной полной серией по каждой пятёрке, доля от меча. */
function shares(list: Vec[][]): Record<string, number> {
  const sum: Record<string, number> = {};
  for (const id of FAMILIES) {
    const s = arena(id);
    sum[id] = 0;
    for (const at of list) {
      const dolls = at.map((p) => doll(s, p.x, p.z)), first = at.reduce((b, p) => (hypot(p.x, p.z) < hypot(b.x, b.z) ? p : b));
      sum[id] += perSecond(s, dolls, 1, first);
      for (const a of dolls) a.dead = true;
      s.place(s.hero.actor(), 0, 0);
      run(s, 1);
    }
  }
  return Object.fromEntries(FAMILIES.map((id) => [id, sum[id] / sum.sword]));
}

/** BALANCE, «Толпа из 5», доля от меча. */
const FIVE: Record<string, number> = { sword: 1, daggers: 0.6, hammer: 1.25, spear: 0.9, scythe: 1.3, axe: 1.1, censer: 1.2, gloves: 0.75 };
test('пять целей как в игре: трое вплотную, двое ждут в 3–5 м, в пределах 240°. Доля от меча по BALANCE до 10%', () => {
  const got = shares(crowds('толпа', (rng, i) => [range(rng, -TAU / 3, TAU / 3), i < 3 ? range(rng, 0.9, 2.6) : range(rng, 3, 5)]));
  for (const id of FAMILIES) assert.ok(Math.abs(got[id] / FIVE[id] - 1) < 0.1, `${id}: ${JSON.stringify(got)}`);
});

test('пятеро с одной стороны, 1–3 м: порядок семейств разумный, перчатки не хуже кинжалов', () => {
  const got = shares(crowds('стена', (rng) => [range(rng, -TAU / 6, TAU / 6), range(rng, 1, 3)])), text = JSON.stringify(got);
  const order = ['daggers', 'gloves', 'spear', 'sword', 'axe'];
  for (let i = 1; i < order.length; i++) assert.ok(got[order[i]] >= got[order[i - 1]], `${order[i]}: ${text}`);
  for (const id of ['hammer', 'censer']) assert.ok(got[id] > got.axe && got[id] < got.scythe, `${id}: ${text}`);
});
