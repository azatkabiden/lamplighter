// Общий стенд папки: своя страница в настоящем Chromium. Сам ничего не проверяет, каждый файл зовёт stand() и идёт своим процессом.
// OPEN=1 node --test src/ui/menu/walk.test.ts: только сервер, адрес страницы просмотра в консоли.
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, rmSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { after, before } from 'node:test';
import { chromium } from 'playwright-core';
import type { Browser, Page } from 'playwright-core';
import { createServer } from 'vite';
import type { ViteDevServer } from 'vite';
import { states } from './page/states.ts';
import type { State } from './page/states.ts';

/**
 * Слой ui не берёт код из app, sim и view: настоящие модули странице приносит эта разметка.
 * ?real: настоящие сохранения и настройки на localStorage, переживают перезагрузку. ?real&gear: ещё картинка, звук, эффекты.
 * Поломки: __sick диск не читается ('fresh': только свежий файл), __full не пишется, __stuck не стирает, __noFull полный экран не даёт.
 */
const HTML = `<!doctype html><html lang="ru"><meta charset="utf-8"><link rel="icon" href="data:,"><title>Интерфейс: меню</title>
<style>html,body{margin:0;height:100%;overflow:hidden;background:#0c101c}body::before{content:'';position:fixed;inset:0;transform:scaleX(-1);background:url(/references/img/F2-0.jpg) center/cover no-repeat}body[data-stage=warm]::before{background-image:url(/references/img/F2-1.jpg)}canvas.gl{position:fixed;width:64px;height:64px;left:-99px}</style>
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
import { relabel } from '/src/ui/kit/index.ts';
import { copyTaken, makeSaveNotice } from '/src/ui/menu/index.ts';
import { start } from '/src/ui/menu/page/index.ts';
Object.assign(data.pieces, byId(['forest', 'swamp', 'mines', 'pass', 'city'].flatMap(sampleOf)));
const real = new URLSearchParams(location.search).has('real');
// Диск, который переживает перезагрузку страницы.
const disk = memoryHost(), copies = (k) => JSON.parse(localStorage.getItem(k) ?? '[]');
if (real) Object.assign(disk, {
  load: async (k, n = 0) => { if (window.__sick && (window.__sick !== 'fresh' || !n)) throw new Error('io'); return copies(k)[n] ?? null; },
  save: async (k, text) => { if (window.__full) throw new Error(window.__full); localStorage.setItem(k, JSON.stringify([text, ...copies(k)].slice(0, 4))); },
  remove: async (k) => { if (window.__stuck) throw new Error('io'); localStorage.removeItem(k); },
});
const input = makeInput((x, z) => ({ x, z }), { onLabels: () => relabel(), onMenu: (a) => window.__menu?.kit.screens.menu(a) }), store = await loadSettings(disk);
input.enabled = false;
const tools = { createSim, newProfile, starter, makeItem, store, keys: { read: readControls, doubles, label: input.label, capture: input.capture, cancelCapture: input.cancelCapture } };
window.__store = store; window.__input = input;
if (real) {
  const saves = makeSaves(disk);
  Object.assign(tools, { saves, enter: async (slot, how) => {
    const watch = (writer) => { writer.onState(makeSaveNotice(window.__menu.kit.notices, '~/Library')); window.__writer = writer; };
    if (how === 'new') { const got = await saves.create(slot); if (got.state !== 'ok') return got.state; watch(got.writer); window.__sim = createSim(firstRun(3), starter(newProfile()), { listeners: [got.writer.hear] }); got.writer.use(window.__sim); await got.writer.flush(); return 'ok'; }
    const got = await saves.open(slot, {}, how === 'copy');
    if (got.state === 'ok') { watch(got.writer); if (got.copy) copyTaken(window.__menu.kit.notices, got.copy); window.__loaded = got.loaded; window.__sim = got.loaded.sim; got.writer.use(window.__sim); }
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

export const ROOT = resolve(import.meta.dirname, '../../..');
const bin = ['chrome-linux64/chrome', 'chrome-linux/chrome'].map((p) => join(homedir(), '.cache/ms-playwright/chromium-1260', p)).concat('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome').find(existsSync);
/** Ошибки и предупреждения всех страниц файла. */
export const problems: string[] = [];
/** Сеть машины сменилась посреди загрузки, и Chromium оборвал её: страницу грузим заново. Другие ошибки не прощаем. */
const cut = new WeakSet<Page>(), CUT = 'net::ERR_NETWORK_CHANGED';
let server: ViteDevServer, browser: Browser, url = '';
export let page: Page;

export async function open(): Promise<Page> {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  p.setDefaultTimeout(8000);
  p.on('pageerror', (e) => problems.push(e.message));
  p.on('console', (m) => { if (m.text().includes(CUT)) cut.add(p); else if ((m.type() === 'error' || m.type() === 'warning') && !m.text().includes('GPU stall')) problems.push(m.text()); });
  return p;
}
export function stand(): void {
  const cache = `.cache/T35/${process.pid}`;
  before(async () => {
    const menu = { name: 'menu-page', configureServer(s: ViteDevServer): void { s.middlewares.use((req, res, next) => { if (!req.url?.startsWith('/menu')) { next(); return; } void s.transformIndexHtml(req.url, HTML).then((html) => { res.setHeader('Content-Type', 'text/html; charset=utf-8'); res.end(html); }); }); } };
    server = await createServer({ root: ROOT, configFile: join(ROOT, 'vite.config.ts'), cacheDir: cache, logLevel: 'error', plugins: [menu], optimizeDeps: { entries: [], include: ['three'] }, server: { host: '127.0.0.1', port: 0, hmr: false, watch: null } });
    await server.listen();
    url = server.resolvedUrls!.local[0].replace(/\/$/, '');
    if (process.env.OPEN) { console.log(`${url}/menu?state=title-first`); await new Promise(() => {}); }
    browser = await chromium.launch({ executablePath: bin, args: [...(process.platform === 'darwin' ? ['--use-angle=metal'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']), '--mute-audio', '--num-raster-threads=2'] });
    page = await open();
  });
  after(async () => { await browser?.close(); await server?.close(); rmSync(join(ROOT, cache), { recursive: true, force: true }); });
}
/** Загрузить страницу: 'state=world-early', 'real&state=none'. */
export async function go(query: string, on = page): Promise<void> {
  for (let left = 5; ; left--) {
    cut.delete(on);
    const was = problems.length, lost = await on.goto(`${url}/menu?fast&${query}`, { timeout: 60_000 }).then(() => null, (e: Error) => e);
    if (lost && !lost.message.includes(CUT)) throw lost;
    for (let i = 0; i < 1200 && !cut.has(on) && !lost && problems.length === was; i++) { if (await on.evaluate(() => (window as any).__ready === true)) return; await on.waitForTimeout(50); }
    if (!left || (!lost && !cut.has(on))) throw new Error(`Страница не поднялась: ${query} ${lost ?? ''} ${problems.join('; ') || 'молчит'}`);
  }
}
/** Другое состояние на той же странице, настройки обычные, выбор и мышь на месте. */
export async function show(id: string, on = page): Promise<void> {
  if (!on.url().includes('/menu')) await go('state=none', on);
  await on.mouse.move(1, 1);
  await on.evaluate(async (id) => { const w = window as any; for (const k of ['controls', 'picture', 'sound', 'game', 'ease']) w.__store.set(k, undefined); await w.__show(id); }, id);
}
/** Выражение на странице: m это window.__menu. */
export const run = <T = any>(f: (m: any, a: any) => T | Promise<T>, a?: unknown, on = page): Promise<T> => on.evaluate(([code, arg]) => (0, eval)(`(${code})`)((window as any).__menu, arg), [f.toString(), a] as [string, unknown]) as Promise<T>;
export const press = async (...keys: string[]): Promise<void> => { for (const k of keys) await page.keyboard.press(k); };
export const top = (): Promise<string> => run((m) => m.kit.screens.top?.id ?? '');
/** Ждать, пока верхним станет этот экран. */
export const topIs = (id: string): Promise<unknown> => page.waitForFunction((want) => ((window as any).__menu.kit.screens.top?.id ?? '') === want, id);
const flat = (t: string): string => t.replaceAll('\u00a0', ' ');
/** Имя кнопки под выбором, '' если выбора нет. */
export const focused = async (): Promise<string> => flat(await page.evaluate(() => { const n = document.activeElement; return n && n !== document.body ? n.getAttribute('aria-label') ?? (n.closest('.row') ?? n).textContent ?? '' : ''; }));
/** Слова видимых узлов через черту, пробелы обычные. Уходящий экран не в счёт. */
export const text = async (sel: string): Promise<string> => flat(await page.evaluate((s) => [...document.querySelectorAll<HTMLElement>(s)].filter((n) => n.getClientRects().length && !n.closest('.leaving')).map((n) => n.textContent).join(' | '), sel));
/** Журнал страницы по имени: enter, send, sound, backdrop, quit и приёмники настроек. Забирает записи. */
export const log = (name: string): Promise<any[][]> => run((m, n) => { const got = m.log.filter((l: unknown[]) => l[0] === n).map((l: unknown[]) => l.slice(1)); for (let i = m.log.length; i--;) if (m.log[i][0] === n) m.log.splice(i, 1); return got; }, name);
export const click = (name: string | RegExp, o = {}): Promise<void> => page.locator('.screen:not([inert]):not(.leaving) button', { hasText: name }).first().click(o);
/** Дождаться значения: лишнего времени тест не ждёт. */
export async function until<T>(get: () => Promise<T>, ok: (v: T) => boolean, what: string): Promise<T> {
  for (const end = performance.now() + 8000; ;) { const v = await get(); if (ok(v)) return v; if (performance.now() > end) assert.fail(`${what}: ${JSON.stringify(v)}`); await page.waitForTimeout(25); }
}
/** Своя страница с остановленными часами: таймеры и performance.now идут только от pass(мс). Загрузка машины на исход не влияет. */
export async function stopped(query: string, body: (pass: (ms: number) => Promise<void>) => Promise<void>): Promise<void> {
  const was = page;
  page = await open();
  try {
    await page.clock.install();
    await go(query);
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 60_000));
    await body((ms) => page.clock.runFor(ms));
  } finally { await page.close(); page = was; }
}

export type Shape = readonly [width: number, height: number, scale: number, big: boolean];
export const SHAPES: Record<string, Shape> = { 1280: [1280, 720, 1, false], 1728: [1728, 1117, 1, false], 2560: [2560, 1440, 1, false], 1024: [1024, 600, 1, false], '1280-120': [1280, 720, 1.2, false], '1280-large': [1280, 720, 1.4, true] };
export async function shape(on: Page, [width, height, scale, big]: Shape): Promise<void> {
  await on.setViewportSize({ width, height });
  await run((m, [scale, bigText]) => m.ui.look({ scale, bigText }), [scale, big], on);
  await on.evaluate(() => { document.activeElement?.scrollIntoView({ block: 'nearest' }); return new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); });
}
const only = process.env.STATE?.split(',');
/** Все состояния на двух страницах сразу. STATE=world,map сужает по началу имени. */
export async function each(work: (s: State, on: Page) => Promise<void>, list = states): Promise<void> {
  const queue = list.filter((s) => !only || only.some((o) => s.id.startsWith(o)));
  assert.ok(only || queue.length, 'есть что проверять');
  const spare = await open();
  await Promise.all([page, spare].map(async (p) => { await go('state=none', p); for (let s = queue.shift(); s; s = queue.shift()) { await show(s.id, p); await work(s, p); } }));
  await spare.close();
}

/** Надписи и кнопки, которые вылезли, обрезаны, мелки, без контраста или легли друг на друга. */
export const broken = (on: Page, whole = false): Promise<string[]> => on.evaluate((whole) => {
  for (const a of document.getAnimations()) if (a.effect?.getComputedTiming().endTime !== Infinity) a.finish();
  const bad: string[] = [], ui = document.querySelector('.ui')!, shown = [...document.querySelectorAll<HTMLElement>('.screen:not(.leaving)')].at(-1), scope = [shown, ...ui.querySelectorAll<HTMLElement>('.notices')].filter((n) => !!n), range = document.createRange();
  interface Piece { node: Element; name: string; l: number; r: number; t: number; b: number; kind: 'words' | 'thing' | 'button' }
  const pieces: Piece[] = [];
  /** Видимая часть: спрятанное прокруткой не в счёт. */
  const add = (node: Element, r: DOMRect, kind: Piece['kind'], name: string): void => {
    let l = r.left, right = r.right, t = r.top, b = r.bottom;
    // Строка занимает высоту букв, а не межстрочье.
    if (kind === 'words') { const cut = r.height * 0.22; t += cut; b -= cut; }
    for (let p = node.parentElement; p && p !== ui; p = p.parentElement) if (getComputedStyle(p).overflowY !== 'visible') { const c = p.getBoundingClientRect(); l = Math.max(l, c.left); right = Math.min(right, c.right); t = Math.max(t, c.top); b = Math.min(b, c.bottom); }
    if (right - l > 1 && b - t > 1) pieces.push({ node, name: name.slice(0, 40), l, r: right, t, b, kind });
  };
  const lum = (c: number[]): number => { const [r, g, b] = c.map((v) => v / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const contrast = (css: string, base: number[]): number => { const c = css.match(/[\d.]+/g)!.map(Number).slice(0, 3), [x, y] = [lum(c), lum(base)]; return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  for (const root of scope) {
    const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (walk.nextNode()) {
      const node = walk.currentNode, box = node.parentElement!, words = node.textContent!.trim();
      if (!words || box.closest('style,svg,[hidden]')) continue;
      range.selectNodeContents(node);
      const lines = [...range.getClientRects()].filter((r) => r.width), css = getComputedStyle(box);
      if (!lines.length || css.visibility === 'hidden') continue;
      const rolls = box.closest('.body,[data-roll]'), frame = box.closest('button,.key,.paper,.place,.panel,.notice,.bar,.land,.trouble')?.getBoundingClientRect(), button = box.closest('.button')?.getBoundingClientRect(), size = parseFloat(css.fontSize) * ((box as any).currentCSSZoom ?? 1);
      for (const r of lines) {
        if (r.left < -1 || r.right > innerWidth + 1 || (!rolls && (r.top < -1 || r.bottom > innerHeight + 1))) bad.push(`за окном: ${words}`);
        if (frame && !box.closest('.pin') && (r.left < frame.left - 1 || r.right > frame.right + 1)) bad.push(`шире рамки: ${words}`);
        if (button && (r.left < button.left + 5 || r.right > button.right - 5)) bad.push(`впритык к краю кнопки: ${words}`);
        if (button && (r.top < button.top - 2 || r.bottom > button.bottom + 2)) bad.push(`выше кнопки: ${words}`);
        add(box, r, 'words', words);
      }
      if (size < 13.9) bad.push(`мелко ${size.toFixed(1)}: ${words}`);
      // Подложку знаем по месту: бумага, красная кнопка, дерево.
      const under = box.closest('.key,.land,.tab[aria-selected=true]') ? [216, 189, 135] : box.closest('.button.main') ? [150, 45, 28] : box.closest('.button') ? [109, 67, 39] : box.closest('.pin') ? [19, 12, 17] : box.closest('.paper') ? [241, 223, 182] : box.closest('.menu-title h2') ? null : [52, 31, 21];
      if (under && !box.closest('button:disabled') && contrast(css.color, under) < 4.2) bad.push(`бледно ${contrast(css.color, under).toFixed(1)}: ${words}`);
    }
    for (const n of root.querySelectorAll('.glyph,.picture,.key,.switch,.arrow,input,.view,.bar,.sign,.rose,.lantern svg')) if (n.getClientRects().length && !n.closest('[hidden]')) add(n, n.getBoundingClientRect(), 'thing', n.className.toString() || n.tagName);
    for (const n of root.querySelectorAll('button,.notice')) if (n.getClientRects().length) add(n, n.getBoundingClientRect(), 'button', n.getAttribute('aria-label') ?? n.textContent!);
    for (const e of root.querySelectorAll<HTMLElement>('.body,[data-roll],.tabs,.strip,.row,.fact,.power')) if (e.scrollWidth > e.clientWidth + 1) bad.push(`вбок ${e.scrollWidth - e.clientWidth}: ${e.className} ${e.textContent!.slice(0, 30)}`);
    // Рамка выбора вправе выступать за ряд кнопок, сами кнопки нет.
    for (const e of root.querySelectorAll<HTMLElement>('.foot,.deeds')) { const a = e.getBoundingClientRect(); for (const k of e.children) { const b = k.getBoundingClientRect(); if (b.width && (b.right > a.right + 1 || b.left < a.left - 1)) bad.push(`вбок: ${k.textContent} из ${e.className}`); } }
    // Обрезано молча: прячет лишнее, а долистать нельзя.
    for (const e of root.querySelectorAll<HTMLElement>('.world>.body,.saves>.body,.level-map>.body,.paper,.field,.place')) if (!e.matches('[data-roll]') && e.scrollHeight > e.clientHeight + 2) bad.push(`обрезано ${e.scrollHeight - e.clientHeight}: ${e.className}`);
    for (const b of root.querySelectorAll('.foot button,.world .deeds button')) { const r = b.getBoundingClientRect(); if (r.width && (r.bottom > innerHeight || r.top < 0)) bad.push(`кнопка не видна: ${b.textContent}`); }
  }
  // Всё, что легло на чужое. Своё внутри своего и сообщение над обычным экраном не в счёт.
  pieces.forEach((a, i) => { for (const b of pieces.slice(i + 1)) {
    if (a.node.contains(b.node) || b.node.contains(a.node)) continue;
    if (Math.min(a.r, b.r) - Math.max(a.l, b.l) <= 1.5 || Math.min(a.b, b.b) - Math.max(a.t, b.t) <= 1.5) continue;
    const card = (p: Piece): Element | null => p.node.closest('.notice');
    // Сообщение вправе закрыть картинку и обычный текст, если места нет совсем, но не заголовок и не кнопку.
    if (card(a) !== card(b)) { const under = card(a) ? b : a; if (!card(under) && under.kind !== 'button' && !under.node.closest('h2,h3,button')) continue; }
    // Номер маяка висит на краю своей кнопки.
    bad.push(`друг на друге: ${a.name} и ${b.name}`);
  } });
  if (shown) {
    const now = document.activeElement as HTMLElement, roll = now.closest('[data-roll],.body');
    if (shown.querySelector('button:not(:disabled)')) {
      if (!shown.contains(now)) bad.push('выбора нет');
      else if (roll) { const a = now.getBoundingClientRect(), b = roll.getBoundingClientRect(); if (a.height < b.height && (a.top < b.top - 2 || a.bottom > b.bottom + 2)) bad.push(`выбор под краем: ${now.textContent}`); }
    }
  }
  // В обычном окне долистывать нечего. Длинны по праву только настройки боя.
  if (whole && shown) for (const n of shown.querySelectorAll<HTMLElement>('.saves .rest,.world .rest,.level-map .rest,.message>.body')) if (n.scrollHeight > n.clientHeight + 1) bad.push(`не влезло ${n.scrollHeight - n.clientHeight}: ${n.className}`);
  return [...new Set(bad)];
}, whole);

/**
 * Вёрстка этих состояний во всех окнах. STATE=world,map сужает по началу имени.
 * Снимки: SHOTS=1 node --test src/ui/menu/layout*.test.ts кладёт листы в shots/T35, с STATE в .cache/T35/<начало>.
 */
export async function layout(name: string, list: State[]): Promise<void> {
  const { SHOTS, STATE } = process.env;
  const wrong: string[] = [], shots: Record<string, [string, string][]> = {};
  await each(async (s, on) => {
    for (const [at, size] of Object.entries(SHAPES)) {
      await shape(on, size);
      wrong.push(...(await broken(on, ['1280', '1728', '2560'].includes(at))).map((b) => `${s.id} ${at}: ${b}`));
      if (SHOTS) (shots[at] ??= []).push([s.id, (await on.screenshot({ type: 'jpeg', quality: 88 })).toString('base64')]);
    }
    await shape(on, SHAPES[1280]);
  }, list);
  if (SHOTS) {
    // Листы по шесть: снимки на диск поодиночке не кладём.
    const dir = join(ROOT, STATE ? `.cache/T35/${STATE.split(',')[0]}` : 'shots/T35'), rank = new Map(states.map((s, i) => [s.id, i]));
    mkdirSync(dir, { recursive: true });
    for (const [size, all] of Object.entries(shots)) {
      all.sort((a, b) => rank.get(a[0])! - rank.get(b[0])!);
      for (let i = 0; i < all.length; i += 6) {
        await page.setViewportSize({ width: 2560, height: 100 });
        await page.setContent(`<link rel="icon" href="data:,"><body style="margin:0;background:#000;display:grid;grid-template-columns:1fr 1fr;gap:8px">${all.slice(i, i + 6).map(([, d]) => `<img style="width:100%;display:block" src="data:image/jpeg;base64,${d}">`).join('')}`);
        await page.waitForFunction(() => [...document.images].every((n) => n.complete));
        await page.screenshot({ path: join(dir, `${name}_${size}_${i / 6}.jpg`), type: 'jpeg', quality: 84, fullPage: true });
      }
    }
  }
  assert.deepEqual(wrong, []);
  assert.deepEqual(problems, []);
}
