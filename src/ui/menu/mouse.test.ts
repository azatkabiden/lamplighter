// Mouse: clicks, double clicks, hold, sliders, mouse button binding.
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { click, focused, log, page, press, problems, run, show, stand, stopped, text, top, topIs } from './stand.test.ts';

stand();
beforeEach(() => { problems.length = 0; });

const value = (id: string): Promise<unknown> => run((m, id) => m.options.values[id], id);
const at = async (sel: string): Promise<{ x: number; y: number; width: number; height: number }> => (await page.locator(sel).first().boundingBox())!;
const pin = (id: string) => page.locator('.pin', { hasText: id });

test('menu: hover does not move focus, click opens, double does not fall through', async () => {
  await show('title-full');
  await page.locator('[data-go=settings]').hover();
  assert.match(await focused(), /^Continue/);
  await page.locator('[data-go=saves]').dblclick();
  assert.equal(await top(), 'saves', 'second click did not press a button on the new screen');
  assert.deepEqual(await log('enter'), []);
  await click('Back');
  assert.equal(await top(), 'title');
  await page.mouse.click(1200, 80);
  assert.equal(await focused(), 'Saves', 'click elsewhere did not drop focus');
  await page.locator('[data-go=continue]').dblclick();
  await topIs('');
  assert.equal((await log('enter')).length, 1, 'double click opens one game');
});

test('delete is held by mouse: released or moved off early, nothing erased', async () => {
  // Clock stands: the test decides how long it was held, not machine load.
  await stopped('state=saves-full', async (pass) => {
    await pass(1000);
    await click('Delete');
    await pass(1000);
    const b = await at('.panel.small .button.main'), x = b.x + b.width / 2, y = b.y + b.height / 2, places = (): Promise<number> => page.locator('.place.empty').count();
    await page.mouse.click(x, y);
    await pass(3000);
    assert.match(await top(), /confirm/, 'a click does not delete');
    await page.mouse.move(x, y);
    await page.mouse.down();
    await pass(1400);
    await page.mouse.move(x, y - 200);
    await pass(3000);
    assert.match(await top(), /confirm/, 'cursor moved off: does not delete');
    await page.mouse.up();
    await page.mouse.move(x, y);
    await page.mouse.down();
    await pass(1400);
    await page.mouse.up();
    await pass(3000);
    assert.match(await top(), /confirm/, 'released early: does not delete');
    assert.equal(await places(), 0);
    await page.mouse.down();
    await pass(1600);
    await page.mouse.up();
    await pass(1000);
    assert.deepEqual([await top(), await places()], ['saves', 1]);
    assert.match(await text('.saves .say'), /Slot 1 is free/);
  });
});

test('world map: click selects, double sets off, button too', async () => {
  await show('world-boss');
  await pin('1-1').click();
  assert.equal(await text('.world h3'), 'Old Trail');
  assert.deepEqual(await log('send'), [], 'one click is not enough');
  await page.waitForTimeout(600);
  await pin('1-2').dblclick();
  assert.deepEqual((await log('send')).map(([c]) => c.level), ['1-2']);
  await page.waitForSelector('.notice');
  await page.locator('.world .deeds .main').dblclick();
  assert.equal((await log('send')).length, 1);
  await pin('5-3').dblclick();
  assert.deepEqual(await log('send'), [], 'closed ones are not travelled to');
  await page.locator('.world .tab', { hasText: 'Night' }).click();
  assert.match(await text('.world .state'), /The Snuffer/);
  await click('Close');
  assert.equal(await top(), '');
});

test('difficulty changed without touching focus: it moves to the shown beacon', async () => {
  await show('world-night');
  // WebKit doesn't give selection to a button under the mouse: it stays on the beacon.
  await page.evaluate(() => { document.querySelector<HTMLElement>('.world .tab')!.click(); });
  assert.equal(await page.evaluate(() => document.activeElement!.className), 'pin big picked');
  assert.equal(await page.evaluate(() => document.activeElement!.textContent), '5-3');
});

test('left: screen closed by the build, no refusal happens', async () => {
  await show('world-early');
  await run((m) => { const send = m.kit.host.send; m.kit.host.send = (c: unknown) => { send(c); m.kit.screens.closeAll(); }; });
  await click('Set out');
  await page.waitForTimeout(600);
  assert.equal(await top(), '');
  assert.equal(await text('.notice'), '');
});

test('settings: toggle, choice by arrows, slider, scale after release', async () => {
  await show('settings-picture');
  const arrow = await at('[data-option=quality] .arrow.next');
  await page.mouse.click(arrow.x + 3, arrow.y + 5);
  assert.equal(await value('quality'), 'low');
  const back = await at('[data-option=quality] .arrow:not(.next)');
  await page.mouse.click(back.x + 3, back.y + 5);
  assert.equal(await value('quality'), 'auto');
  await page.locator('[data-option=blur]').click();
  assert.equal(await value('blur'), false);
  const s = await at('[data-option=scale] input'), y = s.y + s.height / 2;
  await page.mouse.move(s.x + s.width * 0.34, y);
  await page.mouse.down();
  await page.mouse.move(s.x + s.width * 0.6, y, { steps: 4 });
  assert.match(await text('[data-option=scale] output'), /11\d%/, 'number updates at once');
  assert.equal(await value('scale'), 100, 'while held, the screen under the cursor does not move');
  await page.mouse.up();
  assert.ok((await value('scale') as number) >= 110);
  await press('Escape');
  await show('settings-sound');
  const m = await at('[data-option=music] input');
  await page.mouse.click(m.x + 2, m.y + m.height / 2);
  assert.equal(await value('music'), 0);
  // WebKit doesn't select a button on click: the frame still goes to the clicked tab.
  await page.evaluate(() => addEventListener('mousedown', (e) => e.preventDefault(), { capture: true }));
  await page.locator('.settings .tab').first().click();
  assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('.settings .tab')].map((n, i) => (n === document.activeElement || n.getAttribute('aria-selected') === 'true' ? i : -1)).filter((i) => i >= 0)), [0]);
});

test('a mouse button gets assigned and presses nothing underneath', async () => {
  await show('settings-keys');
  await page.locator('[data-action=dodge]').click();
  const done = await at('.settings .foot .main');
  await page.mouse.click(done.x + 20, done.y + 20, { button: 'middle' });
  await page.waitForFunction(() => (window as any).__menu.options.controls.keys.dodge === 'Mouse1');
  assert.match(await text('[data-action=dodge]'), /MMB/);
  await page.locator('[data-action=flash]').click();
  await page.mouse.click(done.x + 20, done.y + 20);
  await page.waitForFunction(() => (window as any).__menu.options.controls.keys.flash === 'Mouse0');
  assert.equal(await top(), 'settings', 'assignment click did not press “Done”');
  await click('Done');
  assert.equal(await top(), '');
  assert.deepEqual(problems, []);
});
