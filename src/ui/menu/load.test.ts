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
