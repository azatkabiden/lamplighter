// Edge shimmer: camera slides sideways by quarter screen points, count the share of points whose brightness jumps back and forth.
// Smooth picture motion doesn't count: the second difference of three adjacent frames is taken.
// node tools/perf/shimmer.ts [q=high,medium] [msaa=0|2] [shot=1] [w=2560 h=1440] [crop=x,y,width,height out=name] [mask=1: where it shimmers, red]
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { buildProbe } from './probe.ts';
import type { QUALITY, Level } from '../../src/view/render/quality.ts';
import { launch, needProbe, root, serve } from './browser.ts';

const p = new URLSearchParams(process.argv.slice(2).join('&')), w = +(p.get('w') ?? 2560), h = +(p.get('h') ?? 1440);
needProbe();
const { url, server } = await serve(), { browser, page } = await launch(w, h);
page.on('console', (m) => { if (m.type() === 'log') console.log(m.text()); });
type Page = { probe: ReturnType<typeof buildProbe>; QUALITY: typeof QUALITY };
try {
  await page.goto(`${url}/dev/render.html?still=1&w=${w}&h=${h}&shot=${p.get('shot') ?? 1}`);
  await page.waitForFunction(() => (window as unknown as { __probe?: Page }).__probe, null, { timeout: 200000 });
  const png = await page.evaluate(({ levels, msaa, crop, mask }) => {
    const { probe: { view, camera, home, focus, frame }, QUALITY } = (window as unknown as { __probe: Page }).__probe, canvas = document.querySelector('canvas')!;
    const flat = new OffscreenCanvas(canvas.width, canvas.height).getContext('2d', { willReadFrequently: true })!, side = [1, 0, 0].map((_, i) => camera.matrixWorld.elements[i]);
    const step = (2 * Math.tan((camera.fov * Math.PI) / 360) * home.distanceTo(focus)) / canvas.height / 4, out = document.createElement('canvas'), pen = out.getContext('2d')!;
    out.width = crop[2] * 12; out.height = crop[3] * 3 * levels.length;
    pen.imageSmoothingEnabled = false;
    levels.forEach((l, row) => {
      view.setQuality({ ...QUALITY[l as Level], ...(msaa === null ? {} : { msaa: msaa as 0 | 2 }) });
      const luma: Float32Array[] = [];
      for (let k = 0; k < 4; k++) {
        camera.position.set(home.x + side[0] * step * k, home.y + side[1] * step * k, home.z + side[2] * step * k);
        frame(1);
        flat.drawImage(canvas, 0, 0);
        const d = flat.getImageData(0, 0, canvas.width, canvas.height).data;
        luma.push(Float32Array.from({ length: d.length / 4 }, (_, i) => d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11));
        pen.drawImage(canvas, crop[0], crop[1], crop[2], crop[3], k * crop[2] * 3, row * crop[3] * 3, crop[2] * 3, crop[3] * 3);
      }
      const share = [6, 9, 12, 16, 20, 30].map((limit) => {
        let n = 0;
        for (let i = 0; i < luma[0].length; i++) if (Math.max(Math.abs(luma[0][i] - 2 * luma[1][i] + luma[2][i]), Math.abs(luma[1][i] - 2 * luma[2][i] + luma[3][i])) > limit) n++;
        return `>${limit}: ${((n / luma[0].length) * 100).toFixed(1)}%`;
      });
      if (mask) {
        const d = pen.createImageData(canvas.width, canvas.height);
        for (let i = 0; i < luma[0].length; i++) { const jump = Math.max(Math.abs(luma[0][i] - 2 * luma[1][i] + luma[2][i]), Math.abs(luma[1][i] - 2 * luma[2][i] + luma[3][i])); d.data.set([jump * 8, luma[0][i] / 2, luma[0][i] / 2, 255], i * 4); }
        out.width = canvas.width; out.height = canvas.height;
        pen.putImageData(d, 0, 0);
      }
      console.log(`${l} msaa ${view.quality.msaa}  ${share.join('  ')}`);
    });
    return out.toDataURL('image/png');
  }, { mask: p.has('mask'), levels: (p.get('q') ?? 'high,medium').split(','), msaa: p.has('msaa') ? +p.get('msaa')! : null, crop: (p.get('crop') ?? '900,980,170,120').split(',').map(Number) });
  mkdirSync(join(root, 'shots/T02'), { recursive: true });
  if (p.has('out')) writeFileSync(join(root, 'shots/T02', p.get('out') + '.png'), Buffer.from(png.split(',')[1], 'base64'));
} finally {
  await browser.close();
  await server.close();
}
