import assert from 'node:assert/strict';
import { rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { after, before, test } from 'node:test';
import type { Browser, Page } from 'playwright-core';
import { createServer } from 'vite';
import type { ViteDevServer } from 'vite';
import type {} from './probe.ts';
import { GPU, launch } from '../../ui/kit/chrome.test.ts';

const ROOT = resolve(import.meta.dirname, '../../..'), CACHE = `.cache/T22/vite-${process.pid}`;
let server: ViteDevServer, browser: Browser;
before(async () => {
  server = await createServer({ root: ROOT, configFile: false, cacheDir: CACHE, logLevel: 'warn', server: { host: '127.0.0.1', port: 0, hmr: false, watch: null } });
  await server.listen();
  browser = await launch([...GPU, '--ignore-gpu-blocklist', '--hide-scrollbars']);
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
/** First the page must surely be waiting for a key, then press: otherwise the click may outrun it. */
const capture = (page: Page): Promise<void> => page.evaluate(() => { Object.assign(window, { caught: window.__probe.input.capture() }); });
const caught = (page: Page): Promise<unknown> => page.evaluate('caught');
/** Wait for combat ticks, not time: on a busy machine the page may freeze. */
async function settle(page: Page): Promise<void> {
  const from = await page.evaluate(() => window.__probe.sim.w.tick);
  await page.waitForFunction((t) => window.__probe.sim.w.tick >= t + 4, from);
}

test('press → drawn motion within 50 ms', { timeout: 60000 }, async () => {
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
  // Condition "at 60 fps": for the first half second the page still compiles shaders and freezes. Wait for 30 frames without drops.
  await page.evaluate(() => new Promise<void>((done) => {
    let last = performance.now(), even = 0;
    const tick = (now: number): void => { even = now - last < 25 ? even + 1 : 0; last = now; if (even >= 30) done(); else requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  }));
  // Best of three series: neighbor processes only add latency.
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
    console.log(`latency: median ${ms[12].toFixed(1)}, max ${ms.at(-1)!.toFixed(1)} ms, frames up to ${frames}`);
    assert.equal(await count(), 24);
    assert.ok(frames <= 3, `frames ${frames}`);
    best = Math.min(best, ms.at(-1)!);
  }
  assert.ok(best <= 50, `max ${best} ms`);
  assert.deepEqual(problems, []);
  await page.close();
});

for (const [w, h, scale] of [[1280, 720, 1], [3840, 2160, 1], [1920, 1080, 2]]) {
  test(`aim at ${w}×${h}, scale ${scale}`, { timeout: 90000 }, async () => {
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
    console.log(`${w}×${h} ×${scale}: aim error up to ${worst.toFixed(4)} px`);
    assert.ok(worst < 0.1, `${worst} px`);
    assert.deepEqual(problems, []);
    await page.close();
  });
}

test('mouse buttons, menu, scroll, Cmd, focus loss, screen on top', { timeout: 60000 }, async () => {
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

  // Ctrl released before the button, walking under Ctrl is not lost.
  await page.keyboard.down('ControlLeft'); await page.keyboard.down('KeyD'); await page.mouse.down(); await settle(page);
  assert.deepEqual(await held(page), ['ranged']);
  assert.ok(await page.evaluate(() => window.__probe.last.moveX > 0));
  await page.keyboard.up('ControlLeft'); await page.mouse.up(); await page.keyboard.up('KeyD'); await settle(page);
  assert.deepEqual(await held(page), []);

  await seen();
  await page.mouse.wheel(0, 100); await page.keyboard.press('Tab'); await settle(page);
  assert.deepEqual((await seen()).sort(), ['keydown:true', 'wheel:true']);

  // Mac sends no keyup under Cmd: do the same.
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

  // Rebinding: unfit key skipped, mouse button accepted, cancel gives null.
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

test('screens on mouse buttons; a click on an open screen does not close it', { timeout: 60000 }, async () => {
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

test('mouse “Back” button does not leave the page, even with a screen open', { timeout: 60000 }, async () => {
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

test('after binding a mouse button, Enter, Space and clicks press screen buttons', { timeout: 60000 }, async () => {
  const { page } = await open(640, 360, 1);
  await enable(page, false);
  await page.evaluate(() => { const b = document.createElement('button'), w = Object.assign(window, { clicks: 0 }); b.textContent = 'Test'; b.style.cssText = 'position:fixed;left:10px;top:10px;width:100px;height:40px'; b.onclick = () => w.clicks++; document.body.append(b); b.focus(); });
  const clicks = (): Promise<unknown> => page.evaluate('clicks');
  for (const button of ['middle', 'right'] as const) {
    await capture(page);
    await page.mouse.click(50, 30, { button });
    assert.equal(await caught(page), button === 'middle' ? 'Mouse1' : 'Mouse2');
    await page.evaluate(() => { document.querySelector('button')!.focus(); (window as unknown as { clicks: number }).clicks = 0; });
    // Programmatic click: how accessibility helpers press a button, its detail is 0.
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

test('a lost release of one button shows while another is held', { timeout: 60000 }, async () => {
  const { page } = await open(640, 360, 1);
  await page.mouse.move(300, 100);
  await page.mouse.down(); await page.mouse.down({ button: 'right' }); await settle(page);
  assert.deepEqual(await held(page), ['melee', 'ranged']);
  await page.evaluate(() => void window.dispatchEvent(new PointerEvent('pointermove', { clientX: 301, clientY: 100, buttons: 2 }))); await settle(page);
  assert.deepEqual(await held(page), ['ranged']);
  await page.evaluate(() => void window.dispatchEvent(new PointerEvent('pointermove', { clientX: 302, clientY: 100, buttons: 0 }))); await settle(page);
  assert.deepEqual(await held(page), []);
  // Bot in WebKit: buttons empty, the button is held until mouseup.
  const bot = (type: string): Promise<void> => page.evaluate((t) => void window.dispatchEvent(t === 'pointermove' ? new PointerEvent(t, { buttons: 0 }) : new MouseEvent(t, { button: 0, buttons: 0 })), type);
  await bot('mousedown'); await bot('pointermove'); await settle(page);
  assert.deepEqual(await held(page), ['melee']);
  await bot('mouseup'); await settle(page);
  assert.deepEqual(await held(page), []);
  await page.close();
});

test('Tab: in combat focus stays, in an open screen moves over buttons, a second Tab closes inventory', { timeout: 60000 }, async () => {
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
  // Another screen is open: it declined Tab.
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

test('screen on top: what was pressed on pause does not fire after it', { timeout: 60000 }, async () => {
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

test('Ctrl and Alt with a letter do not open the map, alone they can be bound', { timeout: 60000 }, async () => {
  const { page } = await open(640, 360, 1);
  await page.keyboard.press('Control+KeyM'); await page.keyboard.press('Alt+KeyM');
  assert.deepEqual(await menus(page), []);
  await page.keyboard.press('KeyM');
  await bind(page, { map: 'ControlLeft' });
  await page.keyboard.press('ControlLeft');
  assert.deepEqual(await menus(page), ['map', 'map']);
  await page.close();
});

test('WebKit gestures are suppressed with a screen open too, uncancelable wheel is left alone', { timeout: 60000 }, async () => {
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
