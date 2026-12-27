// Real app/save saves on a disk that survives reload: nothing is lost silently.
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import type { Page } from 'playwright-core';
import { click, focused, go, log, page, press, problems, run, stand, text, top, topIs, until } from './stand.test.ts';

stand();
const TITLE = 'real&state=title-first';
const disk = (slot: number): Promise<string[]> => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? '[]') as string[], `slot${slot}`);
const put = (slot: number, copies: string[]): Promise<void> => page.evaluate(([k, v]) => localStorage.setItem(k, v), [`slot${slot}`, JSON.stringify(copies)]);
/** Break or fix this page's disk. */
const fail = (what: Record<string, unknown>): Promise<void> => page.evaluate((o) => { Object.assign(window, o); }, what);
/** Embers: a mark showing which record was opened. */
const embers = (set?: number): Promise<number> => page.evaluate((v) => { const p = (window as any).__sim.w.profile; if (v !== undefined) p.embers = v; return p.embers; }, set);
const flush = (): Promise<boolean> => page.evaluate(() => (window as any).__writer.flush());
const place = (n: number): string => `.place[data-slot="${n}"]`;
const deed = (n: number, d: string): Promise<void> => page.click(`${place(n)} [data-deed="${d}"]`);
async function wipe(n: number): Promise<void> {
  await deed(n, 'wipe');
  await page.waitForSelector('.confirm:not(.leaving), [role=alertdialog]:not(.leaving)');
  await page.locator('button', { hasText: 'Delete forever' }).last().click({ delay: 1700 });
}
/** Clean disk, a game on it: first record 11 embers, fresh 22. */
async function played(): Promise<void> {
  await go(TITLE);
  await page.evaluate(() => localStorage.clear());
  await go(TITLE);
  await click('New game');
  await topIs('');
  await embers(11);
  assert.equal(await flush(), true);
  await embers(22);
  assert.equal(await flush(), true);
}
beforeEach(() => { problems.length = 0; });

test('a new game is written at once, after restart “Continue” opens the fresh save', async () => {
  await played();
  assert.ok((await disk(1)).length >= 3, 'save and copies on disk');
  await go(TITLE);
  assert.match(await focused(), /^Continue/);
  assert.match(await text('.stack .main'), /Old Trail · less than a minute/);
  await press('Enter');
  await topIs('');
  assert.equal(await embers(), 22);
  // A second new game doesn't go over the first.
  await go(TITLE);
  await click('New game');
  await topIs('');
  assert.ok((await disk(2)).length > 0);
  await go('real&state=saves-empty');
  assert.deepEqual([await text(`${place(1)} h3`), await text(`${place(2)} h3`), await text(`${place(3)} h3`)], ['Old Trail', 'Old Trail', 'Free']);
  assert.match(await text(`${place(1)} .saved`), /^Saved today at \d+:\d\d$/);
  assert.deepEqual(problems, []);
});

test('fresh file unreadable: a copy is taken only by yourself and with a question', async () => {
  await played();
  await go(TITLE);
  await fail({ __sick: 'fresh' });
  await click('Continue');
  await topIs('message');
  assert.match(await text('.message'), /File can't be read.*It may be intact/, 'the old copy was not slipped in silently');
  // Disk revived: retry opens the fresh one, nothing lost.
  await fail({ __sick: '' });
  await click('Try again');
  await topIs('');
  assert.equal(await embers(), 22);

  // On leaving the page would write again: take copies anew.
  await played();
  await go(TITLE);
  await fail({ __sick: 'fresh' });
  await click('Saves');
  await topIs('saves');
  assert.match(await text(`${place(1)} .mark`), /The latest file can't be read. This is a good copy, just older/);
  assert.equal(await page.locator(`${place(1)} [data-deed=wipe]`).count(), 0, 'does not offer to delete an intact copy nearby');
  await deed(1, 'copy');
  await until(() => text('.screen h2'), (t) => t.includes('Use the copy?'), 'question');
  assert.match(await text('.screen p'), /The game will continue from the copy: today at \d+:\d\d\./, 'which copy is said');
  await click('Wait');
  await topIs('saves');
  assert.match(await focused(), /Use the copy/, 'focus returned');
  await deed(1, 'copy');
  await page.locator('.screen:not([inert]) .main', { hasText: 'Use the copy' }).click();
  await topIs('');
  assert.equal(await embers(), 11, 'game runs from the copy');
  await embers(33);
  assert.equal(await flush(), true);
  // Old fresh file read later: the new road is still fresher.
  await go(TITLE);
  await click('Continue');
  await topIs('');
  assert.equal(await embers(), 33);
  assert.deepEqual(problems, []);
});

test('list unreadable entirely: not “free”, retry in words, then all in place', async () => {
  await played();
  await go(TITLE);
  await fail({ __sick: true });
  await click('Saves');
  await topIs('saves');
  assert.equal(await text('.place h3'), "File can't be read | File can't be read | File can't be read");
  assert.equal(await page.locator('[data-deed=new]').count(), 0, 'cannot start a new game over an unreadable one');
  await deed(1, 'again');
  await until(() => text('.saves .say'), (t) => /Slot 1 still can't be read/.test(t), 'refusal in words');
  assert.match(await focused(), /Read again/, 'focus on the same button');
  await fail({ __sick: '' });
  await press('Enter');
  await until(() => text('.place h3'), (t) => t === 'Old Trail | Free | Free', 'disk came back');
  // From menu for a new game with a sick disk: read first, don't delete.
  await fail({ __sick: true });
  await deed(2, 'new');
  await topIs('message');
  await click('Not now');
  await topIs('saves');
  await press('Escape');
  await topIs('title');
  await click('New game');
  await topIs('saves');
  assert.match(await text('.saves .say'), /Read again before you delete/);
  assert.match(await focused(), /Read again/);
  assert.deepEqual(problems, []);
});

test('delete: question, hold, disk refusal in words, copies erased too', async () => {
  await played();
  await go('real&state=saves-empty');
  await deed(1, 'wipe');
  await until(() => text('.screen h2'), (t) => t.includes('Delete slot 1?'), 'question');
  assert.match(await text('.screen p'), /You'll lose everything: .*a level 1 hero.*The copies will be erased, too/);
  await press('Enter');
  await topIs('saves');
  assert.ok((await disk(1)).length, 'an immediate Enter erases nothing');
  await fail({ __stuck: true });
  await wipe(1);
  await until(() => text('.message'), (t) => /Couldn't delete.*The save is still there/.test(t), 'refusal in words');
  await click('Got it');
  await topIs('saves');
  assert.equal(await text(`${place(1)} h3`), 'Old Trail');
  assert.match(await focused(), /Delete/);
  assert.equal(await text('.saves .say'), '', 'not called erased');
  await fail({ __stuck: false });
  await wipe(1);
  await until(() => text('.saves .say'), (t) => t === 'Slot 1 is free.', 'deleted');
  assert.deepEqual(await disk(1), []);
  assert.equal(await page.evaluate(() => localStorage.getItem('slot1-bad')), null);
  await go('real&state=saves-empty');
  assert.equal(await text('.place h3'), 'Free | Free | Free');
  assert.deepEqual(problems, []);
});

test('open in another window: neither open nor delete, window closed and it works', async () => {
  await played();
  await go(TITLE);
  // A second real window of the same browser holds the slot.
  const [other] = await Promise.all([page.waitForEvent('popup'), page.evaluate(() => { window.open(location.href); })]) as [Page, unknown];
  await other.waitForFunction(() => (window as any).__ready === true, null, { timeout: 60_000 });
  await other.locator('button', { hasText: 'Continue' }).click();
  await other.waitForFunction(() => !!(window as any).__writer);
  await click('Continue');
  await topIs('message');
  assert.match(await text('.message'), /Slot is in use by another window/);
  await click('Not now');
  await topIs('title');
  await click('Saves');
  await topIs('saves');
  await wipe(1);
  await until(() => text('.message'), (t) => /Slot is in use by another window.*Nothing was erased/.test(t), 'busy');
  await click('Got it');
  await topIs('saves');
  assert.ok((await disk(1)).length > 0);
  await deed(1, 'continue');
  await topIs('message');
  await other.close();
  await click('Try again');
  await topIs('');
  assert.equal(await embers(), 22);
  assert.deepEqual(problems, []);
});

test('fresh file corrupt, all corrupt, written by a new game', async () => {
  await played();
  const [, copy] = await disk(1);
  await put(1, ['junk', copy]);
  await put(2, ['junk', '{"v":1', 'fonar 2 00000000\n{}\n{}']);
  await page.evaluate(async () => { const { seal } = await import('/src/app/save/format.ts' as string); localStorage.setItem('slot3', JSON.stringify([seal({ seq: 9, time: 1, packed: false, card: null }, '{"new":1}', 99)])); });
  const future = await disk(3);
  await go(TITLE);
  assert.match(await text('.trouble'), /Slots 2 and 3 won't open/);
  await click('Saves');
  await topIs('saves');
  assert.equal(await text(`${place(1)} .mark`), 'Restored from a copy');
  assert.match(await text(place(2)), /Save is damaged.*Free the slot/);
  assert.match(await text(place(3)), /Save is newer than the game.*Update the game/);
  assert.equal(await page.locator(`${place(2)} button, ${place(3)} button`).count(), 2, 'nothing to open them with');
  await deed(1, 'continue');
  await topIs('');
  assert.equal(await embers(), 11);
  assert.deepEqual(await disk(3), future, "nobody touched the new game's file");
  // Free a broken one: asked in other words, then a new game there.
  await go('real&state=saves-empty');
  await wipe(2);
  await until(() => text('.saves .say'), (t) => t === 'Slot 2 is free.', 'freed');
  await deed(2, 'new');
  await topIs('');
  assert.ok((await disk(2)).length > 0);
  assert.deepEqual(await disk(3), future);
  assert.deepEqual(problems, []);
});

test('file intact but no world rises from it: game runs from a copy, file set aside, loss named', async () => {
  await played();
  const [fresh, copy] = await disk(1);
  // Checksum right but no progress inside. Two minutes more played than in the copy.
  const bad = await page.evaluate(async ([fresh]) => {
    const { seal, unseal } = await import('/src/app/save/format.ts' as string), f = unseal(fresh), body = JSON.parse(f.body);
    delete body.w.profile;
    return seal({ ...f.head, card: { ...f.head.card, seconds: f.head.card.seconds + 130 } }, JSON.stringify(body)) as string;
  }, [fresh]);
  await go(TITLE);
  await put(1, [bad, copy]);
  await click('Continue');
  await topIs('');
  assert.equal(await embers(), 11);
  await until(() => text('.notice'), (t) => /Loaded an earlier copy.*from a copy: today at \d+:\d\d\. Play time lost: 2 min\./.test(t), 'said honestly');
  assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('slot1-bad')!) as string[]), [bad], 'file set aside verbatim');
  await embers(55);
  assert.equal(await flush(), true);
  await go(TITLE);
  await click('Continue');
  await topIs('');
  assert.equal(await embers(), 55);
  assert.equal(await text('.notice'), '', 'nothing to say the second time');
  // No good copy: broken, a new game doesn't go over.
  await go(TITLE);
  await put(1, [bad, 'junk']);
  await click('Continue');
  await topIs('message');
  assert.match(await text('.message'), /Save is damaged.*Neither the file nor its copies will open/);
  assert.deepEqual(await disk(1), [bad, 'junk']);
  assert.deepEqual(problems, []);
});

test('no space and write failure: message stays, old data intact, removed after the fix', async () => {
  for (const [code, title] of [['nospace', 'The disk is full'], ['io', 'Saving failed']]) {
    await played();
    const was = await disk(1);
    await fail({ __full: code });
    await embers(44);
    assert.equal(await flush(), false);
    await until(() => text('.notice'), (t) => t.includes(title) && t.includes('Your previous save is safe') && t.includes('~/Library'), code);
    await page.waitForTimeout(600);
    await flush();
    assert.equal(await page.locator('.notice:not(.leaving)').count(), 1, 'a repeated failure does not breed messages');
    assert.deepEqual(await disk(1), was, 'old save intact');
    await fail({ __full: '' });
    assert.equal(await flush(), true);
    await until(() => text('.notice'), (t) => t.includes('Saving works again') && !t.includes(title), 'cleared');
    await go(TITLE);
    await click('Continue');
    await topIs('');
    assert.equal(await embers(), 44);
  }
  // A new game on a full disk also speaks, not stays silent.
  await page.evaluate(() => localStorage.clear());
  await go(TITLE);
  await fail({ __full: 'nospace' });
  await click('New game');
  await until(() => text('.notice'), (t) => t.includes('The disk is full'), 'the very first write');
  assert.deepEqual(problems, []);
});

test('saves unavailable: holds, silent on retry, succeeds and lets go', async () => {
  await go('state=none');
  await page.evaluate(async () => {
    const w = window as any, { openNoSaves } = await import('/src/ui/menu/index.ts' as string);
    w.__calls = 0; w.__got = null;
    void openNoSaves(w.__menu.kit.screens, () => new Promise((ok, no) => { w.__calls++; w.__end = (v: unknown) => (v ? ok(v) : no(new Error('io'))); })).then((v: unknown) => { w.__got = v; });
  });
  const calls = (): Promise<number> => page.evaluate(() => (window as any).__calls), end = (v: unknown): Promise<void> => page.evaluate((v) => { (window as any).__end(v); }, v);
  await press('Escape');
  assert.equal(await top(), 'nosaves', 'no way past');
  await press('Enter', 'Enter');
  assert.equal(await calls(), 1);
  assert.match(await focused(), /Looking for saves/);
  await end(null);
  await until(() => text('.message .also'), (t) => /No luck yet/.test(t), 'first refusal');
  await press('Enter');
  await end(null);
  await until(() => text('.message .also'), (t) => /launch it again/.test(t), 'second refusal');
  assert.match(await focused(), /Try again/);
  await press('Enter');
  await end('disk');
  await topIs('');
  assert.equal(await page.evaluate(() => (window as any).__got), 'disk');
  assert.ok((await log('sound')).length > 0);
  assert.deepEqual(problems, []);
});
