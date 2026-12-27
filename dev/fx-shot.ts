// Storyboards in one browser: node dev/fx-shot.ts [--warm 0,1] [--only sword,axe] [--how '{"lessFlashes":true}'] [--tag name] [--scale 1] [--q high]; crowd: the "everything at once" scene
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { open, ROOT, serve } from '../tools/browser.ts';

const { values: o } = parseArgs({ options: Object.fromEntries(['warm', 'only', 'how', 'tag', 'scale', 'q', 'cols', 'shots', 'eval'].map((k) => [k, { type: 'string' as const }])) }) as { values: Record<string, string | undefined> };
const dir = join(ROOT, 'shots/T29'), server = await serve(), { browser, page, problems } = await open(960, 540);
mkdirSync(dir, { recursive: true });
page.setDefaultTimeout(600000);
try {
  for (const warm of (o.warm ?? '0,1').split(',')) {
    await page.goto(`${server.url}/dev/fx.html?still=1&warm=${warm}&q=${o.q ?? 'high'}`);
    await page.waitForFunction(() => (window as { __ready?: boolean }).__ready, null, { timeout: 180000 }).catch((e: Error) => { throw new Error(problems.join('\n') || e.message); });
    const names = o.only?.split(',') ?? await page.evaluate(() => [...Object.keys((window as unknown as { __fx: { SCENES: object } }).__fx.SCENES), 'crowd']);
    for (const name of names) {
      const r = await page.evaluate(({ name, how, scale, cols, shots, code }) => {
        type G = { stage: { sheet(n: string, s: object, h: object, c: number, k: number): HTMLCanvasElement; fx: { stats(): object }; view: { stats(): object } }; SCENES: Record<string, { size?: number[] }>; CROWD: object };
        const g = (window as unknown as { __fx: G }).__fx, s = name === 'crowd' ? g.CROWD : g.SCENES[name], size = (s as { size?: number[] }).size ?? [470, 390], wide = size[0] > 900;
        if (!s) throw new Error(`no scene ${name}`);
        const c = g.stage.sheet(name, shots ? { ...s, shots } : s, how, cols || (size[0] > 1000 ? 3 : 4), scale || (name === 'crowd' ? 1 : size[0] > 1500 ? 0.4 : size[0] > 1000 ? 0.55 : wide ? 0.55 : size[0] > 600 ? 0.75 : 1));
        return { jpg: c.toDataURL('image/jpeg', 0.74), stats: { ...g.stage.fx.stats(), all: g.stage.view.stats() }, extra: code ? new Function('g', `return ${code}`)(g) as unknown : undefined };
      }, { name, how: JSON.parse(o.how ?? '{}') as object, scale: Number(o.scale ?? 0), cols: Number(o.cols ?? 0), shots: o.shots?.split(',').map(Number), code: o.eval });
      const file = join(dir, `${name}${o.tag ? '-' + o.tag : ''}-${warm === '1' ? 'warm' : 'cold'}.jpg`);
      writeFileSync(file, Buffer.from(r.jpg.split(',')[1], 'base64'));
      console.log(file.slice(ROOT.length + 1), JSON.stringify(r.stats), r.extra ?? '');
    }
  }
} catch (e) { problems.push(String(e)); } finally { await browser.close(); await server.close(); }
if (problems.length) { console.error([...new Set(problems)].slice(0, 6).join('\n').slice(0, 5000)); process.exitCode = 1; }
