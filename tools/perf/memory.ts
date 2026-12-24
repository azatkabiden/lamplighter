// node tools/perf/memory.ts [--quality high] [--keep]
// Не держит ли игра в памяти прежние места. Только на Mac: в Chromium утечки замыканий не видно, а игрок сидит в WebKit.
// Собирает настоящую оболочку в .cache/memory, проходит все пути смены места и считает живые сцены по слабым ссылкам.
import { execFileSync, spawn } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { build } from 'vite';
import { ROOT } from '../browser.ts';

const { values: o } = parseArgs({ options: { quality: { type: 'string', default: 'high' }, keep: { type: 'boolean' } } });
const WORK = join(ROOT, '.cache/memory'), DIST = join(WORK, 'dist'), APP = join(WORK, 'Проверка.app'), SAVES = join(WORK, 'saves'), SHELL = join(ROOT, 'shell/mac');
const LIMIT = 240_000;

/** Водитель страницы. Классический скрипт: выполняется раньше игры. Журнал уходит в сохранение log. */
function drive(quality: string): void {
  const W = window as any, ask = W.webkit.messageHandlers.host, real = ask.postMessage.bind(ask), sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
  const at = Number(new URLSearchParams(location.search).get('i') ?? 0), held: Record<string, WeakRef<object>[]> = {}, known = new WeakSet<object>(), lines: string[] = [];
  let sent: Promise<unknown> = Promise.resolve();
  const log = (text: string): void => { lines.push(text); const all = lines.join('\n'); sent = sent.then(() => real({ op: 'save', key: `log-${at}`, text: all })).catch(() => {}); };
  // настоящий звук тут не нужен, а каждый запуск оставлял бы подключение
  W.AudioContext = class extends OfflineAudioContext { constructor() { super(2, 1, 48000); } };
  // игрок может работать в другом окне: игра не должна уходить на паузу посреди проверки
  let blurs = false;
  addEventListener('host', (e) => { if ((e as CustomEvent).detail.type === 'blur' && !blurs) e.stopImmediatePropagation(); });
  addEventListener('unhandledrejection', (e) => log(`СБОЙ отказ: ${String(e.reason?.stack ?? e.reason)}`));
  const until = async (what: string, f: () => unknown, ms = 20_000): Promise<void> => { for (const end = performance.now() + ms; performance.now() < end; await sleep(60)) { try { if (f()) return; } catch { /* мир ещё не готов */ } } const s = W.__sim?.w; throw new Error(`не дождались: ${what}; на экране «${[...document.querySelectorAll('h1, h2, button')].filter((x) => x.getClientRects().length).map((x) => x.textContent!.trim()).join(' · ').slice(0, 300)}», место ${s?.run.kind} ${s?.run.level}, время ${s?.time.toFixed(1)}`); };
  const add = (kind: string, thing: object): void => { if (!thing || known.has(thing)) return; known.add(thing); (held[kind] ??= []).push(new WeakRef(thing)); if (kind === 'сцена') add('пустышка', { a: new Uint8Array(1e6) }); };
  setInterval(() => { if (W.__stage) { add('сцена', W.__stage); add('вид', W.__stage.view); add('рендер', W.__stage.view.renderer); } if (W.__sim) add('мир', W.__sim); }, 40);
  const press = (text: RegExp): boolean => { const b = [...document.querySelectorAll('button')].find((x) => text.test(x.textContent!) && x.getClientRects().length); b?.click(); return !!b; };
  const kind = (k: string): boolean => W.__sim.w.run.kind === k && W.__stage.frames > 3 && !W.__game.screens.open;
  const come = (k: string): Promise<void> => until(k, () => kind(k));
  const go = async (level: string): Promise<void> => { W.__sim.w.profile.beacons.dusk = 15; W.__sim.command({ type: 'travel', level, difficulty: 'dusk' }); await come('campaign'); await sleep(400); };
  const home = async (): Promise<void> => { if (!W.__sim.w.run.over) W.__sim.command({ type: 'goHome' }); await until('лагерь', () => kind('camp') || (press(/лагер|костру/i), false)); await sleep(400); };
  const die = (): void => { const s = W.__sim, me = s.hero.actor(); me.safeUntil = 0; s.combat.kill(me, me.id, ''); };
  const dive = async (floor: number): Promise<void> => { W.__sim.w.profile.parts.abyss = { records: {}, starts: [1, 11, 21], next: null }; W.__sim.command({ type: 'abyssStart', floor }); await come('abyss'); await sleep(400); };
  const calm = async (): Promise<void> => { log('УБОРКА'); await sleep(6_000); };
  const count = (): string => Object.entries(held).map(([k, l]) => `${k} ${l.filter((r) => r.deref()).length}/${l.length}`).join(', ');

  const ways: { name: string; query: string; run(): Promise<void> }[] = [
    { name: 'дорога, гибель, Бездна', query: `dev&level=camp&stage=5&quality=${quality}`, async run() {
      await come('camp');
      for (const l of ['1-1', '3-1']) { await go(l); await home(); }
      await go('5-1'); die(); await until('возврат после гибели', () => W.__sim.w.hero.reviveAt === 0 && !W.__sim.hero.actor().dead); await home();
      await dive(1); die(); await until('конец спуска', () => W.__sim.w.run.over); await home();
      await dive(11); W.__sim.emit('travel', { spec: { ...W.__sim.w.run, level: W.__sim.w.run.level } }); const was = W.__sim; await until('соседний этаж', () => W.__sim !== was && kind('abyss')); await home();
    } },
    { name: 'меню, новая игра, возврат в меню, продолжить', query: 'dev', async run() {
      // «Сохранить и выйти» на Mac закрывает приложение; выход в меню остался браузеру, но и он проверяется здесь
      const fresh = (): Promise<void> => until('новая игра', () => { dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', bubbles: true })); return kind('campaign'); });
      const menu = async (): Promise<void> => { blurs = true; dispatchEvent(new CustomEvent('host', { detail: { type: 'blur' } })); blurs = false; await until('меню', () => (press(/Сохранить и выйти/), document.querySelector('[data-go="continue"]'))); await until('лагерь за меню', () => W.__stage.frames > 30); };
      await until('меню', () => document.querySelector('[data-go="new"]')); await until('лагерь за меню', () => W.__stage.frames > 30); press(/Новая игра/); await fresh();
      for (let i = 0; i < 3; i++) { await sleep(400); await menu(); await sleep(400); press(/Продолжить/); await come('campaign'); }
    } },
    { name: 'ошибка в пути', query: `dev&level=camp&stage=5&quality=${quality}`, async run() {
      await come('camp'); await go('1-1');
      // прежнее место уже закрыто, а новое не строится: худшее место для сбоя
      HTMLCanvasElement.prototype.getContext = () => { throw new Error('нарочный сбой'); };
      W.__sim.command({ type: 'goHome' }); await until('окно ошибки', () => (press(/лагер|костру/i), /Игра споткнулась/.test(document.body.textContent!)));
    } },
  ];
  const way = ways[at];
  // страница не должна знать, что она в оболочке Mac: иначе «Сохранить и выйти» закроет приложение
  if (at === 1) ask.postMessage = async (m: { op: string }) => { const r = await real(m); return m.op === 'info' ? { ...(r as object), kind: 'memory' } : r; };
  history.replaceState(null, '', `?${way.query}&i=${at}`);
  void way.run().then(calm).then(() => log(`${way.name}: ${count()}`), (e: Error) => log(`СБОЙ ${way.name}: ${e.message}`)).then(() => sent).then(() => { if (at + 1 < ways.length) location.href = `game://app/?i=${at + 1}`; else void real({ op: 'quit' }); });
}

async function main(): Promise<number> {
  if (process.platform !== 'darwin') throw new Error('Проверка идёт только на Mac: ей нужен WebKit из оболочки.');
  rmSync(WORK, { recursive: true, force: true });
  mkdirSync(join(APP, 'Contents/MacOS'), { recursive: true }); mkdirSync(join(APP, 'Contents/Resources'), { recursive: true });
  await build({ root: ROOT, configFile: join(ROOT, 'vite.config.ts'), cacheDir: join(WORK, 'vite'), logLevel: 'error', build: { outDir: DIST, emptyOutDir: true } });
  writeFileSync(join(DIST, 'index.html'), readFileSync(join(DIST, 'index.html'), 'utf8').replace('<script type="module"', '<script src="./drive.js"></script>\n  <script type="module"'));
  writeFileSync(join(DIST, 'drive.js'), `(${drive.toString()})(${JSON.stringify(o.quality)});`);
  cpSync(DIST, join(APP, 'Contents/Resources/dist'), { recursive: true });
  cpSync(join(SHELL, 'Info.plist'), join(APP, 'Contents/Info.plist'));
  const bin = join(APP, 'Contents/MacOS/Fonarshchik');
  execFileSync('xcrun', ['swiftc', '-O', '-parse-as-library', '-swift-version', '5', '-target', 'arm64-apple-macosx14.0', '-framework', 'AppKit', '-framework', 'WebKit', join(SHELL, 'Shell.swift'), join(SHELL, 'Store.swift'), '-o', bin], { stdio: ['ignore', 'ignore', 'inherit'] });
  execFileSync('codesign', ['--force', '-s', '-', APP], { stdio: 'ignore' });

  const child = spawn(bin, [], { env: { ...process.env, FONAR_SAVES: SAVES }, stdio: 'ignore' }), read = (i: number): string => { const f = join(SAVES, `log-${i}.json`); return existsSync(f) ? readFileSync(f, 'utf8') : ''; };
  const text = (): string => [0, 1, 2].map(read).join('\n'), end = Date.now() + LIMIT;
  let late = false;
  while (child.exitCode === null && child.signalCode === null) {
    // уборка мусора в WebKit идёт по нехватке памяти: просим о ней систему, пока страница ждёт
    if (/УБОРКА$/.test(text().trimEnd())) execFileSync('notifyutil', ['-p', 'org.WebKit.lowMemory']);
    if (Date.now() > end && !late) { late = true; child.kill('SIGTERM'); }
    await new Promise((r) => setTimeout(r, 1000));
  }
  const seen = text().split('\n').filter((l) => l && l !== 'УБОРКА');
  console.log(seen.join('\n'));
  if (late) console.log('СБОЙ: проверка не уложилась в четыре минуты');
  let bad = late || seen.length < 3 || seen.some((l) => l.startsWith('СБОЙ'));
  for (const l of seen) {
    const n = Object.fromEntries([...l.matchAll(/(сцена|вид|мир|пустышка|рендер) (\d+)\/(\d+)/g)].map((m) => [m[1], Number(m[2])])), made = Number(/рендер \d+\/(\d+)/.exec(l)?.[1] ?? 1);
    if (made > 1) { bad = true; console.log(`Рендер заведён заново, его программы копятся в процессе видеокарты: ${l}`); }
    if (n['пустышка'] > 1) { bad = true; console.log(`Уборка мусора не прошла, числам верить нельзя: ${l}`); }
    // нынешнее место живо всегда; ещё одно WebKit порой держит по старому адресу на стеке
    else if (n['сцена'] > 2 || n['вид'] > 2) { bad = true; console.log(`УТЕЧКА: прежние места остались в памяти: ${l}`); }
  }
  if (!o.keep) rmSync(WORK, { recursive: true, force: true });
  console.log(bad ? 'Не прошло' : 'Чисто: прежние места уходят из памяти');
  return bad ? 1 : 0;
}
process.exitCode = await main();
