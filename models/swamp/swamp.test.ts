import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { test } from 'node:test';
import { data } from '../../src/data/index.ts';
import { byId } from '../../src/data/units.ts';
import { sampleOf } from '../../src/data/worlds/sample/index.ts';
import { starter } from '../../src/sim/loot/index.ts';
import { createSim, newProfile } from '../../src/sim/sim.ts';
import { makePlan, ROW, scatter } from '../../src/view/stage/plan.ts';
import { placeModels } from '../../src/view/stage/fill.ts';
import { look } from '../../src/view/worlds/swamp/index.ts';

// map of test pieces: it has roads, water, boardwalks and rocks, whatever the world itself draws
for (const id of Object.keys(data.pieces)) delete (data.pieces as Record<string, unknown>)[id];
Object.assign(data.pieces, byId(sampleOf('swamp')));

const place = look.places!.swamp!, W = 'swamp';
const mapOf = (level: string) => createSim({ kind: 'campaign', level, difficulty: 'dusk', power: 1, seed: 1, conditions: [] } as never, starter(newProfile())).map;
/** All model names from the description, at any depth. */
function names(v: unknown, out = new Set<string>()): Set<string> {
  if (typeof v === 'string') { if (/^(swamp|mines|forest|common)\/[\w-]+$/.test(v)) out.add(v); } else if (v && typeof v === 'object') Object.values(v).forEach((x) => names(x, out));
  return out;
}

test('world models are baked, none extra, weight up to 6 MB', () => {
  const all = names(look), dir = `public/models/${W}`, baked = readdirSync(dir);
  for (const m of placeModels(place)) all.add(m);
  assert.deepEqual([...all].filter((m) => !existsSync(`public/models/${m}.bin`)), []);
  assert.deepEqual(baked.map((f) => `${W}/${f.replace('.bin', '')}`).filter((m) => !all.has(m)), []);
  assert.ok(baked.reduce((n, f) => n + statSync(`${dir}/${f}`).size, 0) < 6e6);
});

test('names from the header and world entry match', () => {
  const head = readFileSync(`src/view/worlds/${W}/index.ts`, 'utf8').split('\nimport ')[0], own = [look.props, look.walls, look.decor].flatMap((r) => Object.keys(r ?? {})).filter((k) => k.startsWith(`${W}.`) && !k.includes('@'));
  const said = new Set(head.match(new RegExp(`\\b${W}\\.[a-z][\\w-]*(?:\\.[a-z0-9]+)*`, 'g')));
  assert.ok(own.length > 25);
  assert.deepEqual([...said].filter((k) => !own.includes(k)), []);
  assert.deepEqual(own.filter((k) => !said.has(k)), []);
});

test('tall things stand only in walls and beyond the edge, no grass on road or decking', () => {
  for (const id of ['2-1', '2-2', '2-3']) {
    const map = mapOf(id), plan = makePlan(map);
    let tall = 0;
    assert.ok(map.grounds.length > 2);
    place.scatter!.forEach((l, n) => {
      const rows = scatter(plan, l, 1 + n * 31, 1);
      for (let i = 0; i < rows.length; i += ROW) {
        const x = rows[i], z = rows[i + 1], at = `${id} ${String(l.model)}: ${x.toFixed(1)} ${z.toFixed(1)}`;
        if ((l.height ?? 1) > 3) { tall++; assert.ok(plan.at(plan.road, x, z) > 1.2 && plan.at(plan.water, x, z) > 0, `on road or in water, ${at}`); assert.ok(plan.at(plan.wall, x, z) < 0.3 || plan.at(plan.outside, x, z) > 0, `in the middle of the clearing, ${at}`); }
        if (l.grass) { assert.ok(plan.at(plan.road, x, z) > 0.7, `grass on the road, ${at}`); for (const g of map.grounds) if (g.kind === 'floor' || g.kind === 'rail') { const c = Math.cos(g.face), s = Math.sin(g.face), dx = x - g.x, dz = z - g.z; assert.ok(Math.abs(dx * c + dz * s) > g.hw || Math.abs(dz * c - dx * s) > g.hd, `grass on decking, ${at}`); } }
      }
    });
    assert.ok(tall > 40, `${id}: tall ones ${tall}`);
  }
});
