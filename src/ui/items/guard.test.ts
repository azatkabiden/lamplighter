// What must not happen: double press, hold, world change, game silence, temporary item, full bags.
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { transferCost, upgradeCost } from '../../data/formulas.ts';
import { aim, deed, focused, go, held, kinds, page, press, problems, prof, run, sent, sounds, spot, stand, stopped, text, tile, top, waiting } from './stand.test.ts';

stand();
beforeEach(() => { problems.length = 0; });

/** Hold a key: first press and twenty repeats. */
const hold = async (key: string): Promise<void> => { for (let i = 0; i < 21; i++) await page.keyboard.down(key); await page.keyboard.up(key); };

test('double press does not buy, pay or choose twice', async () => {
  await go('shop');
  await deed('Buy').dblclick();
  let p = await prof();
  assert.equal(p.embers, 12_400 - 2122);
  assert.deepEqual(await kinds(), ['buy']);
  await go('bag');
  await aim(40);
  await deed('Equip').dblclick();
  assert.deepEqual(await kinds(), ['equip']);
  await go('scrap');
  await deed('Salvage').dblclick();
  assert.equal((await waiting()).length, 14, 'a second click did not undo or salvage at once');
  await go('melt');
  await deed('Transfer').dblclick();
  assert.equal(await top(), 'items-ask');
  assert.deepEqual(await kinds(), []);
  await stopped('gems', async (pass) => {
    await deed('Recut').dblclick();
    await press('KeyE');
    assert.deepEqual(await kinds(), ['recut'], 'one-of-three choice is forever: a second click does not take it');
    assert.ok((await prof()).parts.enchants.recut);
    await pass(400);
    await press('KeyE');
    assert.deepEqual(await kinds(), ['recutPick']);
  });
});

test('holding Enter and the action key fires once', async () => {
  // Clock stands: exactly as much passes between presses as said.
  await stopped('forge', async (pass) => {
    await deed('Upgrade').focus();
    await hold('Enter');
    assert.equal((await held()).power, 35);
    await pass(399);
    await hold('KeyE');
    assert.equal((await held()).power, 35, 'a second paid upgrade right after the first does not go through');
    await pass(1);
    await hold('KeyE');
    assert.equal((await held()).power, 36);
    assert.equal((await prof()).embers, 12_400 - upgradeCost(34, 3) - upgradeCost(35, 4));
  });
  await stopped('bag', async () => {
    await aim(18);
    await hold('KeyX');
    assert.equal((await waiting()).length, 1);
    await hold('KeyZ');
    assert.equal((await waiting()).length, 0);
    assert.deepEqual(await kinds(), ['scrap', 'scrapUndo']);
  });
  await stopped('melt', async () => {
    await hold('KeyE');
    await hold('Enter');
    assert.deepEqual(await kinds(), [], 'the hold passed by the question');
  });
});

test('a new spot closes screen and question; old buttons and timers do not write to the new world', async () => {
  await stopped('bag', async (pass) => {
    await aim(18);
    await press('KeyX');
    await run((ui) => { ui.old = [...document.querySelectorAll('.items button')]; ui.sent.length = 0; ui.move(true); });
    assert.equal(await top(), '');
    assert.deepEqual(await kinds(), [], 'closing an old screen sends the new world nothing');
    const was = await prof();
    await run((ui) => { for (const b of ui.old) b.click(); });
    await pass(11_000);
    await press('KeyE', 'KeyX', 'KeyZ');
    assert.deepEqual((await sent()).map((x) => x.c.type), []);
    assert.deepEqual(await prof(), was);
  });
  // Actions allowed here: only a world change silences them.
  await go('bag');
  await aim(40);
  await run((ui) => { ui.old = [...document.querySelectorAll('.items button')]; ui.move(); for (const b of ui.old) b.click(); });
  assert.deepEqual(await kinds(), []);
  await go('melt');
  await press('KeyE');
  assert.equal(await top(), 'items-ask');
  const was = (await prof()).embers;
  await run((ui) => { ui.old = [...document.querySelectorAll('.screen button')]; ui.move(); for (const b of ui.old) b.click(); });
  await press('Enter');
  assert.equal(await top(), '');
  assert.deepEqual(await kinds(), []);
  assert.equal((await prof()).embers, was);
  assert.equal((await held()).power, 34);
});

test('world changed under a question: does not silently give up another price or item', async () => {
  for (const change of [(p: any) => { p.bag.find((it: any) => it.power === 40).power = 44; }, (p: any) => { p.bag.splice(p.bag.findIndex((it: any) => it.power === 40), 1); }]) {
    await go('melt');
    await press('KeyE');
    await run((ui, f) => { (0, eval)(`(${f})`)(ui.sim.w.profile); ui.items.refresh(); }, change.toString());
    assert.equal(await top(), 'items-ask', 'question in place');
    await press('ArrowRight', 'Enter');
    assert.match(await text('.notice'), /Things changed/);
    assert.deepEqual(await kinds(), []);
    assert.equal((await prof()).embers, 12_400);
    assert.equal(await top(), 'forge');
    assert.notEqual(await focused(), '');
  }
  await go('melt');
  await press('KeyE');
  await run((ui) => ui.items.refresh());
  await press('ArrowRight', 'Enter');
  assert.equal((await prof()).embers, 12_400 - transferCost(34, 40), 'without changes the deal goes through');
  await go('shop');
  await run((ui) => { ui.sim.w.profile.parts.loot.shop.items[0].price = 5; ui.items.refresh(); });
  assert.match(await text('.deed.main'), /5 embers/);
});

test('game did not answer: honest words, refusal sound, focus on the same button', async () => {
  const FAIL = /That didn't work, nothing was spent/;
  const cases: [state: string, on: () => Promise<unknown>, keys: string[], kind: string][] = [
    ['bag', () => aim(40), ['KeyE'], 'equip'], ['bag', () => aim(18), ['KeyX'], 'scrap'], ['bag', () => deed('Lock').focus(), ['Enter'], 'lock'],
    ['charms', () => spot('2-o1').focus(), ['Enter'], 'charmPick'], ['charms', () => spot('2-s1').focus(), ['Enter'], 'charmLevel'], ['charms', () => deed('Refund points').focus(), ['Enter'], 'charmsReset'],
    ['relics', () => spot('artifact-hook').focus(), ['Digit2'], 'artifactSlot'], ['relics', () => spot('lens-heat').focus(), ['Enter'], 'lens'],
    ['chest', () => deed('To chest').focus(), ['Enter'], 'take'], ['forge', () => deed('Upgrade').focus(), ['Enter'], 'upgrade'], ['scrap', () => deed('Salvage').focus(), ['Enter'], 'scrap'],
    ['shop', () => deed('Buy').focus(), ['Enter'], 'buy'], ['shop', () => deed('Refresh').focus(), ['Enter'], 'refreshShop'], ['herbs', () => page.locator('.ware').nth(1).focus(), ['Enter'], 'potion'],
    ['gems', () => deed('Recut').focus(), ['Enter'], 'recut'], ['gems-pick', () => deed('Take').focus(), ['Enter'], 'recutPick'],
  ];
  for (const [state, on, keys, kind] of cases) {
    await go(state);
    await run((ui) => { ui.out.deaf = true; });
    await on();
    await sent();
    await sounds();
    const was = await focused(), before = await prof();
    await press(...keys);
    assert.deepEqual(await kinds(), [kind], `${state} ${kind}`);
    assert.match(await text('.notice'), FAIL, `${state} ${kind}`);
    const heard = await sounds();
    assert.ok(heard.includes('ui.error') && !heard.includes('ui.accept'), `${state} ${kind}: ${heard}`);
    assert.equal(await focused(), was, `${state} ${kind}`);
    assert.equal(await text('.undo'), '');
    assert.deepEqual(await prof(), before);
  }
  await go('melt');
  await run((ui) => { ui.out.deaf = true; });
  await press('KeyE', 'ArrowRight', 'Enter');
  assert.match(await text('.notice'), FAIL);
  assert.equal(await top(), 'forge');
  assert.notEqual(await focused(), '');
});

test('a forbidden action says the reason and keeps focus', async () => {
  await go('forge-poor');
  await deed('Upgrade').focus();
  await press('Enter', 'Enter');
  assert.match(await focused(), /Upgrade/);
  assert.match(await text('.notice'), /You're 725 embers short/);
  // force: the observer counts disabled as inactive, while a person's click reaches the button.
  await deed('Upgrade').click({ force: true });
  assert.match(await focused(), /Upgrade/);
  assert.deepEqual(await kinds(), []);
  await go('relics-full');
  await deed('Slot 2').click({ force: true });
  assert.match(await text('.notice'), /[Ff]inish the fight/);
  await go('melt-closed');
  await press('KeyE');
  assert.match(await text('.notice'), /Zahar can't do that yet/);
  assert.equal(await top(), 'forge');
});

test('weapon issued for a trial: slot locked, no equipping your own by button, key or mouse', async () => {
  await go('bag-trial');
  const lent = (await prof()).worn.melee;
  assert.match((await page.locator('.items .gear>*').first().getAttribute('aria-label'))!, /on loan for the trial/);
  assert.equal(await page.locator('.items .gear>*').first().locator('.locked').count(), 1);
  await aim(41);
  assert.match(await text('.items .side'), /The trial lends you a weapon. You can equip this item afterward/);
  await press('KeyE');
  await tile(41).dblclick();
  await deed('Equip').click({ force: true });
  assert.match(await text('.notice'), /The trial lends you a weapon/);
  assert.deepEqual([await kinds(), (await prof()).worn.melee], [[], lent]);
  const { bag, worn } = await prof(), other = bag.find((it) => it.slot === 'ranged' && it.uid !== worn.ranged && bag.filter((o) => o.power === it.power).length === 1)!;
  await aim(other.power);
  await press('KeyE');
  assert.equal((await prof()).worn.ranged, other.uid, 'the rest can be swapped');
});

test('trial loaner item: can be equipped, not salvaged, upgraded, stashed or recut', async () => {
  const lend = (): Promise<void> => run((ui) => { ui.sim.w.profile.bag.find((it: any) => it.power === 40).temporary = true; ui.items.refresh(); });
  const no = async (state: string, key: string): Promise<void> => {
    await go(state);
    await lend();
    await aim(40);
    await press(key);
    assert.match(await text('.notice'), /On loan for the trial/, `${state} ${key}`);
    assert.deepEqual(await kinds(), [], `${state} ${key}`);
  };
  await no('bag', 'KeyX');
  assert.match(await text('.have .size'), /^Bag 16 of 60/, 'takes no space');
  await press('KeyE');
  assert.equal((await held()).power, 40);
  await no('chest', 'KeyE');
  await no('chest', 'KeyX');
  await no('forge', 'KeyE');
  await no('gems', 'KeyE');
  await go('scrap');
  await press('KeyR');
  await lend();
  await tile(40).click();
  assert.match(await text('.notice'), /On loan for the trial/);
  await press('KeyG', 'KeyE');
  const uid = (await prof()).bag.find((it) => it.power === 40)!.uid;
  assert.ok(!(await waiting()).includes(uid));
  assert.equal((await waiting()).length, 13);
  // Own item taken off for the trial also waits for its owner.
  await go('bag');
  await run((ui) => { const p = ui.sim.w.profile; p.parts.loot.lent.melee = p.bag.find((it: any) => it.power === 40).uid; ui.items.refresh(); });
  await aim(40);
  await press('KeyX');
  assert.match(await text('.notice'), /Returns after the trial/);
  assert.deepEqual(await kinds(), []);
});

test('locked and equipped cannot be salvaged from any screen', async () => {
  for (const [state, power, why] of [['bag', 30, /Locked/], ['bag', 31, /In use/], ['chest', 30, /Locked/], ['chest', 34, /In use/]] as const) {
    await go(state);
    await aim(power);
    await press('KeyX');
    assert.match(await text('.notice'), why, `${state} ${power}`);
    assert.deepEqual(await kinds(), []);
  }
  await go('scrap');
  await press('KeyR');
  for (const power of [38, 31]) { await tile(power).click(); assert.equal(await text('.sum'), 'Nothing marked', 'mark did not set'); }
  assert.deepEqual(await kinds(), []);
});

test('limits: bag 60, chest 120, wagon; extras and purchases are not lost', async () => {
  await go('chest-full');
  assert.match(await text('.foot .size'), /salvage 7 items from the wagon/);
  await page.locator('.store').nth(1).locator('.tile').first().focus();
  await press('KeyE');
  assert.match(await text('.notice'), /[Bb]ag is full/);
  await aim(127);
  await press('KeyE');
  assert.match(await text('.notice'), /Chest is full/);
  assert.deepEqual(await kinds(), []);
  await run((ui) => { ui.sim.w.profile.bag.pop(); ui.items.refresh(); });
  await page.locator('.store').nth(1).locator('.tile').first().focus();
  await press('KeyE');
  let p = await prof();
  assert.deepEqual([p.bag.length, p.wagon.length], [60, 26]);
  assert.match(await text('.foot .size'), /salvage 6 items/);
  await press('KeyX');
  assert.match(await text('.foot .size'), /salvage 5 items/, 'one awaiting salvage holds no space');
  await go('shop-full');
  await run((ui) => { ui.sim.w.profile.chest.pop(); ui.items.refresh(); });
  await press('ArrowDown', 'KeyE');
  p = await prof();
  assert.deepEqual([p.bag.length, p.chest.length], [60, 120]);
  assert.match(await text('.notice'), /The bag is full, so it's in the chest/);
  await press('ArrowDown', 'KeyE');
  assert.match(await text('.notice'), /Bag and chest are full/);
  assert.deepEqual(await kinds(), ['buy']);
});

test('pickup into the wagon shows as a message even on an open screen', async () => {
  await go('chest');
  await run((ui) => { const p = ui.sim.w.profile; p.wagon.push(p.chest.pop()); ui.items.event({ type: 'pickup', wagon: true }); });
  assert.match(await text('.notice'), /[Bb]ag is full.*1 item is waiting in Galka's wagon/);
  await page.waitForTimeout(50);
  assert.match(await text('[role=tab]'), /Wagon1/);
  await run((ui) => { ui.items.event({ type: 'pickup', wagon: true }); });
  assert.match(await text('.notice'), /2 items are waiting/);
});
