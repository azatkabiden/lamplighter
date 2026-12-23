// Косвенный замер на Linux (SwiftShader): node tools/perf/run.ts [ref|new] w=1280 h=720 [names=часть имени] [series=3]
// cost вместо new: процессорное время кадра, как и у ref. q=low|medium|high, frames=6, crowd=40, set={"msaa":2}.
// prices=0|1|2: то же для трети выключателей, цена каждого против Высокого.
// Числа годятся только для сравнения между собой: видеокарта здесь ненастоящая.
import { cpuTime, launch, marks, needProbe, onNext, serve } from './browser.ts';
import type { BenchRow, OFF } from './bench.ts';
import type { QUALITY, SIMPLIFY } from '../../src/view/render/quality.ts';
import type { Probe } from './probe.ts';

type Switches = { probe: Probe; QUALITY: typeof QUALITY; SIMPLIFY: typeof SIMPLIFY; OFF: typeof OFF };

const p = new URLSearchParams(process.argv.slice(2).join('&')), w = +(p.get('w') ?? 1280), h = +(p.get('h') ?? 720);
if (!p.has('ref')) needProbe();
const { url, server } = await serve(), { browser, page, problems } = await launch(w, h);
try {
  if (p.has('ref')) {
    const done = new Promise<void>((ok) => onNext(ok));
    await page.goto(`${url}/ref?shot=${p.get('shot') ?? 0}&w=${w}&h=${h}&n=${p.get('series') ?? 3}&out=ref-time`);
    await done;
    console.log(`эталон: ${((marks[1] - marks[0]) / +(p.get('series') ?? 3)).toFixed(0)} мс процессорного времени на кадр`);
  } else if (p.has('cost') || p.has('prices')) {
    await page.goto(`${url}/dev/render.html?still=1&w=${w}&h=${h}&shot=${p.get('shot') ?? 0}&q=${p.get('q') ?? 'high'}`);
    await page.waitForFunction(() => (window as unknown as { __probe?: object }).__probe, null, { timeout: 60000 });
    const n = +(p.get('frames') ?? 6), cdp = await page.context().newCDPSession(page);
    await cdp.send('Performance.enable', { timeDomain: 'threadTicks' }); // такты потока: соседи по машине в них не попадают
    const script = async (): Promise<number> => (await cdp.send('Performance.getMetrics')).metrics.find((m) => m.name === 'TaskDuration')!.value * 1000;
    const crowd = +(p.get('crowd') ?? 0);
    if (crowd) await page.evaluate((c) => (window as unknown as { __probe: Switches }).__probe.probe.setCrowd(c), crowd);
    const draw = (count: number): Promise<void> => page.evaluate((count) => {
      const { probe } = (window as unknown as { __probe: Switches }).__probe;
      for (let i = 0; i < count; i++) { probe.frame(1 + i / 60); probe.view.sync(); }
    }, count);
    if (p.has('prices')) {
      const names = await page.evaluate(() => { const g = (window as unknown as { __probe: Switches }).__probe; return [...g.SIMPLIFY.map((s) => s.name), ...Object.keys(g.OFF)]; });
      const measure = async (name: string): Promise<number> => {
        await page.evaluate((name) => {
          const g = (window as unknown as { __probe: Switches }).__probe, high = g.QUALITY.high, s = g.SIMPLIFY.find((x) => x.name === name);
          g.probe.view.setQuality({ ...high, ...(s ? s.set(high) : g.OFF[name]) });
        }, name);
        await draw(5);
        const from = cpuTime();
        await draw(4);
        return (cpuTime() - from) / 4;
      };
      for (const name of names.filter((_, i) => i % 3 === +p.get('prices')!)) {
        // полный кадр рядом с каждым выключателем: загрузка машины плавает
        const full = await measure(''), cut = await measure(name), again = await measure('');
        console.log(`${(((full + again) / 2 - cut) / ((full + again) / 2) * 100).toFixed(0).padStart(4)}%  ${name}   (${full.toFixed(0)}, ${cut.toFixed(0)}, ${again.toFixed(0)} мс)`);
      }
    } else {
    if (p.has('set')) await page.evaluate((s) => { const v = (window as unknown as { __probe: Switches }).__probe.probe.view; v.setQuality({ ...v.quality, ...(JSON.parse(s) as object) }); }, p.get('set')!);
    await draw(6); // шейдеры и первая тень
    const from = cpuTime(), was = await script();
    await draw(n);
    const spent = cpuTime() - from, own = (await script()) - was;
    console.log(`новый, ${p.get('q') ?? 'high'}: ${(spent / n).toFixed(0)} мс процессорного времени на кадр ${p.get('set') ?? ''}, скрипт ${(own / n).toFixed(2)} мс`);
    }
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
