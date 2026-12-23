// Общий стенд: страница app/story/page.ts в настоящем Chromium. Сам ничего не проверяет, каждый файл зовёт stand() и идёт своим процессом.
import { existsSync, rmSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { after, before } from 'node:test';
import { chromium } from 'playwright-core';
import type { Browser, Page } from 'playwright-core';
import { createServer } from 'vite';
import type { ViteDevServer } from 'vite';

/** Мир, экран боя и story собирает страница app: слой ui их не знает. */
const html = `<!doctype html><html lang="ru"><meta charset="utf-8"><link rel="icon" href="data:,"><title>Обучение и реплики</title>
<style>html,body{margin:0;height:100%;overflow:hidden;background:#0c101c url(/references/img/F2-0.jpg) center/cover no-repeat}</style>
<script type="module">import { start, states } from '/src/app/story/page.ts'; window.__states = states.map((s) => s.id); start();</script></html>`;
export const ROOT = resolve(import.meta.dirname, '../../..');
const bin = ['chrome-linux64/chrome', 'chrome-linux/chrome'].map((p) => join(homedir(), '.cache/ms-playwright/chromium-1260', p)).concat('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome').find(existsSync);
/** Ошибки и предупреждения страниц за весь файл. */
export const problems: string[] = [];
export let page: Page;
let server: ViteDevServer, browser: Browser, url = '';

export function stand(name: string): void {
  const cache = `.cache/T40-${name}-${process.pid}`;
  before(async () => {
    server = await createServer({ root: ROOT, configFile: join(ROOT, 'vite.config.ts'), cacheDir: cache, logLevel: 'error', optimizeDeps: { noDiscovery: true, entries: [] }, server: { host: '127.0.0.1', port: 0, hmr: false, watch: null } });
    await server.listen();
    url = server.resolvedUrls!.local[0].replace(/\/$/, '');
    browser = await chromium.launch({ executablePath: bin });
    page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    page.on('pageerror', (e) => problems.push(e.message));
    page.on('response', (r) => { if (r.status() >= 400) problems.push(`${r.status()} ${r.url()}`); });
    page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') problems.push(m.text()); });
    await page.route('**/talk.html*', (r) => r.fulfill({ contentType: 'text/html', body: html }));
  });
  after(async () => { await browser?.close(); await server?.close(); rmSync(join(ROOT, cache), { recursive: true, force: true }); });
}
export const go = async (state: string): Promise<void> => {
  await page.goto(`${url}/talk.html?state=${state}`);
  await page.waitForFunction(() => window.__ready === true, undefined, { timeout: 60_000 }).catch((e: Error) => { throw new Error(`${state}: ${problems.join('; ') || e.message}`); });
};
export const run = <T = any>(f: (ui: any, a: any) => T | Promise<T>, a?: unknown): Promise<T> => page.evaluate(([code, arg]) => (0, eval)(`(${code})`)((window as any).__ui, arg), [f.toString(), a] as [string, unknown]) as Promise<T>;
/** Окно, масштаб, крупные надписи и самые длинные клавиши. */
export async function shape(width: number, height: number, scale: number, large: boolean): Promise<void> {
  await page.setViewportSize({ width, height });
  await run((ui, [k, big]) => { ui.keys(big); ui.look(k, big); }, [scale, large]);
  await page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))));
  await run((ui) => ui.frame());
}
