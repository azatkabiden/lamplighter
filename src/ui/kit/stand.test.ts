// Общий стенд проверок в браузере: страница dev/ui.html в настоящем Chromium. Сам ничего не проверяет, каждый файл зовёт stand() и идёт своим процессом.
import { existsSync, rmSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { after, before } from 'node:test';
import { chromium } from 'playwright-core';
import type { Browser, Page } from 'playwright-core';
import { createServer } from 'vite';
import type { ViteDevServer } from 'vite';

const ROOT = resolve(import.meta.dirname, '../../..');
const bin = ['chrome-linux64/chrome', 'chrome-linux/chrome'].map((p) => join(homedir(), '.cache/ms-playwright/chromium-1260', p)).concat('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome').find(existsSync);
/** Ошибки и предупреждения страницы за весь файл. */
export const problems: string[] = [];
let server: ViteDevServer, browser: Browser, url = '';
export let page: Page;

const open = async (): Promise<Page> => {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  p.on('pageerror', (e) => problems.push(e.message));
  p.on('response', (r) => { if (r.status() >= 400) problems.push(`${r.status()} ${r.url()}`); });
  p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') problems.push(m.text()); });
  return p;
};
export function stand(name: string): void {
  const cache = `.cache/T33-${name}-${process.pid}`;
  before(async () => {
    // Только своя страница: чужие недописанные файлы не должны ронять разбор зависимостей.
    server = await createServer({ root: ROOT, configFile: join(ROOT, 'vite.config.ts'), cacheDir: cache, logLevel: 'error', optimizeDeps: { entries: ['dev/ui.html'] }, server: { host: '127.0.0.1', port: 0, hmr: false, watch: null } });
    await server.listen();
    url = server.resolvedUrls!.local[0].replace(/\/$/, '');
    browser = await chromium.launch({ executablePath: bin });
    page = await open();
  });
  after(async () => { await browser?.close(); await server?.close(); rmSync(join(ROOT, cache), { recursive: true, force: true }); });
}
export const go = async (query: string): Promise<void> => {
  await page.goto(`${url}/dev/ui.html?bare&fast&${query}`);
  await page.waitForFunction(() => window.__ready === true, undefined, { timeout: 40_000 }).catch((e: Error) => { throw new Error(`страница ${query} не открылась: ${problems.join('; ') || e.message}`); });
};
/** Своя страница с остановленными часами: таймеры и performance.now идут только от pass(мс). Загрузка машины на исход не влияет. */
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
export const focused = (): Promise<string> => page.evaluate(() => document.activeElement?.textContent ?? '');
export const top = (): Promise<string> => page.evaluate(() => (window as any).__ui.screens.top?.id ?? '');
export const press = async (...keys: string[]): Promise<void> => { for (const k of keys) await page.keyboard.press(k); };

/** Экран выскочил сам: первые полсекунды нажатия не считаются. */
export const settle = (): Promise<void> => page.waitForTimeout(520);
/** Выражение на странице: ui это window.__ui. */
export const run = <T = any>(f: (ui: any, a: any) => T | Promise<T>, a?: unknown): Promise<T> => page.evaluate(([code, arg]) => (0, eval)(`(${code})`)((window as any).__ui, arg), [f.toString(), a] as [string, unknown]) as Promise<T>;
export const flat = (t: string | null | undefined): string => (t ?? '').replaceAll('\u00a0', ' ');
export const text = async (sel: string): Promise<string> => flat(await page.locator(sel).first().textContent());

/** Надписи за окном, шире рамки и мелкие; накрытия: в бою части друг на друге и на герое, на экране заголовки, кнопки и сообщения. */
export const broken = (): Promise<string[]> => page.evaluate(() => {
  // Появление закончено: меряем то, что останется на экране. Стоящие на паузе ведёт мир.
  for (const a of document.getAnimations()) if (a.playState !== 'paused' && a.effect?.getComputedTiming().endTime !== Infinity) a.finish();
  const bad: string[] = [], walk = document.createTreeWalker(document.querySelector('.ui')!, NodeFilter.SHOW_TEXT), range = document.createRange();
  while (walk.nextNode()) {
    const node = walk.currentNode, box = node.parentElement!, words = node.textContent!.trim();
    if (!words || getComputedStyle(box).visibility === 'hidden') continue;
    range.selectNodeContents(node);
    const r = range.getBoundingClientRect();
    if (!r.width) continue;
    let zoom = 1;
    for (let n: HTMLElement | null = box; n; n = n.parentElement) { const s = getComputedStyle(n), m = s.transform; zoom *= parseFloat(s.zoom) || 1; if (m.startsWith('matrix(')) zoom *= Math.hypot(...(m.slice(7).split(',').slice(0, 2).map(Number) as [number, number])); }
    const roll = box.closest('.body,.list'), size = parseFloat(getComputedStyle(box).fontSize) * zoom;
    if (r.left < -1 || r.right > innerWidth + 1 || (!roll && (r.top < -1 || r.bottom > innerHeight + 1))) bad.push(`за окном: ${words}`);
    const frame = box.closest('button,.key,.herald,.find,.panel,.notice,.purse,.bar')?.getBoundingClientRect();
    if (frame && (r.left < frame.left - 1 || r.right > frame.right + 1)) bad.push(`шире рамки: ${words}`);
    // Клавиша на полке стоит под своим значком: ей хватает 12.
    if (size < (box.matches('.dock .key') ? 11.9 : 13.9)) bad.push(`мелко ${size.toFixed(1)}: ${words}`);
  }
  type Part = { name: string; r: { left: number; right: number; top: number; bottom: number } };
  const parts: Part[] = [], pair = (skip: (a: Part, b: Part) => boolean): void => parts.forEach((a, i) => parts.slice(i + 1).forEach((b) => {
    const w = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left), t = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
    if (w > 2 && t > 2 && !skip(a, b)) bad.push(`накрывает: ${a.name} и ${b.name} на ${w.toFixed()}×${t.toFixed()}`);
  }));
  const screen = [...document.querySelectorAll('.screen:not(.leaving)')].pop();
  if (screen) {
    // Прокруткой спрятанное не в счёт.
    for (const n of [...screen.querySelectorAll('h2,h3,.head p,button,input,.wagon'), ...document.querySelectorAll('.notice')]) {
      range.selectNodeContents(n);
      const r = (n.matches('button,input,.notice') ? n : range).getBoundingClientRect(), hide = [n.closest('.body'), n.closest('.list')].filter((b) => !!b).map((b) => b.getBoundingClientRect());
      const cut = { left: r.left, right: r.right, top: Math.max(r.top, ...hide.map((b) => b.top)), bottom: Math.min(r.bottom, ...hide.map((b) => b.bottom)) };
      if (r.width && cut.bottom > cut.top) parts.push({ name: n.matches('.notice') ? 'сообщение' : (n.textContent || n.tagName).slice(0, 24), r: cut });
    }
    pair(() => false);
    return bad;
  }
  if (!document.querySelector('.hud')) return bad;
  for (const n of document.querySelectorAll<HTMLElement>('.boss,.herald,.find,.notice,.compass,.purse,.note,.weapons,.life,.arts,.status,.edge>span,.prompt,.dodges')) if (n.getClientRects().length && getComputedStyle(n).visibility !== 'hidden' && n.getBoundingClientRect().height > 2) parts.push({ name: n.className || n.parentElement!.className, r: n.getBoundingClientRect() });
  // Герой ростом 1,8 м в точке, куда смотрит камера.
  const h = innerHeight;
  if (document.querySelector<HTMLElement>('.fallen')!.hidden) parts.push({ name: 'герой', r: { left: innerWidth / 2 - h * 0.03, right: innerWidth / 2 + h * 0.03, top: h * 0.53, bottom: h * 0.65 } });
  pair((a, b) => /compass|purse/.test(a.name) && /compass|purse|note/.test(b.name));
  return bad;
});

/** Окно, масштаб; large: 140%, крупные надписи и самые длинные клавиши. */
const SHAPES: [width: number, height: number, scale: number | 'large'][] = [[1280, 720, 1], [1728, 1117, 1], [2560, 1440, 1], [1280, 720, 1.2], [1280, 720, 'large'], [2560, 1440, 'large']];
/** Прогоняет состояния по всем окнам. Над открытым экраном ещё раз с сообщением об ошибке: оно не должно ничего закрыть. */
export async function layout(ids: readonly string[]): Promise<string[]> {
  const wrong: string[] = [];
  for (const id of ids) {
    await go(`state=${id}`);
    for (const [width, height, scale] of SHAPES) {
      await page.setViewportSize({ width, height });
      if (scale === 'large') await run((ui) => ui.large()); else await run((ui, k) => ui.ui.look({ scale: k }), scale);
      await page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))));
      const say = (list: string[], how = ''): void => void wrong.push(...list.map((b) => `${id} ${width}×${height} ${scale}${how}: ${b}`));
      say(await broken());
      if (!(await run((ui) => { if (ui.screens.open) ui.notices.show({ id: 'probe', kind: 'error', title: 'Не удалось сохранить', text: 'Игра не закрыта, вылазка цела. Попробуй ещё раз.', time: 0 }); return ui.screens.open; }))) continue;
      say(await broken(), ' с сообщением');
      await run((ui) => ui.notices.drop('probe'));
    }
    await page.setViewportSize({ width: 1280, height: 720 });
  }
  return wrong;
}
