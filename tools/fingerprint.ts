// node tools/fingerprint.ts [ticks] [seed]: the same fight in Node and Chromium.
import { fight } from '../src/sim/examples/fingerprint.ts';
import { open, serve } from './browser.ts';

export async function compare(steps: number, seed: number): Promise<{ node: number[]; browser: number[]; kills: number }> {
  const own = fight(steps, seed);
  const server = await serve();
  // An unclosed server keeps the process from ending.
  const { browser, page } = await open().catch(async (e) => { await server.close(); throw e; });
  try {
    await page.goto(`${server.url}/@vite/client`);
    const theirs = await page.evaluate(async ([url, n, s]) => {
      const m = (await import(/* @vite-ignore */ url as string)) as typeof import('../src/sim/examples/fingerprint.ts');
      return m.fight(n as number, s as number).marks;
    }, [`${server.url}/src/sim/examples/fingerprint.ts`, steps, seed] as const);
    return { node: own.marks, browser: theirs, kills: own.kills };
  } finally {
    await browser.close();
    await server.close();
  }
}

if (import.meta.main) {
  const r = await compare(Number(process.argv[2] ?? 36000), Number(process.argv[3] ?? 7));
  const at = r.node.findIndex((v, i) => v !== r.browser[i]);
  console.log(`marks ${r.node.length}, killed ${r.kills}, Node result ${r.node.at(-1)}, Chromium ${r.browser.at(-1)}`);
  console.log(at < 0 && r.node.length === r.browser.length ? 'matched' : `diverged at mark ${at}`);
  process.exitCode = at < 0 ? 0 : 1;
}
