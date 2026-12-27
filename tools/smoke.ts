// node tools/smoke.ts [--only 1-1,camp-0,abyss-11] [--threads 3] [--time 40] [--no-build]
// Run of the finished game before release: build, player server (shell/serve.py), Chromium, bot.
// Table .cache/T92/browser.md, a screenshot of each place on sheet shots/T92/all.jpg. Exit 1: findings.
// Before each hero move and screenshot what's open is verified: a foreign place doesn't get in under another's name.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { parseArgs } from 'node:util';
import type { Page } from 'playwright-core';
import { build } from 'vite';
import type { Plugin } from 'vite';
import { data } from '../src/data/index.ts';
import { open, ROOT } from './browser.ts';

const { values: o } = parseArgs({ options: { only: { type: 'string' }, threads: { type: 'string' }, time: { type: 'string' }, 'no-build': { type: 'boolean' } } });
const WORK = join(ROOT, '.cache/T92'), DIST = join(WORK, 'dist'), OUT = join(WORK, 'browser'), SHOTS = join(ROOT, 'shots/T92');
const SECONDS = Number(o.time ?? 40), THREADS = Math.min(3, Number(o.threads ?? 3));

/** The game build keeps silent about placeholders and unknown sounds: here they log to console. */
const TELL: [string, RegExp, string][] = [
  ['src/view/stage/book.ts', /if \(\(import\.meta as [^\n]*\?\.DEV\) console\.info/, 'console.info'],
  ['src/app/game/sound.ts', /if \(!kind\) return false;/, 'if (!kind) { if (id) console.info(`sound: ${id}`); return false; }'],
];
/** These names only ask whether there's an own sound: a miss is normal. */
const OPTIONAL = /^(windup|touch|voice|zone|platform|cue|end|shot|kill|prop|artifact|wave)\./;

function tell(): Plugin {
  const done = new Set<string>();
  return {
    name: 'smoke-tell', enforce: 'pre',
    transform(code, id) {
      const hit = TELL.find(([file]) => id.endsWith(file));
      if (!hit) return null;
      if (!hit[1].test(code)) throw new Error(`smoke: no place for the tracing found in ${hit[0]}`);
      done.add(hit[0]);
      return code.replace(hit[1], hit[2]);
    },
    buildEnd() { if (done.size < TELL.length) throw new Error('smoke: not all tracing files made it into the build'); },
  };
}

interface Result { place: string; wrong: string[]; errors: string[]; missing: string[]; stubs: string[]; sounds: string[]; texts: string[]; nodes: [number, number]; note: string }

// ───────────── Page

/** Visible text the player mustn't see. */
const SCAN = (): string[] => {
  const out: string[] = [], walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    const text = n.textContent!.trim(), box = n.parentElement!;
    if (!text || box.closest('style,script') || !box.getClientRects().length) continue;
    if (/undefined|NaN|\[object|Infinity|[a-z]{3,}[._][a-z]{2,}|^Interact$/.test(text)) out.push(`text “${text.slice(0, 80)}”`);
  }
  for (const img of document.images) if (img.complete && !img.naturalWidth && img.getAttribute('src')) out.push(`picture not shown: ${img.getAttribute('src')!.slice(0, 80)}`);
  return out;
};

interface Ctx {
  page: Page; url: string;
  /** Whether what was expected is open, in WHERE words; no is a finding. */
  here(want: string): Promise<boolean>;
  /** Shoots only if the right thing is open both before and after. */
  shot(want: string): Promise<void>;
  scan(): Promise<void>; /** DOM growth is measured from here. */ base(): Promise<void>;
}
/** What's on screen now: a film or a run with level (floor, camp stage), end and open window. */
const WHERE = (): string => {
  const film = document.querySelector('.film');
  if (film) return `movie ${film.classList[1]}`;
  const s = window.__sim!, r = s.w.run, screen = (window as unknown as { __game: { screens: { top?: { id: string } } } }).__game.screens.top?.id;
  return `${r.kind} ${r.kind === 'camp' ? s.w.mod.campaign.stage : r.level}${r.over ? `, ended: ${r.over}` : ''}${screen ? `, window ${screen}` : ''}`;
};
/** The URL hero dies in one hit on high floors, and there's one life: refilling isn't in time, needs sturdier armor. */
const TOUGH = `{ const s = window.__sim, p = s.w.profile, me = s.hero.actor(); p.bag.find((i) => i.uid === p.worn.armor).power = 150; me.hp = me.maxHp = 1e5; }`;
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
const ready = (page: Page): Promise<unknown> => page.waitForFunction(() => window.__ready === true, undefined, { timeout: 120_000 });
const inRun = (page: Page, kind: string): Promise<unknown> => page.waitForFunction((k) => window.__sim?.w.run.kind === k, kind, { timeout: 90_000 });
const act = (page: Page, code: string): Promise<unknown> => page.evaluate(code);
/** The browser allows sound only after a press: without it sound errors wouldn't surface. */
const wake = (page: Page): Promise<void> => page.keyboard.press('ShiftLeft');
async function press(page: Page, key: string, wait = 800): Promise<void> { await page.keyboard.press(key, { delay: 80 }); await sleep(wait); }

/** Moves the hero over level spots, the bot fights where it lands; health never runs out. Boss comes last: the screenshot is there. */
async function explore(c: Ctx, want: string): Promise<void> {
  if (!await c.here(want)) return;
  await act(c.page, TOUGH);
  await act(c.page, `window.__keep = setInterval(() => { const a = window.__sim?.hero.actor(); if (a && a.hp > 0) a.hp = a.maxHp; }, 100)`);
  const points = await c.page.evaluate(() => {
    const s = window.__sim!, of = (kinds: string[], n: number) => s.map.spots.filter((p) => kinds.includes(p.kind)).filter((_, i, all) => i % Math.max(1, Math.ceil(all.length / n)) === 0);
    return [...of(['foe'], 6), ...of(['chest', 'note', 'secret', 'rescue'], 3), ...of(['prop', 'block'], 3), ...of(['rest'], 1), ...of(['beacon', 'boss'], 2)].map((p) => ({ x: p.x, z: p.z }));
  });
  await wake(c.page);
  const each = (SECONDS * 1000) / (points.length + 2);
  for (const [i, p] of points.entries()) {
    if (!await c.here(want)) return;
    await c.page.evaluate(({ x, z }) => { const s = window.__sim!, me = s.hero.actor(), f = s.nav.nearest(x + 1, z + 1.5, me.r); s.place(me, f.x, f.z); }, p);
    const last = i === points.length - 1;
    await sleep(last ? Math.min(each, 2000) : each);
    // Screenshot at once: after clearing the level the bot goes home.
    if (last) await c.shot(want);
    if (last) await sleep(each * 2);
    await c.scan();
  }
}

async function level(c: Ctx, id: string, n: number): Promise<void> {
  // Items by level power, different across levels: also shows more models.
  const gear = (['melee', 'ranged', 'armor'] as const).map((slot) => { const all = Object.keys(data[slot]); return all[n % all.length]; });
  await c.page.goto(`${c.url}?dev&level=${id}&bot=medium:${n + 1}&speed=3&gear=${gear.join(',')}`);
  await ready(c.page);
  await explore(c, `campaign ${id}`);
}

async function camp(c: Ctx, stage: number): Promise<void> {
  await c.page.goto(`${c.url}?dev&level=camp&stage=${stage}`);
  await ready(c.page);
  await sleep(3000);
  const want = `camp ${stage}`;
  await c.shot(want);
  await c.scan();
  const targets = await c.page.evaluate(() => {
    const s = window.__sim!;
    return [...s.w.props.filter((p) => p.def.startsWith('camp.')), ...s.w.actors.filter((a) => a.id !== s.w.hero.id)].map((p) => ({ def: p.def, x: p.x, z: p.z }));
  });
  await wake(c.page);
  const escape = async (): Promise<void> => { for (let i = 0; i < 4 && await c.page.evaluate('!!window.__game.screens.open'); i++) await press(c.page, 'Escape', 500); };
  // Two passes over all screens: the first creates their nodes, on the second nothing to grow.
  for (let round = 0; round < 2; round++) {
    const seen = new Set<string>();
    for (const t of targets) {
      if (seen.has(t.def) || t.def === 'camp.fire') continue;
      seen.add(t.def);
      if (!await c.here(want)) return;
      await c.page.evaluate(({ x, z }) => { const s = window.__sim!, me = s.hero.actor(), f = s.nav.nearest(x, z + 1.3, me.r); s.place(me, f.x, f.z); }, t);
      await sleep(500);
      await press(c.page, 'KeyE', 1500);
      await c.scan();
      await escape();
    }
    for (const key of ['Tab', 'KeyM', 'Escape']) {
      await press(c.page, key, 1500);
      await c.scan();
      await escape();
    }
    if (!round) await c.base();
  }
}

/** Run from camp: Abyss or trial, then the bot plays. */
async function sortie(c: Ctx, kind: 'abyss' | 'trial', floor = 1): Promise<void> {
  await c.page.goto(`${c.url}?dev&level=camp&stage=5&bot=medium:${floor}&speed=3`);
  await ready(c.page);
  const now = new Date(), two = (n: number): string => String(n).padStart(2, '0');
  const command = kind === 'abyss' ? { type: 'abyssStart', floor } : { type: 'trialStart', index: 0, date: `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}` };
  await act(c.page, TOUGH);
  await act(c.page, `const p = window.__sim.w.profile; p.parts.abyss = { records: {}, starts: [1, 11, 21], next: null }; p.beacons.dusk = 15; window.__sim.command(${JSON.stringify(command)})`);
  await inRun(c.page, kind);
  await sleep(2000);
  // The day picks the trial level: what matters is that it's a trial and it didn't change on the way.
  await explore(c, kind === 'abyss' ? `abyss floor-${floor}` : await c.page.evaluate(WHERE));
}

/** Menu, new game, intro, first level, then debt by credits and home: credits. */
async function film(c: Ctx, which: 'intro' | 'credits'): Promise<void> {
  await c.page.goto(`${c.url}?dev`);
  await ready(c.page);
  await sleep(2500);
  await c.scan();
  await c.page.getByRole('button', { name: /New game/ }).click();
  const cinema = c.page.locator('.film');
  await cinema.waitFor({ state: 'attached', timeout: 90_000 });
  await sleep(which === 'intro' ? 8000 : 3000);
  if (which === 'intro') { await c.shot('movie intro'); await c.scan(); }
  await press(c.page, 'Escape', 3000);
  await inRun(c.page, 'campaign');
  if (which === 'intro') { await sleep(4000); await c.scan(); return; }
  await act(c.page, `const p = window.__sim.w.profile; p.beacons.dusk = 15; p.parts.credits = 'due'; window.__sim.command({ type: 'goHome' })`);
  await sleep(4000);
  await c.scan();
  await c.page.getByRole('button', { name: /camp|home/i }).first().click({ timeout: 30_000 });
  await cinema.waitFor({ state: 'attached', timeout: 90_000 });
  await sleep(10_000);
  await c.shot('movie credits');
  await c.scan();
  await press(c.page, 'Escape', 3000);
  await inRun(c.page, 'camp');
}

const levels = Object.keys(data.levels);
const PLACES: [string, (c: Ctx) => Promise<void>][] = [
  ...levels.map((id, n): [string, (c: Ctx) => Promise<void>] => [id, (c) => level(c, id, n)]),
  ...[0, 1, 2, 3, 4, 5].map((s): [string, (c: Ctx) => Promise<void>] => [`camp-${s}`, (c) => camp(c, s)]),
  ...[1, 11, 21].map((f): [string, (c: Ctx) => Promise<void>] => [`abyss-${f}`, (c) => sortie(c, 'abyss', f)]),
  ['trial', (c) => sortie(c, 'trial')],
  ['intro', (c) => film(c, 'intro')],
  ['credits', (c) => film(c, 'credits')],
];

/** Own server and empty save folder per place: two windows with one folder interfere. */
async function host(place: string): Promise<{ url: string; close(): void }> {
  const saves = join(WORK, `saves-${process.pid}-${place}`);
  rmSync(saves, { recursive: true, force: true });
  const server = spawn('python3', ['-u', join(ROOT, 'shell/serve.py'), '--dist', DIST], { env: { ...process.env, FONAR_SAVES: saves }, stdio: ['ignore', 'pipe', 'inherit'] });
  const url = await new Promise<string>((done, fail) => { createInterface(server.stdout).once('line', done); server.once('exit', () => fail(new Error('The game server did not start'))); });
  return { url, close() { server.kill(); rmSync(saves, { recursive: true, force: true }); } };
}

async function run(place: string, play: (c: Ctx) => Promise<void>): Promise<Result> {
  const server = await host(place);
  const { browser, page, problems } = await open(1280, 720);
  const missing = new Set<string>(), stubs = new Set<string>(), sounds = new Set<string>(), texts = new Set<string>();
  const wrong = new Set<string>(), file = join(OUT, `${place}.jpg`);
  rmSync(file, { force: true });
  const r: Result = { place, wrong: [], errors: [], missing: [], stubs: [], sounds: [], texts: [], nodes: [0, 0], note: '' };
  // 404 on reading a save means "doesn't exist yet": that's the Host contract.
  page.on('response', (a) => { const path = new URL(a.url()).pathname; if (a.status() >= 400 && !(a.status() === 404 && path.startsWith('/api/save/'))) missing.add(`${a.status()} ${path}`); });
  page.on('requestfailed', (q) => { if (!q.url().includes('/api/')) missing.add(`broken off ${new URL(q.url()).pathname} ${q.failure()?.errorText ?? ''}`); });
  page.on('console', (m) => {
    const text = m.text();
    if (text.startsWith('kind: ')) stubs.add(text.slice(6));
    else if (text.startsWith('sound: ') && !OPTIONAL.test(text.slice(7))) sounds.add(text.slice(7));
  });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Performance.enable');
  const nodes = async (): Promise<number> => {
    await cdp.send('HeapProfiler.collectGarbage');
    return (await cdp.send('Performance.getMetrics')).metrics.find((m) => m.name === 'Nodes')!.value;
  };
  const c: Ctx = {
    page, url: server.url,
    async here(want) {
      const got = await page.evaluate(WHERE);
      if (got !== want) wrong.add(`expected “${want}”, open is “${got}”`);
      return got === want;
    },
    async shot(want) {
      if (!await c.here(want)) return;
      await page.screenshot({ path: file, type: 'jpeg', quality: 80 });
      if (!await c.here(want)) rmSync(file);
    },
    async scan() {
      for (const t of await page.evaluate(SCAN)) texts.add(t);
      if (!r.nodes[0]) await c.base();
    },
    async base() { r.nodes[0] = await nodes(); },
  };
  try {
    await play(c);
    r.nodes[1] = await nodes();
    const screen = await page.evaluate(() => (window as unknown as { __game?: { screens: { top?: { id: string } } } }).__game?.screens.top?.id ?? '');
    if (screen) r.note = `at the end screen ${screen} is open`;
  } catch (e) {
    r.note = `did not reach: ${(e instanceof Error ? e.message : String(e)).split('\n')[0]}`;
    // Not under the place name: what's on such a screenshot is unknown.
    await page.screenshot({ path: join(OUT, `${place}-fail.jpg`), type: 'jpeg', quality: 80 }).catch(() => {});
  } finally { await browser.close(); server.close(); }
  Object.assign(r, { wrong: [...wrong], errors: [...new Set(problems.map((p) => p.slice(0, 300)))], missing: [...missing], stubs: [...stubs], sounds: [...sounds], texts: [...texts] });
  return r;
}

// ───────────── Report

const saved = (place: string): Result | null => { const f = join(OUT, `${place}.json`); return existsSync(f) ? (JSON.parse(readFileSync(f, 'utf8')) as Result) : null; };
const bad = (r: Result): number => r.wrong.length + r.errors.length + r.missing.length + r.stubs.length + r.sounds.length + r.texts.length + (r.note.startsWith('did not reach') ? 1 : 0);

function report(): number {
  const all = PLACES.map(([p]) => saved(p)).filter((r) => r !== null), row = (r: Result): string => `| ${r.place} | ${r.wrong.length} | ${r.errors.length} | ${r.missing.length} | ${r.stubs.length} | ${r.sounds.length} | ${r.texts.length} | ${r.nodes[0]} → ${r.nodes[1]} | ${r.note} |`;
  const details = all.filter(bad).map((r) => `## ${r.place}\n\n${[...(r.note.startsWith('did not reach') ? [r.note] : []), ...r.wrong.map((t) => `wrong spot: ${t}`), ...r.errors, ...r.missing, ...r.stubs.map((t) => `stub: ${t}`), ...r.sounds.map((t) => `no sound: ${t}`), ...r.texts].map((t) => `- ${t.replaceAll('\n', ' ')}`).join('\n')}`);
  writeFileSync(join(WORK, 'browser.md'), `# Finished game in the browser\n\nnode tools/smoke.ts, ${new Date().toISOString().slice(0, 16)}. Spots ${all.length} of ${PLACES.length}. DOM nodes: alive after garbage collection, at the start and at the end.\n\n| spot | wrong spot | console errors | 404 | stubs | no sound | captions and pictures | DOM nodes | other |\n|---|---|---|---|---|---|---|---|---|\n${all.map(row).join('\n')}\n\n${details.join('\n\n')}\n`);
  return details.length;
}

async function sheet(): Promise<void> {
  const shots = PLACES.map(([p]) => p).filter((p) => existsSync(join(OUT, `${p}.jpg`)));
  const { browser, page } = await open(1600, 900);
  await page.setContent(`<style>body{margin:0;background:#000;display:grid;grid-template-columns:repeat(4,400px);font:16px system-ui;color:#fff}figure{margin:0;position:relative}img{width:400px;display:block}figcaption{position:absolute;left:0;top:0;background:#000c;padding:2px 8px}</style>${shots.map((p) => `<figure><img src="data:image/jpeg;base64,${readFileSync(join(OUT, `${p}.jpg`)).toString('base64')}"><figcaption>${p}</figcaption></figure>`).join('')}`);
  await page.screenshot({ path: join(SHOTS, 'all.jpg'), type: 'jpeg', quality: 82, fullPage: true });
  await browser.close();
}

// ───────────── Run

const only = o.only?.split(','), todo = PLACES.filter(([p]) => !only || only.includes(p));
if (!todo.length) throw new Error(`No such spots, there are: ${PLACES.map(([p]) => p).join(', ')}`);
mkdirSync(OUT, { recursive: true });
mkdirSync(SHOTS, { recursive: true });
if (!o['no-build']) await build({ root: ROOT, configFile: join(ROOT, 'vite.config.ts'), logLevel: 'warn', cacheDir: join(WORK, 'vite'), plugins: [tell()], build: { outDir: DIST, emptyOutDir: true } });

const queue = [...todo];
await Promise.all(Array.from({ length: THREADS }, async () => {
  for (let next = queue.shift(); next; next = queue.shift()) {
    const [place, play] = next, r = await run(place, play);
    writeFileSync(join(OUT, `${place}.json`), JSON.stringify(r));
    console.log(`${place}: ${bad(r) ? `finds ${bad(r)}` : 'clean'} ${r.note}`);
  }
}));
await sheet();
const found = report();
console.log(`spots with finds: ${found}. ${join(WORK, 'browser.md')}, ${join(SHOTS, 'all.jpg')}`);
if (found) process.exitCode = 1;
