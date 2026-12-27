// Each screen with the mouse alone.
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { transferCost, upgradeCost } from '../../data/formulas.ts';
import { deed, focused, go, held, kinds, page, press, problems, prof, spot, stand, text, tile, top, waiting } from './stand.test.ts';

stand();
beforeEach(() => { problems.length = 0; });

test('mouse: hover and scroll do not select, a click selects, a double equips', async () => {
  await go('bag-full');
  const picked = (): Promise<string> => page.evaluate(() => document.querySelector('.items .side h3')!.textContent!), nth = (n: number) => page.locator('.items .list .tile').nth(n);
  const old = await picked(), power = (): Promise<string> => page.evaluate(() => document.querySelector('.items .side .force b')!.textContent!);
  await nth(9).hover();
  await page.waitForTimeout(400);
  assert.equal(await picked(), old);
  assert.match(await text('.tip'), /Power/);
  await page.mouse.wheel(0, 400);
  await page.waitForTimeout(100);
  assert.equal(await picked(), old, 'scrolling under the mouse does not select');
  // A legendary on the sheet: question first.
  await press('KeyX', 'ArrowRight', 'Enter');
  assert.equal((await waiting()).length, 1);
  assert.equal((await prof()).parts.loot.scrap.uids[0], (await prof()).bag.find((it) => it.power === 142)!.uid, 'the one on the sheet is salvaged');
  await press('KeyZ');
  await nth(9).click();
  assert.equal(await power(), '127');
  assert.deepEqual((await kinds()), ['scrap', 'scrapUndo']);
  await nth(9).dblclick();
  const p = await prof();
  assert.ok(Object.values(p.worn).some((uid) => p.bag.find((it) => it.uid === uid)?.power === 127));
  await go('scrap');
  await page.locator('.items .list .tile').nth(0).click();
  assert.match(await text('.sum'), /13 items/);
  await page.getByRole('button', { name: /^Salvage/ }).click();
  await page.locator('.undo').click();
  assert.match(await focused(), /Power|Salvage/, 'focus returned from a vanished button');
  assert.deepEqual(await kinds(), ['scrap', 'scrapUndo']);
  await go('shop');
  await page.locator('.ware').nth(1).click();
  await page.getByRole('button', { name: /^Buy/ }).click();
  assert.equal((await prof()).embers, 12_400 - 1831);
});


test('charms by mouse: pick, invest, refund, collect', async () => {
  await go('charms');
  await spot('2-o1').click();
  await spot('2-s2').click();
  assert.deepEqual([(await held()).charms[2].pick, (await held()).charms[2].level], [1, 2]);
  await deed('Refund points').click();
  assert.deepEqual((await held()).charms.map((c) => c.level), [0, 0, 0]);
  assert.deepEqual(await kinds(), ['charmPick', 'charmLevel', 'charmsReset']);
  await go('charms-none');
  await deed('Collect').click();
  const p = await prof();
  assert.ok(p.bag.every((it) => Object.values(p.worn).includes(it.uid) || it.charms.every((c) => !c.level)), 'everything collected from unequipped');
  assert.equal((await held()).charms[0].level, 3, 'equipped left alone');
});

test('artifacts by mouse: a click only shows, slot and lens set by button and double', async () => {
  await go('relics');
  await spot('artifact-hook').click();
  assert.match(await text('.side h3'), /Hook/);
  assert.deepEqual(await kinds(), []);
  await deed('Slot 2').click();
  assert.deepEqual((await prof()).artifactSlots, ['top', 'hook', 'bell']);
  await deed('Remove').click();
  assert.deepEqual((await prof()).artifactSlots, ['top', '', 'bell']);
  await spot('artifact-owl-feather').dblclick();
  assert.deepEqual((await prof()).artifactSlots, ['top', 'owl-feather', 'bell']);
  await spot('lens-heat').click();
  assert.equal((await prof()).lens, 'plain');
  await deed('Fit').click();
  assert.equal((await prof()).lens, 'heat');
  await spot('lens-tide').dblclick();
  assert.equal((await prof()).lens, 'tide');
});

test('chest by mouse: button and double move the selected one, wagon tab', async () => {
  await go('chest');
  const uid = (await prof()).bag.find((it) => it.power === 23)!.uid;
  await tile(23).click();
  assert.equal((await prof()).chest.length, 31, 'a click only selected');
  await deed('To chest').click();
  assert.ok((await prof()).chest.some((it) => it.uid === uid));
  const back = (await prof()).chest.find((it) => it.power === 16)!.uid;
  await tile(16, 1).dblclick();
  assert.ok((await prof()).bag.some((it) => it.uid === back));
  await go('chest-full');
  await page.locator('[role=tab]', { hasText: 'Chest' }).click();
  assert.equal(await page.locator('.store').nth(1).locator('.tile').count(), 120);
  await page.locator('[role=tab]', { hasText: 'Wagon' }).click();
  assert.equal(await page.locator('.store').nth(1).locator('.tile').count(), 27);
});

test('forge by mouse: exactly the selected one upgraded and given up, the question can be declined', async () => {
  await go('forge');
  await tile(40).click();
  await deed('Upgrade').click();
  let p = await prof();
  assert.equal(p.bag.find((it) => it.power === 41)?.upgrades, 1);
  assert.equal((await held()).power, 34, 'equipped left alone');
  assert.equal(p.embers, 12_400 - upgradeCost(40, 0));
  await go('melt');
  await tile(35, 1).click();
  const from = (await prof()).bag.find((it) => it.power === 35)!.uid;
  await deed('Transfer').click();
  assert.match(await text('.confirm, [role=alertdialog], .screen:last-child'), /Power 35/);
  await page.getByRole('button', { name: 'Never mind' }).click();
  assert.deepEqual(await kinds(), []);
  assert.equal(await top(), 'forge');
  await deed('Transfer').click();
  await page.locator('.screen').last().getByRole('button', { name: 'Transfer' }).click();
  p = await prof();
  assert.equal((await held()).power, 35);
  assert.ok(!p.bag.some((it) => it.uid === from) && p.bag.some((it) => it.power === 40));
  assert.equal(p.embers, 12_400 - transferCost(34, 35));
});

test('herbalist and gem cutter by mouse: what was clicked is taken', async () => {
  await go('herbs');
  await page.locator('.ware').nth(2).click();
  assert.equal((await prof()).potion, 'resin');
  await deed('Take').click();
  assert.equal((await prof()).potion, (await prof()).potions[2]);
  await go('gems');
  await tile(31).click();
  await page.locator('.charm-row').nth(1).click();
  await deed('Recut').click();
  let p = await prof();
  const it = p.bag.find((o) => o.uid === p.worn.ranged)!, was = JSON.stringify(it.charms);
  assert.deepEqual([p.parts.enchants.recut.uid, p.parts.enchants.recut.place], [it.uid, 1]);
  await page.locator('.stone').nth(2).click();
  await page.waitForTimeout(450);
  await deed('Keep as it was').click();
  p = await prof();
  assert.equal(p.parts.enchants.recut ?? null, null);
  assert.equal(JSON.stringify(p.bag.find((o) => o.uid === it.uid)!.charms), was);
  await go('gems');
  await deed('Recut').click();
  const next = (await prof()).parts.enchants.recut.options[1];
  await page.locator('.stone').nth(1).click();
  await page.waitForTimeout(450);
  await deed('Take').click();
  const c = (await held()).charms[0];
  assert.equal(c.options[c.pick as 0 | 1], next);
});

test('filter and “Close” by mouse; quit salvages the waiting', async () => {
  await go('bag');
  await page.locator('.filters button').nth(0).click();
  const p = await prof();
  assert.equal(await page.locator('.items .list .tile').count(), p.bag.filter((it) => it.slot === 'melee').length);
  await tile(23).click();
  await deed('Salvage').click();
  assert.equal((await waiting()).length, 1);
  await page.locator('.away').click();
  assert.equal(await top(), '');
  assert.equal((await prof()).bag.length, p.bag.length - 1);
});
