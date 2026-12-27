// node tools/level/map.ts [--level sample-1] [--seed 1] [--count 1] [--difficulty dusk] [--world forest|sample] [--pieces] [--out T17/name] [--columns 5]
// Draws maps of a level, floor (floor-7), camp (camp) or with --pieces all world chunks. Puts svg beside png.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import type { Difficulty, RunSpec, World5 } from '../../src/core/types.ts';
import { data } from '../../src/data/index.ts';
import { validatePiece, validateWorld } from '../../src/data/worlds/validate.ts';
import { build } from '../../src/sim/level/build.ts';
import { open, ROOT } from '../browser.ts';
import { bankOf } from './bank.ts';
import { drawMap, drawPiece } from './draw.ts';

const { values: o } = parseArgs({ options: { level: { type: 'string', default: '1-1' }, seed: { type: 'string', default: '1' }, count: { type: 'string', default: '1' }, difficulty: { type: 'string', default: 'dusk' }, world: { type: 'string', default: 'sample' }, pieces: { type: 'boolean', default: false }, out: { type: 'string', default: 'map' }, columns: { type: 'string', default: '4' } } });
const bank = bankOf(o.world), sheets: string[] = [];
if (o.pieces) {
  const list = Object.values(bank.pieces).filter((p) => p.world === (o.world === 'sample' ? 'forest' : o.world));
  for (const p of list) { const errors = validatePiece(p); p.layouts.forEach((_, i) => sheets.push(drawPiece(p, i, errors))); }
  for (const e of validateWorld((o.world === 'sample' ? 'forest' : o.world) as World5, list)) console.log(e);
} else {
  for (let i = 0; i < Number(o.count); i++) {
    const kind = o.level === 'camp' ? 'camp' : o.level.startsWith('floor') ? 'abyss' : 'campaign';
    const spec: RunSpec = { kind, level: o.level, difficulty: o.difficulty as Difficulty, power: data.levels[o.level]?.power.dusk ?? 1, seed: Number(o.seed) + i, conditions: [] };
    sheets.push(drawMap(build(spec, bank), `${o.level} seed ${spec.seed} ${o.difficulty}`));
  }
}
const out = resolve(ROOT, 'shots', o.out);
mkdirSync(dirname(out), { recursive: true });
sheets.forEach((s, i) => writeFileSync(`${out}${sheets.length > 1 ? `-${i + 1}` : ''}.svg`, s));
const { browser, page } = await open(1600, 1000);
try {
  await page.setContent(`<body style="margin:0;background:#000;display:grid;grid-template-columns:repeat(${Math.min(sheets.length, Number(o.columns))},auto);gap:8px;align-items:start;justify-content:start;width:max-content">${sheets.map((s) => `<div>${s}</div>`).join('')}</body>`);
  const box = await page.evaluate('[document.body.scrollWidth, document.body.scrollHeight]') as [number, number];
  await page.setViewportSize({ width: Math.min(8000, box[0]), height: Math.min(8000, box[1]) });
  await page.screenshot({ path: `${out}.png` });
  console.log(join(`${out}.png`));
} finally { await browser.close(); }
