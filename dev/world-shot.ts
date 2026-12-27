// T23 shots in one browser. node dev/world-shot.ts name 'place=pass&warm=0' [name 'url#code' …]; size: SIZE=1280x720; frames before the shot: FRAMES=20
// Cold/warm sheet: 'url ++ url', under each frame a close-up of the middle with the hero.
// Code after # runs before scrolling: in it s is the scene, W is __world. Storyboard: STRIP=8:0.25 (frames:step, s), window CROP=x,y,w,h
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { open, ROOT, serve } from '../tools/browser.ts';

const args = process.argv.slice(2), [w, h] = (process.env.SIZE ?? '1280x720').split('x').map(Number), frames = Number(process.env.FRAMES ?? 20), strip = process.env.STRIP?.split(':').map(Number) ?? [1, 0];
const crop = process.env.CROP?.split(',').map(Number) ?? [0, 0, w, h], dir = join(ROOT, 'shots/T23');
mkdirSync(dir, { recursive: true });
const server = await serve(), { browser, page, problems } = await open(w, h);
page.setDefaultTimeout(240000);
try {
  for (let i = 0; i < args.length; i += 2) {
    const pngs: string[] = [];
    for (const one of args[i + 1].split(' ++ ')) {
    const [address, code = ''] = one.split('#');
    await page.goto(`${server.url}/dev/world.html?still=1&w=${w}&h=${h}&${address}`);
    await page.waitForFunction(() => (window as { __ready?: boolean }).__ready, null, { timeout: 240000 }).catch((e: Error) => { throw new Error(problems.join('\n') || e.message); });
    const r = await page.evaluate(({ code, frames, strip, crop }) => {
      type W = { scene: { world: { view: { sync(): void; stats(): object }; cost(): object } }; frame(dt: number): void };
      const W = (window as unknown as { __world: W }).__world, cost: unknown[] = [];
      new Function('W', 's', code)(W, W.scene);
      const n = strip[0], cols = n > 1 ? 4 : 1, out = document.createElement('canvas'), source = document.querySelector('canvas')!, k = n > 1 ? 0.5 : 1;
      out.width = crop[2] * k * cols; out.height = crop[3] * k * Math.ceil(n / cols);
      const c = out.getContext('2d')!;
      for (let i = 0; i < frames; i++) W.frame(1 / 30);
      for (let i = 0; i < n; i++) {
        if (i) W.frame(strip[1]); 
        c.drawImage(source, crop[0], crop[1], crop[2], crop[3], (i % cols) * crop[2] * k, Math.floor(i / cols) * crop[3] * k, crop[2] * k, crop[3] * k);
      }
      cost.push(W.scene.world.view.stats(), W.scene.world.cost());
      return { png: out.toDataURL('image/jpeg', 0.9), cost };
    }, { code, frames, strip, crop });
    pngs.push(r.png);
    console.log(args[i], JSON.stringify(r.cost));
    }
    const sheet = pngs.length < 2 ? pngs[0] : await page.evaluate(async ({ pngs, w, h }) => {
      const out = document.createElement('canvas'), c = out.getContext('2d')!;
      out.width = w * pngs.length; out.height = h * 2;
      for (const [k, src] of pngs.entries()) { const im = new Image(); im.src = src; await im.decode(); c.drawImage(im, k * w, 0); c.drawImage(im, w * 0.27, h * 0.24, w * 0.5, h * 0.5, k * w, h, w, h); }
      return out.toDataURL('image/jpeg', 0.88);
    }, { pngs, w, h });
    writeFileSync(join(dir, `${args[i]}.jpg`), Buffer.from(sheet.split(',')[1], 'base64'));
  }
} finally {
  await browser.close();
  await server.close();
}
if (problems.length) { console.error([...new Set(problems)].slice(0, 5).join('\n').slice(0, 4000)); process.exitCode = 1; }
// The dev server occasionally fails to close by itself.
process.exit();
