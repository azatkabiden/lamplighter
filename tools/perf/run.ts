// Косвенный замер на Linux (SwiftShader): node tools/perf/run.ts [ref|new] w=1280 h=720 [names=часть имени] [series=3]
// Числа годятся только для сравнения между собой: видеокарта здесь ненастоящая.
import { launch, onNext, serve } from './browser.ts';
import type { BenchRow } from './bench.ts';

const p = new URLSearchParams(process.argv.slice(2).join('&')), w = +(p.get('w') ?? 1280), h = +(p.get('h') ?? 720);
const { url, server } = await serve(), { browser, page, problems } = await launch(w, h);
try {
  if (p.has('ref')) {
    const done = new Promise<void>((ok) => onNext(ok));
    await page.goto(`${url}/ref?shot=${p.get('shot') ?? 0}&w=${w}&h=${h}&n=${p.get('series') ?? 3}&out=ref-time`);
    await done;
  } else {
    await page.goto(`${url}/dev/render.html?still=1&w=${w}&h=${h}&shot=${p.get('shot') ?? 0}`);
    await page.waitForFunction(() => (window as unknown as { __probe?: object }).__probe, null, { timeout: 60000 });
    const rows = await page.evaluate(([series, names]) => (window as unknown as { __probe: { benchmark: (s: number, n: string) => Promise<BenchRow[]> } }).__probe.benchmark(+series, names), [p.get('series') ?? '3', p.get('names') ?? ''] as const);
    for (const r of rows) console.log(`${r.ms.toFixed(0).padStart(6)} мс  ±${Math.round(r.spread * 50)}%  скрипт ${r.cpu.toFixed(1)}  вызовов ${r.calls}  треугольников ${(r.triangles / 1000).toFixed(0)}к  ${r.name}`);
  }
} finally {
  const real = problems.filter((t) => !t.includes('GPU stall due to ReadPixels'));
  if (real.length) { console.log(real.slice(0, 6).join('\n').slice(0, 5000)); process.exitCode = 1; }
  await browser.close();
  await server.close();
}
