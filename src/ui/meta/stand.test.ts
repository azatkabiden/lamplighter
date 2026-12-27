// Folder's shared stand: its own page in real Chromium. Checks nothing itself, each file calls stand() and runs in its own process.
import { rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { after, before } from 'node:test';
import type { Browser, Page } from 'playwright-core';
import { launch } from '../kit/chrome.test.ts';
import { createServer } from 'vite';
import type { ViteDevServer } from 'vite';

/** Preview page. The ui layer takes only types from sim, so the test brings it the world. */
const html = `<!doctype html><html lang="en"><meta charset="utf-8"><link rel="icon" href="data:,"><title>UI: long-term</title>
<style>html,body{margin:0;height:100%;overflow:hidden;background:#0c101c url(/references/img/F2-0.jpg) center/cover no-repeat}#pick{position:fixed;left:8px;top:8px;z-index:99}</style>
<script type="module">
import { makeItem, starter } from '/src/sim/loot/index.ts';
import { createSim, newProfile } from '/src/sim/sim.ts';
import { start } from '/src/ui/meta/page/index.ts';
start({ createSim, newProfile, starter, makeItem });
</script></html>`;

export const ROOT = resolve(import.meta.dirname, '../../..');
/** Errors and warnings of all pages of the file. */
export const problems: string[] = [];
/** The machine's network changed mid-load and Chromium aborted it: reload the page. Other errors aren't forgiven. */
const cut = new WeakSet<Page>(), CUT = 'net::ERR_NETWORK_CHANGED';
let server: ViteDevServer, browser: Browser, url = '';
export let page: Page;
/** Second page: layout measured on two at once. */
export let spare: Page;

export async function open(): Promise<Page> {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  p.setDefaultTimeout(8000);
  p.on('pageerror', (e) => problems.push(e.message));
  p.on('console', (m) => { if (m.text().includes(CUT)) cut.add(p); else if (m.type() === 'error' || m.type() === 'warning') problems.push(m.text()); });
  await p.route('**/meta.html*', (r) => r.fulfill({ contentType: 'text/html', body: html }));
  return p;
}
export function stand(): void {
  const cache = `.cache/T36/${process.pid}`;
  before(async () => {
    server = await createServer({ root: ROOT, configFile: join(ROOT, 'vite.config.ts'), cacheDir: cache, logLevel: 'error', optimizeDeps: { noDiscovery: true, entries: [] }, server: { host: '127.0.0.1', port: 0, hmr: false, watch: null } });
    await server.listen();
    url = server.resolvedUrls!.local[0].replace(/\/$/, '');
    browser = await launch();
    page = await open();
    spare = await open();
  });
  after(async () => { await browser?.close(); await server?.close(); rmSync(join(ROOT, cache), { recursive: true, force: true }); });
}
export async function go(query: string, on = page): Promise<void> {
  for (let left = 5; ; left--) {
    cut.delete(on);
    const lost = await on.goto(`${url}/meta.html?bare&state=${query}`, { timeout: 40_000 }).then(() => null, (e: Error) => e);
    if (lost && !lost.message.includes(CUT)) throw lost;
    for (let i = 0; i < 400 && !cut.has(on) && !lost; i++) { if (await on.evaluate(() => (window as any).__ready === true)) return; await on.waitForTimeout(50); }
    if (!left || (!lost && !cut.has(on))) throw new Error(`page not ready: ${query} ${lost ?? ''} ${problems.join('; ')}`);
  }
}
/** Own page with stopped clock: timers and performance.now advance only from pass(ms). Machine load doesn't affect the outcome. */
export async function stopped(query: string, body: (pass: (ms: number) => Promise<void>) => Promise<void>): Promise<void> {
  const was = page;
  page = await open();
  try {
    await page.clock.install();
    await go(query);
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 60_000));
    await body((ms) => page.clock.runFor(ms));
  } finally { await page.close(); page = was; }
}
/** Page expression: ui is window.__ui. */
export const run = <T = any>(f: (ui: any, a: any) => T | Promise<T>, a?: unknown): Promise<T> => page.evaluate(([code, arg]) => (0, eval)(`(${code})`)((window as any).__ui, arg), [f.toString(), a] as [string, unknown]) as Promise<T>;
export const focused = (): Promise<string> => page.evaluate(() => { const a = document.activeElement as HTMLElement | null; return a?.dataset.key ?? a?.textContent ?? ''; });
/** Trial number under selection. */
export const trial = (): Promise<string | undefined> => page.evaluate(() => (document.activeElement as HTMLElement).dataset.trial);
export const top = (): Promise<string> => run((ui) => ui.screens.top?.id ?? '');
export const sent = (): Promise<unknown[]> => run((ui) => ui.sent);
export const press = async (...keys: string[]): Promise<void> => { for (const k of keys) await page.keyboard.press(k); };
/** Node words joined by a bar, plain spaces. A leaving screen doesn't count. */
export const text = (sel: string): Promise<string> => page.evaluate((q) => [...document.querySelectorAll(q)].filter((n) => !n.closest('.leaving')).map((n) => n.textContent).join(' | ').replaceAll('\u00a0', ' '), sel);

/** Labels outside window, wider than their box, smaller than 14, over neighbors; bottom buttons not visible. */
export const broken = (on: Page): Promise<string[]> => on.evaluate(() => {
  for (const a of document.getAnimations()) if (a.effect?.getComputedTiming().endTime !== Infinity) a.finish();
  const bad: string[] = [], shown = [...document.querySelectorAll('.screen')].at(-1)!, walk = document.createTreeWalker(shown, NodeFilter.SHOW_TEXT), range = document.createRange();
  while (walk.nextNode()) {
    const node = walk.currentNode, box = node.parentElement!, text = node.textContent!.trim();
    if (!text || box.closest('[hidden]')) continue;
    range.selectNodeContents(node);
    const r = range.getBoundingClientRect();
    if (!r.width) continue;
    const rolls = box.closest('.body,[data-roll]'), zoom = (box as any).currentCSSZoom ?? 1, size = parseFloat(getComputedStyle(box).fontSize) * zoom;
    if (r.left < -1 || r.right > innerWidth + 1 || (!rolls && (r.top < -1 || r.bottom > innerHeight + 1))) bad.push(`off window: ${text}`);
    const frame = box.closest('button,.key,.paper,.way,.medal,.fact,.condition,.floor,.panel')?.getBoundingClientRect();
    if (frame && (r.left < frame.left - 1 || r.right > frame.right + 1)) bad.push(`wider than frame: ${text}`);
    if (size < 13.9) bad.push(`small ${size.toFixed(1)}: ${text}`);
  }
  for (const e of shown.querySelectorAll<HTMLElement>('.body,[data-roll],.row,.fact,.fact>span,.medal,.floor')) if (e.scrollWidth > e.clientWidth + 1) bad.push(`sideways: ${e.className} ${e.textContent!.slice(0, 40)}`);
  for (const e of shown.querySelectorAll('.fact')) if (e.getBoundingClientRect().right > e.closest('.way,.paper')!.getBoundingClientRect().right - 8) bad.push(`past the sheet frame: ${e.textContent}`);
  for (const e of shown.querySelectorAll('.row,.fact,.floor,.medal,.ware .deal')) {
    const kids = [...e.children].map((k) => k.getBoundingClientRect()).filter((k) => k.width);
    kids.forEach((a, i) => kids.slice(i + 1).forEach((b) => { if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2) bad.push(`overlapping: ${e.textContent!.slice(0, 50)}`); }));
  }
  for (const b of shown.querySelectorAll('.foot button')) { const r = b.getBoundingClientRect(); if (r.bottom > innerHeight || r.top < 0) bad.push(`bottom not visible: ${b.textContent}`); }
  // Selection in view: not below its scroll edge.
  const now = document.activeElement as HTMLElement, roll = now.closest('[data-roll]') ?? now.closest('.body');
  if (!shown.contains(now)) bad.push('no focus');
  else if (roll) { const a = now.getBoundingClientRect(), b = roll.getBoundingClientRect(); if (a.top < b.top - 2 || a.bottom > b.bottom + 2) bad.push(`focus below edge: ${now.textContent}`); }
  return bad;
});
