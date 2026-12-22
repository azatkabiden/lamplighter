// Настоящий Chromium на странице page/index.ts: вёрстка всех состояний, клавиатура, мышь, сохранность вещей и угольков.
import assert from 'node:assert/strict';
import { existsSync, rmSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { after, before, beforeEach, test } from 'node:test';
import { chromium } from 'playwright-core';
import type { Browser, Page } from 'playwright-core';
import { createServer } from 'vite';
import type { ViteDevServer } from 'vite';
import { int, makeRng, pick } from '../../core/rng.ts';
import type { Item } from '../../core/types.ts';
import { scrapValue, transferCost, upgradeCost } from '../../data/formulas.ts';
import { html } from './page/index.ts';
import type { Look, Sent } from './page/index.ts';
import { states } from './page/states.ts';
import { priceRecut } from './why.ts';

const ROOT = resolve(import.meta.dirname, '../../..'), CACHE = `.cache/T34-${process.pid}`;
const bin = ['chrome-linux64/chrome', 'chrome-linux/chrome'].map((p) => join(homedir(), '.cache/ms-playwright/chromium-1260', p)).find(existsSync);
const problems: string[] = [];
let server: ViteDevServer, browser: Browser, page: Page, url = '';

before(async () => {
  server = await createServer({
    root: ROOT, configFile: join(ROOT, 'vite.config.ts'), cacheDir: CACHE, logLevel: 'error', optimizeDeps: { entries: [], noDiscovery: true }, server: { host: '127.0.0.1', port: 0, hmr: false, watch: null },
    plugins: [{ name: 'items-page', configureServer(s) { s.middlewares.use('/items.html', (_q, res) => { res.setHeader('content-type', 'text/html'); res.end(html); }); } }],
  });
  await server.listen();
  url = server.resolvedUrls!.local[0];
  browser = await chromium.launch({ executablePath: bin });
  page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => problems.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') problems.push(m.text()); });
});
beforeEach(() => { problems.length = 0; });
after(async () => { await browser?.close(); await server?.close(); rmSync(join(ROOT, CACHE), { recursive: true, force: true }); });

const go = async (state: string, more = '&bare'): Promise<void> => {
  await page.mouse.move(1, 1);
  for (let n = 1; ; n++) {
    await page.goto(`${url}items.html?fast&state=${state}${more}`);
    for (let i = 0; i < 600 && !problems.length; i++) { if (await page.evaluate(() => window.__ready === true)) return; await page.waitForTimeout(25); }
    // На общей машине поднимают и гасят сети, Chromium тогда рвёт загрузку. Повторяем только это.
    const net = problems.length > 0 && problems.every((p) => p.includes('ERR_NETWORK_CHANGED'));
    assert.ok(net && n < 3, `${state} не открылось: ${problems.join('; ')}`);
    problems.length = 0;
  }
};
const press = async (...keys: string[]): Promise<void> => { for (const k of keys) await page.keyboard.press(k); };
const top = (): Promise<string> => page.evaluate(() => (window as any).__ui.screens.top?.id ?? '');
const focused = (): Promise<string> => page.evaluate(() => { const n = document.activeElement; return n && n !== document.body ? n.getAttribute('aria-label') ?? n.textContent ?? '' : ''; });
const seen = (sel: string): Promise<string> => page.evaluate((s) => [...document.querySelectorAll(s)].filter((n) => (n as HTMLElement).offsetParent !== null).map((n) => n.textContent).join(' | '), sel);
const sounds = (): Promise<string[]> => page.evaluate(() => (window as any).__ui.log.splice(0));
const sent = (): Promise<Sent[]> => page.evaluate(() => (window as any).__ui.sent.splice(0));
const kinds = async (): Promise<string[]> => (await sent()).map((x) => x.c.type).filter((t) => t !== 'seen');
interface P { worn: Record<string, string>; bag: Item[]; chest: Item[]; wagon: Item[]; embers: number; artifacts: string[]; artifactSlots: string[]; lens: string; potion: string; parts: any }
const prof = (): Promise<P> => page.evaluate(() => structuredClone((window as any).__ui.sim.w.profile));
/** Выбор на вещь с такой Силой, как его поставили бы стрелки. */
const aim = (power: number, box = '.screen:not([inert]) .items'): Promise<string> => page.evaluate(([v, b]) => { const n = [...document.querySelectorAll<HTMLElement>(`${b} .list .tile`)].find((t) => t.querySelector('.power')?.textContent === String(v))!; n.focus(); return n.getAttribute('aria-label')!; }, [power, box] as const);

const broken = (tight: boolean): Promise<string[]> => page.evaluate((whole) => {
  for (const a of document.getAnimations()) if (a.effect?.getComputedTiming().endTime !== Infinity) a.finish();
  const bad: string[] = [], walk = document.createTreeWalker(document.querySelector('.ui')!, NodeFilter.SHOW_TEXT), range = document.createRange();
  while (walk.nextNode()) {
    const node = walk.currentNode, box = node.parentElement!, text = node.textContent!.trim();
    if (!text || getComputedStyle(box).visibility === 'hidden') continue;
    range.selectNodeContents(node);
    const r = range.getBoundingClientRect();
    if (!r.width) continue;
    const roll = box.closest('.list,.side,.places,.counter-top .shelf'), size = parseFloat(getComputedStyle(box).fontSize) * ((box as any).currentCSSZoom ?? 1);
    if (r.left < -1 || r.right > innerWidth + 1 || (!roll && (r.top < -1 || r.bottom > innerHeight + 1))) bad.push(`за окном: ${text}`);
    const frame = box.closest('button,.key,.notice,.paper,.panel,.gear')?.getBoundingClientRect();
    if (frame && (r.left < frame.left - 1 || r.right > frame.right + 1)) bad.push(`шире рамки: ${text}`);
    const deed = box.closest('.items button')?.getBoundingClientRect();
    if (deed && !box.closest('.power') && (r.top < deed.top - 2 || r.bottom > deed.bottom + 2)) bad.push(`выше кнопки: ${text}`);
    if (size < 14) bad.push(`мелко ${size}: ${text}`);
  }
  // Длинный только список разбора: остальное видно без прокрутки.
  if (whole) for (const n of document.querySelectorAll<HTMLElement>('.items .side,.items .places,.items .shelf')) if (!n.querySelector('.ledger') && n.scrollHeight > n.clientHeight + 1) bad.push(`не влезло ${n.scrollHeight - n.clientHeight}: ${n.className}`);
  return bad;
}, tight);

for (const half of [0, 1]) test(`все состояния, часть ${half + 1}: ничего не вылезло, не обрезано и не мельче 14`, { timeout: 180_000 }, async () => {
  const wrong: string[] = [], shapes: [number, number, boolean][] = [[1280, 720, false], [1728, 1117, false], [2560, 1440, false], [1280, 720, true]];
  for (const s of states.filter((_, i) => i % 2 === half)) {
    await go(s.id);
    assert.notEqual(await focused(), '', `${s.id}: выбор есть сразу`);
    for (const [width, height, large] of shapes) {
      await page.setViewportSize({ width, height });
      if (large) await page.evaluate(() => (window as any).__ui.large());
      wrong.push(...(await broken(!large)).map((b) => `${s.id} ${width}${large ? ' крупно' : ''}: ${b}`));
    }
    await page.setViewportSize({ width: 1280, height: 720 });
  }
  assert.deepEqual(wrong, []);
  assert.deepEqual(problems, []);
});

test('инвентарь с клавиатуры: Tab открывает и закрывает, надеть, замок, отбор, вкладки', async () => {
  await go('bag', '');
  await press('Tab');
  assert.equal(await top(), '', 'второй Tab закрыл');
  await press('Tab');
  assert.equal(await top(), 'bag');
  await sounds();
  await aim(40);
  const uid = (await prof()).bag.find((it) => it.power === 40)!.uid;
  await press('Enter');
  assert.equal((await prof()).worn.melee, uid, 'Ввод надел');
  assert.ok((await sounds()).includes('ui.accept'));
  assert.match(await focused(), /Сила 40, надета/, 'видно сразу, выбор на месте');
  await press('KeyF');
  assert.equal((await prof()).bag.find((it) => it.uid === uid)!.locked, true);
  await press('KeyX');
  assert.match(await seen('.notice'), /надета|замк/i, 'отказ словами');
  assert.ok((await sounds()).includes('ui.error'));
  assert.deepEqual(await kinds(), ['equip', 'lock'], 'отказ не слал команд');
  await press('KeyC');
  assert.match(await seen('[aria-selected=true]'), /Чары/);
  await press('KeyC', 'Escape');
  assert.equal(await top(), '');
});

test('чары с клавиатуры: выбрать, вложить, вернуть', async () => {
  await go('charms');
  const charm = async (i: number): Promise<{ pick: number; level: number }> => { const p = await prof(); return p.bag.find((it) => it.uid === p.worn.melee)!.charms[i]; }, spot = (id: string): Promise<void> => page.evaluate((v) => document.querySelector<HTMLElement>(`[data-spot="${v}"]`)!.focus(), id);
  await spot('2-o1');
  await press('Enter');
  assert.equal((await charm(2)).pick, 1);
  await spot('2-s2');
  await press('Enter');
  assert.equal((await charm(2)).level, 2, 'две ступени одним нажатием');
  assert.match(await seen('.have .size'), /Свободно: 3\sочка/);
  await press('Enter');
  assert.equal((await charm(2)).level, 1, 'повтор возвращает верхнюю');
  await spot('0-o1');
  await press('Enter');
  assert.match(await seen('.notice'), /верни очки/);
  await press('KeyR');
  assert.deepEqual([(await charm(0)).level, (await charm(1)).level], [0, 0]);
  assert.deepEqual(await kinds(), ['charmPick', 'charmLevel', 'charmLevel', 'charmsReset']);
});

test('артефакты и линза с клавиатуры', async () => {
  await go('relics');
  await page.evaluate(() => document.querySelector<HTMLElement>('[data-spot=artifact-hook]')!.focus());
  await press('Digit2');
  assert.deepEqual((await prof()).artifactSlots, ['top', 'hook', 'bell']);
  await press('KeyX');
  assert.equal((await prof()).artifactSlots[1], '');
  await press('Enter');
  assert.equal((await prof()).artifactSlots[1], 'hook', 'Ввод ставит на свободное');
  await page.evaluate(() => document.querySelector<HTMLElement>('[data-spot=lens-heat]')!.focus());
  await press('KeyE');
  assert.equal((await prof()).lens, 'heat');
});

test('сундук с клавиатуры: туда, обратно, из повозки; полный отказывает словами', async () => {
  await go('chest');
  await aim(18, '.store');
  const uid = (await prof()).bag.find((it) => it.power === 18)!.uid;
  await press('Enter');
  assert.ok((await prof()).chest.some((it) => it.uid === uid));
  assert.notEqual(await focused(), '');
  await page.evaluate(() => (document.querySelectorAll('.store')[1].querySelector('.tile') as HTMLElement).focus());
  await press('KeyE');
  assert.equal((await prof()).chest.length, 31);
  await go('chest-full');
  await press('KeyE');
  assert.match(await seen('.notice'), /полон/);
  assert.deepEqual(await kinds(), []);
});

test('кузница с клавиатуры: Ввод не тратит угольки с вещи; улучшить, переплавить через вопрос', async () => {
  await go('forge');
  await press('Enter');
  assert.deepEqual(await kinds(), []);
  assert.match(await focused(), /Улучшить/);
  await press('Enter');
  let p = await prof();
  assert.equal(p.bag.find((it) => it.uid === p.worn.melee)!.power, 35);
  assert.equal(p.embers, 12_400 - 845);
  await go('melt');
  await press('KeyE');
  assert.equal((await top()).replace(/-\d+/, ''), 'confirm');
  await press('Enter');
  assert.deepEqual(await kinds(), [], 'выбор стоял на отказе');
  await press('KeyE', 'ArrowRight', 'Enter');
  p = await prof();
  assert.equal(p.bag.find((it) => it.uid === p.worn.melee)!.power, 40);
  assert.equal(p.bag.length, 16);
  assert.equal(await top(), 'forge');
  assert.notEqual(await focused(), '');
});

test('лавка, травница, огранщица с клавиатуры; Tab там ходит по кнопкам', async () => {
  await go('shop');
  await press('ArrowDown', 'ArrowDown', 'KeyE');
  let p = await prof();
  assert.equal(p.embers, 12_400 - 2061);
  assert.equal(p.bag.length, 18);
  await press('KeyE');
  assert.equal((await prof()).embers, p.embers, 'второй раз не купить');
  await press('ArrowDown', 'KeyE');
  assert.ok((await prof()).artifacts.includes('glow-jar'));
  await press('KeyR');
  assert.equal((await prof()).parts.loot.shop.refreshed, true);
  const was = await focused();
  await press('Tab');
  assert.equal(await top(), 'shop');
  assert.notEqual(await focused(), was);
  await go('herbs');
  await press('ArrowDown', 'Enter');
  const [{ c }] = await sent();
  assert.deepEqual(c, { type: 'potion', id: (await prof()).potion });
  assert.notEqual((await prof()).potion, 'resin');
  await go('gems');
  await press('KeyE');
  p = await prof();
  assert.equal(p.embers, 12_400 - 1230);
  assert.match(await focused(), /Новая/);
  await press('ArrowRight', 'ArrowRight', 'Enter');
  assert.ok((await prof()).parts.enchants.recut, 'Ввод только перевёл на кнопку');
  await press('Enter');
  assert.equal((await prof()).parts.enchants.recut ?? null, null);
});

test('разбор: вернуть до срока, надеть ждущую, перековать нельзя, сам через 10 с и при выходе', { timeout: 60_000 }, async () => {
  await go('bag');
  await aim(23);
  await press('KeyX');
  let p = await prof();
  assert.equal(p.parts.loot.scrap.uids.length, 1);
  assert.equal(p.embers, 12_400, 'угольки только после срока');
  await press('KeyZ');
  p = await prof();
  assert.equal(p.bag.length, 17);
  assert.equal(p.parts.loot.scrap?.uids.length ?? 0, 0);
  await aim(23);
  await press('KeyX', 'KeyE');
  p = await prof();
  assert.equal(p.parts.loot.scrap?.uids.length ?? 0, 0, 'надетая не разбирается');
  assert.equal(p.bag.find((it) => it.uid === p.worn.melee)!.power, 23);
  assert.equal(await seen('.notice'), '');
  await aim(18);
  await press('KeyX', 'Escape');
  p = await prof();
  assert.equal(p.bag.length, 16, 'выход разобрал');
  assert.equal(p.embers, 12_425);
  await go('gems');
  await page.evaluate(() => { const { sim } = (window as any).__ui; sim.command({ type: 'scrap', uids: [sim.w.profile.bag.find((it: Item) => it.power === 23).uid] }); });
  await aim(23);
  await press('KeyE');
  assert.match(await seen('.notice'), /разбор/i);
  await go('scrap-wait');
  const before = await prof();
  await page.waitForFunction((n) => (window as any).__ui.sim.w.profile.embers > n, before.embers, { timeout: 15_000 });
  p = await prof();
  assert.equal(p.embers, before.embers + 493);
  assert.equal(p.bag.length, before.bag.length - 14);
  assert.equal(await top(), 'forge');
});

test('мышь: наведение и прокрутка не выбирают, щелчок выбирает, двойной надевает', async () => {
  await go('bag-full');
  const picked = (): Promise<string> => page.evaluate(() => document.querySelector('.items .side h3')!.textContent!), tile = (n: number) => page.locator('.items .list .tile').nth(n);
  const old = await picked(), power = (): Promise<string> => page.evaluate(() => document.querySelector('.items .side .force b')!.textContent!);
  await tile(9).hover();
  await page.waitForTimeout(400);
  assert.equal(await picked(), old);
  assert.match(await seen('.tip'), /Сила/);
  await page.mouse.wheel(0, 400);
  await page.waitForTimeout(100);
  assert.equal(await picked(), old, 'прокрутка под мышью не выбирает');
  await press('KeyX');
  assert.equal((await prof()).parts.loot.scrap.uids.length, 1);
  assert.equal((await prof()).parts.loot.scrap.uids[0], (await prof()).bag.find((it) => it.power === 142)!.uid, 'разобрана та, что на листе');
  await press('KeyZ');
  await tile(9).click();
  assert.equal(await power(), '127');
  assert.deepEqual((await kinds()), ['scrap', 'scrapUndo']);
  await tile(9).dblclick();
  const p = await prof();
  assert.ok(Object.values(p.worn).some((uid) => p.bag.find((it) => it.uid === uid)?.power === 127));
  await go('scrap');
  await page.locator('.items .list .tile').nth(0).click();
  assert.match(await seen('.sum'), /13\sвещей/);
  await page.getByRole('button', { name: /^Разобрать/ }).click();
  await page.locator('.notice button').click();
  assert.deepEqual(await kinds(), ['scrap', 'scrapUndo']);
  await go('shop');
  await page.locator('.ware').nth(1).click();
  await page.getByRole('button', { name: /^Купить/ }).click();
  assert.equal((await prof()).embers, 12_400 - 1831);
});

/** Что должно остаться после команды: ни одной лишней или пропавшей вещи, ни одного лишнего уголька. */
function check(x: Sent): string {
  const { c, before: a, after: b } = x, old = new Map(a.items.map((it) => [it.uid, it as Item])), ids = b.items.map((it) => it.uid);
  if (new Set(ids).size !== ids.length) return 'вещь удвоилась';
  const gone = a.items.filter((it) => !ids.includes(it.uid)).map((it) => it.uid).sort(), came = ids.filter((uid) => !old.has(uid)), paid = a.embers - b.embers, is = (l: Look): string => JSON.stringify(l);
  if (b.worn.some((uid) => uid && !ids.includes(uid))) return 'надета вещь, которой нет';
  if (is(a) === is(b)) return '';
  let lost: string[] = [], price = 0, plus = 0;
  if (c.type === 'scrapCommit' || (c.type === 'scrap' && gone.length)) { lost = [...a.waits].sort(); price = -lost.reduce((v, uid) => v + scrapValue(old.get(uid)!), 0); }
  else if (c.type === 'upgrade') price = a.free ? 0 : upgradeCost(old.get(c.uid)!.power, old.get(c.uid)!.upgrades);
  else if (c.type === 'transfer') { lost = [c.from]; price = transferCost(old.get(c.legend)!.power, old.get(c.from)!.power); }
  else if (c.type === 'recut') price = priceRecut(old.get(c.uid)!);
  else if (c.type === 'buy') { price = (c.index < a.shop!.items.length ? a.shop!.items[c.index] : a.shop!.artifact)!; plus = c.index < a.shop!.items.length ? 1 : 0; }
  else if (c.type === 'refreshShop') price = a.shop!.refresh;
  if (gone.join() !== lost.join()) return `пропало ${gone}, ждали ${lost}`;
  if (came.length !== plus) return `появилось ${came.length}, ждали ${plus}`;
  return paid === price ? '' : `угольков ушло ${paid}, ждали ${price}`;
}

test('случайные нажатия: вещи и угольки не теряются и не удваиваются, выбор не пропадает', { timeout: 120_000 }, async () => {
  const KEYS = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter', 'Enter', 'Space', 'Tab', 'KeyE', 'KeyE', 'KeyX', 'KeyF', 'KeyC', 'KeyR', 'KeyG', 'KeyZ', 'Digit1', 'Digit2', 'Digit3', 'PageDown', 'Escape'];
  const done = new Map<string, number>();
  for (const [n, id] of ['bag-full', 'chest', 'chest-full', 'forge', 'melt', 'scrap', 'shop', 'gems', 'charms', 'relics', 'herbs'].entries()) {
    const r = makeRng(n + 1, 'mash');
    await go(id, '');
    const screen = await top();
    let act = '';
    for (let i = 0; i < 160; i++) {
      if (!(await top())) await page.evaluate((v) => (window as any).__ui.items.open(v), screen);
      const way = int(r, 0, 9);
      const key = pick(r, KEYS), x = int(r, 40, 1240), y = int(r, 50, 700);
      act = way < 7 ? key : `${way < 9 ? 'щелчок' : 'двойной'} ${x},${y}`;
      if (way < 7) await press(key); else await page.mouse.click(x, y, { clickCount: way < 9 ? 1 : 2 });
      if (await top()) assert.notEqual(await focused(), '', `${id}, шаг ${i}, ${act}: выбор пропал`);
    }
    for (const x of await sent()) { done.set(x.c.type, (done.get(x.c.type) ?? 0) + 1); assert.equal(check(x), '', `${id}: ${JSON.stringify(x.c)}`); }
  }
  console.log(`команд: ${[...done].map(([k, v]) => `${k} ${v}`).join(', ')}`);
  assert.ok(done.size >= 12, 'случай дошёл до разных команд');
  assert.deepEqual(problems, []);
});
