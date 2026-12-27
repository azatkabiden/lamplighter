// F2 reference on Linux. node tools/perf/ref.ts dump | node tools/perf/ref.ts shot=0 w=1280 h=720 n=2 out=ref-0
import { launch, onNext, serve } from './browser.ts';

const args = process.argv.slice(2);
const queries = args[0] === 'dump' ? ['shot=0&dump=1', 'shot=1&dump=1'] : [args.join('&')];
const { url, server } = await serve();
for (const q of queries) {
  const p = new URLSearchParams(q);
  const { browser, page, problems } = await launch(+(p.get('w') ?? 1280), +(p.get('h') ?? 720));
  const done = new Promise<void>((ok) => onNext(ok));
  await page.goto(`${url}/ref?${q}`);
  await done;
  if (problems.length) console.log(problems.join('\n').slice(0, 2000));
  await browser.close();
}
await server.close();
