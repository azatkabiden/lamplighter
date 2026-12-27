// Probe screenshot. node tools/perf/shot.ts out=name shot=0 q=high w=1280 h=720 crowd=0 n=4 [eval=code]
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { launch, needProbe, root, serve } from './browser.ts';

const p = new URLSearchParams(process.argv.slice(2).filter((a) => !a.startsWith('eval=')).join('&'));
const code = process.argv.find((a) => a.startsWith('eval='))?.slice(5);
const w = +(p.get('w') ?? 1280), h = +(p.get('h') ?? 720), n = +(p.get('n') ?? 0);
p.set('still', '1');
p.set('w', String(w));
p.set('h', String(h));
needProbe();
const { url, server } = await serve(), { browser, page, problems } = await launch(w, h);
type Probed = { __probe?: { probe: { frame(t: number, dt?: number): void; view: { sync(): void; stats(): object } } } };
try {
  await page.goto(`${url}/dev/render.html?${p}`);
  await page.waitForFunction(() => (window as unknown as Probed).__probe, null, { timeout: 200000 });
  if (code) { const said = await page.evaluate(code); if (said) console.log(said); }
  const r = await page.evaluate((n) => {
    const { probe } = (window as unknown as Probed).__probe!, s = (): number => performance.now();
    probe.frame(1);
    probe.view.sync();
    const t = s();
    for (let i = 0; i < n; i++) { probe.frame(1); probe.view.sync(); }
    const ms = (s() - t) / Math.max(1, n);
    probe.frame(1);
    return { ms, ...probe.view.stats(), png: document.querySelector('canvas')!.toDataURL('image/png') };
  }, n);
  const file = join(root, 'shots/T02', (p.get('out') ?? 'x') + '.png');
  mkdirSync(dirname(file), { recursive: true });
  const { png, ...stats } = r;
  writeFileSync(file, Buffer.from(png.split(',')[1], 'base64'));
  console.log(file, JSON.stringify(stats));
} finally {
  const real = problems.filter((t) => !t.includes('GPU stall due to ReadPixels'));
  if (real.length) { console.log(real.slice(0, 6).join('\n').slice(0, 5000)); process.exitCode = 1; }
  await browser.close();
  await server.close();
}
