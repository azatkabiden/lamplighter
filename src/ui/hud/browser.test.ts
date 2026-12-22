// Настоящий Chromium на странице dev/ui.html: вёрстка всех состояний, клавиатура, цена кадра.
import assert from 'node:assert/strict';
import { existsSync, rmSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { after, before, test } from 'node:test';
import { chromium } from 'playwright-core';
import type { Browser, Page } from 'playwright-core';
import { createServer } from 'vite';
import type { ViteDevServer } from 'vite';
import { states } from '../kit/page/states.ts';

const ROOT = resolve(import.meta.dirname, '../../..'), CACHE = `.cache/T33-${process.pid}`;
const bin = ['chrome-linux64/chrome', 'chrome-linux/chrome'].map((p) => join(homedir(), '.cache/ms-playwright/chromium-1260', p)).find(existsSync);
const problems: string[] = [];
let server: ViteDevServer, browser: Browser, page: Page, url = '';

before(async () => {
  // Только своя страница: чужие недописанные файлы не должны ронять разбор зависимостей.
  server = await createServer({ root: ROOT, configFile: join(ROOT, 'vite.config.ts'), cacheDir: CACHE, logLevel: 'error', optimizeDeps: { entries: ['dev/ui.html'] }, server: { host: '127.0.0.1', port: 0, hmr: false, watch: null } });
  await server.listen();
  url = server.resolvedUrls!.local[0].replace(/\/$/, '');
  browser = await chromium.launch({ executablePath: bin });
  page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => problems.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') problems.push(m.text()); });
});
after(async () => { await browser?.close(); await server?.close(); rmSync(join(ROOT, CACHE), { recursive: true, force: true }); });

const go = async (query: string): Promise<void> => {
  await page.goto(`${url}/dev/ui.html?bare&fast&${query}`);
  await page.waitForFunction(() => window.__ready === true, undefined, { timeout: 20_000 });
};
const focused = (): Promise<string> => page.evaluate(() => document.activeElement?.textContent ?? '');
const top = (): Promise<string> => page.evaluate(() => (window as any).__ui.screens.top?.id ?? '');
const press = async (...keys: string[]): Promise<void> => { for (const k of keys) await page.keyboard.press(k); };

/** Надписи, которые вылезли за окно или обрезаны своей рамкой. */
const broken = (): Promise<string[]> => page.evaluate(() => {
  // Появление закончено: меряем то, что останется на экране.
  for (const a of document.getAnimations()) if (a.effect?.getComputedTiming().endTime !== Infinity) a.finish();
  const bad: string[] = [], walk = document.createTreeWalker(document.querySelector('.ui')!, NodeFilter.SHOW_TEXT), range = document.createRange();
  while (walk.nextNode()) {
    const node = walk.currentNode, box = node.parentElement!, text = node.textContent!.trim();
    if (!text || getComputedStyle(box).visibility === 'hidden') continue;
    range.selectNodeContents(node);
    const r = range.getBoundingClientRect();
    if (!r.width) continue;
    const roll = box.closest('.body,.list'), size = parseFloat(getComputedStyle(box).fontSize);
    if (r.left < -1 || r.right > innerWidth + 1 || (!roll && (r.top < -1 || r.bottom > innerHeight + 1))) bad.push(`за окном: ${text}`);
    const frame = box.closest('button,.key,.herald,.find,.panel,.notice,.purse,.bar')?.getBoundingClientRect();
    if (frame && (r.left < frame.left - 1 || r.right > frame.right + 1)) bad.push(`шире рамки: ${text}`);
    if (size < 14) bad.push(`мелко ${size}: ${text}`);
  }
  return bad;
});

test('все состояния: ничего не вылезло, не обрезано и не мельче 14', { timeout: 180_000 }, async () => {
  const wrong: string[] = [], shapes: [number, number, boolean][] = [[1280, 720, false], [1728, 1117, false], [2560, 1440, false], [1280, 720, true]];
  for (const s of states) {
    await go(`state=${s.id}`);
    for (const [width, height, large] of shapes) {
      await page.setViewportSize({ width, height });
      if (large) await page.evaluate(() => (window as any).__ui.large());
      wrong.push(...(await broken()).map((b) => `${s.id} ${width}${large ? ' крупно' : ''}: ${b}`));
    }
    await page.setViewportSize({ width: 1280, height: 720 });
  }
  assert.deepEqual(wrong, []);
  assert.deepEqual(problems, []);
});

test('пауза с клавиатуры: ход, вопрос, отказ, выход', async () => {
  await go('state=pause');
  assert.match(await focused(), /Продолжить/);
  await press('ArrowDown', 'KeyS');
  assert.match(await focused(), /Вернуться в лагерь/);
  await press('Enter');
  assert.notEqual(await top(), 'pause');
  await press('Escape');
  assert.equal(await top(), 'pause');
  assert.match(await focused(), /Вернуться в лагерь/, 'выбор вернулся туда, откуда ушёл');
  await press('Tab');
  assert.match(await focused(), /Сохранить и выйти/);
  await press('Tab');
  assert.match(await focused(), /Продолжить/, 'по кругу');
  const ring = await page.evaluate(() => getComputedStyle(document.activeElement!, '::after').content !== 'none' || getComputedStyle(document.activeElement!).outlineStyle !== 'none' || getComputedStyle(document.activeElement!).boxShadow !== 'none');
  assert.ok(ring, 'выбор виден');
  await press('Escape');
  assert.equal(await top(), '');
});

test('итоги с клавиатуры: надеть, разобрать, вернуть; Esc не закрывает', async () => {
  await go('state=results-win');
  const bag = (): Promise<{ worn: string; bag: number }> => page.evaluate(() => { const p = (window as any).__ui.sim.w.profile; return { worn: p.worn.melee, bag: p.bag.length }; });
  const old = await bag();
  await press('Escape');
  assert.equal(await top(), 'results');
  await press('KeyE');
  assert.notEqual((await bag()).worn, old.worn);
  await press('ArrowUp', 'ArrowRight');
  await page.waitForTimeout(50);
  assert.equal(await page.evaluate(() => document.activeElement!.closest('.finds') !== null), true, await focused());
  await press('KeyX');
  assert.match(await page.evaluate(() => document.querySelector('.notice')?.textContent ?? ''), /Разобрано/);
  await press('KeyX');
  assert.equal((await bag()).bag, old.bag, 'вещь вернулась');
});

test('спокойный кадр не трогает страницу, живой бой дешевле 0,3 мс', async () => {
  await go('state=fight-full');
  const { calm, hit } = await page.evaluate(() => {
    const { sim, hud, stage } = (window as any).__ui, idle = stage.t.emptyInput(), log: string[] = [];
    for (const a of sim.w.actors) if (a.id !== sim.w.hero.id) a.hp = 0;
    for (let i = 0; i < 300; i++) { sim.step(idle); hud.update(1 / 60); }
    const o = new MutationObserver(() => {});
    o.observe(document.querySelector('.ui')!, { subtree: true, childList: true, attributes: true, characterData: true });
    for (let i = 0; i < 600; i++) { sim.step(idle); hud.update(1 / 60); }
    for (const m of o.takeRecords()) log.push(`${m.type} ${m.attributeName} ${(m.target as Element).className ?? m.target.parentElement?.className}`);
    sim.hero.actor().hp -= 5;
    hud.update(1 / 60);
    return { calm: [...new Set(log)], hit: o.takeRecords().map((m) => { const e = m.target instanceof Element ? m.target : m.target.parentElement!; return e.closest('.life') ? 'life' : String(e.className); }) };
  });
  assert.deepEqual(calm, []);
  // hud: герой снова в деле, режим «меньше интерфейса» просыпается.
  assert.deepEqual([...new Set(hit)].sort(), ['hud', 'life'], 'удар по герою меняет только полоску');
  await go('state=live');
  const cost = await page.evaluate(() => {
    const { sim, hud, stage, still } = (window as any).__ui, input = stage.t.emptyInput(), me = sim.hero.actor();
    still(true);
    let sum = 0;
    const n = 3000;
    for (let i = 0; i < n; i++) {
      if (me.hp < me.maxHp * 0.3) me.hp = me.maxHp;
      sim.step(stage.t.fightInput(sim, input));
      const from = performance.now();
      hud.update(1 / 60);
      sum += performance.now() - from;
    }
    return sum / n;
  });
  console.log(`кадр: ${cost.toFixed(3)} мс`);
  assert.ok(cost <= 0.3, `кадр ${cost.toFixed(3)} мс`);
});
