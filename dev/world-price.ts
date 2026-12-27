// Share of weather and water in frame time on SwiftShader: the same frame with our layers and without them, in turn. node dev/world-price.ts 'place=city&warm=0&weather=downpour' …
import { open, serve } from '../tools/browser.ts';

const server = await serve(), { browser, page, problems } = await open(960, 540);
page.setDefaultTimeout(120000);
for (const address of process.argv.slice(2)) {
  await page.goto(`${server.url}/dev/world.html?still=1&w=960&h=540&${address}`);
  await page.waitForFunction(() => (window as { __ready?: boolean }).__ready);
  const r = await page.evaluate(() => {
    type M = { visible: boolean; name: string };
    type W = { frame(dt: number): void; camera: object; scene: { focus: object; world: { meshes(): M[]; view: { render(c: object, f: object, dt: number): void; sync(): void } } } };
    const W = (window as unknown as { __world: W }).__world, { world } = W.scene, { view } = world;
    for (let i = 0; i < 5; i++) W.frame(1 / 60);
    const on = world.meshes().filter((m) => m.visible), time = (): number => { const t = performance.now(); view.render(W.camera, W.scene.focus, 0); view.sync(); return performance.now() - t; }, a: number[] = [], b: number[] = [];
    view.sync();
    for (let i = 0; i < 7; i++) { for (const m of on) m.visible = true; a.push(time()); for (const m of on) m.visible = false; b.push(time()); }
    const mid = (l: number[]): number => l.sort((x, y) => x - y)[l.length >> 1];
    const each: Record<string, string> = {};
    // one layer at a time: what it costs by itself
    for (const m of on) { const c: number[] = [], d: number[] = []; for (const x of on) x.visible = false; for (let i = 0; i < 4; i++) { m.visible = true; c.push(time()); m.visible = false; d.push(time()); } each[m.name] = `${Math.round(((mid(c) - mid(d)) / mid(d)) * 100)}%`; }
    return { each, with: Math.round(mid(a)), without: Math.round(mid(b)), share: Math.round((1 - mid(b) / mid(a)) * 100) + '%', calls: on.length };
  });
  console.log(address, JSON.stringify(r));
}
await browser.close();
if (problems.length) { console.error([...new Set(problems)].slice(0, 4).join('\n')); process.exitCode = 1; }
process.exit();
