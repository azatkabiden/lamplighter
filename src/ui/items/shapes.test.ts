// Layout of each state in all windows: called by layout and layout-camp. Shots: SHOTS=1 node --test src/ui/items/layout.test.ts src/ui/items/layout-camp.test.ts puts sheets into shots/T34.
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { states } from './page/states.ts';
import type { State } from './page/states.ts';
import { broken, each, go, page, problems, ROOT, shape } from './stand.test.ts';
import type { Shape } from './stand.test.ts';

const SHOTS = process.env.SHOTS, only = process.env.ONLY;
const SHAPES: Record<string, Shape> = { 1280: [1280, 720, 1, false], 1728: [1728, 1117, 1, false], 2560: [2560, 1440, 1, false], 1024: [1024, 600, 1, false], '1280-120': [1280, 720, 1.2, false], '1280-large': [1280, 720, 1.4, true] };

/** States of some in all windows. part: letter in the sheet name. */
export async function shapes(part: string, some: (s: State) => boolean): Promise<void> {
  const wrong: string[] = [], shots: Record<string, [string, string][]> = {};
  await each(async (s, page) => {
    await go(s.id, page);
    for (const [name, size] of Object.entries(SHAPES)) {
      await shape(page, size);
      wrong.push(...(await broken(page, ['1280', '1728', '2560'].includes(name))).map((b) => `${s.id} ${name}: ${b}`));
      if (SHOTS) (shots[name] ??= []).push([s.id, (await page.screenshot({ type: 'jpeg', quality: 88 })).toString('base64')]);
    }
    await page.setViewportSize({ width: 1280, height: 720 });
  }, some);
  if (SHOTS) {
    // Sheets of six: don't write shots to disk one by one.
    const dir = join(ROOT, only ? '.cache/T34/shots' : 'shots/T34'), rank = new Map(states.map((s, i) => [s.id, i]));
    mkdirSync(dir, { recursive: true });
    for (const [name, all] of Object.entries(shots)) {
      all.sort((a, b) => rank.get(a[0])! - rank.get(b[0])!);
      for (let i = 0; i < all.length; i += 6) {
        await page.setViewportSize({ width: 2560, height: 100 });
        await page.setContent(`<link rel="icon" href="data:,"><body style="margin:0;background:#000;display:grid;grid-template-columns:1fr 1fr;gap:8px">${all.slice(i, i + 6).map(([, d]) => `<img style="width:100%;display:block" src="data:image/jpeg;base64,${d}">`).join('')}`);
        await page.waitForFunction(() => [...document.images].every((n) => n.complete));
        await page.screenshot({ path: join(dir, `sheet_${name}_${part}${i / 6}.jpg`), type: 'jpeg', quality: 82, fullPage: true });
      }
    }
  }
  assert.deepEqual(wrong, []);
  assert.deepEqual(problems, []);
}
