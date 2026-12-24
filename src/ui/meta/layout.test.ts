// Вёрстка каждого состояния во всех окнах и ход по кнопкам. Снимки: SHOTS=1 node --test src/ui/meta/layout.test.ts кладёт их в shots/T36.
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import type { Page } from 'playwright-core';
import { states } from './page/states.ts';
import type { State } from './page/states.ts';
import { broken, go, page, problems, ROOT, spare, stand } from './stand.test.ts';

const SHOTS = process.env.SHOTS;
stand();

/** Все состояния на двух страницах сразу. */
const each = async (work: (s: State, page: Page) => Promise<void>): Promise<void> => {
  const queue = [...states];
  await Promise.all([page, spare].map(async (p) => { for (let s = queue.shift(); s; s = queue.shift()) await work(s, p); }));
};
const shape = async (on: Page, [width, height, scale, big]: Shape): Promise<void> => {
  await on.setViewportSize({ width, height });
  await on.evaluate(([scale, bigText]) => (window as any).__ui.look({ scale, bigText }), [scale, big] as const);
};
type Shape = readonly [width: number, height: number, scale: number, big: boolean];
const SHAPES: Record<string, Shape> = { 1280: [1280, 720, 1, false], 1728: [1728, 1117, 1, false], 2560: [2560, 1440, 1, false], 1024: [1024, 600, 1, false], '1280-120': [1280, 720, 1.2, false], '1280-large': [1280, 720, 1.4, true] };

test('все состояния: ничего не вылезло, не обрезано и не мельче 14', { timeout: 600_000 }, async () => {
  const wrong: string[] = [];
  if (SHOTS) mkdirSync(join(ROOT, 'shots/T36'), { recursive: true });
  await each(async (s, page) => {
    await go(s.id, page);
    for (const [name, size] of Object.entries(SHAPES)) {
      await shape(page, size);
      await page.evaluate(() => { document.activeElement?.scrollIntoView({ block: 'nearest' }); return new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); });
      wrong.push(...(await broken(page)).map((b) => `${s.id} ${name}: ${b}`));
      if (SHOTS) await page.screenshot({ path: join(ROOT, `shots/T36/${s.id}-${name}.jpg`), quality: 82, type: 'jpeg' });
    }
    await page.setViewportSize({ width: 1280, height: 720 });
  });
  assert.deepEqual(wrong, []);
  assert.deepEqual(problems, []);
});

test('испытания крупно и тесно: Сила, оружие и условия видны без прокрутки', async () => {
  for (const id of ['trials-new', 'trials-worst', 'trials-part']) {
    await go(id); await shape(page, SHAPES['1280-large']);
    const cut = await page.evaluate(() => [...document.querySelectorAll('.trial')].flatMap((card, i) => { const low = card.querySelector('.text')!.getBoundingClientRect().bottom; return ['.facts', '.lent', '.names'].filter((q) => { const n = card.querySelector(q); return !!n && n.getBoundingClientRect().bottom > low + 1; }).map((q) => `${i}${q}`); }));
    assert.deepEqual(cut, [], id);
  }
  await page.setViewportSize({ width: 1280, height: 720 });
});

test('масштаб только увеличивает: ни одна надпись не мельче прежней', async () => {
  for (const id of ['book-foes', 'trials-new', 'trials-chest', 'abyss-some', 'rest-worst', 'decor-some']) {
    await go(id);
    let was: number[] = [];
    for (const scale of [0.8, 0.9, 1, 1.1, 1.15, 1.2, 1.3, 1.4]) {
      await shape(page, [1280, 720, scale, false]);
      const now = await page.evaluate(() => [...[...document.querySelectorAll('.screen')].at(-1)!.querySelectorAll('h2,h3,p,b,small,.label')].map((e) => parseFloat(getComputedStyle(e).fontSize) * ((e as any).currentCSSZoom ?? 1)));
      assert.deepEqual(now.filter((v, i) => v < (was[i] ?? 0) - 0.05), [], `${id} ${scale}`);
      was = now;
    }
  }
  await page.setViewportSize({ width: 1280, height: 720 });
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
