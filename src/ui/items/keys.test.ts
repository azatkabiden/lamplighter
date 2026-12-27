// Each screen from the keyboard alone, and the salvage deadline.
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { aim, focused, go, kinds, page, press, problems, prof, sent, sounds, spot, stand, stopped, text, top } from './stand.test.ts';

stand();
beforeEach(() => { problems.length = 0; });

test('inventory by keyboard: Tab opens and closes, equip, lock, filter, tabs', async () => {
  await go('bag', page, '');
  await press('Tab');
  assert.equal(await top(), '', 'second Tab closed');
  await press('Tab');
  assert.equal(await top(), 'bag');
  await sounds();
  await aim(40);
  const uid = (await prof()).bag.find((it) => it.power === 40)!.uid;
  await press('Enter');
  assert.equal((await prof()).worn.melee, uid, 'Enter equipped');
  assert.ok((await sounds()).includes('ui.accept'));
  assert.match(await focused(), /Power 40, equipped/, 'shown at once, focus in place');
  await press('KeyF');
  assert.equal((await prof()).bag.find((it) => it.uid === uid)!.locked, true);
  await press('KeyX');
  assert.match(await text('.notice'), /in use|locked/i, 'refusal in words');
  assert.ok((await sounds()).includes('ui.error'));
  assert.deepEqual(await kinds(), ['equip', 'lock'], 'refusal sent no commands');
  await press('KeyC');
  assert.match(await text('[aria-selected=true]'), /Charms/);
  await press('KeyC', 'Escape');
  assert.equal(await top(), '');
});

test('charms by keyboard: pick, invest, refund', async () => {
  await go('charms');
  const charm = async (i: number): Promise<{ pick: number; level: number }> => { const p = await prof(); return p.bag.find((it) => it.uid === p.worn.melee)!.charms[i]; }, spot = (id: string): Promise<void> => page.evaluate((v) => document.querySelector<HTMLElement>(`[data-spot="${v}"]`)!.focus(), id);
  await spot('2-o1');
  await press('Enter');
  assert.equal((await charm(2)).pick, 1);
  await spot('2-s2');
  await press('Enter');
  assert.equal((await charm(2)).level, 2, 'two ranks in one press');
  assert.match(await text('.have .size'), /Available: 3 points/);
  await press('Enter');
  assert.equal((await charm(2)).level, 1, 'repeat returns the top one');
  await spot('0-o1');
  await press('Enter');
  assert.match(await text('.notice'), /Refund the points first/);
  await press('KeyR');
  assert.deepEqual([(await charm(0)).level, (await charm(1)).level], [0, 0]);
  assert.deepEqual(await kinds(), ['charmPick', 'charmLevel', 'charmLevel', 'charmsReset']);
});

test('artifacts and lens by keyboard', async () => {
  await go('relics');
  await page.evaluate(() => document.querySelector<HTMLElement>('[data-spot=artifact-hook]')!.focus());
  await press('Digit2');
  assert.deepEqual((await prof()).artifactSlots, ['top', 'hook', 'bell']);
  await press('KeyX');
  assert.equal((await prof()).artifactSlots[1], '');
  await press('Enter');
  assert.equal((await prof()).artifactSlots[1], 'hook', 'Enter puts into a free one');
  await page.evaluate(() => document.querySelector<HTMLElement>('[data-spot=lens-heat]')!.focus());
  await press('KeyE');
  assert.equal((await prof()).lens, 'heat');
});

test('chest by keyboard: there, back, from wagon; a full one refuses in words', async () => {
  await go('chest');
  await aim(18);
  const uid = (await prof()).bag.find((it) => it.power === 18)!.uid;
  await press('Enter');
  assert.ok((await prof()).chest.some((it) => it.uid === uid));
  assert.notEqual(await focused(), '');
  await page.evaluate(() => (document.querySelectorAll('.store')[1].querySelector('.tile') as HTMLElement).focus());
  await press('KeyE');
  assert.equal((await prof()).chest.length, 31);
  await go('chest-full');
  await press('KeyE');
  assert.match(await text('.notice'), /full/);
  assert.deepEqual(await kinds(), []);
});

test('forge by keyboard: Enter spends no embers on an item; upgrade, transfer via a question', async () => {
  await go('forge');
  await press('Enter');
  assert.deepEqual(await kinds(), []);
  assert.match(await focused(), /Upgrade/);
  await press('Enter');
  let p = await prof();
  assert.equal(p.bag.find((it) => it.uid === p.worn.melee)!.power, 35);
  assert.equal(p.embers, 12_400 - 845);
  // A second press right after the first spends no embers, after 0.4 s it upgrades again.
  await press('KeyE');
  assert.equal((await prof()).embers, 12_400 - 845);
  await page.waitForTimeout(450);
  await press('KeyE');
  p = await prof();
  assert.equal(p.bag.find((it) => it.uid === p.worn.melee)!.power, 36);
  await go('melt');
  await press('KeyE');
  assert.equal(await top(), 'items-ask');
  await press('Enter');
  assert.deepEqual(await kinds(), [], 'focus stood on refusal');
  await press('KeyE', 'ArrowRight', 'Enter');
  p = await prof();
  assert.equal(p.bag.find((it) => it.uid === p.worn.melee)!.power, 40);
  assert.equal(p.bag.length, 16);
  assert.equal(await top(), 'forge');
  assert.notEqual(await focused(), '');
});

test('shop, herbalist, gem cutter by keyboard; Tab walks the buttons there', async () => {
  await go('shop');
  await press('ArrowDown', 'ArrowDown', 'KeyE');
  let p = await prof();
  assert.equal(p.embers, 12_400 - 2061);
  assert.equal(p.bag.length, 18);
  await press('KeyE');
  assert.equal((await prof()).embers, p.embers, 'no buying twice');
  await press('ArrowDown', 'KeyE');
  assert.ok((await prof()).artifacts.includes('glow-jar'));
  await press('KeyR');
  assert.equal((await prof()).parts.loot.shop.refreshed, true);
  const was = await focused();
  await press('Tab');
  assert.equal(await top(), 'shop');
  assert.notEqual(await focused(), was);
  await go('herbs');
  await press('ArrowDown', 'Enter');
  const [{ c }] = await sent();
  assert.deepEqual(c, { type: 'potion', id: (await prof()).potion });
  assert.notEqual((await prof()).potion, 'resin');
  await go('gems');
  await press('Enter');
  for (const name of [/^Opening Strike/, /^Sharpness/, /^Precision/]) { assert.match(await focused(), name, "Enter entered the item's charms, Tab walks them"); await press('Tab'); }
  await go('gems');
  await press('KeyE');
  p = await prof();
  assert.equal(p.embers, 12_400 - 1230);
  assert.match(await focused(), /New/);
  await page.waitForTimeout(450);
  await press('ArrowRight', 'ArrowRight', 'Enter');
  assert.ok((await prof()).parts.enchants.recut, 'Enter only moved to the button');
  await press('Enter');
  assert.equal((await prof()).parts.enchants.recut ?? null, null);
});

test('salvage: undo in time, equip a waiting one, no recut, by itself after 10 s and on quit', { timeout: 60_000 }, async () => {
  await go('bag');
  await aim(23);
  await press('KeyX');
  let p = await prof();
  assert.equal(p.parts.loot.scrap.uids.length, 1);
  assert.equal(p.embers, 12_400, 'embers only after the time');
  await press('KeyZ');
  p = await prof();
  assert.equal(p.bag.length, 17);
  assert.equal(p.parts.loot.scrap?.uids.length ?? 0, 0);
  await aim(23);
  await press('KeyX', 'KeyE');
  p = await prof();
  assert.equal(p.parts.loot.scrap?.uids.length ?? 0, 0, 'an equipped one is not salvaged');
  assert.equal(p.bag.find((it) => it.uid === p.worn.melee)!.power, 23);
  assert.equal(await text('.notice'), '');
  await aim(18);
  await press('KeyX', 'Escape');
  p = await prof();
  assert.equal(p.bag.length, 16, 'quit salvaged');
  assert.equal(p.embers, 12_425);
  await go('gems');
  await page.evaluate(() => { const { sim } = (window as any).__ui; sim.command({ type: 'scrap', uids: [sim.w.profile.bag.find((it: any) => it.power === 23).uid] }); });
  await aim(23);
  await press('KeyE');
  assert.match(await text('.notice'), /salvage/i);
  await stopped('scrap', async (pass) => {
    const before = await prof();
    await press('KeyE');
    assert.match(await text('.undo'), /Undo.*14 items, \+493/);
    await pass(9900);
    assert.equal((await prof()).embers, before.embers, 'does not salvage before time');
    await pass(200);
    p = await prof();
    assert.equal(p.embers, before.embers + 493);
    assert.equal(p.bag.length, before.bag.length - 14);
    assert.equal(await text('.undo'), '', 'nothing left to undo');
    assert.equal(await top(), 'forge');
    assert.notEqual(await focused(), '');
  });
});

