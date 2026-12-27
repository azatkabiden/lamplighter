// Elongated decorations: ropes, rails, footbridges. Link ends meet supports, neighbors or banks.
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
/** Where on the map the X and Z axes of a decoration model turned by face point. */
const axisX = (f: number): P => [Math.sin(f), -Math.cos(f)];
const axisZ = (f: number): P => [Math.cos(f), Math.sin(f)];
const go = (s: PieceSpot, a: P, k: number): P => [s.x + a[0] * k, s.z + a[1] * k];
const dist = (a: P, b: P): number => Math.hypot(a[0] - b[0], a[1] - b[1]);
const near = (a: P, list: readonly P[], far: number): boolean => list.some((b) => dist(a, b) <= far);
const at = (s: PieceSpot): string => `${name(s)} ${s.x},${s.z}@${Math.round((s.face ?? 0) / RAD)}`;

/** Piece spot sets: common with each layout. */
const each = (check: (p: PieceDef, spots: PieceSpot[]) => void): void => {
  for (const p of Object.values(data.pieces)) for (const l of p.layouts) check(p, l.spots);
};
const decor = (spots: PieceSpot[], kinds: Record<string, unknown> | string): PieceSpot[] => spots.filter((s) => s.kind === 'decor' && (typeof kinds === 'string' ? name(s) === kinds : name(s) in kinds));

test('a cable runs pylon to pylon or to the next link, the car hangs on it', () => {
  each((p, spots) => {
    const pylons = spots.filter((s) => (s.kind === 'block' && name(s) === 'pass.pylon') || (s.kind === 'decor' && name(s) === 'pass.pylon-small')).map((s): P => [s.x, s.z]);
    const cables = decor(spots, CABLES).map((s) => ({ s, ends: [-1, 1].map((k) => go(s, axisX(s.face ?? 0), k * CABLES[name(s)])) }));
    for (const c of cables) {
      const others = cables.flatMap((o) => (o === c ? [] : o.ends));
      for (const e of c.ends) ok(near(e, pylons, 0.5) || near(e, others, 0.5), `${p.id}: ${at(c.s)} ends at ${e[0].toFixed(1)},${e[1].toFixed(1)}`);
    }
    for (const s of decor(spots, 'pass.cabin')) {
      const on = cables.some(({ ends: [a, b] }) => dist(a, [s.x, s.z]) + dist([s.x, s.z], b) - dist(a, b) < 0.01);
      ok(on, `${p.id}: ${at(s)} not on the cable`);
    }
  });
});

test('a rail bend continues straight tracks, a buffer stands across the track past its end', () => {
  each((p, spots) => {
    // ends of straight tracks and each one's axis
    const rails = p.grounds.filter((g) => g.kind === 'rail').flatMap((g) => {
      const [x, z, w, d] = g.at, along: P = w >= d ? [1, 0] : [0, 1];
      const ends: P[] = w >= d ? [[x, z + d / 2], [x + w, z + d / 2]] : [[x + w / 2, z], [x + w / 2, z + d]];
      return ends.map((e) => ({ e, along }));
    });
    for (const s of decor(spots, 'mines.rail-curve')) {
      const f = s.face ?? 0, x = axisX(f), z = axisZ(f);
      // the arc enters along X at (−0.5; −0.5) and leaves along Z at (0.5; 0.5)
      for (const [k, dir] of [[-0.5, x], [0.5, z]] as const) {
        const e: P = [s.x + (x[0] + z[0]) * k, s.z + (x[1] + z[1]) * k];
        ok(rails.some((r) => dist(r.e, e) < 0.2 && Math.abs(r.along[0] * dir[0] + r.along[1] * dir[1]) > 0.99), `${p.id}: ${at(s)} does not meet the track at ${e[0].toFixed(1)},${e[1].toFixed(1)}`);
      }
    }
    for (const s of decor(spots, 'mines.buffer')) {
      const x = axisX(s.face ?? 0);
      const stops = rails.some((r) => dist(r.e, [s.x, s.z]) <= 1.2 && Math.abs(r.along[0] * x[0] + r.along[1] * x[1]) > 0.99 && (r.e[0] - s.x) * x[0] + (r.e[1] - s.z) * x[1] <= 0);
      ok(stops, `${p.id}: ${at(s)} does not close the track end`);
    }
  });
});

test('bridge spans bank to bank, ford stones form a chain', () => {
  each((p, spots) => {
    const wet = ([x, z]: P): boolean => p.grounds.some((g) => ['deep', 'shallow', 'pit'].includes(g.kind) && x >= g.at[0] && x <= g.at[0] + g.at[2] && z >= g.at[1] && z <= g.at[1] + g.at[3]);
    for (const s of decor(spots, BRIDGES)) {
      const along = axisZ(s.face ?? 0), side = axisX(s.face ?? 0), half = BRIDGES[name(s)];
      for (const k of [-1, 1]) {
        ok(!wet(go(s, along, k * half)), `${p.id}: ${at(s)} does not reach the bank`);
        // a stream may be slanted, so water is searched along the whole side
        const [x, z] = go(s, side, k * 3);
        ok([-2, 0, 2].some((t) => wet([x + along[0] * t, z + along[1] * t])), `${p.id}: ${at(s)} does not stand across water`);
      }
    }
    const fords = decor(spots, 'swamp.ford').map((s): P => [s.x, s.z]), chain = fords.slice(0, 1);
    for (let i = 0; i < chain.length; i++) chain.push(...fords.filter((f) => !chain.includes(f) && dist(f, chain[i]) <= 4));
    ok(chain.length === fords.length, `${p.id}: ford broken`);
  });
});
