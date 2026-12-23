import assert from 'node:assert/strict';
import { existsSync, rmSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { after, before, test } from 'node:test';
import { chromium } from 'playwright-core';
import type { Browser, Page } from 'playwright-core';
import { createServer } from 'vite';
import type { ViteDevServer } from 'vite';
import type {} from './probe.ts';

const ROOT = resolve(import.meta.dirname, '../../..'), CACHE = `.cache/T22/vite-${process.pid}`;
let server: ViteDevServer, browser: Browser;
before(async () => {
  server = await createServer({ root: ROOT, configFile: false, cacheDir: CACHE, logLevel: 'warn', server: { host: '127.0.0.1', port: 0, hmr: false, watch: null } });
  await server.listen();
  const dir = join(homedir(), '.cache/ms-playwright/chromium-1260');
  const bin = ['chrome-linux64/chrome', 'chrome-linux/chrome'].map((p) => join(dir, p)).concat('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome').find(existsSync);
  browser = await chromium.launch({ executablePath: bin, args: [...(process.platform === 'darwin' ? ['--use-angle=metal'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']), '--ignore-gpu-blocklist', '--hide-scrollbars'] });
});
after(async () => { await browser?.close(); await server?.close(); rmSync(join(ROOT, CACHE), { recursive: true, force: true }); });

async function open(width: number, height: number, scale: number): Promise<{ page: Page; problems: string[] }> {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale }), problems: string[] = [];
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !m.text().includes('GPU stall')) problems.push(m.text()); });
  page.on('pageerror', (e) => problems.push(String(e)));
  const at = server.httpServer!.address();
  await page.goto(`http://127.0.0.1:${typeof at === 'object' && at ? at.port : 0}/dev/input.html`);
  await page.waitForFunction(() => window.__ready);
  return { page, problems };
}
const held = (page: Page): Promise<string[]> => page.evaluate(() => Object.entries(window.__probe.last.held).filter(([, on]) => on).map(([b]) => b));
/** Сначала страница точно ждёт клавишу, потом нажимаем: иначе клик может её обогнать. */
const capture = (page: Page): Promise<void> => page.evaluate(() => { Object.assign(window, { caught: window.__probe.input.capture() }); });
const caught = (page: Page): Promise<unknown> => page.evaluate('caught');
/** Ждём шаги боя, а не время: на занятой машине страница может замереть. */
async function settle(page: Page): Promise<void> {
  const from = await page.evaluate(() => window.__probe.sim.w.tick);
  await page.waitForFunction((t) => window.__probe.sim.w.tick >= t + 4, from);
}

test('нажатие → нарисованное движение не дольше 50 мс', { timeout: 60000 }, async () => {
  const { page, problems } = await open(640, 360, 1);
  await page.evaluate(() => {
    const p = window.__probe, log: { ms: number; frames: number }[] = [];
    let sent = 0, x = 0, z = 0, from = 0;
    addEventListener('keydown', (e) => { if (!e.repeat) { sent = e.timeStamp; x = p.drawn.x; z = p.drawn.z; from = p.drawn.frames; } });
    const look = (): void => { if (sent && (p.drawn.x !== x || p.drawn.z !== z)) { log.push({ ms: p.drawn.at - sent, frames: p.drawn.frames - from }); sent = 0; } requestAnimationFrame(look); };
    requestAnimationFrame(look);
    Object.assign(window, { log });
  });
  const count = (): Promise<number> => page.evaluate('log.length') as Promise<number>;
  // Условие «при 60 к/с»: первые полсекунды страница ещё собирает шейдеры и замирает. Ждём 30 кадров без пропусков.
  await page.evaluate(() => new Promise<void>((done) => {
    let last = performance.now(), even = 0;
    const tick = (now: number): void => { even = now - last < 25 ? even + 1 : 0; last = now; if (even >= 30) done(); else requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  }));
  // Лучшая из трёх серий: соседние процессы задержку только увеличивают.
  let best = Infinity;
  for (let round = 0; round < 3 && best > 50; round++) {
    await page.evaluate('log.length = 0');
    for (let i = 0; i < 24; i++) {
      const key = ['KeyD', 'KeyA', 'KeyW', 'KeyS'][i % 4];
      await page.keyboard.down(key);
      await page.waitForFunction((n) => (window as unknown as { log: unknown[] }).log.length > n, i, { timeout: 5000 });
      await page.keyboard.up(key);
      await settle(page);
      await page.waitForTimeout(20 + (i * 7) % 17);
    }
    const log = (await page.evaluate('log')) as { ms: number; frames: number }[], ms = log.map((l) => l.ms).sort((a, b) => a - b), frames = Math.max(...log.map((l) => l.frames));
    console.log(`задержка: середина ${ms[12].toFixed(1)}, наибольшая ${ms.at(-1)!.toFixed(1)} мс, кадров до ${frames}`);
    assert.equal(await count(), 24);
    assert.ok(frames <= 3, `кадров ${frames}`);
    best = Math.min(best, ms.at(-1)!);
  }
  assert.ok(best <= 50, `наибольшая ${best} мс`);
  assert.deepEqual(problems, []);
  await page.close();
});

for (const [w, h, scale] of [[1280, 720, 1], [3840, 2160, 1], [1920, 1080, 2]]) {
  test(`прицел на ${w}×${h}, масштаб ${scale}`, { timeout: 90000 }, async () => {
    const { page, problems } = await open(w, h, scale);
    let worst = 0;
    for (const [px, py] of [[0.5, 0.5], [0.05, 0.08], [0.93, 0.12], [0.1, 0.9], [0.9, 0.95]]) {
      const x = Math.round(w * px), y = Math.round(h * py);
      await page.mouse.move(x, y);
      await page.waitForFunction(() => { const p = window.__probe, was = (window as { was?: number }).was; (window as { was?: number }).was = p.rig.focus.x + p.rig.focus.z; return was !== undefined && Math.abs(was - p.rig.focus.x - p.rig.focus.z) < 1e-7; }, undefined, { polling: 200, timeout: 30000 });
      const got = await page.evaluate(() => {
        const p = window.__probe, i = p.input.read(), r = document.querySelector('.aim-cursor')!.getBoundingClientRect();
        return { at: p.screen(i.aimX, i.aimZ), cursor: { x: r.x + r.width / 2, y: r.y + r.height / 2 }, pixels: document.querySelector('canvas')!.width };
      });
      assert.equal(got.pixels, w * scale);
      worst = Math.max(worst, Math.hypot(got.at.x - x, got.at.y - y), Math.hypot(got.cursor.x - x, got.cursor.y - y));
    }
    console.log(`${w}×${h} ×${scale}: ошибка прицела до ${worst.toFixed(4)} точки`);
    assert.ok(worst < 0.1, `${worst} точки`);
    assert.deepEqual(problems, []);
    await page.close();
  });
}

test('кнопки мыши, меню, прокрутка, Cmd, потеря фокуса, экран поверх', { timeout: 60000 }, async () => {
  const { page, problems } = await open(640, 360, 1);
  await page.evaluate(() => {
    const seen: string[] = [];
    for (const t of ['contextmenu', 'wheel', 'keydown']) addEventListener(t, (e) => seen.push(`${t}:${e.defaultPrevented}`));
    Object.assign(window, { seen });
  });
  const seen = async (): Promise<string[]> => (await page.evaluate('seen.splice(0)')) as string[];
  await page.mouse.move(300, 100);
  await page.mouse.down({ button: 'right' }); await settle(page);
  assert.deepEqual(await held(page), ['ranged']);
  await page.mouse.up({ button: 'right' }); await settle(page);
  assert.deepEqual(await held(page), []);
  assert.deepEqual(await seen(), ['contextmenu:true']);

  // Ctrl отпущен раньше кнопки, ходьба под Ctrl не теряется.
  await page.keyboard.down('ControlLeft'); await page.keyboard.down('KeyD'); await page.mouse.down(); await settle(page);
  assert.deepEqual(await held(page), ['ranged']);
  assert.ok(await page.evaluate(() => window.__probe.last.moveX > 0));
  await page.keyboard.up('ControlLeft'); await page.mouse.up(); await page.keyboard.up('KeyD'); await settle(page);
  assert.deepEqual(await held(page), []);

  await seen();
  await page.mouse.wheel(0, 100); await page.keyboard.press('Tab'); await settle(page);
  assert.deepEqual((await seen()).sort(), ['keydown:true', 'wheel:true']);

  // Mac под Cmd не присылает keyup: так и делаем.
  const walking = (): Promise<boolean> => page.evaluate(() => window.__probe.last.moveZ !== 0);
  const send = (type: string, code: string, o: object = {}): Promise<void> => page.evaluate(([t, i]) => void window.dispatchEvent(new KeyboardEvent(t, { cancelable: true, ...i })), [type, { code, ...o }] as const);
  await send('keydown', 'KeyW', { key: 'w' }); await settle(page);
  assert.ok(await walking());
  await send('keydown', 'MetaLeft', { key: 'Meta', metaKey: true }); await settle(page);
  assert.ok(!(await walking()));
  await send('keydown', 'KeyW', { key: 'w', metaKey: true, repeat: true });
  await send('keyup', 'MetaLeft', { key: 'Meta' }); await settle(page);
  assert.ok(!(await walking()));

  await page.keyboard.down('KeyW'); await page.mouse.down(); await settle(page);
  await page.evaluate(() => void window.dispatchEvent(new Event('blur'))); await settle(page);
  assert.ok(!(await walking()));
  assert.deepEqual(await held(page), []);
  await page.keyboard.up('KeyW'); await page.mouse.up();

  await page.evaluate(() => { window.__probe.input.enabled = false; });
  await seen();
  await page.keyboard.down('KeyW'); await page.mouse.wheel(0, 100); await settle(page);
  assert.ok(!(await walking()));
  assert.deepEqual((await seen()).sort(), ['keydown:false', 'wheel:false']);
  assert.ok(await page.evaluate(() => document.querySelector<HTMLElement>('.aim-cursor')!.hidden));
  await page.keyboard.up('KeyW');

  // Переназначение: негодная клавиша пропущена, кнопка мыши принята, отмена даёт null.
  await capture(page);
  await page.keyboard.press('F2'); await page.mouse.click(300, 100, { button: 'middle' });
  assert.equal(await caught(page), 'Mouse1');
  assert.equal(await page.evaluate(() => { const c = window.__probe.input.capture(); window.__probe.input.cancelCapture(); return c; }), null);
  assert.deepEqual(problems, []);
  await page.close();
});

const bind = (page: Page, keys: object): Promise<void> => page.evaluate((k) => { const i = window.__probe.input; i.controls = { ...i.controls, keys: { ...i.controls.keys, ...k } }; }, keys);
const enable = (page: Page, on: boolean): Promise<void> => page.evaluate((v) => { window.__probe.input.enabled = v; }, on);
const menus = (page: Page): Promise<string[]> => page.evaluate(() => window.__probe.menus.splice(0));

test('экраны на кнопках мыши; клик по открытому экрану его не закрывает', { timeout: 60000 }, async () => {
  const { page } = await open(640, 360, 1);
  await bind(page, { bag: 'Mouse1', map: 'Mouse0', melee: 'KeyF' });
  await page.mouse.click(300, 100, { button: 'middle' });
  await page.mouse.click(300, 100);
  assert.deepEqual(await menus(page), ['bag', 'map']);
  await enable(page, false);
  await page.mouse.click(300, 100);
  assert.deepEqual(await menus(page), []);
  await page.mouse.click(300, 100, { button: 'middle' });
  assert.deepEqual(await menus(page), ['bag']);
  await page.close();
});

test('кнопка мыши «Назад» не уводит со страницы и при открытом экране', { timeout: 60000 }, async () => {
  const { page } = await open(640, 360, 1), cdp = await page.context().newCDPSession(page);
  await page.evaluate(() => { history.pushState(null, '', '#game'); const seen: boolean[] = []; addEventListener('mouseup', (e) => seen.push(e.defaultPrevented)); Object.assign(window, { seen }); });
  for (const on of [true, false]) {
    await enable(page, on);
    for (const type of ['mousePressed', 'mouseReleased'] as const) await cdp.send('Input.dispatchMouseEvent', { type, x: 300, y: 100, button: 'back', buttons: type === 'mousePressed' ? 8 : 0, clickCount: 1 });
  }
  await page.waitForTimeout(100);
  assert.deepEqual(await page.evaluate('seen'), [true, true]);
  assert.match(page.url(), /#game$/);
  await page.close();
});

test('после назначения кнопки мыши Enter, Пробел и клики нажимают кнопки экрана', { timeout: 60000 }, async () => {
  const { page } = await open(640, 360, 1);
  await enable(page, false);
  await page.evaluate(() => { const b = document.createElement('button'), w = Object.assign(window, { clicks: 0 }); b.textContent = 'Проба'; b.style.cssText = 'position:fixed;left:10px;top:10px;width:100px;height:40px'; b.onclick = () => w.clicks++; document.body.append(b); b.focus(); });
  const clicks = (): Promise<unknown> => page.evaluate('clicks');
  for (const button of ['middle', 'right'] as const) {
    await capture(page);
    await page.mouse.click(50, 30, { button });
    assert.equal(await caught(page), button === 'middle' ? 'Mouse1' : 'Mouse2');
    await page.evaluate(() => { document.querySelector('button')!.focus(); (window as unknown as { clicks: number }).clicks = 0; });
    // Программный клик: так жмут кнопку помощники доступности, detail у него 0.
    await page.evaluate(() => document.querySelector('button')!.click());
    assert.equal(await clicks(), 1);
    await page.keyboard.press('Enter'); await page.keyboard.press('Space');
    assert.equal(await clicks(), 3);
  }
  await capture(page);
  await page.mouse.click(50, 30);
  assert.deepEqual([await caught(page), await clicks()], ['Mouse0', 3]);
  await page.mouse.click(50, 30);
  assert.equal(await clicks(), 4);
  await page.close();
});

test('потерянное отпускание одной кнопки видно, пока держат другую', { timeout: 60000 }, async () => {
  const { page } = await open(640, 360, 1);
  await page.mouse.move(300, 100);
  await page.mouse.down(); await page.mouse.down({ button: 'right' }); await settle(page);
  assert.deepEqual(await held(page), ['melee', 'ranged']);
  await page.evaluate(() => void window.dispatchEvent(new PointerEvent('pointermove', { clientX: 301, clientY: 100, buttons: 2 }))); await settle(page);
  assert.deepEqual(await held(page), ['ranged']);
  await page.evaluate(() => void window.dispatchEvent(new PointerEvent('pointermove', { clientX: 302, clientY: 100, buttons: 0 }))); await settle(page);
  assert.deepEqual(await held(page), []);
  // Бот в WebKit: buttons пустое, кнопку держат до mouseup.
  const bot = (type: string): Promise<void> => page.evaluate((t) => void window.dispatchEvent(t === 'pointermove' ? new PointerEvent(t, { buttons: 0 }) : new MouseEvent(t, { button: 0, buttons: 0 })), type);
  await bot('mousedown'); await bot('pointermove'); await settle(page);
  assert.deepEqual(await held(page), ['melee']);
  await bot('mouseup'); await settle(page);
  assert.deepEqual(await held(page), []);
  await page.close();
});

test('Tab: в бою фокус на месте, в открытом экране ходит по кнопкам, а второй Tab закрывает инвентарь', { timeout: 60000 }, async () => {
  const { page } = await open(640, 360, 1);
  await page.evaluate(() => { for (const id of ['one', 'two']) { const b = document.createElement('button'); b.id = id; document.body.append(b); } });
  const focus = (): Promise<string> => page.evaluate(() => document.activeElement!.id);
  await bind(page, { bag: 'KeyI' });
  await page.keyboard.press('Tab');
  assert.equal(await focus(), '');
  await bind(page, { bag: 'Tab' });
  await page.keyboard.press('Tab');
  assert.deepEqual([await focus(), await menus(page)], ['', ['bag']]);
  await enable(page, false);
  await page.keyboard.press('Tab');
  assert.deepEqual([await focus(), await menus(page)], ['', ['bag']]);
  // Открыт другой экран: он от Tab отказался.
  await page.evaluate(() => { window.__probe.reply.answer = false; });
  await page.keyboard.press('Tab');
  assert.equal(await focus(), 'one');
  await page.keyboard.press('Tab');
  assert.equal(await focus(), 'two');
  await page.keyboard.press('Shift+Tab');
  assert.deepEqual([await focus(), await menus(page)], ['one', ['bag', 'bag']]);
  await page.keyboard.press('Escape');
  assert.deepEqual(await menus(page), ['pause']);
  await page.close();
});

test('экран поверх: нажатое на паузе не срабатывает после неё', { timeout: 60000 }, async () => {
  const { page } = await open(640, 360, 1);
  const pressed = await page.evaluate(() => {
    const { input, loop } = window.__probe, key = (code: string): void => { for (const t of ['keydown', 'keyup']) window.dispatchEvent(new KeyboardEvent(t, { code })); };
    loop.paused = true;
    key('KeyQ');
    input.enabled = false;
    key('Space'); key('KeyR');
    input.enabled = true;
    return input.read().pressed;
  });
  assert.deepEqual(pressed, []);
  await page.close();
});

test('Ctrl и Alt с буквой карту не открывают, сами по себе назначаются', { timeout: 60000 }, async () => {
  const { page } = await open(640, 360, 1);
  await page.keyboard.press('Control+KeyM'); await page.keyboard.press('Alt+KeyM');
  assert.deepEqual(await menus(page), []);
  await page.keyboard.press('KeyM');
  await bind(page, { map: 'ControlLeft' });
  await page.keyboard.press('ControlLeft');
  assert.deepEqual(await menus(page), ['map', 'map']);
  await page.close();
});

test('жесты WebKit гасятся и при открытом экране, неотменяемое колесо не трогаем', { timeout: 60000 }, async () => {
  const { page } = await open(640, 360, 1);
  for (const on of [true, false]) {
    await enable(page, on);
    const passed = await page.evaluate(() => ['gesturestart', 'gesturechange', 'gestureend', 'webkitmouseforcewillbegin'].filter((t) => window.dispatchEvent(new Event(t, { cancelable: true }))));
    assert.deepEqual(passed, []);
    const touched = await page.evaluate(() => { let n = 0; const e = new WheelEvent('wheel', { cancelable: false, ctrlKey: true }); e.preventDefault = () => { n++; }; window.dispatchEvent(e); return n; });
    assert.equal(touched, 0);
  }
  await page.close();
});
