// Загрузка: короткая не мигает, долгая держится, нажатия закрыты. Часы стоят, загрузка машины не влияет.
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { page, press, problems, run, stand, stopped, text, top } from './stand.test.ts';

stand();
beforeEach(() => { problems.length = 0; });

/** Начать дело, которое кончится от __end. Каждое появление рисунка считается. */
const begin = (): Promise<void> => page.evaluate(async () => {
  const w = window as any, { cover } = await import('/src/ui/menu/index.ts' as string);
  w.__on = 0; w.__done = false;
  new MutationObserver(() => { if (document.querySelector('.menu-load.on')) w.__on = 1; }).observe(document.body, { subtree: true, childList: true, attributes: true });
  void cover(w.__menu.kit, { place: 'swamp', title: 'Затонувшая часовня' }, (p: (v: number) => void) => new Promise((ok, no) => { w.__p = p; w.__end = (bad?: boolean) => (bad ? no(new Error('нет')) : ok(1)); })).then(() => { w.__done = true; }, () => { w.__done = 'отказ'; });
});
const end = (bad = false): Promise<void> => page.evaluate(async (bad) => { (window as any).__end(bad); for (let i = 0; i < 9; i++) await Promise.resolve(); }, bad);
const seen = (): Promise<[boolean, boolean | string]> => page.evaluate(() => [!!(window as any).__on, (window as any).__done]);

test('короче полусекунды: рисунка нет вовсе, но нажатия закрыты', async () => {
  await stopped('state=none', async (pass) => {
    await begin();
    assert.equal(await top(), 'loading');
    await press('Escape', 'Enter');
    assert.equal(await top(), 'loading', 'Esc не выбивает из загрузки');
    await pass(480);
    await end();
    await pass(1);
    assert.deepEqual(await seen(), [false, true]);
    await pass(2000);
    assert.deepEqual(await seen(), [false, true], 'и потом не всплыла');
    assert.equal(await top(), '');
  });
  assert.deepEqual(problems, []);
});

test('показалась: держится не меньше 0,6 с, долгая закрывается сразу', async () => {
  await stopped('state=none', async (pass) => {
    await begin();
    await pass(520);
    assert.match(await text('.menu-load'), /Затонувшая часовня/);
    await end();
    await pass(540);
    assert.deepEqual(await seen(), [true, false], 'мигнула бы');
    await pass(80);
    assert.deepEqual(await seen(), [true, true]);
    await begin();
    await pass(3000);
    await end();
    await pass(1);
    assert.deepEqual(await seen(), [true, true], 'лишнего не ждёт');
  });
  assert.deepEqual(problems, []);
});

test('снимок места не загрузился: свой рисунок; строка жителя вместо совета', async () => {
  await stopped('state=none', async (pass) => {
    const cover = (host: string): Promise<void> => page.evaluate(async (host) => {
      const w = window as any, { cover } = await import('/src/ui/menu/index.ts' as string);
      void cover({ screens: w.__menu.kit.screens, host: (0, eval)(`(${host})`) }, { place: 'swamp', title: 'Топь' }, () => new Promise((ok) => { w.__end = ok; }));
    }, host);
    await cover(`{ picture: () => 'data:image/png,мусор', line: (p) => (p === 'swamp' ? { who: 'Галка', text: 'Держись кочек' } : null) }`);
    await pass(520);
    await page.waitForFunction(() => !!document.querySelector('.menu-load svg.view, .menu-load .view svg'));
    assert.equal(await page.locator('.menu-load img').count(), 0, 'битой картинки нет');
    assert.equal(await text('.menu-load .said'), 'Галка: «Держись кочек»');
    await end();
    await pass(1000);
    await cover(`{ picture: () => null, line: () => null }`);
    await pass(520);
    assert.doesNotMatch(await text('.menu-load .said'), /«|^$/, 'жителя нет: совет о мире');
    await end();
    await pass(1000);
  });
  assert.deepEqual(problems, []);
});

test('сбой записи сам не гаснет, потери Бездны удачей не названы', async () => {
  await stopped('state=none', async (pass) => {
    await page.evaluate(async () => {
      const w = window as any, { makeSaveNotice, openEnded } = await import('/src/ui/menu/index.ts' as string), run = { kind: 'abyss', level: 'floor-12', done: false };
      w.__say = makeSaveNotice(w.__menu.kit.notices);
      w.__fate = (over: string) => { w.__menu.kit.screens.closeAll(); void openEnded(w.__menu.kit.screens, { why: 'content', over, run }); };
    });
    for (const failed of ['io', 'nospace']) {
      await page.evaluate((failed) => (window as any).__say({ failed }), failed);
      await pass(600_000);
      assert.match(await text('.notice'), failed === 'io' ? /Запись не удалась/ : /нет места/, 'через десять минут всё ещё висит');
      await page.evaluate(() => (window as any).__say({ failed: null }));
      await pass(6000);
      assert.equal(await text('.notice'), '');
    }
    await page.evaluate(() => (window as any).__fate('lost'));
    assert.match(await text('.message .also'), /Попытки к тому времени уже кончились. Потери спуска остались в силе\.$/);
    await page.evaluate(() => (window as any).__fate('win'));
    assert.match(await text('.message .also'), /^Спуск засчитан: всё найденное твоё\.$/);
  });
});

test('полоса только растёт, сбой закрывает загрузку и доходит до зовущего', async () => {
  await stopped('state=none', async (pass) => {
    const share = (): Promise<number> => page.evaluate(() => Number(document.querySelector('.menu-load [aria-valuenow]')!.getAttribute('aria-valuenow')));
    await begin();
    await run(() => (window as any).__p(0.4));
    await pass(600);
    const first = await share();
    assert.ok(first > 0, 'сделанное до появления не потерялось');
    await run(() => (window as any).__p(0.2));
    assert.equal(await share(), first);
    await run(() => (window as any).__p(0.8));
    assert.ok(await share() > first);
    await end(true);
    await pass(700);
    assert.equal((await seen())[1], 'отказ');
    assert.equal(await top(), '');
  });
});
