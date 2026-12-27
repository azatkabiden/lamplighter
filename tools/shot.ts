// node tools/shot.ts [url] [--size 1280x720] [--scale 1] [--out T01/name.png] [--wait ms] [--keys KeyD,KeyS] [--mouse x,y] [--hold ms] [--eval code] [--timeout ms]
// URL: https://…, file://… or a path inside the project: /?seed=3, /tools/demo.html. Without URL: the game itself.
import { mkdirSync } from 'node:fs';
import { dirname, join, resolve, sep } from 'node:path';
import { parseArgs } from 'node:util';
import { open, ROOT, serve } from './browser.ts';

const { values: o, positionals } = parseArgs({
  allowPositionals: true,
  options: Object.fromEntries(['size', 'scale', 'out', 'wait', 'keys', 'mouse', 'hold', 'eval', 'timeout'].map((k) => [k, { type: 'string' as const }])),
}) as { values: Record<string, string | undefined>; positionals: string[] };

const [width, height] = (o.size ?? '1280x720').split('x').map(Number);
if (!(width > 0 && height > 0)) throw new Error(`Size ${o.size}: expected something like 1280x720`);
const out = resolve(ROOT, 'shots', o.out ?? 'shot.png');
if (!out.startsWith(join(ROOT, 'shots') + sep)) throw new Error('Screenshots only into shots/');
const address = positionals[0] ?? '/?new';

const local = /^\w+:\/\//.test(address) ? null : await serve();
const { browser, page, problems } = await open(width, height, Number(o.scale ?? 1));
try {
  const timeout = Number(o.timeout ?? 60000);
  await page.goto(local ? new URL(address, local.url).href : address, { timeout });
  await page.waitForFunction(() => (window as { __ready?: boolean }).__ready === true, undefined, { timeout }).catch((e: Error) => { throw new Error(`The page did not set window.__ready: ${problems.join('\n') || e.message}`); });
  if (o.mouse) { const [x, y] = o.mouse.split(',').map(Number); await page.mouse.move(x, y); }
  const keys = o.keys?.split(',') ?? [];
  for (const k of keys) await page.keyboard.down(k);
  if (o.hold) await page.waitForTimeout(Number(o.hold));
  for (const k of keys) await page.keyboard.up(k);
  if (o.wait) await page.waitForTimeout(Number(o.wait));
  if (o.eval) console.log(JSON.stringify(await page.evaluate(o.eval)));
  mkdirSync(dirname(out), { recursive: true });
  await page.screenshot({ path: out });
  console.log(out);
} finally {
  await browser.close();
  await local?.close();
}
if (problems.length) { console.error(problems.join('\n')); process.exitCode = 1; }
