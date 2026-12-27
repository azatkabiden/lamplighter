// Each screen from the keyboard alone and key rebinding.
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { focused, log, page, press, problems, run, shape, SHAPES, show, stand, text, top, topIs } from './stand.test.ts';

stand();
beforeEach(() => { problems.length = 0; });

const ways = (): Promise<unknown> => run((m) => m.options.controls.keys);
/** The real key of this action: event.code. */
const code = (a: string): Promise<string> => run((m, a) => m.options.controls.keys[a], a);
const bind = async (action: string, ...keys: string[]): Promise<void> => { await page.evaluate((a) => document.querySelector<HTMLElement>(`[data-action="${a}"]`)!.focus(), action); await press('Enter', ...keys); await page.waitForTimeout(30); };
const row = (a: string): Promise<string> => text(`[data-action="${a}"]`);

test('main menu: moves in a loop, Enter opens, Esc and repeat break nothing', async () => {
  await show('title-full');
  await log('sound');
  assert.match(await focused(), /^Continue/, 'starts on “Continue”');
  await press('ArrowUp');
  assert.equal(await focused(), 'Quit', 'up from the first: to the last');
  assert.ok((await log('sound')).some(([n]) => n === 'ui.focus'));
  await press('ArrowDown', 'KeyS');
  assert.equal(await focused(), 'New game');
  await press('Escape');
  assert.equal(await top(), 'title', 'Esc does not throw out of the menu');
  await press('Enter');
  await topIs('saves');
  assert.match(await text('.saves .say'), /All three slots are taken/);
  assert.equal(await focused(), 'Delete', 'came to free up');
  await press('Escape');
  assert.equal(await focused(), 'New game', 'focus returned');
  assert.deepEqual(await log('enter'), [], 'no game started');
});

test('main menu: continue and new game fire once, holding Enter is useless', async () => {
  await show('title-saved');
  await page.keyboard.down('Enter');
  for (let i = 0; i < 5; i++) await page.keyboard.down('Enter');
  await page.keyboard.up('Enter');
  await topIs('');
  assert.deepEqual(await log('enter'), [[1, 'continue']]);
  await show('title-saved');
  await press('ArrowDown', 'Enter');
  await topIs('');
  assert.deepEqual(await log('enter'), [[2, 'new']], 'new game into the first free slot');
});

test('live view behind the menu from the last game, removed on exit', async () => {
  await show('title-first');
  assert.deepEqual(await log('backdrop'), [[null]], 'dead campfire before the first beacon');
  assert.equal(await page.evaluate(() => document.querySelector('.menu-title')!.classList.contains('cold') && !document.querySelector('.lantern .glow')), true, 'the sign lantern is not lit');
  await show('title-full');
  assert.deepEqual(await log('backdrop'), [[5]], '15 beacons: last stage');
  assert.equal(await page.evaluate(() => !!document.querySelector('.lantern .glow')), true);
  await press('Enter');
  await topIs('');
  assert.equal((await log('unhang')).length, 1);
});

test('quit: farewell, refusal in words', async () => {
  await show('title-first');
  await run((m) => { m.kit.host.quit = async () => { throw new Error('io'); }; });
  await press('ArrowUp', 'Enter');
  await page.waitForSelector('.notice');
  assert.match(await text('.notice'), /Couldn't quit.*your previous save is safe/);
  assert.doesNotMatch(await text('.notice'), /Progress saved|can close the window/, 'a failed write is not called success');
  assert.equal(await focused(), 'Quit', 'refusal kept focus');
  // Settings written before the window closes.
  await run((m) => { const w = window as any, was = w.__store.flush; w.__order = []; w.__store.flush = async () => { await new Promise((r) => setTimeout(r, 60)); w.__order.push('written'); w.__store.flush = was; await was(); }; m.kit.host.quit = async () => { w.__order.push('closed'); }; });
  await press('Enter');
  await page.waitForSelector('.farewell');
  assert.match(await text('.farewell'), /See you soon/);
  assert.deepEqual(await page.evaluate(() => (window as any).__order), ['written', 'closed']);
});

test('saves: the question focuses refusal, only a hold deletes, a short press does not', async () => {
  await show('saves-mixed');
  await press('ArrowDown', 'Enter');
  assert.match(await text('.panel.small'), /Delete slot 1\?.*You'll lose everything: 24 beacons, a level 31 hero/);
  assert.equal(await focused(), 'Keep');
  await press('Enter');
  assert.equal(await top(), 'saves');
  assert.equal(await focused(), 'Delete', 'refusal returned focus');
  await press('Enter', 'ArrowRight', 'Enter');
  assert.match(await top(), /confirm/, 'a short press does not delete');
  await page.keyboard.down('Enter');
  await page.waitForTimeout(700);
  await page.keyboard.up('Enter');
  assert.match(await top(), /confirm/, 'released early: does not delete');
  await page.keyboard.down('Enter');
  await topIs('saves');
  // Key still held: new game won't start by itself.
  for (let i = 0; i < 4; i++) await page.keyboard.down('Enter');
  await page.keyboard.up('Enter');
  await page.waitForFunction(() => document.querySelector('[data-slot="1"]')!.classList.contains('empty'));
  assert.match(await text('.saves .say'), /Slot 1 is free/);
  assert.equal(await focused(), 'New game');
  assert.equal(await page.evaluate(() => (document.activeElement!.closest('[data-slot]') as HTMLElement).dataset.slot), '1');
  assert.deepEqual(await log('enter'), []);
});

test('while the slot is reread, neither repeat nor neighbor button fires', async () => {
  await show('saves-unread');
  await run((m) => { const w = window as any, saves = m.kit.host.saves, list = saves.list; w.__lists = 0; saves.list = () => { w.__lists++; return new Promise((ok) => { w.__give = () => { saves.list = list; ok(list()); }; }); }; });
  await press('Enter', 'Enter');
  assert.equal(await page.evaluate(() => document.activeElement!.getAttribute('aria-busy')), 'true', 'waits but does not dim');
  await page.evaluate(() => document.querySelector<HTMLElement>('[data-slot="2"] [data-deed=new]')!.click());
  assert.equal(await page.evaluate(() => (window as any).__lists), 1);
  assert.equal(await top(), 'saves');
  assert.deepEqual(await log('enter'), []);
  await page.evaluate(() => (window as any).__give());
  await page.waitForFunction(() => /still can't be read/.test(document.querySelector('.saves .say')!.textContent!));
  assert.match(await focused(), /Read again/);
});

test('refusal to open a slot: words, retry, focus on the same button', async () => {
  await show('saves-busy');
  await topIs('message');
  assert.match(await text('.message'), /in use by another window/);
  assert.equal((await log('enter')).length, 1);
  await press('Enter');
  await page.waitForFunction(() => (window as any).__menu.log.some((l: unknown[]) => l[0] === 'enter'));
  await topIs('message');
  await press('Escape');
  await topIs('saves');
  await page.waitForFunction(() => document.activeElement?.textContent === 'Continue');
});

test('world map: move by beacons, Enter sets off once, refusal in words', async () => {
  await show('world-boss');
  assert.match(await focused(), /road open/);
  await press('ArrowLeft');
  assert.match(await text('.world h3'), /./);
  const done = await focused();
  assert.match(done, /beacon lit/);
  assert.match(await text('.world .deeds'), /Replay/);
  assert.ok(done.startsWith(await text('.world h3')), 'sheet about the chosen beacon');
  await press('Enter', 'Enter', 'Enter');
  const sent = await log('send');
  assert.equal(sent.length, 1, 'rapid Enter sends one command');
  assert.equal(sent[0][0].type, 'travel');
  assert.equal(sent[0][0].difficulty, 'dusk');
  await page.waitForSelector('.notice');
  assert.match(await text('.notice'), /The road didn't open/);
  assert.equal(await focused(), done, 'focus in place');
  await press('Enter');
  assert.equal((await log('send')).length, 1, 'can again after a refusal');
});

test('world map: does not go to closed ones, Q and E flip difficulty, Esc closes', async () => {
  await show('world-closed');
  assert.match(await focused(), /closed/);
  await log('sound');
  await press('Enter');
  assert.deepEqual(await log('send'), []);
  assert.ok((await log('sound')).some(([n]) => n === 'ui.error'));
  assert.match(await text('.world .state'), /First light the “/);
  await press('KeyE');
  assert.match(await text('.world [aria-selected=true]'), /Night/);
  assert.match(await text('.world .state'), /First beat The Snuffer on Dusk/);
  assert.match(await focused(), /, closed, Power/, 'focus stayed on the map');
  await press('KeyE');
  assert.match(await text('.world .state'), /The Snuffer on Night/);
  await press('KeyE', 'KeyQ');
  assert.match(await text('.world [aria-selected=true]'), /Darkness/);
  await press('Escape');
  assert.equal(await top(), '');
  await show('world-wagon');
  await press('Enter');
  assert.deepEqual(await log('send'), [], 'does not go with a full wagon');
  assert.match(await text('.world .why'), /Salvage 7 items/);
});

test('settings: sections by Q and E, rows by arrows, reset asks', async () => {
  await show('settings-picture');
  await press('KeyE');
  assert.equal(await text('.settings [aria-selected=true]'), 'Sound');
  await press('ArrowDown', 'ArrowLeft', 'ArrowLeft');
  assert.equal(await run((m) => m.options.values.all), 90);
  await press('KeyE');
  assert.match(await focused(), /Language/, 'from mid section to the start of the next');
  await press('ArrowDown');
  assert.match(await focused(), /Strike and shoot/);
  await press('ArrowRight');
  assert.equal(await run((m) => m.options.values.mode), 'press');
  await press('ArrowDown', 'Space');
  assert.equal(await run((m) => m.options.values.assist), false);
  await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('.settings .foot button')][0].focus());
  await press('Enter');
  assert.match(await text('.panel.small'), /The “Game” section.*Other sections won't change/);
  assert.equal(await focused(), 'Never mind');
  await press('ArrowRight', 'Enter');
  await page.waitForFunction(() => (window as any).__menu.options.values.assist === true);
  assert.deepEqual(await run((m) => [m.options.values.mode, m.options.values.all]), ['hold', 90], 'sound untouched');
  await press('Escape');
  assert.equal(await top(), '');
});

test('keys: new, taken, invalid, cancel, reset', async () => {
  await show('settings-keys');
  await bind('dodge', 'KeyF');
  assert.equal(await code('dodge'), 'KeyF');
  assert.match(await focused(), /^Roll/, 'focus on the same row');
  // Taken: warning on both, both work.
  await bind('flash', 'KeyF');
  assert.match(await text('.settings .say'), /share a key/);
  assert.match(await row('flash'), /also roll/);
  assert.match(await row('dodge'), /also flash/);
  await bind('flash', 'KeyG');
  assert.doesNotMatch(await text('.settings .say'), /share a key/);
  // Cancel.
  const was = await ways();
  await bind('potion', 'Escape');
  assert.equal(await top(), 'settings', 'Esc cancelled waiting instead of closing the screen');
  assert.deepEqual(await ways(), was);
  assert.doesNotMatch(await text('.settings .say'), /press a key/);
  // Invalid: say so and keep waiting.
  await bind('potion', 'F9');
  assert.match(await text('.settings .say'), /The system claims/);
  assert.deepEqual(await ways(), was);
  await press('KeyH');
  await page.waitForFunction(() => (window as any).__menu.options.controls.keys.potion === 'KeyH');
  // The menu's own keys are fine too and press nothing in passing.
  await bind('use', 'Tab');
  assert.equal(await code('use'), 'Tab');
  await bind('use', 'Enter');
  assert.equal(await code('use'), 'Enter');
  assert.doesNotMatch(await text('.settings .say'), /Press a key|press a key or/);
  // Pause takes Esc too.
  await bind('pause', 'KeyP');
  await bind('pause', 'Escape');
  assert.equal(await code('pause'), 'Escape');
  await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('.settings .foot button')][0].focus());
  await press('Enter', 'ArrowRight', 'Enter');
  await page.waitForFunction(() => (window as any).__menu.options.controls.keys.dodge === 'Space');
  assert.equal(await code('use'), 'KeyE');
  assert.match(await row('dodge'), /Space/);
  assert.deepEqual(problems, []);
});

test('closed the screen while waiting: the key is not assigned later', async () => {
  await show('settings-wait');
  const was = await ways();
  await run((m) => m.kit.screens.close());
  await page.evaluate(() => { (window as any).__got = 0; document.body.addEventListener('keydown', () => { (window as any).__got++; }); });
  await press('KeyJ');
  assert.equal(await page.evaluate(() => (window as any).__got), 1, 'the very first key is not swallowed');
  await page.waitForTimeout(50);
  assert.deepEqual(await ways(), was);
});

test('Russian layout: labels change on the open screen by themselves', async () => {
  await show('settings-keys');
  assert.match(await row('use'), /E$/);
  await page.evaluate(() => { for (const type of ['keydown', 'keyup']) document.body.dispatchEvent(new KeyboardEvent(type, { code: 'KeyB', key: 'и', bubbles: true, cancelable: true })); });
  assert.deepEqual([await row('use'), await row('flash'), await row('up'), await row('map')], ['InteractУ', 'FlashЙ', 'UpЦ', 'MapЬ']);
  assert.match(await text('.settings .strip'), /^Й.*У$/, 'and in sections');
  await page.evaluate(() => { for (const type of ['keydown', 'keyup']) document.body.dispatchEvent(new KeyboardEvent(type, { code: 'KeyB', key: 'b', bubbles: true, cancelable: true })); });
  assert.match(await row('use'), /E$/);
});

test('level map closes by its key, Esc and button', async () => {
  for (const key of ['KeyM', 'Escape', 'Enter']) {
    await show('map-half');
    await press(key);
    assert.equal(await top(), '', key);
  }
  await show('world-early');
  await press('KeyM');
  assert.equal(await top(), '', 'and the world map');
});

test('all slots taken, tight window: note, numbers and focus visible, scroll edge marked', async () => {
  for (const at of ['1280-120', '1280-large', '1024', '1280']) {
    await show('none');
    await shape(page, SHAPES[at]);
    await run(async (m) => { const { openSaves } = await (0, eval)('import("/src/ui/menu/index.ts")'), w = window as any, card = { kind: 'abyss', level: 'floor-37', difficulty: 'dark', heroLevel: 60, seconds: 4e6, createdAt: 0, beacons: { dusk: 15, night: 15, dark: 15 } }; m.kit.host.saves.list = async () => [1, 2, 3].map((slot) => ({ slot, state: 'ok', card, savedAt: w.Date.now(), recovered: true })); await openSaves(m.kit, { full: true }); });
    await page.waitForTimeout(80);
    const look = () => page.evaluate(() => {
      const seen = (n: Element): boolean => { const r = n.getBoundingClientRect(), x = r.left + r.width / 2; return r.height > 8 && [r.top + 3, r.bottom - 3].every((y) => { const h = document.elementFromPoint(x, y); return !!h && (n.contains(h) || h.contains(n)) && y > 0 && y < innerHeight; }) && [...document.querySelectorAll('.saves .body,.saves .slots')].every((b) => { const q = b.getBoundingClientRect(); return !b.contains(n) || (r.top >= q.top - 1 && r.bottom <= q.bottom + 1); }); };
      const rests = [...document.querySelectorAll('.saves .rest')];
      return { say: document.querySelector('.saves .say')!.textContent, hidden: [...document.querySelectorAll('.saves .say,.saves .number,.saves .deeds button,.saves .foot button')].filter((n) => !seen(n)).map((n) => n.textContent), top: rests.map((r) => r.scrollTop), long: rests.map((r) => r.scrollHeight > r.clientHeight + 4), below: rests.map((r) => r.matches('.more-below')), above: rests.map((r) => r.matches('.more-above')), body: document.querySelector('.saves .body')!.scrollTop };
    });
    const first = await look();
    assert.match(first.say!, /All three slots are taken/);
    assert.deepEqual([first.hidden, first.top, first.body], [[], [0, 0, 0], 0], at);
    assert.deepEqual(first.below, first.long, `${at}: bottom edge marked`);
    assert.equal(await focused(), 'Delete');
    if (at === '1280-large') assert.ok(first.long[0], 'the case really is tight');
    if (!first.long[0]) continue;
    for (let i = 0; i < 6; i++) await press('PageDown');
    await page.waitForFunction(() => document.querySelector('.saves .rest')!.matches('.more-above:not(.more-below)'), null, { timeout: 4000 }).catch(() => {});
    const last = await look();
    assert.deepEqual([last.above[0], last.below[0], last.above[1]], [true, false, false], `${at}: scrolled to own slot, edge now on top`);
    assert.deepEqual(last.hidden, []);
    for (let i = 0; i < 6; i++) await press('PageUp');
    assert.equal((await look()).top[0], 0);
  }
  await shape(page, SHAPES[1280]);
});

test('Q or E given to inventory: no label, no flipping, the free one works', async () => {
  await show('settings-keys');
  const caps = (): Promise<boolean[]> => page.evaluate(() => [...document.querySelectorAll('.screen:not(.leaving) .strip>.key')].map((k) => k.getClientRects().length > 0));
  assert.deepEqual(await caps(), [true, true], 'combat actions keep the label');
  await bind('bag', 'KeyQ');
  assert.deepEqual(await caps(), [false, true], 'gone at once, on the open screen');
  await press('KeyQ');
  assert.equal(await text('.settings [aria-selected=true]'), 'Keys');
  await press('KeyE');
  assert.equal(await text('.settings [aria-selected=true]'), 'Graphics');
  await press('Escape');
  await run(async (m) => { const { openWorldMap } = await (0, eval)('import("/src/ui/menu/index.ts")'); openWorldMap(m.stage.world({ kind: 'camp', level: 'camp' }, (p: any) => { p.beacons.dusk = 4; }), m.kit); });
  assert.deepEqual(await caps(), [false, true]);
  await press('KeyQ');
  assert.match(await text('.world [aria-selected=true]'), /Dusk/);
  await press('KeyE');
  assert.match(await text('.world [aria-selected=true]'), /Night/);
});

test('released a key held before assigning: do not blame the system', async () => {
  // W held since the fight: the settings screen didn't see its presses.
  await show('none');
  await page.keyboard.down('KeyW');
  await run(async (m) => { const { openSettings } = await (0, eval)('import("/src/ui/menu/index.ts")'); openSettings(m.kit, 'keys'); });
  await page.evaluate(() => document.querySelector<HTMLElement>('[data-action=dodge]')!.focus());
  await page.keyboard.down('KeyF');
  await page.keyboard.down('F8');
  await press('Enter');
  await page.keyboard.up('KeyW');
  await page.keyboard.up('KeyF');
  await page.keyboard.up('F8');
  await page.waitForTimeout(30);
  assert.match(await text('.settings .say'), /“Roll”: press a key/);
  assert.deepEqual((await log('sound')).filter(([n]) => n === 'ui.error'), []);
  await press('F8');
  await page.waitForTimeout(30);
  assert.match(await text('.settings .say'), /The system claims/, 'pressed now: invalid');
  await press('KeyF');
  await page.waitForFunction(() => (window as any).__menu.options.controls.keys.dodge === 'KeyF');
});

test('“Less motion”: a refusal on the map does not shake, sound and words stay', async () => {
  for (const calm of [false, true]) {
    await show('world-closed');
    await run((m, calm) => { m.options.set('calm', calm); }, calm);
    await log('sound');
    await press('Enter');
    assert.equal(await page.evaluate(() => document.querySelector('.world .why')!.getAnimations().length), calm ? 0 : 1);
    assert.ok((await log('sound')).some(([n]) => n === 'ui.error'));
    assert.match(await text('.world .state'), /First light the/);
  }
});

test("live view: camp stage by the last game's beacons, slots reread after a refusal", async () => {
  await show('none');
  const title = (dusk: number): Promise<void> => run(async (m, dusk) => {
    const { openTitle } = await (0, eval)('import("/src/ui/menu/index.ts")'), w = window as any, card = { kind: 'camp', level: 'camp', difficulty: 'dusk', heroLevel: 4, seconds: 60, createdAt: 0, beacons: { dusk, night: 0, dark: 0 } };
    w.__list = [{ slot: 1, state: 'ok', card, savedAt: 5, recovered: false }, { slot: 2, state: 'empty' }, { slot: 3, state: 'empty' }];
    m.kit.host.saves.list = async () => [...w.__list];
    m.kit.host.enter = async () => 'broken';
    m.kit.screens.closeAll();
    // Previous menu still fading: wait so as not to confuse.
    while (document.querySelector('.screen')) await new Promise((r) => setTimeout(r, 20));
    await openTitle(m.kit);
  }, dusk);
  // Same stages as the camp: every three beacons.
  for (const [dusk, stage] of [[1, 0], [2, 0], [3, 1], [5, 1], [6, 2], [9, 3], [14, 4], [15, 5]]) {
    await title(dusk);
    assert.deepEqual((await log('backdrop')).at(-1), [stage], `${dusk} beacons`);
  }
  for (const go of ['continue', 'new']) {
    await title(4);
    await page.evaluate((go) => document.querySelector<HTMLElement>(`[data-go=${go}]`)!.focus(), go);
    await page.evaluate(() => { (window as any).__list[0] = { slot: 1, state: 'broken' }; });
    await press('Enter');
    await topIs('message');
    await press('Enter');
    await topIs('title');
    await page.waitForFunction(() => /Slot\s1\sis\sdamaged/.test(document.querySelector('.menu-title .trouble')!.textContent!));
    assert.equal(await page.locator('[data-go=continue]').count(), 0, `${go}: no longer promising “Continue”`);
    assert.deepEqual((await log('backdrop')).at(-1), [null]);
  }
});
