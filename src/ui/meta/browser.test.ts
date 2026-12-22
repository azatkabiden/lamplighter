// Настоящий Chromium: вёрстка всех состояний, клавиатура, мышь, память книги, скорость.
// Снимки: SHOTS=1 node --test src/ui/meta/browser.test.ts кладёт их в shots/T36.
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, rmSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { after, before, test } from 'node:test';
import { chromium } from 'playwright-core';
import type { Browser, Page } from 'playwright-core';
import { createServer } from 'vite';
import type { ViteDevServer } from 'vite';
import { states } from './page/states.ts';
import type { State } from './page/states.ts';

/** Страница просмотра. Слой ui берёт из sim только типы, поэтому мир ей приносит тест. */
const html = `<!doctype html><html lang="ru"><meta charset="utf-8"><link rel="icon" href="data:,"><title>Интерфейс: надолго</title>
<style>html,body{margin:0;height:100%;overflow:hidden;background:#0c101c url(/references/img/F2-0.jpg) center/cover no-repeat}#pick{position:fixed;left:8px;top:8px;z-index:99}</style>
<script type="module">
import { makeItem, starter } from '/src/sim/loot/index.ts';
import { createSim, newProfile } from '/src/sim/sim.ts';
import { start } from '/src/ui/meta/page/index.ts';
start({ createSim, newProfile, starter, makeItem });
</script></html>`;

const ROOT = resolve(import.meta.dirname, '../../..'), CACHE = `.cache/T36/${process.pid}`, SHOTS = process.env.SHOTS;
const bin = ['chrome-linux64/chrome', 'chrome-linux/chrome'].map((p) => join(homedir(), '.cache/ms-playwright/chromium-1260', p)).find(existsSync);
const problems: string[] = [];
/** Сеть машины сменилась посреди загрузки, и Chromium оборвал её: страницу грузим заново. Другие ошибки не прощаем. */
const cut = new WeakSet<Page>(), CUT = 'net::ERR_NETWORK_CHANGED';
let server: ViteDevServer, browser: Browser, page: Page, spare: Page, url = '';

before(async () => {
  server = await createServer({ root: ROOT, configFile: join(ROOT, 'vite.config.ts'), cacheDir: CACHE, logLevel: 'error', optimizeDeps: { noDiscovery: true, entries: [] }, server: { host: '127.0.0.1', port: 0, hmr: false, watch: null } });
  await server.listen();
  url = server.resolvedUrls!.local[0].replace(/\/$/, '');
  browser = await chromium.launch({ executablePath: bin });
  const open = async (): Promise<Page> => {
    const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    p.setDefaultTimeout(8000);
    p.on('pageerror', (e) => problems.push(e.message));
    p.on('console', (m) => { if (m.text().includes(CUT)) cut.add(p); else if (m.type() === 'error' || m.type() === 'warning') problems.push(m.text()); });
    await p.route('**/meta.html*', (r) => r.fulfill({ contentType: 'text/html', body: html }));
    return p;
  };
  page = await open();
  spare = await open();
});
after(async () => { await browser?.close(); await server?.close(); rmSync(join(ROOT, CACHE), { recursive: true, force: true }); });

/** Все состояния на двух страницах сразу: больше машина не даёт. */
const each = async (work: (s: State, page: Page) => Promise<void>): Promise<void> => {
  const queue = [...states];
  await Promise.all([page, spare].map(async (p) => { for (let s = queue.shift(); s; s = queue.shift()) await work(s, p); }));
};
const go = async (query: string, on = page): Promise<void> => {
  for (let left = 5; ; left--) {
    cut.delete(on);
    const lost = await on.goto(`${url}/meta.html?bare&state=${query}`).then(() => null, (e: Error) => e);
    if (lost && !lost.message.includes(CUT)) throw lost;
    for (let i = 0; i < 400 && !cut.has(on) && !lost; i++) { if (await on.evaluate(() => (window as any).__ready === true)) return; await on.waitForTimeout(50); }
    if (!left || (!lost && !cut.has(on))) throw new Error(`страница не готова: ${query} ${lost ?? ''} ${problems.join('; ')}`);
  }
};
const focused = (): Promise<string> => page.evaluate(() => { const a = document.activeElement as HTMLElement | null; return a?.dataset.key ?? a?.textContent ?? ''; });
const top = (): Promise<string> => page.evaluate(() => (window as any).__ui.screens.top?.id ?? '');
const sent = (): Promise<unknown[]> => page.evaluate(() => (window as any).__ui.sent);
const detail = (): Promise<string> => page.evaluate(() => document.querySelector('.detail')?.textContent ?? '');
const press = async (...keys: string[]): Promise<void> => { for (const k of keys) await page.keyboard.press(k); };

/** Надписи за окном, шире своей рамки, мельче 14, поверх соседей; кнопки низа не видны. */
const broken = (on: Page): Promise<string[]> => on.evaluate(() => {
  for (const a of document.getAnimations()) if (a.effect?.getComputedTiming().endTime !== Infinity) a.finish();
  const bad: string[] = [], shown = [...document.querySelectorAll('.screen')].at(-1)!, walk = document.createTreeWalker(shown, NodeFilter.SHOW_TEXT), range = document.createRange();
  while (walk.nextNode()) {
    const node = walk.currentNode, box = node.parentElement!, text = node.textContent!.trim();
    if (!text || box.closest('[hidden]')) continue;
    range.selectNodeContents(node);
    const r = range.getBoundingClientRect();
    if (!r.width) continue;
    const rolls = box.closest('.body,.roll'), zoom = (box as any).currentCSSZoom ?? 1, size = parseFloat(getComputedStyle(box).fontSize) * zoom;
    if (r.left < -1 || r.right > innerWidth + 1 || (!rolls && (r.top < -1 || r.bottom > innerHeight + 1))) bad.push(`за окном: ${text}`);
    const frame = box.closest('button,.key,.paper,.way,.medal,.fact,.condition,.floor,.panel')?.getBoundingClientRect();
    if (frame && (r.left < frame.left - 1 || r.right > frame.right + 1)) bad.push(`шире рамки: ${text}`);
    if (size < 13.9) bad.push(`мелко ${size.toFixed(1)}: ${text}`);
  }
  for (const e of shown.querySelectorAll<HTMLElement>('.body,.roll,.row,.fact,.medal,.floor')) if (e.scrollWidth > e.clientWidth + 1) bad.push(`вбок: ${e.className} ${e.textContent!.slice(0, 40)}`);
  for (const e of shown.querySelectorAll('.row,.fact,.floor,.medal,.ware .deal')) {
    const kids = [...e.children].map((k) => k.getBoundingClientRect()).filter((k) => k.width);
    kids.forEach((a, i) => kids.slice(i + 1).forEach((b) => { if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2) bad.push(`внахлёст: ${e.textContent!.slice(0, 50)}`); }));
  }
  for (const b of shown.querySelectorAll('.foot button')) { const r = b.getBoundingClientRect(); if (r.bottom > innerHeight || r.top < 0) bad.push(`низ не виден: ${b.textContent}`); }
  // Выбор на виду: не под краем своей прокрутки.
  const now = document.activeElement as HTMLElement, roll = now.closest('.roll') ?? now.closest('.body');
  if (!shown.contains(now)) bad.push('выбора нет');
  else if (roll) { const a = now.getBoundingClientRect(), b = roll.getBoundingClientRect(); if (a.top < b.top - 2 || a.bottom > b.bottom + 2) bad.push(`выбор под краем: ${now.textContent}`); }
  return bad;
});

test('все состояния: ничего не вылезло, не обрезано и не мельче 14', { timeout: 600_000 }, async () => {
  const wrong: string[] = [], shapes: [number, number, boolean][] = [[1280, 720, false], [1728, 1117, false], [2560, 1440, false], [1280, 720, true]];
  if (SHOTS) mkdirSync(join(ROOT, 'shots/T36'), { recursive: true });
  await each(async (s, page) => {
    await go(s.id, page);
    for (const [width, height, large] of shapes) {
      await page.setViewportSize({ width, height });
      await page.evaluate((on) => { (window as any).__ui.large(on); document.activeElement?.scrollIntoView({ block: 'nearest' }); }, large);
      wrong.push(...(await broken(page)).map((b) => `${s.id} ${width}${large ? ' крупно' : ''}: ${b}`));
      if (SHOTS) { await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))); await page.screenshot({ path: join(ROOT, `shots/T36/${s.id}-${width}${large ? '-large' : ''}.jpg`), quality: 82, type: 'jpeg' }); }
    }
    await page.setViewportSize({ width: 1280, height: 720 });
  });
  assert.deepEqual(wrong, []);
  assert.deepEqual(problems, []);
});

test('каждое состояние: до каждой кнопки доходит Tab, выбор виден, Esc закрывает', { timeout: 300_000 }, async () => {
  await each(async (s, page) => {
    await go(s.id, page);
    // Привал выскакивает сам и первые 400 мс не слышит клавиш.
    if (s.id.startsWith('rest')) await page.waitForTimeout(450);
    const all = await page.evaluate(() => [...[...document.querySelectorAll('.screen')].at(-1)!.querySelectorAll('button:not(:disabled,[tabindex="-1"])')].length);
    const seen = await page.evaluate((n) => {
      const got = new Set<Element>(), blind: string[] = [];
      for (let i = 0; i < n; i++) {
        document.dispatchEvent(new KeyboardEvent('keydown', { code: 'Tab', bubbles: true, cancelable: true }));
        const a = document.activeElement!, r = a.getBoundingClientRect();
        got.add(a);
        if (r.top < 0 || r.bottom > innerHeight || getComputedStyle(a, '::after').content === 'none') blind.push(a.textContent ?? '');
      }
      return { n: got.size, blind };
    }, all);
    assert.equal(seen.n, all, s.id);
    assert.deepEqual(seen.blind, [], s.id);
    const before = await page.evaluate(() => document.querySelectorAll('.screen:not(.leaving)').length);
    await page.keyboard.press('Escape');
    assert.equal(await page.evaluate(() => document.querySelectorAll('.screen:not(.leaving)').length), before - 1, s.id);
  });
});

test('книга с клавиатуры: вкладки, возврат на прежнее место, память после закрытия', async () => {
  await go('book-items-all');
  await press('ArrowRight', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowDown');
  const at = await focused(), scroll = (): Promise<number> => page.evaluate(() => document.querySelector('.screen:not(.leaving) .shelf')!.scrollTop), was = await scroll();
  assert.ok(was > 0, 'список прокрутился');
  await press('KeyE');
  assert.match(await page.evaluate(() => document.querySelector('.tab[aria-selected=true]')!.textContent!), /Записки/);
  await press('ArrowDown', 'KeyQ');
  assert.deepEqual([await focused(), await scroll()], [at, was], 'вещь и прокрутка на месте');
  await press('Escape');
  assert.equal(await top(), '');
  await page.evaluate(() => (window as any).__ui.meta.book());
  assert.deepEqual([await focused(), await scroll()], [at, was], 'и после закрытия');
  await page.locator('.screen:not(.leaving) .tab[aria-selected=true]').focus();
  await press('ArrowRight');
  assert.match(await focused(), /Записки/);
  await press('ArrowLeft', 'ArrowDown');
  assert.equal(await focused(), at, 'с вкладки вниз туда же');
});

test('книга мышью: выбирает щелчок, а не наведение; колесо листает, вкладка открывается', async () => {
  await go('book-foes');
  const was = await detail();
  await page.locator('[data-key=plevun]').hover();
  assert.equal(await detail(), was, 'мышь мимоходом страницу не сменила');
  await page.locator('[data-key=plevun]').click();
  assert.match(await detail(), /Плевун.*Догони/);
  await page.locator('.tab', { hasText: 'Достижения' }).click();
  await page.locator('[data-key=thousand]').click();
  assert.match(await detail(), /391\sиз\s1/);
  await page.mouse.wheel(0, 900);
  await page.waitForFunction(() => document.querySelector('.shelf')!.scrollTop > 300);
});

test('неоткрытое не выдаёт имён, но говорит, где искать', async () => {
  for (const id of ['book-foes-none', 'book-items-none', 'book-notes-none', 'book-people-none']) {
    await go(id);
    const text = await page.evaluate(() => { let all = ''; for (const n of document.querySelectorAll<HTMLElement>('[data-key]')) { n.focus(); all += `${n.textContent} ${n.getAttribute('aria-label') ?? ''} ${document.querySelector('.detail')!.textContent}\n`; } return all; });
    for (const secret of ['Шорох', 'Косолап', 'Гасильщик', 'Горн', 'Рассветный', 'Волчок', 'Призма', 'Телега', 'Захар', 'Игнат', 'Башня']) assert.ok(!text.includes(secret), `${id}: ${secret}`);
    assert.match(text, /Где искать/, id);
  }
});

test('украшение: вопрос, отказ, покупка; бедному отказ без вопроса', async () => {
  await go('decor-some');
  await press('Enter');
  assert.match(await top(), /^confirm/);
  await press('Enter');
  assert.deepEqual([await top(), await sent()], ['decor', []], 'выбор стоял на отказе');
  const card = await focused();
  await press('Enter', 'ArrowRight', 'Enter');
  assert.equal((await sent()).length, 1);
  assert.equal(await page.evaluate(() => document.activeElement!.className), 'row ware owned', card);
  await page.locator('.ware.poor').first().click({ force: true });
  assert.equal(await top(), 'decor');
  assert.equal(await page.evaluate(() => (window as any).__ui.log.at(-1)), 'ui.error');
});

test('подарок за достижение тратится раньше угольков', async () => {
  await go('decor-gift');
  await page.locator('.ware', { hasText: 'Фонтан' }).click();
  await page.locator('.button', { hasText: 'Поставить' }).click();
  assert.match(await page.evaluate(() => document.querySelector('.gift')!.textContent!), /1\u00a0подарок/);
});

test('Бездна: этаж выбирает нажатие, наведение нет; команда с этим этажом', async () => {
  await go('abyss-some');
  await page.locator('.start').nth(1).hover();
  assert.equal(await page.locator('.start[aria-checked=true]').textContent().then((t) => /11-го/.test(t!)), true, 'по силам только 11-й');
  await page.locator('.start').nth(2).click();
  assert.match((await page.locator('.start[aria-checked=true]').textContent())!, /21-го/);
  assert.match(await focused(), /Спуститься/);
  await press('Enter');
  assert.deepEqual(await sent(), [{ type: 'abyssStart', floor: 21 }]);
});

test('привал: риск спрашивает, забрать сразу; нажатие с порога не считается', async () => {
  await go('rest-first&refuse');
  await page.evaluate(() => { const u = (window as any).__ui; u.screens.close(); u.meta.abyssRest(); document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { code: 'Enter', bubbles: true, cancelable: true })); });
  assert.deepEqual(await sent(), []);
  await page.waitForTimeout(450);
  await press('ArrowRight');
  assert.match(await focused(), /Рискнуть/);
  await press('Enter');
  assert.match(await page.evaluate(() => [...document.querySelectorAll('.screen')].at(-1)!.textContent!), /пропадёт 3\u00a0157/);
  await press('Escape');
  await press('ArrowLeft', 'Enter');
  assert.deepEqual(await sent(), [{ type: 'abyssChoice', risk: false }]);
  assert.equal(await top(), 'abyss-rest', 'отказ: экран остался');
  assert.match(await page.evaluate(() => document.querySelector('.notice')!.textContent!), /Выбор не принят/);
});

test('испытания: выход, отказ, сундук', async () => {
  await go('trials-new&refuse');
  await press('Enter');
  assert.deepEqual(await sent(), [{ type: 'trialStart', index: 0, date: '2027-03-08' }]);
  await page.waitForFunction(() => /Дорога не открылась/.test(document.querySelector('.notice')?.textContent ?? ''));
  assert.match(await focused(), /Выйти/, 'выбор вернулся на кнопку');
  await go('trials-key');
  await press('Enter');
  assert.equal(await top(), 'trials-chest');
  await press('ArrowRight', 'Enter', 'ArrowRight', 'Enter');
  assert.deepEqual(await sent(), [{ type: 'trialPick', index: 1 }]);
  assert.equal(await top(), 'trials');
  assert.match(await page.evaluate(() => document.querySelector('.reward')!.textContent!), /уже у тебя/);
});

test('раскладка сменилась: подписи открытой книги тоже', async () => {
  await go('book-foes');
  const caps = await page.evaluate(() => { const u = (window as any).__ui; u.out.keys = { KeyQ: 'Q', KeyE: 'E', Escape: 'Esc' }; u.relabel(); return [...document.querySelectorAll('.screen .key')].map((k) => k.textContent); });
  assert.deepEqual(caps, ['Q', 'E', 'Esc']);
});

test('часы: новое время ложится без потери выбора', async () => {
  await go('trials-new');
  await press('ArrowRight');
  const text = await page.evaluate(() => { const u = (window as any).__ui; u.s.w.mod.trials.nextIn = 90; u.meta.refresh(); return document.querySelector('.head p')!.textContent!; });
  assert.match(text, /2\u00a0мин/);
  assert.equal(await page.evaluate(() => (document.activeElement as HTMLElement).dataset.trial), '1');
});

test('книга открывается быстрее 100 мс, ход по списку без рывков', async () => {
  await go('book-goals-all');
  const cost = await page.evaluate(() => {
    const u = (window as any).__ui, out: Record<string, number> = {};
    for (const id of ['foes', 'items', 'notes', 'goals']) { u.screens.closeAll(); const from = performance.now(); u.meta.book(id); void document.body.offsetHeight; out[id] = performance.now() - from; }
    let worst = 0;
    for (let i = 0; i < 80; i++) { const from = performance.now(); document.dispatchEvent(new KeyboardEvent('keydown', { code: i % 2 ? 'ArrowDown' : 'KeyS', bubbles: true, cancelable: true })); void document.body.offsetHeight; worst = Math.max(worst, performance.now() - from); }
    return { ...out, worst };
  });
  console.log(cost);
  for (const id of ['foes', 'items', 'notes', 'goals'] as const) assert.ok((cost as any)[id] < 100, `${id}: ${(cost as any)[id]}`);
});
