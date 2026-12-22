// Настоящий Chromium на странице dev/ui.html: вёрстка и раскладка всех состояний, набор, клавиатура и мышь с настоящим вводом, сверка с миром, цена кадра.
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
  page.on('response', (r) => { if (r.status() >= 400) problems.push(`${r.status()} ${r.url()}`); });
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

/** Экран выскочил сам: первые полсекунды нажатия не считаются. */
const settle = (): Promise<void> => page.waitForTimeout(520);
/** Выражение на странице: ui это window.__ui. */
const run = <T = any>(f: (ui: any, a: any) => T | Promise<T>, a?: unknown): Promise<T> => page.evaluate(([code, arg]) => (0, eval)(`(${code})`)((window as any).__ui, arg), [f.toString(), a] as [string, unknown]) as Promise<T>;
const NB = '\u00a0', flat = (t: string | null | undefined): string => (t ?? '').replaceAll(NB, ' ');
const text = async (sel: string): Promise<string> => flat(await page.locator(sel).first().textContent());

/** Надписи за окном, шире рамки и мелкие; части экрана боя друг на друге и на герое. */
const broken = (): Promise<string[]> => page.evaluate(() => {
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
    for (let n: HTMLElement | null = box; n; n = n.parentElement) { const m = getComputedStyle(n).transform; if (m.startsWith('matrix(')) zoom *= Math.hypot(...(m.slice(7).split(',').slice(0, 2).map(Number) as [number, number])); }
    const roll = box.closest('.body,.list'), size = parseFloat(getComputedStyle(box).fontSize) * zoom;
    if (r.left < -1 || r.right > innerWidth + 1 || (!roll && (r.top < -1 || r.bottom > innerHeight + 1))) bad.push(`за окном: ${words}`);
    const frame = box.closest('button,.key,.herald,.find,.panel,.notice,.purse,.bar')?.getBoundingClientRect();
    if (frame && (r.left < frame.left - 1 || r.right > frame.right + 1)) bad.push(`шире рамки: ${words}`);
    // Клавиша на полке стоит под своим значком: ей хватает 12.
    if (size < (box.matches('.dock .key') ? 11.9 : 13.9)) bad.push(`мелко ${size.toFixed(1)}: ${words}`);
  }
  if (document.querySelector('.screen') || !document.querySelector('.hud')) return bad;
  const parts = [...document.querySelectorAll<HTMLElement>('.boss,.herald,.find,.notice,.compass,.purse,.note,.weapons,.life,.arts,.status,.edge>span,.prompt,.dodges')].filter((n) => n.getClientRects().length && getComputedStyle(n).visibility !== 'hidden' && n.textContent !== undefined && n.getBoundingClientRect().height > 2)
    .map((n) => ({ name: n.className || n.parentElement!.className, r: n.getBoundingClientRect() }));
  // Герой ростом 1,8 м в точке, куда смотрит камера.
  const h = innerHeight, me = { left: innerWidth / 2 - h * 0.03, right: innerWidth / 2 + h * 0.03, top: h * 0.53, bottom: h * 0.65 };
  if (document.querySelector<HTMLElement>('.fallen')!.hidden) parts.push({ name: 'герой', r: me as DOMRect });
  parts.forEach((a, i) => parts.slice(i + 1).forEach((b) => {
    if (/compass|purse/.test(a.name) && /compass|purse|note/.test(b.name)) return;
    const w = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left), t = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
    if (w > 2 && t > 2) bad.push(`накрывает: ${a.name} и ${b.name} на ${w.toFixed()}×${t.toFixed()}`);
  }));
  return bad;
});

test('все состояния: ничего не вылезло, не обрезано, не накрыто и не мельче 14', { timeout: 180_000 }, async () => {
  const wrong: string[] = [], shapes: [number, number, boolean][] = [[1280, 720, false], [1728, 1117, false], [2560, 1440, false], [1280, 720, true]];
  for (const s of states) {
    await go(`state=${s.id}`);
    for (const [width, height, large] of shapes) {
      await page.setViewportSize({ width, height });
      if (large) await run((ui) => ui.large());
      await page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))));
      wrong.push(...(await broken()).map((b) => `${s.id} ${width}${large ? ' крупно' : ''}: ${b}`));
    }
    await page.setViewportSize({ width: 1280, height: 720 });
  }
  assert.deepEqual(wrong, []);
  assert.deepEqual(problems, []);
});

test('худший случай: сколько находок и строк видно', async () => {
  const seen = (): Promise<number[]> => run(() => [[...document.querySelectorAll('.find')].filter((n) => getComputedStyle(n).visibility !== 'hidden').length, document.querySelectorAll('.herald .line').length]);
  for (const [query, want] of [['', [4, 3]], ['&scale=1.4&big', [2, 1]], ['&scale=1.4&big&long', [2, 1]]] as [string, number[]][]) {
    await go(`state=worst${query}`);
    await page.waitForTimeout(60);
    assert.deepEqual(await seen(), want, query);
  }
  await go('state=loot');
  assert.deepEqual((await seen())[0], 4, 'без сообщений места на все четыре');
});

// ─── Набор

test('пауза с клавиатуры: ход, вопрос, отказ, выход', async () => {
  await go('state=pause');
  assert.match(await focused(), /Продолжить/);
  await press('ArrowDown', 'KeyS');
  assert.match(await focused(), /Вернуться в лагерь/);
  await press('Enter');
  assert.match(await top(), /^confirm/);
  assert.match(await focused(), /Не надо/, 'выбор на отказе');
  assert.equal(await run(() => (document.querySelector('[data-screen=pause]') as HTMLElement).inert), true, 'нижний экран неживой');
  await press('Escape');
  assert.equal(await top(), 'pause');
  assert.match(await focused(), /Вернуться в лагерь/, 'выбор вернулся туда, откуда ушёл');
  assert.deepEqual(await run((ui) => ui.sent), []);
  await press('Tab');
  assert.match(await focused(), /Сохранить и выйти/);
  await press('Tab');
  assert.match(await focused(), /Продолжить/, 'по кругу');
  assert.ok(await run(() => getComputedStyle(document.activeElement!, '::after').content !== 'none'), 'выбор виден');
  await press('Escape');
  assert.equal(await top(), '');
  assert.equal(await run((ui) => ui.input.enabled), true);
  await press('Escape');
  assert.equal(await top(), 'pause', 'Esc из боя открывает паузу');
});

test('Escape сначала спрашивает сам экран, и при настоящем вводе тоже', async () => {
  await go('state=kit');
  const got = await run((ui) => {
    const { panel, button } = ui.parts, keys: string[] = [];
    (window as any).__keys = keys;
    ui.screens.show({ id: 'own', root: panel({ title: 'Свой', body: [button({ label: 'Да', onPress() {} })] }), onKey(e: KeyboardEvent) { keys.push(e.code); return keys.length < 2; } });
    return ui.screens.top.id;
  });
  assert.equal(got, 'own');
  await press('Escape');
  assert.equal(await top(), 'own', 'экран взял Escape себе');
  await press('Escape');
  assert.equal(await top(), 'kit', 'отказался: закрылся');
  assert.deepEqual(await run(() => (window as any).__keys), ['Escape', 'Escape'], 'спросили по разу');
});

test('вопрос поверх вопроса: у каждого свой ответ; двойной щелчок не попадает в «да»', async () => {
  await go('state=kit');
  const answers = (): Promise<unknown[]> => run(() => (window as any).__a);
  await run((ui) => { const a: unknown[] = ((window as any).__a = ['ждёт', 'ждёт']); for (const i of [0, 1]) ui.parts.confirm(ui.screens, { title: `Вопрос ${i}`, text: 'Точно?', yes: 'Да' }).then((v: boolean) => { a[i] = v; }); });
  assert.deepEqual(await answers(), ['ждёт', 'ждёт']);
  await press('ArrowRight', 'Enter');
  assert.deepEqual(await answers(), ['ждёт', true]);
  assert.match(await focused(), /Не надо/);
  await press('Enter');
  assert.deepEqual(await answers(), [false, true]);
  // Кнопка ровно там, где вопрос поставит своё «да».
  const ask = (): Promise<void> => run((ui) => { (window as any).__a = ['ждёт']; void ui.parts.confirm(ui.screens, { title: 'Удалить?', text: '', yes: 'Да' }).then((v: boolean) => { (window as any).__a = [v]; }); });
  await ask();
  await page.waitForTimeout(300);
  const yes = (await page.locator('.screen:last-child .button.main').boundingBox())!;
  await press('Escape');
  await run((ui, r) => {
    const { button, confirm } = ui.parts, b = button({ label: 'Удалить', onPress() { void confirm(ui.screens, { title: 'Удалить?', text: '', yes: 'Да' }).then((v: boolean) => { (window as any).__a = [v]; }); } });
    b.style.cssText = `position:fixed;left:${r.x}px;top:${r.y}px;width:${r.width}px;height:${r.height}px`;
    ui.screens.show({ id: 'del', root: b });
    (window as any).__a = ['ждёт'];
  }, yes);
  await page.waitForTimeout(150);
  await page.mouse.dblclick(yes.x + yes.width / 2, yes.y + yes.height / 2);
  assert.deepEqual([await answers(), await run((ui) => ui.screens.top.id.slice(0, 7))], [['ждёт'], 'confirm']);
  await page.waitForTimeout(400);
  await page.mouse.click(yes.x + yes.width / 2, yes.y + yes.height / 2);
  assert.deepEqual(await answers(), [true], 'обычный щелчок попадает');
});

test('выбор не теряется: кнопка погасла под вопросом, строка списка перерисована', async () => {
  await go('state=kit');
  await run((ui) => {
    const { panel, button, confirm } = ui.parts, all = ['Раз', 'Два', 'Три'].map((label) => button({ label, onPress: () => { void confirm(ui.screens, { title: label, text: '', yes: 'Да' }); } }));
    (window as any).__b = all;
    ui.screens.show({ id: 'own', root: panel({ title: 'Свой', body: all }), first: () => all[1] });
  });
  await press('Enter');
  await run(() => { (window as any).__b[1].disabled = true; });
  await press('Escape');
  assert.match(await focused(), /Три/, 'соседняя живая кнопка');
  // Сразу, не дожидаясь кадра: следующее нажатие не должно уйти в погасшую.
  assert.match(await run(async () => { (window as any).__b[1].disabled = false; (window as any).__b[2].disabled = true; await null; await null; return document.activeElement!.textContent!; }), /Два|Раз/, 'погасла под выбором на открытом экране');
  await run(() => { (window as any).__b[1].remove(); (window as any).__b[2].remove(); });
  await page.waitForTimeout(20);
  assert.match(await focused(), /Раз/);
  await run((ui) => {
    const { panel, button, list, el } = ui.parts, l = list({ key: (r: any) => r.id, stamp: (r: any) => String(r.n), label: 'Строки', empty: 'Пусто', row: (r: any) => el('div', 'line', button({ label: `минус ${r.id}`, onPress() {} }), button({ label: `плюс ${r.id} ${r.n}`, onPress() {} })) });
    l.set([{ id: 'а', n: 1 }, { id: 'б', n: 1 }]);
    (window as any).__l = l;
    ui.screens.show({ id: 'rows', root: panel({ title: 'Строки', body: [l.root] }), first: () => l.root.querySelectorAll('button')[3] });
  });
  await run(() => (window as any).__l.set([{ id: 'а', n: 1 }, { id: 'б', n: 2 }]));
  assert.equal(flat(await focused()), 'плюс б 2');
  await run(() => (window as any).__l.set([{ id: 'а', n: 1 }]));
  assert.equal(flat(await focused()), 'плюс а 1');
  await run(() => { const l = (window as any).__l; l.set([{ id: 'а', n: 1 }, { id: 'б', n: 1 }, { id: 'в', n: 1 }]); l.root.querySelectorAll('button')[2].focus(); l.set([{ id: 'б', n: 2 }, { id: 'в', n: 1 }]); });
  assert.equal(flat(await focused()), 'минус б', 'та же кнопка той же строки, хотя строк стало меньше');
});

test('щелчок по погашенной кнопке и мимо кнопок выбор не снимает', async () => {
  await go('state=kit');
  await run((ui) => { const { panel, button } = ui.parts; ui.screens.show({ id: 'own', root: panel({ title: 'Свой', body: [button({ label: 'Раз', onPress() {} }), button({ label: 'Два', note: 'нельзя', disabled: true, onPress() {} }), button({ label: 'Три', onPress() {} })] }), first: () => document.querySelectorAll<HTMLElement>('[data-screen=own] button')[2] }); });
  for (const spot of ['button >> nth=1', 'h2']) {
    const r = (await page.locator(`[data-screen=own] ${spot}`).boundingBox())!;
    await page.mouse.click(r.x + r.width / 2, r.y + r.height / 2);
    await page.waitForFunction(() => document.activeElement?.textContent === 'Три', undefined, { timeout: 2000 }).catch(() => {});
    assert.equal(await focused(), 'Три', spot);
  }
  // Клавиша раньше таймера: ход всё равно от прежнего места.
  assert.equal(await run(() => { (document.activeElement as HTMLElement).blur(); document.dispatchEvent(new KeyboardEvent('keydown', { code: 'Tab', shiftKey: true, bubbles: true })); return document.activeElement!.textContent; }), 'Раз');
  await press('Tab');
  await press('Tab');
  assert.equal(await focused(), 'Раз');
});

test('экран без кнопок листается стрелками', async () => {
  await go('state=kit');
  await run((ui) => { const { panel, el } = ui.parts; ui.screens.show({ id: 'read', root: panel({ title: 'Письмо', body: Array.from({ length: 60 }, (_, i) => el('p', '', `Строка ${i}`)) }) }); });
  const at = (): Promise<number> => run(() => document.querySelector('[data-screen=read] .body')!.scrollTop);
  await press('ArrowDown');
  assert.ok((await at()) > 100);
  await press('KeyW');
  assert.equal(await at(), 0);
});

test('удержание: рано отпустил, держал, цифровой Enter; подпись и последствие меняются', async () => {
  await go('state=kit');
  await run((ui) => {
    const { panel, button } = ui.parts, b = button({ label: 'Стереть', hold: 0.3, onPress() { (window as any).__n++; } });
    (window as any).__n = 0; (window as any).__h = b;
    ui.screens.show({ id: 'own', root: panel({ title: 'Свой', body: [b] }) });
  });
  const n = (): Promise<number> => run(() => (window as any).__n);
  for (const key of ['Enter', 'NumpadEnter', 'Space']) {
    const was = await n();
    await page.keyboard.down(key); await page.waitForTimeout(80); await page.keyboard.up(key); await page.waitForTimeout(300);
    assert.equal(await n(), was, `${key}: отпустил рано`);
    await page.keyboard.down(key); await page.waitForTimeout(400); await page.keyboard.up(key);
    assert.equal(await n(), was + 1, key);
  }
  await run(() => (window as any).__h.set({ label: 'Удалить', note: '7 вещей', key: 'X' }));
  assert.equal(flat(await focused()), 'Удалить7 вещейX');
  await run(() => (window as any).__h.set({ note: '', disabled: true }));
  assert.equal(await run(() => { const b = (window as any).__h; return `${b.textContent} ${b.disabled}`; }), 'УдалитьX true');
});

test('пустое гнездо: своё место в сетке, выбор с клавиатуры, нажатие', async () => {
  await go('state=kit');
  const size = await run((ui) => {
    const { panel, emptyTile, el } = ui.parts, tiles = [emptyTile('Пусто', undefined, () => { (window as any).__n = 'да'; }), emptyTile('Закрыто', 'lock')];
    ui.screens.show({ id: 'own', root: panel({ title: 'Гнёзда', body: [el('div', 'list grid', ...tiles)] }) });
    tiles[0].parentElement.style.width = '200px';
    return tiles.map((t: HTMLElement) => [t.offsetWidth, t.offsetHeight, t === document.activeElement, t.offsetTop === tiles[0].offsetTop]);
  });
  assert.deepEqual(size, [[60, 60, true, true], [60, 60, false, true]]);
  await press('Enter');
  assert.equal(await run(() => (window as any).__n), 'да');
});

test('подсказка по наведению, соседей и цель не закрывает', async () => {
  await go('state=kit-paper');
  for (const n of [0, 5, 15, 16, 20]) {
    const was = await focused();
    await page.locator('.list.grid .tile').nth(n).hover();
    await page.waitForTimeout(300);
    const over = await run(() => { const t = document.querySelector('.tip')!.getBoundingClientRect(); return [...document.querySelector('.list.grid')!.children].filter((c) => { const r = c.getBoundingClientRect(); return Math.min(r.right, t.right) - Math.max(r.left, t.left) > 1 && Math.min(r.bottom, t.bottom) - Math.max(r.top, t.top) > 1; }).length; });
    assert.equal(over, 0, `вещь ${n}`);
    assert.equal(await page.locator('.tip').count(), 1);
    assert.equal(await focused(), was, 'наведение выбор не двигает');
  }
});

test('цветовая схема меняет ободок и стрелку', async () => {
  const look = async (scheme: string): Promise<string[]> => { await go(`state=results-win&scheme=${scheme}`); return run(() => { const ui = document.querySelector('.ui')!, s = getComputedStyle(ui); return [s.getPropertyValue('--m-nest-legendary'), s.getPropertyValue('--m-nest-rare'), getComputedStyle(document.querySelector('.trend path')!).fill, s.getPropertyValue('--m-boards').slice(0, 200)]; }); };
  const plain = await look('plain'), blue = await look('blue-yellow'), red = await look('red-green');
  assert.deepEqual(plain.map((v, i) => v === blue[i]), [false, false, false, true]);
  assert.notEqual(plain[2], red[2]);
});

// ─── Итоги

const bag = (): Promise<{ worn: string; all: string[]; bag: string[]; embers: number; waits: string[] }> => run((ui) => { const p = ui.sim.w.profile; return { worn: p.worn.melee, all: Object.values(p.worn) as string[], bag: p.bag.map((i: any) => i.uid), embers: p.embers, waits: [...(p.parts.loot?.scrap?.uids ?? [])] }; });
const picked = (): Promise<string> => text('.detail h3');

test('итоги с клавиатуры: первые полсекунды глухи, надеть, разобрать, вернуть', async () => {
  await go('state=results-win');
  const old = await bag();
  await press('KeyE', 'KeyX', 'Enter', 'Escape');
  assert.deepEqual([await bag(), await run((ui) => ui.sent), await top()], [old, [], 'results'], 'клавиши из боя ничего не сделали');
  await settle();
  await press('KeyE');
  const now = await bag();
  assert.notEqual(now.worn, old.worn);
  assert.match(await text('.acts'), /уже надета.*надета/, 'кнопки погасли и говорят почему');
  await press('ArrowUp', 'ArrowRight');
  assert.ok(await run(() => document.activeElement!.closest('.finds')), await focused());
  await press('KeyX');
  assert.match(await text('.notice'), /Разобрано: \d+ угол.*ВернутьZ/);
  assert.equal((await bag()).waits.length, 1);
  await press('KeyZ');
  assert.deepEqual([(await bag()).bag, (await bag()).waits, await page.locator('.notice').count()], [old.bag, [], 0], 'вернулась');
  await press('Enter');
  assert.notEqual((await bag()).worn, now.worn, 'Enter надевает выбранную');
});

test('итоги мышью: разбирается та вещь, на которую щёлкнули', async () => {
  await go('state=results-win');
  await settle();
  const tiles = page.locator('.finds .tile'), first = await picked();
  await tiles.nth(3).hover();
  assert.equal(await picked(), first, 'наведение не выбирает');
  await tiles.nth(2).click();
  const mine = await picked(), before = await bag();
  assert.notEqual(mine, first);
  // Курсор едет к кнопке через соседние вещи.
  await tiles.nth(4).hover();
  await page.getByText('Разобрать').hover();
  await page.getByText('Разобрать').click();
  const { waits } = await bag();
  assert.equal(await run((ui, uid) => ui.parts.itemName(ui.sim.loot.find(uid)), waits[0]), mine);
  assert.equal(waits.length, 1);
  // Ждущую разбора можно надеть: разбор отменяется сам.
  await page.getByText('Надеть').click();
  const after = await bag();
  assert.deepEqual([after.all.includes(waits[0]), after.waits, after.embers, await page.locator('.notice').count()], [true, [], before.embers, 0]);
  await tiles.nth(0).dblclick();
  assert.notDeepEqual((await bag()).all, after.all, 'двойной щелчок надевает');
});

test('незавершённый разбор: угольки приходят по сроку и при выходе', async () => {
  await page.clock.install();
  await go('state=results-win').catch(() => {});
  await page.clock.runFor(1200);
  const start = await bag();
  await press('ArrowUp', 'ArrowRight', 'KeyX');
  await page.clock.runFor(9000);
  assert.deepEqual([(await bag()).embers, (await bag()).waits.length], [start.embers, 1], 'срок ещё идёт');
  await page.clock.runFor(1500);
  const end = await bag();
  assert.ok(end.embers > start.embers && end.waits.length === 0 && end.bag.length === start.bag.length - 1);
  await press('KeyX', 'Escape');
  const out = await bag();
  assert.ok(out.embers > end.embers && out.waits.length === 0, 'выход завершает разбор');
  assert.equal((await run((ui) => ui.sent)).at(-1), 'goHome', 'Esc то же, что «В лагерь»');
  await page.close();
  page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => problems.push(e.message));
});

test('повозка Галки: находка и причина на итогах', async () => {
  await go('state=loot-wagon');
  assert.match(await text('.find'), /в повозку Галки/);
  await go('state=results-wagon');
  await settle();
  assert.match(await text('.acts .button'), /ждёт в повозке Галки, надеть можно в лагере/);
  const was = await bag();
  await press('KeyE');
  assert.deepEqual(await bag(), was);
});

test('«вниз» не прыгает на вещь, спрятанную прокруткой', async () => {
  await go('state=results-full');
  await settle();
  await press('ArrowUp');
  for (let i = 0; i < 9; i++) {
    await press('ArrowDown');
    assert.ok(await run(() => { const r = document.activeElement!.getBoundingClientRect(), l = document.querySelector('.finds .list')!, b = l.getBoundingClientRect(); return !l.contains(document.activeElement) || (r.top >= b.top - 1 && r.bottom <= b.bottom + 1); }), `ход ${i}`);
  }
  const jump = await run(() => {
    const l = document.querySelector('.finds .list')!; l.scrollTop = 0;
    (document.querySelector('.finds .tile') as HTMLElement).focus({ preventScroll: true });
    document.querySelector<HTMLElement>('.acts .button')!.focus({ preventScroll: true });
    document.dispatchEvent(new KeyboardEvent('keydown', { code: 'ArrowUp', bubbles: true }));
    return l.scrollTop;
  });
  assert.equal(jump, 0, 'вверх с кнопки попадает в видимый ряд');
});

test('итоги по числам, сравнение и стрелка', async () => {
  await go('state=results-full');
  assert.deepEqual((await page.locator('.facts .fact b').allTextContents()).map(flat), ['1:07:05', '12 460', '1 из 1', '+130 982', '+1 402 300']);
  await go('state=results-lost');
  assert.match(flat(await page.locator('.facts .fact b').nth(2).textContent()), /^0 из [1-9]/);
  await go('state=results-full');
  assert.equal(await text('.grown'), '+3 уровня, +3 очка чар');
  assert.match(await text('.wagon'), /ждёт 27 вещей\. Чтобы выйти снова, разбери ещё 7 вещей/);
  const wrong = await run((ui) => {
    const { sim } = ui, p = sim.w.profile, items = sim.w.mod.campaign.summary.found.map((u: string) => sim.loot.find(u)).sort((a: any, b: any) => b.power - a.power);
    return [...document.querySelectorAll('.finds .tile')].map((n, i) => {
      const it = items[i], d = Math.round(it.power) - Math.round(sim.loot.find(p.worn[it.slot]).power), t = n.querySelector('.trend')?.innerHTML ?? '';
      const want = d > 0 ? ui.parts.icons.up : d < 0 ? ui.parts.icons.down : '', box = document.createElement('i'); box.innerHTML = want;
      return n.querySelector('.power')!.textContent === String(it.power) && t === box.innerHTML ? '' : `${it.uid} ${it.power} ${d}`;
    }).filter(Boolean);
  });
  assert.deepEqual(wrong, []);
  assert.equal(flat(await text('.detail .versus')), 'сильнее на 94');
});

test('Бездна и испытание говорят своими словами', async () => {
  const say = async (state: string): Promise<string> => { await go(`state=${state}`); return flat(await run(() => [...document.querySelectorAll('.screen,.fallen:not([hidden])')].map((n) => n.textContent).join(' '))); };
  assert.match(await say('results-abyss'), /Осталось внизу: 6 вещей/);
  assert.doesNotMatch(await say('results-abyss'), /Разобрано по дороге/);
  assert.match(await say('results-abyss-empty'), /Находки остались внизу.*Осталось внизу: 2 вещи/);
  assert.match(await say('down-abyss'), /Огонь погас.*останется внизу/);
  assert.match(await say('down-trial'), /Испытание не пройдено/);
  assert.match(await say('pause-trial'), /Испытание: .*Испытание не засчитается/);
  assert.match(await say('results-trial'), /Испытание пройдено/);
  assert.match(await say('results-trial-lost'), /Испытание не пройдено/);
  for (const id of ['down-trial', 'pause-trial', 'results-trial', 'results-trial-lost', 'results-abyss', 'down-abyss']) assert.doesNotMatch(await say(id), /[Мм]аяк/, id);
});

// ─── Бой

test('гибель, попытки, фазы и свойства босса', async () => {
  const down = async (state: string): Promise<[string, number, number]> => { await go(`state=${state}`); return [flat(await text('.fallen')), await page.locator('.fallen .lamp').count(), await page.locator('.fallen .lamp.lost').count()]; };
  assert.deepEqual(await down('down'), ['Огонь ещё держитОсталось 2 попытки. Возврат к привалу.', 3, 1]);
  assert.deepEqual(await down('down-last'), ['Огонь ещё держитПоследняя попытка. Возврат ко входу.', 3, 1]);
  assert.deepEqual(await down('down-over'), ['Огонь погасОпыт, угольки и вещи остаются с тобой.', 3, 1]);
  assert.match((await down('down-warm'))[0], /попытка не тратится/);
  await go('state=boss');
  const gems = (): Promise<string[]> => run(() => [...document.querySelectorAll('.gems i')].map((g) => g.className));
  assert.deepEqual(await gems(), ['past', 'now', '']);
  await run((ui) => { ui.sim.boss.active().data.phase = 2; ui.hud.update(0); });
  assert.deepEqual(await gems(), ['past', 'past', 'now']);
  await go('state=boss-shield');
  assert.deepEqual([await text('.traits'), await text('.boss .line')], ['Огненный след · Последний вздох', 'Неуязвим']);
  const [fill, ward] = await run((ui) => { const a = ui.sim.boss.active(), x = (n: string): number => new DOMMatrix(getComputedStyle(document.querySelector(`.boss ${n}`)!).transform).m41 / document.querySelector<HTMLElement>('.boss .pipe')!.offsetWidth + 1; return [x('.fill') - a.hp / a.maxHp, x('.ward') - a.shield / a.maxHp]; });
  assert.ok(Math.abs(fill) < 0.003 && Math.abs(ward) < 0.003, `${fill} ${ward}`);
  await run((ui) => { ui.sim.boss.active().shieldUntil = 0; ui.hud.update(0); });
  assert.ok(await run(() => new DOMMatrix(getComputedStyle(document.querySelector('.boss .ward')!).transform).m41 <= -document.querySelector<HTMLElement>('.boss .pipe')!.offsetWidth + 1), 'щит после срока не виден');
});

test('за весь бой надписи и шторки сходятся с миром', async () => {
  await go('state=live');
  const { wrong, seen, maps, frames } = await run((ui) => {
    const { sim: s, hud, stage, still } = ui, { w } = s, me = s.hero.actor(), wrong = new Set<string>(), seen = new Set<string>(), $ = (q: string): HTMLElement => document.querySelector(q)!;
    still(true);
    const plain = (t: string | null): string => (t ?? '').replace(/\u00a0/g, ''), y = (n: Element): number => { const m = new DOMMatrix(getComputedStyle(n).transform); return m.m22; };
    const is = (what: string, got: unknown, want: unknown): void => { if (got !== want) wrong.add(`${what}: ${got} вместо ${want}`); };
    const near = (what: string, got: number, want: number): void => { if (Math.abs(got - want) > 0.02) wrong.add(`${what}: ${got.toFixed(3)} вместо ${want.toFixed(3)}`); };
    Object.assign(w.profile, { level: 14, artifacts: ['top', 'bell'], artifactSlots: ['top', 'bell', ''] });
    let maps = 0;
    // Первый заряд начал копиться до боя: его начала не знаем.
    let refill = w.hero.dodge.refillAt, from = 0;
    const born = new Map<any, number>();
    const c = $('.compass canvas') as HTMLCanvasElement, ctx = c.getContext('2d')!, draw = ctx.rotate.bind(ctx);
    ctx.rotate = (a) => { maps++; draw(a); };
    const frames = 3600, slots = [...document.querySelectorAll('.arts .slot')], ids = ['fire', 'cold', 'frozen', 'poison', 'slow', 'chill-immune'];
    for (let i = 0; i < frames; i++) {
      s.step(stage.t.fightInput(s, stage.t.emptyInput()));
      const t = w.time;
      if (me.hp < me.maxHp * 0.3) me.hp = me.maxHp;
      if (i % 500 === 100) { me.shield = 40.2; me.shieldUntil = t + 2; me.statuses.push({ id: 'slow', stacks: 1, until: t + 4, power: 0.1, source: 0, nextTick: 1e9, scripted: false }, { id: 'slow', stacks: 1, until: t + 1.5, power: 0.4, source: 0, nextTick: 1e9, scripted: false }); }
      if (i % 700 === 200) { w.cooldowns.potion = { from: t, ready: t + 5 }; w.cooldowns['artifact:bell'] = { from: t - 1, ready: t + 3 }; w.cooldowns.flash = { from: t, ready: t + 1 }; w.hero.flash = 100; w.hero.ammo = 1.4; }
      hud.update(1 / 60);
      const slow = me.statuses.filter((q: any) => q.id === 'slow' && q.until > t).sort((a: any, b: any) => b.power - a.power)[0];
      if (slow && !born.has(slow)) born.set(slow, t);
      const d = w.hero.dodge, pip = document.querySelectorAll('.dodges b')[d.charges];
      if (d.refillAt !== refill) { refill = d.refillAt; from = t; }
      if (pip && from && refill > t) near('перекат копится', y(pip), (t - from) / (refill - from));
      if (i % 3) continue;
      const hp = Math.min(Math.round(me.maxHp), Math.ceil(me.hp - 1e-6)), sh = me.shieldUntil > t ? Math.ceil(me.shield) : 0;
      if (me.hp > 0) is('здоровье', plain($('.life .value').textContent), `${hp} / ${Math.round(me.maxHp)}${sh ? ` +${sh}` : ''}`);
      if (sh) seen.add('щит');
      is('запас', $('.ammo').textContent, String(Math.floor(w.hero.ammo + 1e-3)));
      if (w.hero.ammo < 5) seen.add('запас');
      is('угольки', plain($('.purse b').textContent), String(w.profile.embers));
      const cool = (what: string, box: Element, key: string): void => {
        const k = w.cooldowns[key], on = !!k && k.ready > t;
        is(`${what}: идёт`, box.classList.contains('wait'), on);
        is(what, box.querySelector('.left')!.textContent, on ? String(Math.ceil(k.ready - t)) : '');
        if (on) { seen.add(what); near(`${what}: шторка`, y(box.querySelector('.veil')!), 1 - (t - k.from) / (k.ready - k.from)); }
      };
      cool('зелье', $('.life .slot'), 'potion'); cool('волчок', slots[0], 'artifact:top'); cool('колокол', slots[1], 'artifact:bell');
      const v = Math.min(100, Math.floor(w.hero.flash + 1e-6));
      is('вспышка', $('.flash').getAttribute('aria-label'), `Вспышка: ${v}%`);
      is('вспышка готова', $('.flash').classList.contains('full'), v >= 100 && (w.cooldowns.flash?.ready ?? 0) <= t);
      is('перекаты', document.querySelectorAll('.dodges .full').length, w.hero.dodge.charges);
      if (w.hero.dodge.charges < 2) seen.add('перекаты');
      for (const id of ids) {
        const all = me.statuses.filter((q: any) => q.id === id && q.until > t), best = all.sort((a: any, b: any) => b.power - a.power)[0], node = $(`.status.${id}`);
        is(`состояние ${id}`, !node.hidden, !!best && me.hp > 0);
        if (best && id === 'slow') { seen.add('замедление'); near('замедление: сильнейшее', y(node.querySelector('.drain')!), 1 - (t - born.get(best)!) / (best.until - born.get(best)!)); }
      }
    }
    return { wrong: [...wrong], seen: [...seen].sort(), maps, frames };
  });
  assert.deepEqual(wrong, []);
  assert.deepEqual(seen, ['волчок', 'запас', 'зелье', 'колокол', 'замедление', 'перекаты', 'щит'].sort(), 'всё проверенное действительно было');
  assert.ok(maps > 5 && maps < frames / 3, `карта рисовалась ${maps} раз за ${frames} кадров`);
});

test('щит после срока, дробный запас луча, потраченное удержание', async () => {
  await go('state=fight-huge');
  assert.equal(await text('.ammo'), '2,7');
  assert.match(await text('.life .value'), /\+2 450$/);
  await run((ui) => { ui.sim.hero.actor().shieldUntil = 0; ui.hud.update(0); });
  assert.doesNotMatch(await text('.life .value'), /\+/);
  await go('state=use');
  const strip = (): Promise<number> => run(() => new DOMMatrix(getComputedStyle(document.querySelector('.prompt .hold')!).transform).m11);
  assert.ok(Math.abs((await strip()) - 0.6) < 0.02);
  await run((ui) => { ui.sim.w.hero.useLeft = -1; ui.hud.update(0); });
  assert.equal(await strip(), 0);
});

test('находка живёт три секунды по кадрам, на паузе ждёт', async () => {
  await go('state=loot');
  const n = (dt: number, k: number): Promise<number> => run((ui, [d, times]) => { for (let i = 0; i < times; i++) { ui.sim.step(ui.stage.t.emptyInput()); ui.hud.update(d); } return document.querySelectorAll('.find:not(.leaving)').length; }, [dt, k]);
  assert.equal(await n(1 / 60, 150), 4);
  assert.equal(await run((ui) => { for (let i = 0; i < 600; i++) ui.hud.update(1 / 60); return document.querySelectorAll('.find:not(.leaving)').length; }), 4, 'мир стоит');
  assert.equal(await n(1 / 60, 20), 0);
});

test('подписи клавиш по раскладке: полка, открытый экран, сообщение', async () => {
  await go('state=results-win');
  await settle();
  const keys = (): Promise<string> => run(() => [...document.querySelectorAll('.dock .key,.acts .key')].map((k) => k.textContent).join(' '));
  assert.equal(await keys(), 'ЛКМ ПКМ R 1 2 3 Q E X');
  await page.evaluate(() => dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyJ', key: 'о' })));
  assert.equal(await keys(), 'ЛКМ ПКМ К 1 2 3 Й У Ч');
  await press('ArrowUp', 'ArrowRight');
  await page.evaluate(() => document.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyX', key: 'ч', bubbles: true })));
  assert.match(await text('.notice'), /ВернутьЯ/);
  await page.evaluate(() => dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyJ', key: 'j' })));
  assert.match(await text('.notice'), /ВернутьZ/);
});

/** Прогоняет кадры неподвижного мира: время идёт только у экрана боя. */
const idle = (seconds: number): Promise<void> => run((ui, n) => { for (let i = 0; i < n; i++) { ui.sim.w.tick++; ui.hud.update(1 / 60); } }, Math.round(seconds * 60));
/** Какие части сейчас плотные. */
const awake = (): Promise<string[]> => run(() => {
  const name = (n: Element): string => (n.closest('.weapons') ? (n.nextElementSibling ? 'ближнее' : 'дальнее') : n.closest('.arts') && !n.matches('.flash') ? `артефакт ${[...n.parentElement!.children].indexOf(n) + 1}`
    : n.matches('.life .bar') ? 'здоровье' : n.matches('.status') ? `состояние ${n.className.split(' ')[1]}` : [['.potion', 'зелье'], ['.flash', 'вспышка'], ['.compass', 'карта'], ['.purse', 'угольки'], ['.boss', 'босс']].find(([q]) => n.matches(q))?.[1] ?? n.className);
  return [...document.querySelectorAll('.part.awake')].filter((n) => !n.closest('[hidden]')).map(name).sort();
});
const dense = (sel: string): Promise<number> => run((_ui, q) => { for (const a of document.getAnimations()) if (a instanceof CSSTransition) a.finish(); return Number(getComputedStyle(document.querySelector(q)!).opacity); }, sel);

test('постоянные панели занимают не больше 4% экрана вместе с боссом', async () => {
  await page.setViewportSize({ width: 1728, height: 1117 });
  await go('state=boss');
  const share = await run(() => {
    const of = (q: string): number => { const r = document.querySelector(q)!.getBoundingClientRect(); return (r.width * r.height * (q === '.compass' ? Math.PI / 4 : 1)) / innerWidth / innerHeight * 100; };
    return Object.fromEntries(['.compass', '.purse', '.weapons', '.life', '.arts', '.boss'].map((q) => [q, of(q)]));
  });
  await page.setViewportSize({ width: 1280, height: 720 });
  const sum = Object.values(share).reduce((a, b) => a + b, 0);
  console.log(`площадь панелей: ${sum.toFixed(2)}%, из них босс ${share['.boss'].toFixed(2)}%`);
  assert.ok(Object.values(share).every((v) => v > 0.05), JSON.stringify(share));
  assert.ok(sum <= 4 && sum - share['.boss'] <= 3.1, JSON.stringify(share));
});

test('каждая перемена делает плотной только своё, потом гаснет', async () => {
  await go('state=boss');
  assert.ok((await awake()).length > 8, 'на новом месте полка видна целиком');
  const causes: [string, string, string[]][] = [
    ['урон', 'me.hp -= 20', ['здоровье']],
    ['лечение', 'me.hp += 10', ['здоровье']],
    ['щит героя', 'me.shield = 30; me.shieldUntil = 1e9', ['здоровье']],
    ['зелье выпито', 'w.cooldowns.potion = { from: w.time, ready: w.time + 20 }', ['зелье']],
    ['зелье готово', 'w.cooldowns.potion.ready = w.time', ['зелье']],
    ['вспышка потрачена', 'w.hero.flash = 0', ['вспышка']],
    ['вспышка готова', 'w.hero.flash = 100', ['вспышка']],
    ['артефакт потрачен', "w.cooldowns['artifact:bell'] = { from: w.time, ready: w.time + 9 }", ['артефакт 2']],
    ['артефакт готов', "w.cooldowns['artifact:bell'].ready = w.time", ['артефакт 2']],
    ['выстрелов мало', 'w.hero.ammo = 2', ['дальнее']],
    ['выстрелы есть', 'w.hero.ammo = 7', ['дальнее']],
    ['выстрел из полного запаса', 'w.hero.ammo = 6', []],
    ['сменил оружие', "const it = ui.stage.t.makeItem(w.profile, 'melee', 'axe', 20, 'rare', ''); w.profile.bag.push(it); w.profile.worn.melee = it.uid", ['ближнее']],
    ['новое состояние', "me.statuses.push({ id: 'fire', stacks: 1, until: 1e9, power: 1, source: 0, nextTick: 1e9, scripted: false })", ['состояние fire']],
    ['ещё одно', "me.statuses.push({ id: 'cold', stacks: 2, until: 1e9, power: 1, source: 0, nextTick: 1e9, scripted: false })", ['состояние cold']],
    ['угольки', 'w.profile.embers += 5', ['угольки']],
    ['новое место', 'w.mod.level.seen.pop()', ['карта']],
    ['фаза босса', 'ui.sim.boss.active().data.phase = 2', ['босс']],
    ['урон по боссу', 'ui.sim.boss.active().hp *= 0.9', []],
    ['отказ', "ui.hud.event({ type: 'denied', what: 'potion' })", ['зелье']],
  ];
  for (const [name, code, want] of causes) {
    await idle(3.2);
    assert.deepEqual(await awake(), [], `перед «${name}» всё погасло`);
    await run((ui, body) => { (0, eval)(`(ui, w, me) => { ${body} }`)(ui, ui.sim.w, ui.sim.hero.actor()); }, code);
    await idle(0.05);
    assert.deepEqual(await awake(), want, name);
    await idle(1.9);
    assert.deepEqual(await awake(), want, `${name}: держится две секунды`);
  }
  await idle(3.2);
  await run((ui) => { const a = ui.sim.boss.active(); a.shield = 100; a.shieldUntil = 1e9; });
  await idle(8);
  assert.deepEqual(await awake(), ['босс'], 'щит босса держит полосу');
});

test('мало здоровья и пустой запас не гаснут, частый урон не мигает', async () => {
  await go('state=fight-full');
  await run((ui) => { const me = ui.sim.hero.actor(); me.hp = me.maxHp * 0.2; ui.sim.w.hero.ammo = 0; });
  await idle(20);
  assert.deepEqual(await awake(), ['дальнее', 'здоровье']);
  await run((ui) => { const me = ui.sim.hero.actor(); me.hp = me.maxHp; ui.sim.w.hero.ammo = 8; });
  await idle(4);
  assert.deepEqual(await awake(), []);
  const flips = await run((ui) => {
    const { sim, hud } = ui, bar = document.querySelector('.life .bar')!; let n = 0, was = bar.classList.contains('awake');
    for (let i = 0; i < 900; i++) { if (i < 600 && i % 40 === 0) sim.hero.actor().hp -= 3; sim.w.tick++; hud.update(1 / 60); const on = bar.classList.contains('awake'); if (on !== was) n++; was = on; }
    return n;
  });
  assert.equal(flips, 2, 'зажглась и погасла по разу');
  // Пауза: срок стоит.
  await run((ui) => { ui.sim.hero.actor().hp -= 3; });
  await idle(0.05);
  await run((ui) => { for (let i = 0; i < 900; i++) ui.hud.update(1 / 60); });
  assert.deepEqual(await awake(), ['здоровье']);
});

test('заметность панелей: 30%, обычная, 100% и «меньше интерфейса»', async () => {
  const rest = async (query: string): Promise<number[]> => { await go(`state=worst${query}`); await run((ui) => { ui.sim.hero.actor().statuses.length = 0; ui.sim.w.mod.boss.id && (ui.sim.boss.active().wardUntil = 0); }); await idle(4); return [await dense('.potion'), await dense('.compass'), await dense('.life .bar'), await dense('.boss')].map((v) => Math.round(v * 100)); };
  assert.deepEqual(await rest(''), [55, 55, 70, 70]);
  assert.deepEqual(await rest('&panels=0.3'), [30, 30, 45, 45]);
  assert.deepEqual(await rest('&panels=0'), [30, 30, 45, 45], 'ниже 30% не бывает');
  assert.deepEqual(await rest('&panels=1'), [100, 100, 100, 100]);
  assert.deepEqual(await rest('&less'), [0, 0, 0, 0]);
  // Подсказка и ошибка записи плотные даже тогда. Сообщение ещё появляется.
  await page.waitForTimeout(250);
  assert.deepEqual([await dense('.prompt'), await dense('.notice')], [1, 1]);
  await run((ui) => { ui.sim.hero.actor().hp -= 9; });
  await idle(0.05);
  assert.deepEqual([await dense('.life .bar'), await dense('.potion')], [1, 0], 'своё событие видно и в этом режиме');
  await run((ui) => { ui.sim.w.cooldowns.potion = { from: 0, ready: 1e6 }; });
  await idle(4);
  assert.deepEqual([await dense('.life .bar'), await dense('.potion')], [0, 0.55], 'идущая перезарядка не прячется');
  await go('state=fight-busy&panels=0.3');
  assert.equal(await dense('.edge.foe'), 1, 'враг за краем плотный');
});

test('масштаб и размер надписей пересчитывают экран боя сами', async () => {
  await go('state=fight-full');
  const got = await run<[number, number, boolean]>((ui) => { const c = document.querySelector('.compass canvas') as HTMLCanvasElement, was = c.width; ui.ui.look({ scale: 1.4 }); return [was, c.width, document.querySelector('.dock')!.getBoundingClientRect().width <= innerWidth + 1]; });
  assert.ok(got[1] > got[0] * 1.3 && got[2], String(got));
});

test('узлы и слушатели не копятся', async () => {
  await go('state=results-win');
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Performance.enable');
  const count = async (): Promise<Record<string, number>> => { await page.waitForTimeout(150); await cdp.send('HeapProfiler.collectGarbage'); const { metrics } = await cdp.send('Performance.getMetrics'); return Object.fromEntries(metrics.filter((m) => m.name === 'Nodes' || m.name === 'JSEventListeners').map((m) => [m.name, m.value])); };
  const round = (n: number): Promise<void> => run(async (ui, times) => {
    for (let i = 0; i < times; i++) {
      ui.hud.world(ui.sim); ui.hud.update(1 / 60);
      ui.screens.close('results'); ui.hud.pause(); ui.screens.closeAll();
      for (let k = 0; k < 6; k++) { ui.stage.emit({ type: 'pickup', kind: 'note', amount: 1, ref: 'x', item: null }); ui.stage.emit({ type: 'levelUp', level: k }); }
      ui.notices.show({ id: 'n', text: 'Раз', action: { label: 'Да', code: 'KeyZ', onPress() {} } }); ui.notices.drop('n');
      for (let k = 0; k < 900; k++) { ui.sim.w.tick++; ui.hud.update(1 / 60); }
    }
  }, n);
  await round(3);
  const from = await count();
  await round(25);
  const grown = (to: Record<string, number>): boolean => to.Nodes - from.Nodes >= 60 || to.JSEventListeners - from.JSEventListeners >= 6;
  // Под нагрузкой одна уборка успевает не всё: настоящая утечка не пройдёт и за шесть секунд.
  let to = await count();
  for (let i = 0; i < 20 && grown(to); i++) { await page.waitForTimeout(150); to = await count(); }
  assert.ok(!grown(to), `${JSON.stringify(from)} → ${JSON.stringify(to)}`);
});

test('спокойный кадр не трогает страницу, живой бой дешевле 0,3 мс', async () => {
  await go('state=fight-full');
  const { calm, hit } = await run((ui) => {
    const { sim, hud, stage } = ui, idle = stage.t.emptyInput(), log: string[] = [];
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
  assert.deepEqual([...new Set(hit)].sort(), ['life'], 'удар по герою меняет только полоску');
  await go('state=live');
  const cost = await run((ui) => {
    const { sim, hud, stage, still } = ui, input = stage.t.emptyInput(), me = sim.hero.actor();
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
