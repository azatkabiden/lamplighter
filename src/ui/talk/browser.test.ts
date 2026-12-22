// Настоящий Chromium: вёрстка всех состояний на трёх размерах, место подсказки, разговор с клавиатуры.
// Снимки: SHOTS=1 node --test src/ui/talk/browser.test.ts кладёт их в shots/T40.
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, rmSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { after, before, test } from 'node:test';
import { chromium } from 'playwright-core';
import type { Browser, Page } from 'playwright-core';
import { createServer } from 'vite';
import type { ViteDevServer } from 'vite';

/** Мир, экран боя и story собирает страница app: слой ui их не знает. */
const html = `<!doctype html><html lang="ru"><meta charset="utf-8"><link rel="icon" href="data:,"><title>Обучение и реплики</title>
<style>html,body{margin:0;height:100%;overflow:hidden;background:#0c101c url(/references/img/F2-0.jpg) center/cover no-repeat}</style>
<script type="module">import { start, states } from '/src/app/story/page.ts'; window.__states = states.map((s) => s.id); start();</script></html>`;
const ROOT = resolve(import.meta.dirname, '../../..'), CACHE = `.cache/T40/${process.pid}`, SHOTS = process.env.SHOTS;
const bin = ['chrome-linux64/chrome', 'chrome-linux/chrome'].map((p) => join(homedir(), '.cache/ms-playwright/chromium-1260', p)).find(existsSync);
const problems: string[] = [];
let server: ViteDevServer, browser: Browser, pages: Page[], url = '';

before(async () => {
  server = await createServer({ root: ROOT, configFile: join(ROOT, 'vite.config.ts'), cacheDir: CACHE, logLevel: 'error', optimizeDeps: { noDiscovery: true, entries: [] }, server: { host: '127.0.0.1', port: 0, hmr: false, watch: null } });
  await server.listen();
  url = server.resolvedUrls!.local[0].replace(/\/$/, '');
  browser = await chromium.launch({ executablePath: bin });
  pages = await Promise.all([0, 1].map(async () => {
    const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    p.on('pageerror', (e) => problems.push(e.message));
    p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') problems.push(m.text()); });
    await p.route('**/talk.html*', (r) => r.fulfill({ contentType: 'text/html', body: html }));
    return p;
  }));
});
after(async () => { await browser?.close(); await server?.close(); rmSync(join(ROOT, CACHE), { recursive: true, force: true }); });

const go = async (state: string, page = pages[0]): Promise<void> => {
  await page.goto(`${url}/talk.html?state=${state}`);
  await page.waitForFunction(() => window.__ready === true, undefined, { timeout: 30_000 }).catch((e) => { throw new Error(`${state}: ${problems.join('; ')}`, { cause: e }); });
};

/** Вылезло, обрезано, мелко, налезло на полку или на карту. */
const broken = (page: Page): Promise<string[]> => page.evaluate(() => {
  for (const a of document.getAnimations()) if (a.effect?.getComputedTiming().endTime !== Infinity) a.finish();
  const bad: string[] = [], list = [...document.querySelectorAll<HTMLElement>('.hint:not([hidden]) .plate,.speech,.chat')];
  if (!list.length) bad.push('на экране ничего нет');
  const cross = (a: DOMRect, b: DOMRect): boolean => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
  for (const box of list) {
    const r = box.getBoundingClientRect();
    if (r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight) bad.push('за окном');
    if (!box.matches('.chat') && box.scrollWidth > box.clientWidth + 1) bad.push('вбок');
    if (!box.matches('.chat')) for (const q of ['.life .bar', '.compass', '.purse', '.herald:not([hidden])', '.notice', '.find', '.prompt:not([hidden])', '.flash', '.dock .slot']) for (const o of document.querySelectorAll(q)) if (o.getClientRects().length && getComputedStyle(o).visibility !== 'hidden' && cross(r, o.getBoundingClientRect())) bad.push(`налезло на ${q}`);
    const walk = document.createTreeWalker(box, NodeFilter.SHOW_TEXT), range = document.createRange();
    while (walk.nextNode()) {
      const n = walk.currentNode, t = n.textContent!.trim();
      range.selectNodeContents(n);
      const w = range.getBoundingClientRect();
      if (!t || !w.width) continue;
      if (w.left < r.left || w.right > r.right || w.top < r.top - 1 || w.bottom > r.bottom + 1) bad.push(`шире рамки: ${t}`);
      if (parseFloat(getComputedStyle(n.parentElement!).fontSize) < 14) bad.push(`мелко: ${t}`);
      if (/[{}]|undefined/.test(t)) bad.push(`не подставлено: ${t}`);
    }
  }
  return bad;
});

test('все состояния на трёх размерах и крупно', { timeout: 300_000 }, async () => {
  await go('hint-walk');
  const queue: string[] = await pages[0].evaluate(() => (window as any).__states), wrong: string[] = [];
  if (SHOTS) mkdirSync(join(ROOT, 'shots/T40'), { recursive: true });
  await Promise.all(pages.map(async (page) => {
    for (let id = queue.shift(); id; id = queue.shift()) {
      await go(id, page);
      for (const [width, height, large] of [[1280, 720, false], [1728, 1117, false], [2560, 1440, false], [1280, 720, true]] as const) {
        await page.setViewportSize({ width, height });
        if (large) await page.evaluate(() => (window as any).__ui.large());
        wrong.push(...(await broken(page)).filter((b) => b !== 'на экране ничего нет' || id !== 'unlock-wait').map((b) => `${id} ${width}${large ? ' крупно' : ''}: ${b}`));
        if (SHOTS && width !== 1728) await page.screenshot({ path: join(ROOT, `shots/T40/${id}-${width}${large ? '-large' : ''}.jpg`), type: 'jpeg', quality: 82 });
      }
      await page.setViewportSize({ width: 1280, height: 720 });
    }
  }));
  assert.deepEqual(wrong, []);
  assert.deepEqual(problems, []);
});

test('разговор с клавиатуры: дело сразу, дальше, выход', async () => {
  const [page] = pages, top = (): Promise<string> => page.evaluate(() => (window as any).__ui.screens.top?.id ?? ''), said = (): Promise<string> => page.evaluate(() => document.querySelector('.said')?.textContent ?? '');
  await go('chat-zahar');
  assert.equal(await page.evaluate(() => document.activeElement?.textContent), 'К наковальне');
  const first = await said();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  assert.notEqual(await said(), first);
  await page.keyboard.press('Enter');
  // Реплики кончились: выбор ушёл на дело, а не потерялся.
  assert.equal(await page.evaluate(() => document.activeElement?.textContent), 'К наковальне');
  await page.keyboard.press('Enter');
  assert.equal(await top(), '');
  assert.deepEqual(await page.evaluate(() => (window as any).__ui.log.filter((x: string) => x.startsWith('deed'))), ['deed:zahar']);
  await go('chat-ignat');
  await page.keyboard.press('Escape');
  assert.equal(await top(), '');
});
