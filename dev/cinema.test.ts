// Intro and credits: words and timing, skippable at any moment, input does not reach the game, a broken image does not hold the player.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { open, serve } from '../tools/browser.ts';
import * as text from '../src/data/text/cinema.ts';
import type { Film } from '../src/view/cinema/index.ts';

type Win = Window & { __film: Film; __ready?: boolean; __end?: string; __heard: string[] };
let site: Awaited<ReturnType<typeof serve>>, tab: Awaited<ReturnType<typeof open>>;
before(async () => { site = await serve(); tab = await open(960, 540); });
after(async () => { await tab?.browser.close(); await site?.close(); });
/** Open the cutscene and record how it ended and what the page under it heard. */
async function show(film: string, more = '', wait = true): Promise<void> {
  const { page } = tab;
  await page.goto(new URL(`/dev/cinema.html?film=${film}&q=low${more}`, site.url).href);
  await page.waitForFunction(() => !!(window as unknown as Win).__film);
  await page.evaluate(() => { const w = window as unknown as Win; w.__heard = []; for (const t of ['keydown', 'keyup', 'pointerdown', 'click']) addEventListener(t, () => w.__heard.push(t)); void w.__film.done.then((e) => (w.__end = e)); });
  if (wait) await page.waitForFunction(() => (window as unknown as Win).__ready === true, undefined, { timeout: 60000 });
}
const state = (): Promise<{ end: string | null; left: number; heard: string[] }> => tab.page.evaluate(() => { const w = window as unknown as Win; return { end: w.__end ?? null, left: document.querySelectorAll('.film').length, heard: w.__heard }; });
const ended = (): Promise<unknown> => tab.page.waitForFunction(() => (window as unknown as Win).__end !== undefined, undefined, { timeout: 5000 });

test('intro: 25 seconds, every moment draws, its own caption', async () => {
  await show('intro', '&at=0');
  assert.ok(Math.abs((await tab.page.evaluate(() => (window as unknown as Win).__film.total)) - 25) <= 1);
  const seen = new Set<string>();
  for (let t = 0.2; t < 25.5; t += 0.7) seen.add(await tab.page.evaluate((t) => { (window as unknown as Win).__film.seek(t); return document.querySelector('.say')!.textContent!; }, t));
  assert.deepEqual([...seen], [...text.intro]); assert.equal((await state()).end, null);
});
test('credits: draw from start to end, one line remains at the end', async () => {
  await show('credits', '&at=0');
  const last = await tab.page.evaluate(() => { const f = (window as unknown as Win).__film; for (let t = 0; t < f.total; t += 1.3) f.seek(t); f.seek(f.total - 3); const r = document.querySelector('.roll')!.getBoundingClientRect(); return { gone: r.bottom <= 1, end: getComputedStyle(document.querySelector('.last')!).opacity }; });
  assert.ok(last.gone && +last.end > 0.9, JSON.stringify(last)); assert.equal((await state()).end, null);
});
test("credits: Ignat's words show exactly on time", async () => {
  await show('credits', '&at=0');
  const seen = await tab.page.evaluate(() => { const f = (window as unknown as Win).__film, out: string[] = []; for (let t = 0; t < f.total; t += 0.25) { f.seek(t); const e = document.querySelector<HTMLElement>('.say')!; if (+e.style.opacity > 0.9 && out.at(-1) !== e.textContent) out.push(e.textContent!); } return out; });
  assert.deepEqual(seen, [...text.seat]);
});
test('skip: Esc at once, key and mouse by holding, a short press does nothing; the game hears nothing', async () => {
  const { page } = tab;
  await show('intro');
  await page.keyboard.press('KeyE'); await page.mouse.click(300, 300); await page.waitForTimeout(900);
  assert.deepEqual(await state(), { end: null, left: 1, heard: [] });
  await page.keyboard.down('Space'); await ended(); await page.keyboard.up('Space');
  assert.equal((await state()).end, 'skip'); assert.equal((await state()).left, 0);
  await show('credits'); await page.mouse.down(); await ended(); await page.mouse.up(); assert.equal((await state()).end, 'skip');
  await show('intro'); await page.keyboard.press('Escape'); await ended(); assert.deepEqual((await state()).heard.filter((e) => e === 'keydown'), []);
});
test('skip while models load: no black screen left', async () => {
  await tab.page.route('**/models/**', async (r) => { await new Promise((ok) => setTimeout(ok, 1500)); await r.continue().catch(() => {}); });
  await show('intro', '', false); await tab.page.keyboard.press('Escape'); await ended();
  const s = await state(); assert.deepEqual([s.end, s.left, s.heard.includes('keydown')], ['skip', 0, false]);
  await tab.page.unrouteAll({ behavior: 'ignoreErrors' });
});
test('model failed to load: intro quietly yields to the game', async () => {
  await tab.page.route('**/people/ignat.bin', (r) => r.abort());
  await show('intro', '', false); await ended(); assert.equal((await state()).end, 'error'); assert.equal((await state()).left, 0);
  await tab.page.unrouteAll({ behavior: 'ignoreErrors' });
});
