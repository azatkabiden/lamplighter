// Настоящий Chromium: вёрстка всех состояний, клавиатура и мышь, настоящие настройки и сохранения.
// SHOTS=1280,large: снимки в shots/T35 этих размеров. STATE=world,map: только эти состояния. OPEN=1: только сервер, адрес страницы просмотра в консоли.
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, rmSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { after, before, test } from 'node:test';
import { chromium } from 'playwright-core';
import type { Browser, Page } from 'playwright-core';
import { createServer } from 'vite';
import type { ViteDevServer } from 'vite';
import { OPTIONS } from './options.ts';
import { states } from './page/states.ts';

const ROOT = resolve(import.meta.dirname, '../../..'), CACHE = `.cache/T35/${process.pid}`;
const bin = ['chrome-linux64/chrome', 'chrome-linux/chrome'].map((p) => join(homedir(), '.cache/ms-playwright/chromium-1260', p)).find(existsSync);
const SIZES = [[1280, 720], [1728, 1117], [2560, 1440]] as const;
const problems: string[] = [];
let server: ViteDevServer, browser: Browser, page: Page, url = '';

/** Слой ui не берёт код из app, sim и view: настоящие модули странице приносит эта разметка. */
const HTML = `<!doctype html><html lang="ru"><meta charset="utf-8"><link rel="icon" href="data:,"><title>Интерфейс: меню</title>
<style>html,body{margin:0;height:100%;overflow:hidden;background:#0c101c center/cover no-repeat}canvas.gl{position:fixed;width:64px;height:64px;left:-99px}</style>
<script type="module">
import { data } from '/src/data/index.ts';
import { byId } from '/src/data/units.ts';
import { sampleOf } from '/src/data/worlds/sample/index.ts';
import { makeItem, starter } from '/src/sim/loot/index.ts';
import { createSim, newProfile } from '/src/sim/sim.ts';
import { firstRun } from '/src/sim/campaign/index.ts';
import { memoryHost } from '/src/app/host.ts';
import { loadSettings, makeSaves } from '/src/app/save/index.ts';
import { doubles, makeInput, makePace, readControls } from '/src/app/input/index.ts';
import { start } from '/src/ui/menu/page/index.ts';
Object.assign(data.pieces, byId(['forest', 'swamp', 'mines', 'pass', 'city'].flatMap(sampleOf)));
const real = new URLSearchParams(location.search).has('real');
// Диск, который переживает перезагрузку страницы.
const disk = memoryHost(), copies = (k) => JSON.parse(localStorage.getItem(k) ?? '[]');
if (real) Object.assign(disk, {
  load: async (k, n = 0) => { if (window.__sick) throw new Error('io'); return copies(k)[n] ?? null; },
  save: async (k, text) => { localStorage.setItem(k, JSON.stringify([text, ...copies(k)].slice(0, 4))); },
  remove: async (k) => { localStorage.removeItem(k); },
});
const input = makeInput((x, z) => ({ x, z })), store = await loadSettings(disk);
input.enabled = false;
const tools = { createSim, newProfile, starter, makeItem, store, keys: { read: readControls, doubles, label: input.label, capture: input.capture, cancelCapture: input.cancelCapture } };
window.__store = store; window.__input = input;
if (real) {
  const saves = makeSaves(disk);
  Object.assign(tools, { saves, enter: async (slot, how) => {
    if (how === 'new') { const got = await saves.create(slot); if (got.state !== 'ok') return got.state; got.writer.use(createSim(firstRun(3), starter(newProfile()), { listeners: [got.writer.hear] })); await got.writer.flush(); window.__writer = got.writer; return 'ok'; }
    const got = await saves.open(slot, {}, how === 'copy');
    if (got.state === 'ok') { window.__writer = got.writer; window.__loaded = got.loaded; }
    return got.state;
  } });
  if (new URLSearchParams(location.search).has('gear')) {
    const [{ createView }, { PLACES }, { createFx }, { makeRig }, { createMixer }] = await Promise.all([import('/src/view/render/index.ts'), import('/src/view/world/index.ts'), import('/src/view/fx/index.ts'), import('/src/view/camera/index.ts'), import('/src/audio/core/mixer.ts')]);
    const canvas = document.body.appendChild(document.createElement('canvas')); canvas.className = 'gl';
    const view = createView(canvas, { quality: 'low', ...PLACES.forest.mood }), { QUALITY } = await import('/src/view/render/quality.ts');
    view.resize(64, 64);
    const fx = createFx(view), rig = makeRig(), mixer = createMixer(new OfflineAudioContext(2, 44100, 44100), new Map()), pace = makePace(), was = {};
    tools.gear = {
      quality: (level, blur) => { const q = QUALITY[level === 'auto' ? 'high' : level]; view.setQuality({ ...q, dof: q.dof && blur }); fx.set({ quality: level === 'auto' ? 'high' : level }); },
      look: (o) => fx.set({ scheme: o.scheme, lessMotion: o.calm }),
      volume: (bus, gain) => { mixer.buses[bus].gain.value = gain; },
      controls: (c) => { input.controls = c; },
      shake: (on) => { rig.shaking = on; }, lessFlashes: (on) => fx.set({ lessFlashes: on }), numbers: (on) => fx.set({ numbers: on }),
      pace: (v) => { was.pace = v; },
      fullscreen: async (on) => { if (window.__noFull) throw new Error('no'); was.full = on; return on; },
    };
    window.__real = () => ({
      scale: view.quality.scale, dof: view.quality.dof, full: !!was.full, unit: document.documentElement.style.fontSize, big: document.documentElement.style.getPropertyValue('--big'), less: document.querySelector('.ui').classList.contains('less'), calm: fx.engine.tuning.still, uiCalm: document.querySelector('.ui').classList.contains('calm'),
      music: mixer.buses.music.gain.value, combat: mixer.buses.combat.gain.value, ambient: mixer.buses.ambient.gain.value, ui: mixer.buses.ui.gain.value,
      mode: input.controls.mode, assist: input.controls.assist, shake: rig.shaking, flashes: fx.engine.tuning.calm, numbers: fx.numbers.on, scheme: fx.engine.tuning.scheme, uiScheme: document.querySelector('.ui').dataset.scheme,
      pace: Math.round(pace(was.pace, true, 9) * 100) / 100,
    });
  }
}
start(tools);
</script></html>`;

before(async () => {
  const menu = { name: 'menu-page', configureServer(s: ViteDevServer): void { s.middlewares.use((req, res, next) => { if (!req.url?.startsWith('/menu')) { next(); return; } void s.transformIndexHtml(req.url, HTML).then((html) => { res.setHeader('Content-Type', 'text/html; charset=utf-8'); res.end(html); }); }); } };
  server = await createServer({ root: ROOT, configFile: join(ROOT, 'vite.config.ts'), cacheDir: CACHE, logLevel: 'error', plugins: [menu], optimizeDeps: { entries: [], include: ['three'] }, server: { host: '127.0.0.1', port: 0, hmr: false, watch: null } });
  await server.listen();
  url = server.resolvedUrls!.local[0].replace(/\/$/, '');
  if (process.env.OPEN) { console.log(`${url}/menu?state=title-first`); await new Promise(() => {}); }
  browser = await chromium.launch({ executablePath: bin, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio', '--num-raster-threads=2'] });
  page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => problems.push(e.message));
  page.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !m.text().includes('GPU stall')) problems.push(m.text()); });
});
after(async () => { await browser?.close(); await server?.close(); rmSync(join(ROOT, CACHE), { recursive: true, force: true }); });

const go = async (query: string): Promise<void> => {
  await page.goto(`${url}/menu?fast&${query}`);
  // Не поднялась: причина сразу, а не через полторы минуты тишины.
  for (const until = performance.now() + 40_000; !(await page.evaluate(() => (window as any).__ready === true)); await page.waitForTimeout(50)) if (problems.length || performance.now() > until) throw new Error(`Страница не поднялась: ${problems.join('\n') || 'молчит'}`);
};
const focused = (): Promise<string> => page.evaluate(() => { const e = document.activeElement as HTMLElement; return e?.getAttribute('aria-label') ?? e?.textContent ?? ''; });
const top = (): Promise<string> => page.evaluate(() => (window as any).__menu.kit.screens.top?.id ?? '');
const press = async (...keys: string[]): Promise<void> => { for (const k of keys) await page.keyboard.press(k); };
const log = (name: string): Promise<unknown[][]> => page.evaluate((n) => (window as any).__menu.log.filter((l: unknown[]) => l[0] === n), name);
const click = (text: string): Promise<void> => page.locator('.screen:not([inert]) button', { hasText: text }).first().click();
const topIs = (id: string): Promise<unknown> => page.waitForFunction((want) => ((window as any).__menu.kit.screens.top?.id ?? '') === want, id);

/** Надписи и кнопки, которые вылезли, обрезаны, мелки или легли друг на друга. */
const broken = (): Promise<string[]> => page.evaluate(() => {
  for (const a of document.getAnimations()) if (a.effect?.getComputedTiming().endTime !== Infinity) a.finish();
  const bad: string[] = [], walk = document.createTreeWalker(document.querySelector('.ui')!, NodeFilter.SHOW_TEXT), range = document.createRange();
  while (walk.nextNode()) {
    const node = walk.currentNode, box = node.parentElement!, text = node.textContent!.trim();
    if (!text || box.closest('style,svg')) continue;
    range.selectNodeContents(node);
    const r = range.getBoundingClientRect();
    if (!r.width) continue;
    const roll = box.closest('.body');
    if (r.left < -1 || r.right > innerWidth + 1 || (!roll && (r.top < -1 || r.bottom > innerHeight + 1))) bad.push(`за окном: ${text}`);
    const frame = box.closest('button,.key,.paper,.slot-card,.panel,.notice,.bar,.land')?.getBoundingClientRect();
    if (frame && (r.left < frame.left - 1 || r.right > frame.right + 1)) bad.push(`шире рамки: ${text}`);
    if (parseFloat(getComputedStyle(box).fontSize) * ((box as any).currentCSSZoom ?? 1) / ((document.documentElement as any).currentCSSZoom ?? 1) < 13.99) bad.push(`мелко: ${text}`);
  }
  for (const b of document.querySelectorAll('.body')) if (b.scrollWidth > b.clientWidth + 1) bad.push(`прокрутка вбок: ${b.closest('.panel')?.className}`);
  const labels = [...document.querySelectorAll('.land,.pin,.pin b')].map((e) => ({ e, r: e.getBoundingClientRect() }));
  labels.forEach((a, i) => { for (const b of labels.slice(i + 1)) if ( !a.e.contains(b.e) && !b.e.contains(a.e) && a.r.left < b.r.right - 1 && b.r.left < a.r.right - 1 && a.r.top < b.r.bottom - 1 && b.r.top < a.r.bottom - 1) bad.push(`друг на друге: ${a.e.textContent} и ${b.e.textContent}`); });
  return bad;
});

test('все состояния: ничего не вылезло, не обрезано и не мельче 14', { timeout: 900_000 }, async () => {
  const wrong: string[] = [], only = process.env.STATE, from = performance.now(), dir = join(ROOT, 'shots/T35');
  if (process.env.SHOTS) mkdirSync(dir, { recursive: true });
  await go('state=none');
  for (const s of states) {
    if (only && !only.split(',').some((o) => s.id.startsWith(o))) continue;
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.evaluate(async (id) => { const w = window as any; for (const k of ['controls', 'picture']) w.__store.set(k, undefined); await w.__show(id); }, s.id);
    if (process.env.TRACE) console.log(s.id, Math.round(performance.now() - from));
    for (const [width, height, large] of [...SIZES.map((v) => [...v, false] as const), [1280, 720, true] as const]) {
      await page.setViewportSize({ width, height });
      if (large) await page.evaluate(() => (window as any).__menu.large());
      await page.evaluate(() => new Promise((r) => setTimeout(r, 20)));
      const got = await broken();
      wrong.push(...got.map((b) => `${s.id} ${width}${large ? ' крупно' : ''}: ${b}`));
      if (process.env.SHOTS?.includes(large ? 'large' : `${width}`)) await page.screenshot({ path: join(dir, `${s.id}-${large ? 'large' : width}.jpg`), quality: 82, type: 'jpeg' });
    }
  }
  await page.setViewportSize({ width: 1280, height: 720 });
  console.log(`${states.length} состояний: ${Math.round((performance.now() - from) / 1000)} с`);
  assert.deepEqual(wrong, []);
  assert.deepEqual(problems, []);
});
