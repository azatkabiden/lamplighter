// Loading: a short one doesn't flash, a long one holds, presses blocked. Clock stands, machine load doesn't affect.
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { page, press, problems, run, stand, stopped, text, top } from './stand.test.ts';

stand();
beforeEach(() => { problems.length = 0; });

/** Start a task that ends on __end. Each appearance of the drawing is counted. */
const begin = (): Promise<void> => page.evaluate(async () => {
  const w = window as any, { cover } = await import('/src/ui/menu/index.ts' as string);
  w.__on = 0; w.__done = false;
  new MutationObserver(() => { if (document.querySelector('.menu-load.on')) w.__on = 1; }).observe(document.body, { subtree: true, childList: true, attributes: true });
  void cover(w.__menu.kit, { place: 'swamp', title: 'Sunken Chapel' }, (p: (v: number) => void) => new Promise((ok, no) => { w.__p = p; w.__end = (bad?: boolean) => (bad ? no(new Error('none')) : ok(1)); })).then(() => { w.__done = true; }, () => { w.__done = 'refusal'; });
});
const end = (bad = false): Promise<void> => page.evaluate(async (bad) => { (window as any).__end(bad); for (let i = 0; i < 9; i++) await Promise.resolve(); }, bad);
const seen = (): Promise<[boolean, boolean | string]> => page.evaluate(() => [!!(window as any).__on, (window as any).__done]);

test('under half a second: no drawing at all, but presses are blocked', async () => {
  await stopped('state=none', async (pass) => {
    await begin();
    assert.equal(await top(), 'loading');
    await press('Escape', 'Enter');
    assert.equal(await top(), 'loading', 'Esc does not knock out of loading');
    await pass(480);
    await end();
    await pass(1);
    assert.deepEqual(await seen(), [false, true]);
    await pass(2000);
    assert.deepEqual(await seen(), [false, true], 'and did not surface later');
    assert.equal(await top(), '');
  });
  assert.deepEqual(problems, []);
});

test('shown: stays at least 0.6 s, a long one closes at once', async () => {
  await stopped('state=none', async (pass) => {
    await begin();
    await pass(520);
    assert.match(await text('.menu-load'), /Sunken Chapel/);
    await end();
    await pass(540);
    assert.deepEqual(await seen(), [true, false], 'would blink');
    await pass(80);
    assert.deepEqual(await seen(), [true, true]);
    await begin();
    await pass(3000);
    await end();
    await pass(1);
    assert.deepEqual(await seen(), [true, true], 'does not wait extra');
  });
  assert.deepEqual(problems, []);
});

test("slot snapshot failed to load: own drawing; a resident's line instead of a tip", async () => {
  await stopped('state=none', async (pass) => {
    const cover = (host: string): Promise<void> => page.evaluate(async (host) => {
      const w = window as any, { cover } = await import('/src/ui/menu/index.ts' as string);
      void cover({ screens: w.__menu.kit.screens, host: (0, eval)(`(${host})`) }, { place: 'swamp', title: 'Marsh' }, () => new Promise((ok) => { w.__end = ok; }));
    }, host);
    await cover(`{ picture: () => 'data:image/png,junk', line: (p) => (p === 'swamp' ? { who: 'Galka', text: 'Stick to the tussocks' } : null) }`);
    await pass(520);
    await page.waitForFunction(() => !!document.querySelector('.menu-load svg.view, .menu-load .view svg'));
    assert.equal(await page.locator('.menu-load img').count(), 0, 'no broken picture');
    assert.equal(await text('.menu-load .said'), 'Galka: “Stick to the tussocks”');
    await end();
    await pass(1000);
    await cover(`{ picture: () => null, line: () => null }`);
    await pass(520);
    assert.doesNotMatch(await text('.menu-load .said'), /“|^$/, 'no resident: a tip about the world');
    await end();
    await pass(1000);
  });
  assert.deepEqual(problems, []);
});

test('a write failure does not fade by itself, Abyss losses are not called success', async () => {
  await stopped('state=none', async (pass) => {
    await page.evaluate(async () => {
      const w = window as any, { makeSaveNotice, openEnded } = await import('/src/ui/menu/index.ts' as string), run = { kind: 'abyss', level: 'floor-12', done: false };
      w.__say = makeSaveNotice(w.__menu.kit.notices);
      w.__fate = (over: string) => { w.__menu.kit.screens.closeAll(); void openEnded(w.__menu.kit.screens, { why: 'content', over, run }); };
    });
    for (const failed of ['io', 'nospace']) {
      await page.evaluate((failed) => (window as any).__say({ failed }), failed);
      await pass(600_000);
      assert.match(await text('.notice'), failed === 'io' ? /Saving failed/ : /disk is full/, 'still up after ten minutes');
      await page.evaluate(() => (window as any).__say({ failed: null }));
      await pass(6000);
      assert.equal(await text('.notice'), '');
    }
    await page.evaluate(() => (window as any).__fate('lost'));
    assert.match(await text('.message .also'), /You were already out of attempts by then\. The losses from the descent stand\.$/);
    await page.evaluate(() => (window as any).__fate('win'));
    assert.match(await text('.message .also'), /^The descent counts: all finds are yours\.$/);
  });
});

test('bar only grows, a failure closes loading and reaches the caller', async () => {
  await stopped('state=none', async (pass) => {
    const share = (): Promise<number> => page.evaluate(() => Number(document.querySelector('.menu-load [aria-valuenow]')!.getAttribute('aria-valuenow')));
    await begin();
    await run(() => (window as any).__p(0.4));
    await pass(600);
    const first = await share();
    assert.ok(first > 0, 'work done before it appeared is not lost');
    await run(() => (window as any).__p(0.2));
    assert.equal(await share(), first);
    await run(() => (window as any).__p(0.8));
    assert.ok(await share() > first);
    await end(true);
    await pass(700);
    assert.equal((await seen())[1], 'refusal');
    assert.equal(await top(), '');
  });
});
