import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cos, hypot, sin, TAU } from '../../core/math.ts';
import { makeRng, range } from '../../core/rng.ts';
import type { RngState } from '../../core/rng.ts';
import type { Vec } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { arena, doll, FAMILIES, HOLD, only, run } from './probe.test.ts';

/** Случайные пятёрки без наложений. one: угол и расстояние i-го от героя. */
function crowds(count: number, name: string, one: (rng: RngState, i: number) => [number, number]): Vec[][] {
  const rng = makeRng(11, name), list: Vec[][] = [];
  while (list.length < count) {
    const all = Array.from({ length: 5 }, (_, i) => { const [a, d] = one(rng, i); return { x: cos(a) * d, z: sin(a) * d }; });
    if (all.every((p, i) => all.every((o, j) => j <= i || hypot(o.x - p.x, o.z - p.z) >= 0.85))) list.push(all);
  }
  return list;
}

/**
 * Урон в секунду одной полной серией по каждой пятёрке, доля от меча. Бьёт настоящий удар, а ожидание между касаниями
 * пропущено: время берётся из событий swing, их верность и полный урон тления проверены по манекену.
 */
function shares(list: Vec[][]): Record<string, number> {
  const got: Record<string, number> = {};
  for (const id of FAMILIES) {
    const s = arena(id), me = s.hero.actor(), { hits, numbers } = data.melee[id];
    let damage = 0, time = 0;
    for (const at of list) {
      const dolls = at.map((p) => doll(s, p.x, p.z)), first = at.reduce((b, p) => (hypot(p.x, p.z) < hypot(b.x, b.z) ? p : b));
      const i = { ...HOLD, aimX: first.x, aimZ: first.z };
      for (let k = 0; k < hits.length; k++) {
        if (k === 0) time += only(run(s, 1, i), 'swing')[0].total;
        assert.equal(me.action!.step, k);
        me.action!.t = me.action!.windup;
        for (const e of only(run(s, 1), 'hit')) if (e.kind === 'melee') damage += e.amount / (numbers.now ?? 1);
        me.action!.t = me.action!.total - 1e-3;
        const next = only(run(s, 1, k < hits.length - 1 ? i : {}), 'swing');
        if (next.length) time += next[0].total;
      }
      for (const a of dolls) a.dead = true;
      s.place(me, 0, 0);
    }
    got[id] = damage / time;
  }
  return Object.fromEntries(FAMILIES.map((id) => [id, got[id] / got.sword]));
}

/** BALANCE, «Толпа из 5», доля от меча. */
const FIVE: Record<string, number> = { sword: 1, daggers: 0.6, hammer: 1.25, spear: 0.9, scythe: 1.3, axe: 1.1, censer: 1.2, gloves: 0.75 };
test('пять целей как в игре: трое вплотную, двое ждут в 3–5 м, в пределах 240°. Доля от меча по BALANCE до 8%', () => {
  const got = shares(crowds(3000, 'толпа', (rng, i) => [range(rng, -TAU / 3, TAU / 3), i < 3 ? range(rng, 0.9, 2.6) : range(rng, 3, 5)]));
  console.log('A', JSON.stringify(Object.fromEntries(Object.entries(got).map(([k,v])=>[k,[+v.toFixed(3),Math.round((v/FIVE[k]-1)*1000)/10]]))));
  for (const id of FAMILIES) assert.ok(Math.abs(got[id] / FIVE[id] - 1) < 0.08, `${id}: ${JSON.stringify(got)}`);
});

test('пятеро с одной стороны, 1–3 м: порядок семейств разумный, перчатки не хуже кинжалов', () => {
  const got = shares(crowds(1000, 'стена', (rng) => [range(rng, -TAU / 6, TAU / 6), range(rng, 1, 3)])), text = JSON.stringify(got);
  console.log('B', text);
  const order = ['daggers', 'gloves', 'spear', 'sword', 'axe'];
  for (let i = 1; i < order.length; i++) assert.ok(got[order[i]] >= got[order[i - 1]], `${order[i]}: ${text}`);
  for (const id of ['hammer', 'censer']) assert.ok(got[id] > got.axe && got[id] < got.scythe, `${id}: ${text}`);
});
