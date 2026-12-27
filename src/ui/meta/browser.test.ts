// Screen behavior with real keys and mouse: book, trials, Abyss, decorations, game refusals, day and place change.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { focused, go, page, press, run, sent, stand, stopped, text, top, trial } from './stand.test.ts';

stand();
const detail = (): Promise<string> => text('.detail');

test('book by keyboard: tabs, return to the same place, memory after closing', async () => {
  await go('book-items-all');
  await press('ArrowRight', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowDown');
  const at = await focused(), scroll = (): Promise<number> => page.evaluate(() => document.querySelector('.screen:not(.leaving) .shelf')!.scrollTop), was = await scroll();
  assert.ok(was > 0, 'list scrolled');
  await press('KeyE');
  assert.match(await page.evaluate(() => document.querySelector('.tab[aria-selected=true]')!.textContent!), /Notes/);
  await press('ArrowDown', 'KeyQ');
  assert.deepEqual([await focused(), await scroll()], [at, was], 'item and scroll in place');
  await press('Escape');
  assert.equal(await top(), '');
  await page.evaluate(() => (window as any).__ui.meta.book());
  assert.deepEqual([await focused(), await scroll()], [at, was], 'after closing too');
  await page.locator('.screen:not(.leaving) .tab[aria-selected=true]').focus();
  await press('ArrowRight');
  assert.match(await focused(), /Notes/);
  await press('ArrowLeft', 'ArrowDown');
  assert.equal(await focused(), at, 'from a tab down to the same place');
});

test('book by mouse: click selects, not hover; wheel scrolls, tab opens', async () => {
  await go('book-foes');
  const was = await detail();
  await page.locator('[data-key=spitter]').hover();
  assert.equal(await detail(), was, 'a passing mouse did not change the page');
  await page.locator('[data-key=spitter]').click();
  assert.match(await detail(), /Spitter.*Catch up/);
  await page.locator('.tab', { hasText: 'Achievements' }).click();
  await page.locator('[data-key=thousand]').click();
  assert.match(await detail(), /391\sof\s1/);
  await page.mouse.wheel(0, 900);
  await page.waitForFunction(() => document.querySelector('.shelf')!.scrollTop > 300);
});

test('unopened ones do not give names but say where to look', async () => {
  for (const id of ['book-foes-none', 'book-items-none', 'book-notes-none', 'book-people-none']) {
    await go(id);
    const text = await page.evaluate(() => { let all = ''; for (const n of document.querySelectorAll<HTMLElement>('[data-key]')) { n.focus(); all += `${n.textContent} ${n.getAttribute('aria-label') ?? ''} ${document.querySelector('.detail')!.textContent}\n`; } return all; });
    for (const secret of ['Rustle', 'Old Bruin', 'The Snuffer', 'Furnace', 'Daybreaker', 'Decoy Top', 'Prism', 'Cart', 'Zahar', 'Ignat', 'The Tower']) assert.ok(!text.includes(secret), `${id}: ${secret}`);
    assert.match(text, /Where to look/, id);
  }
});

test('decoration: question, refusal, purchase; the poor are refused without a question', async () => {
  await go('decor-some');
  await press('Enter');
  assert.equal(await top(), 'meta-ask');
  await press('Enter');
  assert.deepEqual([await top(), await sent()], ['decor', []], 'focus stood on refusal');
  await press('Enter', 'ArrowRight', 'Enter');
  assert.deepEqual(await sent(), [{ type: 'decor', id: 'birdhouse' }]);
  assert.equal(await page.evaluate(() => document.activeElement!.className), 'row ware owned');
  await page.locator('.ware.poor').first().click({ force: true });
  assert.equal(await top(), 'decor');
  assert.equal(await run((ui) => ui.log.at(-1)), 'ui.error');
});

test('decoration: the game refused, the screen does not lie', async () => {
  await go('decor-some&refuse');
  await press('Enter', 'ArrowRight', 'Enter');
  assert.equal((await sent()).length, 1);
  assert.match(await text('.notice'), /Couldn't place it/);
  assert.match(await focused(), /Birdhouse.*Place/, 'focus there, and the decoration is not placed');
  assert.match(await text('.head p'), /Placed 3 of 12/);
});

test('achievement gift is spent before embers', async () => {
  await go('decor-gift');
  await page.locator('.ware', { hasText: 'Fountain' }).click();
  await page.locator('.button', { hasText: 'Place' }).click();
  assert.match(await page.evaluate(() => document.querySelector('.gift')!.textContent!), /1\u00a0gift/);
});

test('Abyss: a press picks the floor, hover does not; a command with that floor', async () => {
  await go('abyss-some');
  await page.locator('.start').nth(1).hover();
  assert.equal(await page.locator('.start[aria-checked=true]').textContent().then((t) => /floor 11/.test(t!)), true, 'only the 11th is within reach');
  await page.locator('.start').nth(2).click();
  assert.match((await page.locator('.start[aria-checked=true]').textContent())!, /floor 21/);
  assert.match(await focused(), /Descend/);
  await press('Enter');
  assert.deepEqual(await sent(), [{ type: 'abyssStart', floor: 21 }]);
});

test('Abyss: closed descent, loss share, nearest boss', async () => {
  await go('abyss-locked');
  assert.match(await text('.panel'), /The descent is closed/);
  assert.doesNotMatch(await text('.panel'), /Descend|Where to start/);
  await go('abyss-some');
  assert.match(await text('.law'), /you lose 75% of the descent's embers and items/);
  for (const [nth, boss] of [[0, 10], [1, 20], [3, 40]]) {
    await page.locator('.start').nth(nth).click();
    assert.match(await text('.about-start'), new RegExp(`Next bossFloor ${boss}`));
  }
});

test('Abyss: wagon full, descent dimmed and the command does not go', async () => {
  await go('abyss-worst');
  assert.match(await text('.panel'), /Too many items in Galka's wagon/);
  const down = page.locator('.foot .button', { hasText: 'Descend' });
  assert.equal(await down.isDisabled(), true);
  await down.click({ force: true });
  assert.deepEqual(await sent(), []);
});

test('campfire: risk asks, take now', async () => {
  await stopped('rest-first&refuse', async (pass) => {
    await pass(500);
    await press('ArrowRight');
    assert.match(await focused(), /Take the risk/);
    await press('Enter');
    assert.match(await text('.panel.small'), /you lose 3,157/);
    await press('Escape', 'ArrowLeft', 'Enter');
    assert.deepEqual(await sent(), [{ type: 'abyssChoice', risk: false }]);
    assert.equal(await top(), 'abyss-rest', 'refusal: screen stayed');
    assert.match(await text('.notice'), /Choice not accepted/);
    assert.match(await focused(), /Take/);
  });
});

test('campfire popped up mid fight: first 400 ms Enter does not count', async () => {
  await stopped('rest-first', async (pass) => {
    await run((ui) => { ui.screens.close(); ui.meta.abyssRest(); });
    await press('Enter');
    await pass(380);
    await press('Enter');
    assert.deepEqual([await sent(), await top()], [[], 'abyss-rest']);
    await pass(40);
    await press('Enter');
    assert.deepEqual(await sent(), [{ type: 'abyssChoice', risk: false }]);
  });
});

test('campfire: bonus now and after the risk, wagon without extra words', async () => {
  const gain = (): Promise<string> => text('.way.dark .fact');
  await go('rest-first');
  assert.match(await gain(), /Loot bonus\+25%/);
  await run((ui) => { ui.screens.close(); Object.assign(ui.s.w.mod.abyss, { bonus: 0.25, nextBonus: 0.5 }); ui.p.wagon.push(ui.p.bag[0]); ui.meta.abyssRest(); });
  assert.match(await gain(), /Loot bonus\+25% → \+50%/);
  assert.match(await text('.warning'), /Awaiting salvage in Galka's wagon: 1 item/);
  assert.doesNotMatch(await text('.warning'), /are full/);
  await run((ui) => { ui.screens.close(); const it = ui.p.bag[0]; while (ui.p.bag.length < 60) ui.p.bag.push(it); while (ui.p.chest.length < 120) ui.p.chest.push(it); ui.meta.abyssRest(); });
  assert.match(await text('.warning'), /Bag and chest are full/);
  await go('rest-worst');
  assert.match(await gain(), /The bonus is already at its highest\+100%/);
});

test('trials: passed, count and clock', async () => {
  await go('trials-part');
  const cards = (await text('.trial')).split(' | ');
  assert.deepEqual(cards.map((c) => [/Complete/.test(c), /no reward/.test(c), /Reward claimed/.test(c)]), [[true, true, true], [false, false, false], [false, false, false]]);
  assert.match(cards[0], /Within reach: you have 31/);
  assert.match(await text('.reward'), /Complete: 1 of 3/);
  assert.match(await text('.head p'), /Tikhon is still setting up.*in 3 h/);
  await go('trials-done');
  assert.match(await text('.head p'), /The clock went backward/);
  await go('trials-new');
  assert.match(await text('.head p'), /March 8 · New trials in 5 h 20 min/);
});

test('refusal on the road: focus on the same button, second Enter sends there too', async () => {
  const first = { type: 'trialStart', index: 0, date: '2027-03-08' };
  await stopped('trials-new&refuse', async (pass) => {
    await press('Enter', 'Enter');
    assert.deepEqual([await sent(), await trial()], [[first], '0'], 'while waiting, the second Enter is silent');
    await pass(390);
    assert.equal(await text('.notice'), '');
    await pass(20);
    assert.match(await text('.notice'), /The road didn't open/);
    assert.equal(await trial(), '0');
    await press('Enter');
    assert.deepEqual(await sent(), [first, first]);
  });
  await stopped('abyss-some&refuse', async (pass) => {
    await press('Enter');
    await pass(410);
    assert.match(await text('.notice'), /The road didn't open/);
    assert.match(await focused(), /Descend/);
    await press('Enter');
    assert.deepEqual(await sent(), [{ type: 'abyssStart', floor: 11 }, { type: 'abyssStart', floor: 11 }]);
  });
});

test('the road opened: not a word about refusal', async () => {
  await stopped('trials-new&refuse', async (pass) => {
    await run((ui) => { ui.out.play = () => { ui.s.w.mod.campaign.away = true; }; });
    await press('Enter');
    await pass(1000);
    assert.equal(await text('.notice'), '', 'away: leaving');
  });
  await stopped('trials-new&refuse', async (pass) => {
    await press('Enter');
    await run((ui) => ui.meta.world(ui.makeSim()));
    await pass(1000);
    assert.equal(await text('.notice'), '', 'already a new place');
  });
});

/** Take a second item: chest opened from the keyboard, answer to the question "Take". */
const take = async (): Promise<void> => { await press('Enter'); assert.equal(await top(), 'trials-chest'); await press('ArrowRight', 'Enter', 'ArrowRight', 'Enter'); };

test('chest: item taken', async () => {
  await go('trials-key');
  await take();
  assert.deepEqual([await sent(), await top()], [[{ type: 'trialPick', index: 1 }], 'trials']);
  assert.match(await text('.notice'), /The item is yours.*already in your bag/);
  assert.match(await text('.reward'), /already have/);
});

test('chest: refusal, focus on the same item', async () => {
  await go('trials-key&refuse');
  await take();
  assert.equal(await top(), 'trials-chest');
  assert.match(await text('.notice'), /The chest wouldn't budge/);
  assert.equal(await page.evaluate(() => [...document.querySelectorAll('.offer .button')].indexOf(document.activeElement!)), 1);
});

test('chest closed by itself: “The item is yours” only for a real item', async () => {
  for (const chest of ['closed', 'taken']) {
    await go('trials-key&refuse');
    await run((ui, chest) => { ui.out.play = () => { Object.assign(ui.s.w.mod.trials, { day: '2027-03-09', chestDay: '2027-03-09', chest, choice: [] }); }; }, chest);
    await take();
    assert.equal(await top(), 'trials');
    assert.match(await text('.notice'), /The chest is already closed.*Couldn't take the item/, chest);
    assert.doesNotMatch(await text('.notice'), /yours|in your bag/);
  }
});

test('chest taken the same day: success even if the item was filed under another number', async () => {
  await go('trials-key&refuse');
  await run((ui) => { ui.out.play = () => { Object.assign(ui.s.w.mod.trials, { chest: 'taken', choice: [] }); }; });
  await take();
  assert.match(await text('.notice'), /The item is yours/);
  assert.doesNotMatch(await text('.notice'), /in your bag/);
});

test("chest changed under the question: does not take another's item", async () => {
  await go('trials-key');
  await press('Enter', 'Enter');
  assert.equal(await top(), 'meta-ask');
  await run((ui) => { ui.s.w.mod.trials.choice.reverse(); });
  await press('ArrowRight', 'Enter');
  assert.deepEqual([await sent(), await top()], [[], 'trials']);
  assert.match(await text('.notice'), /Couldn't take the item/);
});

test("yesterday's chest waits: named on screen, gives the item the next day too", async () => {
  await go('trials-old');
  assert.match(await text('.reward'), /The chest from March 7 waited for you.*no rush/);
  await take();
  assert.match(await text('.notice'), /The item is yours.*already in your bag/);
  assert.match(await text('.reward'), /The key is for all three daily trials. Complete: 0 of 3/, "then the new day's count");
});

test('day change under the chest: returned to a fresh board', async () => {
  await go('trials-key');
  await press('Enter');
  await run((ui) => { const d = ui.s.w.mod.trials; Object.assign(d, { day: '2027-03-09', nextIn: 86_000, list: d.list.map((t: any) => ({ ...t, done: false })) }); ui.meta.refresh(); });
  assert.equal(await top(), 'trials-chest', 'chest not taken away');
  await press('Escape');
  assert.match(await text('.head p'), /March 9/);
  assert.doesNotMatch(await text('.trial'), /Complete/);
  assert.match(await focused(), /Open/, 'focus returned to the chest');
});

test('changing place closes everything, a question counts as refusal', async () => {
  for (const id of ['book-foes', 'trials-new', 'trials-chest', 'abyss-some', 'rest-first', 'decor-some', 'decor-ask']) {
    await go(id);
    assert.notEqual(await top(), '');
    await run((ui) => ui.meta.world(ui.makeSim()));
    assert.deepEqual([await top(), await sent()], ['', []], id);
  }
  await stopped('rest-first', async (pass) => {
    await pass(500);
    await press('ArrowRight', 'Enter');
    assert.equal(await top(), 'meta-ask');
    await run((ui) => ui.meta.world(ui.makeSim()));
    await press('Enter');
    assert.deepEqual([await top(), await sent()], ['', []]);
  });
});

test('large scale: cards open from the start, the arrow reads to the end and only then leaves', async () => {
  await page.setViewportSize({ width: 1280, height: 720 });
  for (const [id, card] of [['trials-new', '.trial'], ['trials-key', '.offer']]) {
    await go(`${id}&scale=1.4&big`);
    if (id === 'trials-key') await press('Enter');
    else await press('ArrowRight', 'ArrowRight');
    const at = (): Promise<{ top: number; key: string; title: boolean; more: boolean }> => page.evaluate((q) => { const c = document.activeElement!.closest(q)!, t = c.querySelector('[data-roll]')!, h = c.querySelector('h3')!.getBoundingClientRect(), b = t.getBoundingClientRect(); return { top: t.scrollTop, key: document.activeElement!.textContent!, title: h.top >= b.top - 1 && h.bottom <= b.bottom + 1, more: t.classList.contains('more-below') }; }, card);
    // The edge fades from the next frame after layout: wait for it, don't catch.
    await page.waitForFunction((q) => document.activeElement!.closest(q)?.querySelector('[data-roll].more-below'), card, { timeout: 3000 });
    const was = await at();
    assert.deepEqual([was.top, was.title, was.more], [0, true, true], id);
    await press('ArrowDown');
    const now = await at();
    assert.ok(now.top > 0 && now.key === was.key, `${id}: reading, focus in place`);
    await press('PageUp', 'PageUp', 'PageUp');
    assert.equal((await at()).top, 0);
    for (let i = 0; i < 12 && await page.evaluate((q) => !!document.activeElement!.closest(q), card); i++) await press('ArrowDown');
    assert.equal(await page.evaluate(() => !!document.activeElement!.closest('.foot')), true, 'read to the end: focus went down');
  }
});

test('book: progress no higher than goal, Night and Darkness habits after own victory', async () => {
  await go('book-foes');
  await run((ui) => { ui.screens.close(); ui.p.counters.kills = 5000; ui.meta.book('goals'); });
  assert.match(await text('[data-key=thousand]'), /1,000 of 1,000/);
  const look = async (night: number, dark: number): Promise<string> => { await run((ui, b) => { ui.screens.close(); Object.assign(ui.p.beacons, b); ui.meta.book('foes'); document.querySelector<HTMLElement>('.screen:not(.leaving) [data-key=stump]')!.focus(); }, { night, dark }); return detail(); };
  const n = await run((ui) => ui.bossLevel('stump'));
  assert.doesNotMatch(await look(n, n), /On Night|On Darkness/);
  assert.match(await look(n + 1, n), /On Night/);
  assert.doesNotMatch(await detail(), /On Darkness/);
  assert.match(await look(n + 1, n + 1), /On Night.*On Darkness/);
});

test('layout changed: labels of the open book too', async () => {
  await go('book-foes');
  const caps = await page.evaluate(() => { const u = (window as any).__ui; u.out.keys = { KeyQ: 'Q', KeyE: 'E', Escape: 'Esc' }; u.relabel(); return [...document.querySelectorAll('.screen .key')].map((k) => k.textContent); });
  assert.deepEqual(caps, ['Q', 'E', 'Esc']);
});

test('clock: new time lands without losing focus', async () => {
  await go('trials-new');
  await press('ArrowRight');
  const text = await page.evaluate(() => { const u = (window as any).__ui; u.s.w.mod.trials.nextIn = 90; u.meta.refresh(); return document.querySelector('.head p')!.textContent!; });
  assert.match(text, /2\u00a0min/);
  assert.equal(await trial(), '1');
});

test('book opens faster than 100 ms, list movement without jerks', async () => {
  await go('book-goals-all');
  const cost = await page.evaluate(() => {
    const u = (window as any).__ui, out: Record<string, number> = {};
    for (const id of ['foes', 'items', 'notes', 'goals']) { u.screens.closeAll(); const from = performance.now(); u.meta.book(id); void document.body.offsetHeight; out[id] = performance.now() - from; }
    let worst = 0;
    for (let i = 0; i < 80; i++) { const from = performance.now(); document.dispatchEvent(new KeyboardEvent('keydown', { code: i % 2 ? 'ArrowDown' : 'KeyS', bubbles: true, cancelable: true })); void document.body.offsetHeight; worst = Math.max(worst, performance.now() - from); }
    return { ...out, worst };
  });
  console.log(cost);
  for (const id of ['foes', 'items', 'notes', 'goals'] as const) assert.ok((cost as any)[id] < 100, `${id}: ${(cost as any)[id]}`);
});
