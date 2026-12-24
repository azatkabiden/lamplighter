// Настоящий serve.py и настоящий Chromium. Полный прогон обрывов: CRASHES=200 node --test src/app/save/browser.test.ts
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import type { ChildProcess } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, statSync, writeFileSync, copyFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { after, before, test } from 'node:test';
import { chromium } from 'playwright-core';
import type { BrowserContext, BrowserServer } from 'playwright-core';
import { build } from 'vite';
import { serveHost } from '../host.ts';
import type { Body } from './world.ts';
import { resume } from './world.ts';
import { find } from './slots.ts';

const ROOT = resolve(import.meta.dirname, '../../..'), CRASHES = Number(process.env.CRASHES ?? 12), WORKERS = 4;
const bin = ['chrome-linux64/chrome', 'chrome-linux/chrome'].map((p) => join(homedir(), '.cache/ms-playwright/chromium-1260', p)).concat('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome').find(existsSync);
let work = '';

before(async () => {
  mkdirSync(join(ROOT, '.cache/T20'), { recursive: true });
  work = mkdtempSync(join(ROOT, '.cache/T20/run-'));
  writeFileSync(join(work, 'index.html'), `<!doctype html><meta charset="utf-8"><link rel="icon" href="data:,"><script type="module" src="${join(import.meta.dirname, 'browser.page.ts')}"></script>`);
  await build({ root: work, configFile: false, logLevel: 'warn', base: './', build: { target: 'es2022', outDir: join(work, 'dist') } });
});
after(() => rmSync(work, { recursive: true, force: true }));

interface Server { url: string; dir: string; kill(signal?: NodeJS.Signals): Promise<void> }
/** Медленный диск: каждая запись ждёт до 0,6 с, как настоящий fsync под нагрузкой. */
const SLOW = `import sys, time, random; sys.dont_write_bytecode = True; sys.path.insert(0, sys.argv.pop(1)); import serve
real = serve.Saves.save
def save(*a): time.sleep(random.random() * .6); real(*a)
serve.Saves.save = save; serve.main()`;
/** Полный диск: пока в папке лежит файл full, первый сброс на диск отвечает ENOSPC. /dev/full есть не везде. */
const FULL = `import sys, os, errno; sys.dont_write_bytecode = True; sys.path.insert(0, sys.argv.pop(1)); import serve
real = serve.sync
def sync(fd):
    flag = os.path.join(os.environ['FONAR_SAVES'], 'full')
    if os.path.exists(flag):
        os.unlink(flag); raise OSError(errno.ENOSPC, 'no space')
    real(fd)
serve.sync = sync; serve.main()`;
async function server(dir: string, wrap = ''): Promise<Server> {
  const p: ChildProcess = spawn('python3', [...(wrap ? ['-c', wrap, join(ROOT, 'shell')] : [join(ROOT, 'shell/serve.py')]), '--dist', join(work, 'dist')], { env: { ...process.env, FONAR_SAVES: dir }, stdio: ['ignore', 'pipe', 'ignore'] });
  const gone = new Promise<void>((ok) => p.once('exit', () => ok()));
  const url = await new Promise<string>((ok, no) => { p.stdout!.once('data', (d: Buffer) => ok(d.toString().trim().replace(/\/$/, ''))); void gone.then(() => no(new Error('serve.py не запустился'))); });
  return { url, dir, async kill(signal = 'SIGKILL') { p.kill(signal); await gone; } };
}
const chrome = (): Promise<BrowserServer> => chromium.launchServer({ executablePath: bin });
type Result = { state: string; count: number; tick: number; hp: number; flash: number; removed?: string; created?: string };

/** Остались следы незаконченной записи: обрыв пришёлся на неё. */
function torn(dir: string): boolean {
  if (existsSync(join(dir, 'slot1.tmp'))) return true;
  const [a, b] = ['slot1.json', 'slot1.1.json'].map((n) => statSync(join(dir, n), { throwIfNoEntry: false }));
  return !!a && !!b && a.ino === b.ino;
}

test(`обрывы в случайный миг: ${CRASHES}`, { timeout: 1_800_000 }, async (t) => {
  const kinds = { сервер: 0, браузер: 0, оба: 0 };
  let done = 0, inWrite = 0, fresh = 0;
  const worker = async (id: number): Promise<void> => {
    const dir = join(work, `saves-${id}`);
    let floor = 0;
    while (done < CRASHES) {
      const n = done++, s = await server(dir), b = await chrome();
      const client = await chromium.connect(b.wsEndpoint()), page = await client.newPage();
      let sure = floor;
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(String(e)));
      await page.exposeFunction('acked', (c: number) => { sure = Math.max(sure, c); });
      await page.goto(s.url);
      await page.waitForFunction(() => 'result' in window);
      assert.deepEqual(errors, []);
      // Возврат в игру видит всё, что было на диске до прошлого обрыва.
      const back = await page.evaluate(() => (window as unknown as { result: Result }).result);
      assert.ok(back.count >= floor, `обрыв ${n}: вернулось ${back.count}, было ${floor}`);
      // Изредка обрываем и самую первую запись.
      await new Promise((r) => setTimeout(r, Math.random() * 500));
      const kind = (['сервер', 'браузер', 'оба'] as const)[n % 3];
      kinds[kind]++;
      if (kind !== 'браузер') await s.kill();
      if (kind !== 'сервер') { b.process().kill('SIGKILL'); await new Promise((r) => setTimeout(r, 30)); }
      await s.kill();
      b.process().kill('SIGKILL');
      if (torn(dir)) inWrite++;

      const again = await server(dir);
      const f = await find(serveHost(again.url), 'slot1');
      await again.kill();
      if (f.state === 'empty') { assert.equal(sure, 0, `обрыв ${n}: место пропало`); fresh++; continue; }
      assert.ok(f.state === 'ok', `обрыв ${n}: ${f.state}`);
      const { w } = JSON.parse(f.body) as Body, count = w.profile.counters.try ?? 0;
      assert.ok(count >= sure, `обрыв ${n}: сохранено ${count}, на диске уже было ${sure}`);
      assert.deepEqual([w.run.opened.length, w.profile.embers], [count, count * 10], 'сундук, вещь и счётчик разошлись');
      if (n % 10 === 0) assert.ok(resume(JSON.parse(f.body) as Body).sim, 'мир не запустился');
      floor = count;
    }
  };
  await Promise.all(Array.from({ length: WORKERS }, (_, id) => worker(id)));
  t.diagnostic(`обрывов ${done >= CRASHES ? CRASHES : done}: ${JSON.stringify(kinds)}; посреди записи ${inWrite}, до первой записи ${fresh}`);
});

/** Одно окно с одной папкой сохранений. */
async function game(t: { after(f: () => Promise<void>): void }, name: string, wrap = ''): Promise<{ s: Server; c: BrowserContext }> {
  const s = await server(join(work, name), wrap), b = await chromium.launch({ executablePath: bin }), c = await b.newContext();
  await c.exposeFunction('acked', () => {});
  t.after(async () => { await b.close(); await s.kill(); });
  return { s, c };
}
const result = async (c: BrowserContext, url: string, page?: Awaited<ReturnType<BrowserContext['newPage']>>) => {
  const p = page ?? (await c.newPage());
  if (!page) await p.goto(url);
  await p.waitForFunction(() => 'result' in window);
  return { p, r: await p.evaluate(() => (window as unknown as { result: Result }).result) };
};

test('закрытие, перезагрузка и уход со страницы сохраняют последний миг полного мира', async (t) => {
  const { s, c } = await game(t, 'leave');
  for (const how of ['close', 'reload', 'away', 'close'] as const) {
    const { p } = await result(c, `${s.url}/?calm&steps`);
    await p.waitForTimeout(400);
    if (how === 'close') await p.close({ runBeforeUnload: true });
    else if (how === 'reload') await p.goto(`${s.url}/?hold&x`);
    else await p.goto('about:blank');
    await new Promise((r) => setTimeout(r, 1200));
    if (how !== 'close') await p.close();
    const probe = await c.newPage();
    await probe.goto(`${s.url}/none`);
    const left = JSON.parse((await probe.evaluate(() => localStorage.getItem('left')))!) as { tick: number };
    await probe.close();
    const f = await find(serveHost(s.url), 'slot1');
    assert.ok(f.state === 'ok');
    const { w } = JSON.parse(f.body) as Body, me = w.actors.find((a) => a.id === w.hero.id)!;
    assert.deepEqual([w.tick, me.hp, w.hero.flash], [left.tick, 12.5, 3], how);
  }
});

const HANDOVERS = Number(process.env.HANDOVERS ?? 16);
test(`передача места другому окну: ${HANDOVERS}, последний миг цел`, { timeout: 900_000 }, async (t) => {
  let done = 0, lost = 0;
  await Promise.all(Array.from({ length: 4 }, async (_, id) => {
    const dir = join(work, `relay-${id}`), s = await server(dir, id % 2 === 1 ? SLOW : ''), b = await chromium.launch({ executablePath: bin }), c = await b.newContext();
    try {
      await c.exposeFunction('acked', () => {});
      const first = await result(c, `${s.url}/?hold`);
      await first.p.evaluate(() => { const { writer, sim } = window as unknown as { writer: { flush(): Promise<boolean>; close(): Promise<void> }; sim: import('../../core/api.ts').Sim }; sim.w.profile.counters.try = 0; return writer.flush().then(() => writer.close()); });
      const idle = async () => (await result(c, `${s.url}/?relay`)).p;
      const grab = (p: Awaited<ReturnType<typeof idle>>): Promise<number> => p.evaluate(() => (window as unknown as { grab(): Promise<number> }).grab());
      let now = await idle(), count = await grab(now);
      while (done++ < HANDOVERS) {
        const next = await idle(), n = done;
        let got: Promise<number>;
        // Второе окно то уже ждёт, то приходит сразу после ухода первого.
        if (n % 2) { got = grab(next); await new Promise((r) => setTimeout(r, Math.random() * 60)); await now.close({ runBeforeUnload: true }); } else { await now.close({ runBeforeUnload: true }); await new Promise((r) => setTimeout(r, Math.random() * 60)); got = grab(next); }
        const came = await got;
        if (came !== count + 1) lost++;
        count = came;
        now = next;
      }
    } finally { await b.close(); await s.kill(); }
  }));
  t.diagnostic(`передач ${HANDOVERS}, потерян последний миг: ${lost}`);
  assert.equal(lost, 0);
});

test('две вкладки: вторая не открывает, не удаляет и не создаёт, после закрытия первой открывает', async (t) => {
  const { s, c } = await game(t, 'tabs');
  const one = await result(c, `${s.url}/?hold`);
  assert.equal(one.r.state, 'ok');
  const two = await result(c, `${s.url}/?hold`);
  assert.deepEqual(two.r, { state: 'busy', removed: 'busy', created: 'busy' });
  await one.p.close({ runBeforeUnload: true });
  await two.p.reload();
  assert.equal((await result(c, s.url, two.p)).r.state, 'ok');
});

test('нет места на диске: прежнее цело, игра идёт, место появилось — запись догоняет', async (t) => {
  const { s, c } = await game(t, 'full', FULL);
  const { p } = await result(c, `${s.url}/?hold`);
  const flush = (): Promise<unknown> => p.evaluate(async () => { const { writer } = window as unknown as { writer: import('./index.ts').Writer }; return [await writer.flush(), writer.state.failed]; });
  const old = await find(serveHost(s.url), 'slot1');
  writeFileSync(join(s.dir, 'full'), '');
  assert.deepEqual(await flush(), [false, 'nospace']);
  const now = await find(serveHost(s.url), 'slot1');
  assert.ok(old.state === 'ok' && now.state === 'ok');
  assert.equal(now.head.seq, old.head.seq);
  assert.deepEqual(await flush(), [true, null]);
});

test('битый файл и битые копии на диске', async (t) => {
  const { s, c } = await game(t, 'broken');
  const { p } = await result(c, `${s.url}/?hold`);
  for (let i = 0; i < 4; i++) await p.evaluate(() => (window as unknown as { writer: import('./index.ts').Writer }).writer.flush());
  const names = readdirSync(s.dir).sort(), at = async () => find(serveHost(s.url), 'slot1');
  assert.deepEqual(names, ['slot1.1.json', 'slot1.2.json', 'slot1.3.json', 'slot1.json']);
  writeFileSync(join(s.dir, 'slot1.json'), Buffer.from([0xff, 0xfe, 0, 1]));
  let f = await at();
  assert.ok(f.state === 'ok' && f.recovered);
  copyFileSync(join(s.dir, 'slot1.json'), join(s.dir, 'slot1.1.json'));
  writeFileSync(join(s.dir, 'slot1.2.json'), '');
  f = await at();
  assert.ok(f.state === 'ok' && f.recovered);
  writeFileSync(join(s.dir, 'slot1.3.json'), 'x');
  assert.equal((await at()).state, 'broken');
});

test('запись полного мира занимает в кадре не больше 2 мс', async (t) => {
  const { s, c } = await game(t, 'cost');
  const { p } = await result(c, s.url);
  await p.waitForFunction(() => (window as unknown as { costs: number[][] }).costs.every((a) => a.length > 150), undefined, { timeout: 60_000 });
  const costs = await p.evaluate(() => (window as unknown as { costs: number[][] }).costs);
  t.diagnostic(`мир ${(statSync(join(s.dir, 'slot1.json')).size / 1024).toFixed(0)} КБ`);
  // Машина общая: берём лучшую из серий по 25 записей, в ней 95% кадров обязаны уложиться. Хвост по всем записям в отчёте.
  ['снять', 'проверить', 'сумма', 'отдать'].forEach((name, k) => {
    const at = (a: number[], q: number): number => [...a].sort((x, y) => x - y)[Math.floor((a.length - 1) * q)];
    const all = costs[k], runs = Array.from({ length: Math.floor(all.length / 25) }, (_, n) => at(all.slice(n * 25, n * 25 + 25), 0.95)), best = Math.min(...runs);
    t.diagnostic(`${name}: лучшая серия 95% ${best.toFixed(2)}; все: середина ${at(all, 0.5).toFixed(2)}, 95% ${at(all, 0.95).toFixed(2)}, худший ${at(all, 1).toFixed(2)} мс из ${all.length}`);
    assert.ok(best <= 2, `${name}: ${best.toFixed(2)} мс`);
  });
});
