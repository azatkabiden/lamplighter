// Labels after each action, filter and order, item selection: check in seen.test.ts.
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { right } from './seen.test.ts';
import { aim, deed, go, page, press, problems, prof, run, spot, stand, text } from './stand.test.ts';

stand();
beforeEach(() => { problems.length = 0; });

test('after each action the labels are right again: money, points, space, marks', async () => {
  await go('shop');
  await press('KeyE'); await right('item bought', 4);
  await press('KeyR'); await right('stock refreshed', 4);
  await go('forge');
  await press('KeyE'); await right('upgraded', 3);
  await go('melt');
  await press('KeyE');
  // We don't inflect the gender ending: the question is built from names.
  assert.equal(await text('.panel.small p'), '“Furnace” gets Power 40. “Spear” will be gone for good. The old upgrades on “Furnace” will be lost. Cost: 1,958 embers.');
  await press('ArrowRight', 'Enter'); await right('transferred', 3);
  await go('scrap'); await right('marked');
  await press('KeyR'); await right('cleared'); await aim(37); await press('Enter'); await right('one marked');
  await go('charms');
  await spot('2-o1').click(); await right('charm picked');
  await spot('2-s2').click(); await right('ranks invested');
  await spot('0-s2').click(); await right('two ranks removed');
  assert.equal(await text('.have .size'), 'Available: 8 points');
  await press('KeyR'); await right('points returned');
  await go('gems');
  await press('KeyE'); await right('choice waits', 3);
  await go('chest');
  await press('KeyE'); await right('recut', 6); await press('KeyF'); await right('locked');
  await go('relics');
  await spot('artifact-hook').focus(); await press('Digit2'); await right('artifact slotted', 6); await press('KeyX'); await right('artifact removed');
  await go('herbs');
  await page.locator('.ware').nth(1).focus(); await press('KeyE'); await right('potion taken', 4);
  await go('bag');
  await aim(18); await press('KeyX'); await right('awaiting salvage', 4); await aim(40); await press('KeyE'); await right('another equipped', 6);
  await run((ui) => { ui.sim.w.profile.embers += 777; ui.items.event({ type: 'embers' }); }); await right('embers arrived under the screen');
  await go('bag-full');
  await deed('Lock').click(); await right('million', 2);
  await run((ui) => { ui.sim.w.profile.embers -= 1; ui.items.event({ type: 'embers' }); });
  assert.equal(await text('.counter b'), '1,284,559', 'spending one ember shows even at a million');
  assert.deepEqual(problems, []);
});

test('filter and order: all options in bag, chest and forge, memory between screens', async () => {
  for (const id of ['bag', 'chest', 'forge', 'scrap', 'gems']) {
    await go(id);
    // Next to the old place: the filter hid the item, selection on a neighbor.
    for (const [n, turns] of [[2, 3], [1, 4], [0, 4]]) for (let i = 0; i < turns; i++) { await page.locator('.filters .button').nth(n).click(); await right(`${id}: button ${n}, press ${i + 1}`); }
  }
  await go('bag');
  for (const n of [0, 1, 1, 2, 2]) await page.locator('.filters .button').nth(n).click();
  const was = await text('.filters .label');
  assert.equal(was, 'Melee | Rare | Newest first');
  await press('Escape');
  await run((ui) => ui.items.open('forge'));
  assert.equal(await text('.filters .label'), was, 'filter remembered');
  await right('forge with the previous filter');
});

test('neighbor item: the focused one vanished, focus on the one that took its place', async () => {
  await go('bag');
  await aim(23);
  const now = (): Promise<string> => page.locator('.items .list .tile.picked .power').innerText(), list = await text('.items .list .power');
  await press('KeyX');
  await run((ui) => { ui.sim.command({ type: 'scrapCommit' }); ui.items.refresh(); });
  const [before, after] = [list.split(' | '), (await text('.items .list .power')).split(' | ')];
  assert.equal(after.length, before.length - 1);
  assert.equal(await now(), before[before.indexOf('23') + 1]);
  await right('after salvage');
});

test('charms open even an item the filter hid', async () => {
  await go('bag');
  for (let i = 0; i < 3; i++) await page.locator('.filters .button').nth(0).click();
  assert.match(await text('.filters .label'), /^Armor/);
  await press('Escape');
  await run((ui) => ui.items.open('bag', { tab: 'charms' }));
  assert.equal(await text('.charm-head h3'), 'Furnace');
  await spot('ranged').click();
  assert.equal(await text('.charm-head h3'), 'Crossbow');
  await right('hidden by the filter');
});

test('gem cutter: on another item the focus is on the first charm again, it gets recut', async () => {
  await go('gems');
  await page.locator('.charm-row').nth(2).click();
  assert.match(await text('.deed .label'), /Precision/);
  await aim(37);
  assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('.charm-row')].map((n) => n.classList.contains('picked'))), [true, false]);
  await press('KeyE');
  assert.deepEqual((await prof()).parts.enchants.recut.place, 0);
});

test('transfer: does not offer a locked one while another exists', async () => {
  await go('melt');
  await run((ui) => { ui.sim.w.profile.bag.find((it: any) => it.power === 40).locked = true; ui.items.close(); ui.items.open('forge', { tab: 'transfer' }); });
  assert.equal(await page.locator('.screen:not(.leaving) .items .list').nth(1).locator('.picked .power').innerText(), '35');
  await right('locked not selected');
});

test('empty slot wordless, and filter buttons do not overlap at large scale', async () => {
  for (const id of ['bag', 'chest', 'gems', 'forge']) {
    await go(id);
    assert.deepEqual(await page.locator('.nest.empty').evaluateAll((all) => all.map((n) => n.textContent!.trim()).filter(Boolean)), [], id);
  }
  await go('bag');
  await page.evaluate(() => (window as any).__ui.look({ scale: 1.4, bigText: true }));
  assert.deepEqual(await page.locator('.filters .button').evaluateAll((all) => all.filter((n) => { const a = n.getBoundingClientRect(), b = n.querySelector('.label')!.getBoundingClientRect(); return b.left < a.left || b.right > a.right; }).map((n) => n.textContent)), []);
  await page.evaluate(() => (window as any).__ui.look({ scale: 1, bigText: false }));
});
