// node tools/perf/memory.ts [--quality high] [--keep]
// Whether the game keeps previous places in memory. Mac only: Chromium doesn't show closure leaks, and the player sits in WebKit.
// Builds the real shell in .cache/memory, walks all place-change paths and counts live scenes by weak references.
import { execFileSync, spawn } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { build } from 'vite';
import { ROOT } from '../browser.ts';

const { values: o } = parseArgs({ options: { quality: { type: 'string', default: 'high' }, keep: { type: 'boolean' } } });
const WORK = join(ROOT, '.cache/memory'), DIST = join(WORK, 'dist'), APP = join(WORK, 'Check.app'), SAVES = join(WORK, 'saves'), SHELL = join(ROOT, 'shell/mac');
const LIMIT = 240_000;

/** Page driver. Classic script: runs before the game. Log goes to save log. */
function drive(quality: string): void {
  const W = window as any, ask = W.webkit.messageHandlers.host, real = ask.postMessage.bind(ask), sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
  const at = Number(new URLSearchParams(location.search).get('i') ?? 0), held: Record<string, WeakRef<object>[]> = {}, known = new WeakSet<object>(), lines: string[] = [];
  let sent: Promise<unknown> = Promise.resolve();
  const log = (text: string): void => { lines.push(text); const all = lines.join('\n'); sent = sent.then(() => real({ op: 'save', key: `log-${at}`, text: all })).catch(() => {}); };
  // real sound isn't needed here, and each launch would leave a connection
  W.AudioContext = class extends OfflineAudioContext { constructor() { super(2, 1, 48000); } };
  // the player may work in another window: the game mustn't pause mid-check
  let blurs = false;
  addEventListener('host', (e) => { if ((e as CustomEvent).detail.type === 'blur' && !blurs) e.stopImmediatePropagation(); });
  addEventListener('unhandledrejection', (e) => log(`FAILURE refusal: ${String(e.reason?.stack ?? e.reason)}`));
  const until = async (what: string, f: () => unknown, ms = 20_000): Promise<void> => { for (const end = performance.now() + ms; performance.now() < end; await sleep(60)) { try { if (f()) return; } catch { /* world not ready yet */ } } const s = W.__sim?.w; throw new Error(`timed out waiting: ${what}; on screen “${[...document.querySelectorAll('h1, h2, button')].filter((x) => x.getClientRects().length).map((x) => x.textContent!.trim()).join(' · ').slice(0, 300)}”, spot ${s?.run.kind} ${s?.run.level}, time ${s?.time.toFixed(1)}`); };
  const add = (kind: string, thing: object): void => { if (!thing || known.has(thing)) return; known.add(thing); (held[kind] ??= []).push(new WeakRef(thing)); if (kind === 'scene') add('dummy', { a: new Uint8Array(1e6) }); };
  setInterval(() => { if (W.__stage) { add('scene', W.__stage); add('view', W.__stage.view); add('render', W.__stage.view.renderer); } if (W.__sim) add('peace', W.__sim); }, 40);
  const press = (text: RegExp): boolean => { const b = [...document.querySelectorAll('button')].find((x) => text.test(x.textContent!) && x.getClientRects().length); b?.click(); return !!b; };
  const kind = (k: string): boolean => W.__sim.w.run.kind === k && W.__stage.frames > 3 && !W.__game.screens.open;
  const come = (k: string): Promise<void> => until(k, () => kind(k));
  const go = async (level: string): Promise<void> => { W.__sim.w.profile.beacons.dusk = 15; W.__sim.command({ type: 'travel', level, difficulty: 'dusk' }); await come('campaign'); await sleep(400); };
  const home = async (): Promise<void> => { if (!W.__sim.w.run.over) W.__sim.command({ type: 'goHome' }); await until('camp', () => kind('camp') || (press(/camp|to the fire/i), false)); await sleep(400); };
  const die = (): void => { const s = W.__sim, me = s.hero.actor(); me.safeUntil = 0; s.combat.kill(me, me.id, ''); };
  const dive = async (floor: number): Promise<void> => { W.__sim.w.profile.parts.abyss = { records: {}, starts: [1, 11, 21], next: null }; W.__sim.command({ type: 'abyssStart', floor }); await come('abyss'); await sleep(400); };
  const calm = async (): Promise<void> => { log('CLEANUP'); await sleep(6_000); };
  const count = (): string => Object.entries(held).map(([k, l]) => `${k} ${l.filter((r) => r.deref()).length}/${l.length}`).join(', ');

  const ways: { name: string; query: string; run(): Promise<void> }[] = [
    { name: 'road, death, the Abyss', query: `dev&level=camp&stage=5&quality=${quality}`, async run() {
      await come('camp');
      for (const l of ['1-1', '3-1']) { await go(l); await home(); }
      await go('5-1'); die(); await until('return after death', () => W.__sim.w.hero.reviveAt === 0 && !W.__sim.hero.actor().dead); await home();
      await dive(1); die(); await until('end of the descent', () => W.__sim.w.run.over); await home();
      await dive(11); W.__sim.emit('travel', { spec: { ...W.__sim.w.run, level: W.__sim.w.run.level } }); const was = W.__sim; await until('next floor', () => W.__sim !== was && kind('abyss')); await home();
    } },
    { name: 'menu, new game, back to menu, continue', query: 'dev', async run() {
      // "Save and quit" on Mac closes the app; quit to menu remains for the browser, but it's checked here too
      const fresh = (): Promise<void> => until('new game', () => { dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', bubbles: true })); return kind('campaign'); });
      const menu = async (): Promise<void> => { blurs = true; dispatchEvent(new CustomEvent('host', { detail: { type: 'blur' } })); blurs = false; await until('menu', () => (press(/Save and quit/), document.querySelector('[data-go="continue"]'))); await until('camp behind the menu', () => W.__stage.frames > 30); };
      await until('menu', () => document.querySelector('[data-go="new"]')); await until('camp behind the menu', () => W.__stage.frames > 30); press(/New game/); await fresh();
      for (let i = 0; i < 3; i++) { await sleep(400); await menu(); await sleep(400); press(/Continue/); await come('campaign'); }
    } },
    { name: 'error in the path', query: `dev&level=camp&stage=5&quality=${quality}`, async run() {
      await come('camp'); await go('1-1');
      // old place already closed, new not building: the worst place to fail
      HTMLCanvasElement.prototype.getContext = () => { throw new Error('deliberate failure'); };
      W.__sim.command({ type: 'goHome' }); await until('error window', () => (press(/camp|to the fire/i), /The game tripped/.test(document.body.textContent!)));
    } },
  ];
  const way = ways[at];
  // the page mustn't know it's in a Mac shell: else "Save and quit" closes the app
  if (at === 1) ask.postMessage = async (m: { op: string }) => { const r = await real(m); return m.op === 'info' ? { ...(r as object), kind: 'memory' } : r; };
  history.replaceState(null, '', `?${way.query}&i=${at}`);
  void way.run().then(calm).then(() => log(`${way.name}: ${count()}`), (e: Error) => log(`FAILURE ${way.name}: ${e.message}`)).then(() => sent).then(() => { if (at + 1 < ways.length) location.href = `game://app/?i=${at + 1}`; else void real({ op: 'quit' }); });
}

async function main(): Promise<number> {
  if (process.platform !== 'darwin') throw new Error('The check runs only on a Mac: it needs WebKit from the shell.');
  rmSync(WORK, { recursive: true, force: true });
  mkdirSync(join(APP, 'Contents/MacOS'), { recursive: true }); mkdirSync(join(APP, 'Contents/Resources'), { recursive: true });
  await build({ root: ROOT, configFile: join(ROOT, 'vite.config.ts'), cacheDir: join(WORK, 'vite'), logLevel: 'error', build: { outDir: DIST, emptyOutDir: true } });
  writeFileSync(join(DIST, 'index.html'), readFileSync(join(DIST, 'index.html'), 'utf8').replace('<script type="module"', '<script src="./drive.js"></script>\n  <script type="module"'));
  writeFileSync(join(DIST, 'drive.js'), `(${drive.toString()})(${JSON.stringify(o.quality)});`);
  cpSync(DIST, join(APP, 'Contents/Resources/dist'), { recursive: true });
  cpSync(join(SHELL, 'Info.plist'), join(APP, 'Contents/Info.plist'));
  const bin = join(APP, 'Contents/MacOS/Lamplighter');
  execFileSync('xcrun', ['swiftc', '-O', '-parse-as-library', '-swift-version', '5', '-target', 'arm64-apple-macosx14.0', '-framework', 'AppKit', '-framework', 'WebKit', join(SHELL, 'Shell.swift'), join(SHELL, 'Store.swift'), '-o', bin], { stdio: ['ignore', 'ignore', 'inherit'] });
  execFileSync('codesign', ['--force', '-s', '-', APP], { stdio: 'ignore' });

  const child = spawn(bin, [], { env: { ...process.env, FONAR_SAVES: SAVES }, stdio: 'ignore' }), read = (i: number): string => { const f = join(SAVES, `log-${i}.json`); return existsSync(f) ? readFileSync(f, 'utf8') : ''; };
  const text = (): string => [0, 1, 2].map(read).join('\n'), end = Date.now() + LIMIT;
  let late = false;
  while (child.exitCode === null && child.signalCode === null) {
    // WebKit GC runs on memory pressure: ask the system for it while the page waits
    if (/CLEANUP$/.test(text().trimEnd())) execFileSync('notifyutil', ['-p', 'org.WebKit.lowMemory']);
    if (Date.now() > end && !late) { late = true; child.kill('SIGTERM'); }
    await new Promise((r) => setTimeout(r, 1000));
  }
  const seen = text().split('\n').filter((l) => l && l !== 'CLEANUP');
  console.log(seen.join('\n'));
  if (late) console.log('FAILURE: the check did not finish within four minutes');
  let bad = late || seen.length < 3 || seen.some((l) => l.startsWith('FAILURE'));
  for (const l of seen) {
    const n = Object.fromEntries([...l.matchAll(/(scene|view|peace|dummy|render) (\d+)\/(\d+)/g)].map((m) => [m[1], Number(m[2])])), made = Number(/render \d+\/(\d+)/.exec(l)?.[1] ?? 1);
    if (made > 1) { bad = true; console.log(`The renderer was recreated, its programs pile up in the video card process: ${l}`); }
    if (n['dummy'] > 1) { bad = true; console.log(`Garbage collection failed, the numbers can't be trusted: ${l}`); }
    // the current place is always alive; WebKit sometimes keeps one more by an old address on the stack
    else if (n['scene'] > 2 || n['view'] > 2) { bad = true; console.log(`LEAK: former places stayed in memory: ${l}`); }
  }
  if (!o.keep) rmSync(WORK, { recursive: true, force: true });
  console.log(bad ? 'Failed' : 'Clean: former places leave memory');
  return bad ? 1 : 0;
}
process.exitCode = await main();
