// Общий стенд папки: своя страница в настоящем Chromium. Сам ничего не проверяет, каждый файл зовёт stand() и идёт своим процессом.
import assert from 'node:assert/strict';
import { existsSync, rmSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { after, before } from 'node:test';
import { chromium } from 'playwright-core';
import type { Browser, Page } from 'playwright-core';
import { createServer } from 'vite';
import type { ViteDevServer } from 'vite';
import type { Item } from '../../core/types.ts';
import type { Sent } from './page/index.ts';
import { states } from './page/states.ts';
import type { State } from './page/states.ts';

/** Разметка страницы. Слой ui берёт из sim только типы, поэтому мир ей приносит тест. */
const html = `<!doctype html><html lang="ru"><meta charset="utf-8"><link rel="icon" href="data:,"><title>Интерфейс: вещи</title>
<style>html,body{margin:0;height:100%;overflow:hidden;background:#0c101c center/cover no-repeat}#pick{position:fixed;left:8px;top:8px;z-index:99;font:14px system-ui;opacity:.3}</style>
<script type="module">
import { data } from '/src/data/index.ts';
import { byId } from '/src/data/units.ts';
import { sampleOf } from '/src/data/worlds/sample/index.ts';
import { emptyInput, fightInput } from '/src/sim/examples/fight.ts';
import { makeItem, starter } from '/src/sim/loot/index.ts';
import { createSim, newProfile } from '/src/sim/sim.ts';
import { start } from '/src/ui/items/page/index.ts';
Object.assign(data.pieces, byId(['forest','swamp','mines','pass','city'].flatMap(sampleOf)));
start({ createSim, newProfile, starter, makeItem, emptyInput, fightInput });
</script></html>`;

export const ROOT = resolve(import.meta.dirname, '../../..');
const bin = ['chrome-linux64/chrome', 'chrome-linux/chrome'].map((p) => join(homedir(), '.cache/ms-playwright/chromium-1260', p)).concat('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome').find(existsSync);
/** Ошибки и предупреждения всех страниц файла. */
export const problems: string[] = [];
/** Сеть машины сменилась посреди загрузки, и Chromium оборвал её: страницу грузим заново. Другие ошибки не прощаем. */
const cut = new WeakSet<Page>(), CUT = 'net::ERR_NETWORK_CHANGED';
let server: ViteDevServer, browser: Browser, url = '';
export let page: Page;
/** Вторая страница: раскладку меряем на двух сразу. */
export let spare: Page;

async function open(): Promise<Page> {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  p.on('pageerror', (e) => problems.push(e.message));
  p.on('console', (m) => { if (m.text().includes(CUT)) cut.add(p); else if (m.type() === 'error' || m.type() === 'warning') problems.push(m.text()); });
  await p.route('**/items.html*', (r) => r.fulfill({ contentType: 'text/html', body: html }));
  return p;
}
export function stand(): void {
  const cache = `.cache/T34/${process.pid}`;
  before(async () => {
    server = await createServer({ root: ROOT, configFile: join(ROOT, 'vite.config.ts'), cacheDir: cache, logLevel: 'error', optimizeDeps: { noDiscovery: true, entries: [] }, server: { host: '127.0.0.1', port: 0, hmr: false, watch: null } });
    await server.listen();
    url = server.resolvedUrls!.local[0].replace(/\/$/, '');
    browser = await chromium.launch({ executablePath: bin });
    page = await open();
    spare = await open();
  });
  after(async () => { await browser?.close(); await server?.close(); rmSync(join(ROOT, cache), { recursive: true, force: true }); });
}
/** Открыть состояние. more '': страница, где Tab работает как в игре. */
export async function go(state: string, on = page, more = '&bare'): Promise<void> {
  await on.mouse.move(1, 1);
  for (let left = 5; ; left--) {
    cut.delete(on);
    const was = problems.length, lost = await on.goto(`${url}/items.html?fast&state=${state}${more}`, { timeout: 60_000 }).then(() => null, (e: Error) => e);
    if (lost && !lost.message.includes(CUT)) throw lost;
    for (let i = 0; i < 1200 && !cut.has(on) && !lost && problems.length === was; i++) { if (await on.evaluate(() => window.__ready === true)) return; await on.waitForTimeout(25); }
    if (!left || (!lost && !cut.has(on))) throw new Error(`${state} не открылось: ${lost ?? ''} ${problems.join('; ')}`);
  }
}
/** Своя страница с остановленными часами: таймеры и performance.now идут только от pass(мс). Загрузка машины на исход не влияет. */
export async function stopped(state: string, body: (pass: (ms: number) => Promise<void>) => Promise<void>): Promise<void> {
  const was = page;
  page = await open();
  try {
    await page.clock.install();
    await go(state);
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 60_000));
    await body((ms) => page.clock.runFor(ms));
  } finally { await page.close(); page = was; }
}

/** Выражение на странице: ui это window.__ui. */
export const run = <T = any>(f: (ui: any, a: any) => T | Promise<T>, a?: unknown): Promise<T> => page.evaluate(([code, arg]) => (0, eval)(`(${code})`)((window as any).__ui, arg), [f.toString(), a] as [string, unknown]) as Promise<T>;
export const press = async (...keys: string[]): Promise<void> => { for (const k of keys) await page.keyboard.press(k); };
export const top = (): Promise<string> => run((ui) => ui.screens.top?.id ?? '');
const flat = (t: string): string => t.replaceAll('\u00a0', ' ');
/** Имя кнопки под выбором, '' если выбора нет. */
export const focused = async (): Promise<string> => flat(await page.evaluate(() => { const n = document.activeElement; return n && n !== document.body ? n.getAttribute('aria-label') ?? n.textContent ?? '' : ''; }));
/** Слова видимых узлов через черту, пробелы обычные. Уходящий экран не в счёт. */
export const text = async (sel: string): Promise<string> => flat(await page.evaluate((s) => [...document.querySelectorAll<HTMLElement>(s)].filter((n) => n.offsetParent !== null && !n.closest('.leaving')).map((n) => n.textContent).join(' | '), sel));
export const sounds = (): Promise<string[]> => run((ui) => ui.log.splice(0));
export const sent = (): Promise<Sent[]> => run((ui) => ui.sent.splice(0));
/** Что ушло в игру, без меток «новое». */
export const kinds = async (): Promise<string[]> => (await sent()).map((x) => x.c.type).filter((t) => t !== 'seen');
export interface P { worn: Record<string, string>; bag: Item[]; chest: Item[]; wagon: Item[]; embers: number; artifacts: string[]; artifactSlots: string[]; lens: string; potion: string; potions: string[]; parts: any }
export const prof = (): Promise<P> => run((ui) => structuredClone(ui.sim.w.profile));
export const waiting = async (): Promise<string[]> => (await prof()).parts.loot.scrap?.uids ?? [];
export const held = async (): Promise<Item> => { const p = await prof(); return p.bag.find((it) => it.uid === p.worn.melee)!; };
/** Место вещи с такой Силой в n-й сетке экрана. */
export const tile = (power: number, n = 0) => page.locator('.screen:not(.leaving) .items .list').nth(n).locator('.tile').filter({ has: page.locator('.power', { hasText: new RegExp(`^${power}$`) }) }).first();
/** Выбор на вещь, как его поставили бы стрелки. */
export const aim = async (power: number, n = 0): Promise<void> => { await tile(power, n).focus(); };
export const spot = (id: string) => page.locator(`.items [data-spot="${id}"]`).last();
export const deed = (name: string | RegExp) => page.locator('.screen:not(.leaving) .deed').filter({ hasText: name }).first();

/** Надписи за окном, шире своей рамки, мельче 14, друг на друге; выбор под краем; whole: лист и полка видны без прокрутки. */
export const broken = (on: Page, whole: boolean): Promise<string[]> => on.evaluate((whole) => {
  for (const a of document.getAnimations()) if (a.effect?.getComputedTiming().endTime !== Infinity) a.finish();
  const bad: string[] = [], shown = [...document.querySelectorAll<HTMLElement>('.screen')].at(-1)!, walk = document.createTreeWalker(document.querySelector('.ui')!, NodeFilter.SHOW_TEXT), range = document.createRange();
  while (walk.nextNode()) {
    const node = walk.currentNode, box = node.parentElement!, words = node.textContent!.trim();
    if (!words || box.closest('[hidden]') || getComputedStyle(box).visibility === 'hidden') continue;
    range.selectNodeContents(node);
    const r = range.getBoundingClientRect();
    if (!r.width) continue;
    const roll = box.closest('[data-roll]'), size = parseFloat(getComputedStyle(box).fontSize) * ((box as any).currentCSSZoom ?? 1);
    if (r.left < -1 || r.right > innerWidth + 1 || (!roll && (r.top < -1 || r.bottom > innerHeight + 1))) bad.push(`за окном: ${words}`);
    const frame = box.closest('button,.key,.notice,.paper,.gear,.body-facts,.have,.head,.panel')?.getBoundingClientRect();
    if (frame && (r.left < frame.left - 1 || r.right > frame.right + 1)) bad.push(`шире рамки: ${words}`);
    const deed = box.closest('button')?.getBoundingClientRect();
    if (deed && !box.closest('.power') && (r.top < deed.top - 2 || r.bottom > deed.bottom + 2)) bad.push(`выше кнопки: ${words}`);
    if (size < 13.9) bad.push(`мелко ${size.toFixed(1)}: ${words}`);
  }
  // Накрытия: спрятанное прокруткой не в счёт.
  const parts = [...shown.querySelectorAll<HTMLElement>('h2,h3,.head p,.foot>p,button,.body-facts b,.counter'), ...document.querySelectorAll<HTMLElement>('.notice')].filter((n) => n.getClientRects().length).map((n) => {
    range.selectNodeContents(n);
    const r = (n.matches('button,.notice') ? n : range).getBoundingClientRect(), hide = n.closest('[data-roll]')?.getBoundingClientRect();
    return { n, name: (n.getAttribute('aria-label') ?? n.textContent!).slice(0, 24), l: r.left, r: r.right, t: Math.max(r.top, hide?.top ?? 0), b: Math.min(r.bottom, hide?.bottom ?? innerHeight) };
  });
  parts.forEach((a, i) => parts.slice(i + 1).forEach((b) => { if (!a.n.contains(b.n) && Math.min(a.r, b.r) - Math.max(a.l, b.l) > 2 && Math.min(a.b, b.b) - Math.max(a.t, b.t) > 2) bad.push(`накрывает: ${a.name} и ${b.name}`); }));
  for (const e of shown.querySelectorAll<HTMLElement>('.body,[data-roll],.filters,.tabs')) if (e.scrollWidth > e.clientWidth + 1) bad.push(`вбок ${e.scrollWidth - e.clientWidth}: ${e.className}`);
  // Рамка выбора вправе выступать за ряд кнопок, сами кнопки нет.
  for (const e of shown.querySelectorAll<HTMLElement>('.foot,.deeds')) { const a = e.getBoundingClientRect(); for (const k of e.children) { const b = k.getBoundingClientRect(); if (b.width && (b.right > a.right + 1 || b.left < a.left - 1)) bad.push(`вбок: ${k.textContent} из ${e.className}`); } }
  for (const b of shown.querySelectorAll('.foot button,.away')) { const r = b.getBoundingClientRect(); if (r.width && (r.bottom > innerHeight || r.top < 0)) bad.push(`кнопка не видна: ${b.textContent}`); }
  // Длинны по праву только список разбора и сетки.
  if (whole) for (const n of shown.querySelectorAll<HTMLElement>('.side,.places,.shelf,.gem-side,.store,.final')) if (n.dataset.roll !== undefined && !n.querySelector('.ledger') && n.scrollHeight > n.clientHeight + 1) bad.push(`не влезло ${n.scrollHeight - n.clientHeight}: ${n.className}`);
  const now = document.activeElement as HTMLElement, roll = now.closest('[data-roll]');
  // Рамка выбора целиком внутри всех, кто режет по краю.
  const ring = getComputedStyle(now, '::after'), size = now.getBoundingClientRect(), t = size.top + now.clientTop + parseFloat(ring.top), l = size.left + now.clientLeft + parseFloat(ring.left);
  if (ring.content !== 'none') for (let n = now.parentElement; n && n !== shown.parentElement; n = n.parentElement) { const box = n.getBoundingClientRect(); if (getComputedStyle(n).overflowY !== 'visible' && (t < box.top - 0.5 || l < box.left - 0.5)) bad.push(`рамка выбора срезана: ${now.textContent}`); }
  if (!shown.contains(now)) bad.push('выбора нет');
  else if (roll) { const a = now.getBoundingClientRect(), b = roll.getBoundingClientRect(); if (a.top < b.top - 2 || a.bottom > b.bottom + 2) bad.push(`выбор под краем: ${now.textContent}`); }
  return bad;
}, whole);

const only = process.env.ONLY?.split(',');
/** Все состояния на двух страницах сразу; ONLY=bag,shop сужает. */
export const each = async (work: (s: State, page: Page) => Promise<void>, some = (_: State): boolean => true): Promise<void> => {
  const queue = states.filter((s) => (!only || only.includes(s.id)) && some(s));
  assert.ok(queue.length, 'есть что проверять');
  await Promise.all([page, spare].map(async (p) => { for (let s = queue.shift(); s; s = queue.shift()) await work(s, p); }));
};
export type Shape = readonly [width: number, height: number, scale: number, big: boolean];
export const shape = async (on: Page, [width, height, scale, big]: Shape): Promise<void> => {
  await on.setViewportSize({ width, height });
  await on.evaluate(([scale, bigText]) => (window as any).__ui.look({ scale, bigText }), [scale, big] as const);
  await on.evaluate(() => { document.activeElement?.scrollIntoView({ block: 'nearest' }); return new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); });
};
