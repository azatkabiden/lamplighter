// Протяжённые украшения: канаты, рельсы, мостики. Концы звеньев сходятся с опорами, соседями или берегами.
import { ok } from 'node:assert/strict';
import { test } from 'node:test';
import { data } from '../index.ts';
import type { PieceDef } from '../types.ts';

type PieceSpot = PieceDef['layouts'][number]['spots'][number];

type P = readonly [number, number];
const CABLES: Record<string, number> = { 'pass.cable': 4, 'pass.cable-short': 3.5 };
const BRIDGES: Record<string, number> = { 'forest.bridge': 2.5, 'forest.log-bridge': 3.1 };
const RAD = Math.PI / 180;

const name = (s: PieceSpot): string => s.tags?.find((t) => !t.includes('=')) ?? '';
/** Куда на карте смотрят оси X и Z модели украшения, повёрнутого на face. */
const axisX = (f: number): P => [Math.sin(f), -Math.cos(f)];
const axisZ = (f: number): P => [Math.cos(f), Math.sin(f)];
const go = (s: PieceSpot, a: P, k: number): P => [s.x + a[0] * k, s.z + a[1] * k];
const dist = (a: P, b: P): number => Math.hypot(a[0] - b[0], a[1] - b[1]);
const near = (a: P, list: readonly P[], far: number): boolean => list.some((b) => dist(a, b) <= far);
const at = (s: PieceSpot): string => `${name(s)} ${s.x},${s.z}@${Math.round((s.face ?? 0) / RAD)}`;

/** Наборы мест куска: общие с каждой расстановкой. */
const each = (check: (p: PieceDef, spots: PieceSpot[]) => void): void => {
  for (const p of Object.values(data.pieces)) for (const l of p.layouts) check(p, l.spots);
};
const decor = (spots: PieceSpot[], kinds: Record<string, unknown> | string): PieceSpot[] => spots.filter((s) => s.kind === 'decor' && (typeof kinds === 'string' ? name(s) === kinds : name(s) in kinds));

test('канат идёт от опоры до опоры или до соседнего звена, кабинка висит на нём', () => {
  each((p, spots) => {
    const pylons = spots.filter((s) => (s.kind === 'block' && name(s) === 'pass.pylon') || (s.kind === 'decor' && name(s) === 'pass.pylon-small')).map((s): P => [s.x, s.z]);
    const cables = decor(spots, CABLES).map((s) => ({ s, ends: [-1, 1].map((k) => go(s, axisX(s.face ?? 0), k * CABLES[name(s)])) }));
    for (const c of cables) {
      const others = cables.flatMap((o) => (o === c ? [] : o.ends));
      for (const e of c.ends) ok(near(e, pylons, 0.5) || near(e, others, 0.5), `${p.id}: ${at(c.s)} обрывается в ${e[0].toFixed(1)},${e[1].toFixed(1)}`);
    }
    for (const s of decor(spots, 'pass.cabin')) {
      const on = cables.some(({ ends: [a, b] }) => dist(a, [s.x, s.z]) + dist([s.x, s.z], b) - dist(a, b) < 0.01);
      ok(on, `${p.id}: ${at(s)} не на канате`);
    }
  });
});

test('поворот рельсов продолжает прямые пути, тупик стоит поперёк пути за его концом', () => {
  each((p, spots) => {
    // концы прямых путей и ось каждого
    const rails = p.grounds.filter((g) => g.kind === 'rail').flatMap((g) => {
      const [x, z, w, d] = g.at, along: P = w >= d ? [1, 0] : [0, 1];
      const ends: P[] = w >= d ? [[x, z + d / 2], [x + w, z + d / 2]] : [[x + w / 2, z], [x + w / 2, z + d]];
      return ends.map((e) => ({ e, along }));
    });
    for (const s of decor(spots, 'mines.rail-curve')) {
      const f = s.face ?? 0, x = axisX(f), z = axisZ(f);
      // дуга входит по X в точке (−0,5; −0,5) и выходит по Z в точке (0,5; 0,5)
      for (const [k, dir] of [[-0.5, x], [0.5, z]] as const) {
        const e: P = [s.x + (x[0] + z[0]) * k, s.z + (x[1] + z[1]) * k];
        ok(rails.some((r) => dist(r.e, e) < 0.2 && Math.abs(r.along[0] * dir[0] + r.along[1] * dir[1]) > 0.99), `${p.id}: ${at(s)} не сходится с путём в ${e[0].toFixed(1)},${e[1].toFixed(1)}`);
      }
    }
    for (const s of decor(spots, 'mines.buffer')) {
      const x = axisX(s.face ?? 0);
      const stops = rails.some((r) => dist(r.e, [s.x, s.z]) <= 1.2 && Math.abs(r.along[0] * x[0] + r.along[1] * x[1]) > 0.99 && (r.e[0] - s.x) * x[0] + (r.e[1] - s.z) * x[1] <= 0);
      ok(stops, `${p.id}: ${at(s)} не закрывает конец пути`);
    }
  });
});

test('мостик перекинут с берега на берег, камни брода идут цепью', () => {
  each((p, spots) => {
    const wet = ([x, z]: P): boolean => p.grounds.some((g) => ['deep', 'shallow', 'pit'].includes(g.kind) && x >= g.at[0] && x <= g.at[0] + g.at[2] && z >= g.at[1] && z <= g.at[1] + g.at[3]);
    for (const s of decor(spots, BRIDGES)) {
      const along = axisZ(s.face ?? 0), side = axisX(s.face ?? 0), half = BRIDGES[name(s)];
      for (const k of [-1, 1]) {
        ok(!wet(go(s, along, k * half)), `${p.id}: ${at(s)} не достаёт до берега`);
        // ручей бывает косым, поэтому вода ищется вдоль всего борта
        const [x, z] = go(s, side, k * 3);
        ok([-2, 0, 2].some((t) => wet([x + along[0] * t, z + along[1] * t])), `${p.id}: ${at(s)} стоит не поперёк воды`);
      }
    }
    const fords = decor(spots, 'swamp.ford').map((s): P => [s.x, s.z]), chain = fords.slice(0, 1);
    for (let i = 0; i < chain.length; i++) chain.push(...fords.filter((f) => !chain.includes(f) && dist(f, chain[i]) <= 4));
    ok(chain.length === fords.length, `${p.id}: брод разорван`);
  });
});
