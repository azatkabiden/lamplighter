// Flicker and script cost. node dev/world-motion.ts [places, comma separated]
// Flicker: share of pixels that over three adjacent frames (1/60 s) jumped there and back by more than 20 of 255.
import { open, serve } from '../tools/browser.ts';

const places = (process.argv[2] ?? 'forest,swamp,mines,pass,city').split(','), server = await serve(), { browser, page, problems } = await open(640, 360);
page.setDefaultTimeout(120000);
try {
  for (const place of places) for (const warm of [0, 1]) {
    await page.goto(`${server.url}/dev/world.html?still=1&w=640&h=360&place=${place}&warm=${warm}`);
    await page.waitForFunction(() => (window as { __ready?: boolean }).__ready);
    const r = await page.evaluate(() => {
      type W = { frame(dt: number): void; scene: { focus: object; state: object; world: { update(s: object, f: object, dt: number): void; air: Record<string, number> } } };
      const W = (window as unknown as { __world: W }).__world, w = W.scene.world, c = document.createElement('canvas'), source = document.querySelector('canvas')!;
      c.width = 640; c.height = 360;
      const x = c.getContext('2d', { willReadFrequently: true })!, grab = (): Uint8ClampedArray => { W.frame(1 / 60); x.drawImage(source, 0, 0); return x.getImageData(0, 0, 640, 360).data; };
      for (let i = 0; i < 3; i++) W.frame(1 / 60);
      let a = grab(), b = grab(), flips = 0, move = 0;
      const n = 8;
      for (let k = 0; k < n; k++) {
        const d = grab();
        for (let i = 1; i < d.length; i += 4) { const p = b[i] - a[i], q = d[i] - b[i]; if (p * q < 0 && Math.min(Math.abs(p), Math.abs(q)) > 20) flips++; move += Math.abs(q); }
        a = b; b = d;
      }
      const heap = (performance as unknown as { memory: { usedJSHeapSize: number } }).memory, h0 = heap.usedJSHeapSize, t0 = performance.now(), N = 20000;
      for (let i = 0; i < N; i++) w.update(W.scene.state, W.scene.focus, 1 / 60);
      const ms = (performance.now() - t0) / N;
      return { flips: ((flips / n / 230400) * 100).toFixed(3) + '%', move: (move / n / 230400).toFixed(2), updateMs: +ms.toFixed(4), heapPerFrame: Math.round((heap.usedJSHeapSize - h0) / N), air: Object.entries(w.air).filter(([, v]) => v > 0.01).map(([k, v]) => `${k} ${v.toFixed(2)}`).join(' ') };
    });
    console.log(place, warm, JSON.stringify(r));
  }
} finally { await browser.close(); await server.close(); }
if (problems.length) { console.error([...new Set(problems)].slice(0, 4).join('\n')); process.exitCode = 1; }
// The dev server occasionally fails to close by itself.
process.exit();
