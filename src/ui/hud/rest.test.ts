// Pause and results in real Chromium: layout, keyboard, mouse, refusals.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { states } from '../kit/page/states.ts';
import { broken, flat, focused, go, layout, page, press, problems, run, settle, stand, stopped, text, top } from '../kit/stand.test.ts';

stand('rest');

/** States of this file. fight.test.ts checks the rest. */
const MINE = /^(pause|results|down)/;
test('all pause, results and death states: nothing sticks out, clipped, covered or smaller than 14', { timeout: 180_000 }, async () => {
  assert.deepEqual(await layout(states.map((s) => s.id).filter((id) => MINE.test(id))), []);
  assert.deepEqual(problems, []);
});

test('results at any scale no smaller than at 100%', async () => {
  await go('state=results-win');
  const sizes = await run((ui) => [1, 1.05, 1.1, 1.15, 1.2, 1.25, 1.3, 1.35, 1.4].map((scale) => {
    ui.ui.look({ scale });
    const n = document.querySelector('.fact b')!, r = document.querySelector('.panel.results')!.getBoundingClientRect(), list = document.querySelector('.panel.results .body')!;
    return { scale, tall: n.getBoundingClientRect().height, inside: r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth && list.scrollHeight <= list.clientHeight + 4 };
  }));
  for (const s of sizes) assert.ok(s.inside && s.tall >= sizes[0].tall - 0.1 && (s.scale < 1.1 || s.tall >= sizes[0].tall * 1.08), JSON.stringify(sizes));
});

test('pause by keyboard: move, question, refusal, quit', async () => {
  await go('state=pause');
  assert.match(await focused(), /Continue/);
  await press('ArrowDown', 'KeyS');
  assert.match(await focused(), /Back to camp/);
  await press('Enter');
  assert.match(await top(), /^leave/);
  assert.match(await focused(), /Never mind/, 'focus on refusal');
  assert.equal(await run(() => (document.querySelector('[data-screen=pause]') as HTMLElement).inert), true, 'lower screen is inert');
  await press('Escape');
  assert.equal(await top(), 'pause');
  assert.match(await focused(), /Back to camp/, 'focus returned where it left from');
  assert.deepEqual(await run((ui) => ui.sent), []);
  await press('Tab');
  assert.match(await focused(), /Save and quit/);
  await press('Tab');
  assert.match(await focused(), /Continue/, 'around the loop');
  assert.ok(await run(() => getComputedStyle(document.activeElement!, '::after').content !== 'none'), 'focus is visible');
  await press('Escape');
  assert.equal(await top(), '');
  assert.equal(await run((ui) => ui.input.enabled), true);
  await press('Escape');
  assert.equal(await top(), 'pause', 'Esc in combat opens pause');
});

const bag = (): Promise<{ worn: string; all: string[]; bag: string[]; embers: number; waits: string[] }> => run((ui) => { const p = ui.sim.w.profile; return { worn: p.worn.melee, all: Object.values(p.worn) as string[], bag: p.bag.map((i: any) => i.uid), embers: p.embers, waits: [...(p.parts.loot?.scrap?.uids ?? [])] }; });
const picked = (): Promise<string> => text('.detail h3');

test('results by mouse: the clicked item is salvaged', async () => {
  await go('state=results-win');
  await settle();
  const tiles = page.locator('.finds .tile'), first = await picked();
  await tiles.nth(3).hover();
  assert.equal(await picked(), first, 'hover does not select');
  await tiles.nth(2).click();
  const mine = await picked(), before = await bag();
  assert.notEqual(mine, first);
  // Cursor travels to the button across neighbor items.
  await tiles.nth(4).hover();
  await page.getByText('Salvage').hover();
  await page.getByText('Salvage').click();
  const { waits } = await bag();
  assert.equal(await run((ui, uid) => ui.parts.itemName(ui.sim.loot.find(uid)), waits[0]), mine);
  assert.equal(waits.length, 1);
  // One awaiting salvage can be worn: salvage cancels itself.
  await page.getByText('Equip').click();
  const after = await bag();
  assert.deepEqual([after.all.includes(waits[0]), after.waits, after.embers, await page.locator('.notice').count()], [true, [], before.embers, 0]);
  await tiles.nth(0).dblclick();
  assert.notDeepEqual((await bag()).all, after.all, 'double click equips');
});

test("Galka's wagon: find and reason on results", async () => {
  await go('state=loot-wagon');
  assert.match(await text('.find'), /to Galka's wagon/);
  await go('state=results-wagon');
  await settle();
  assert.match(await text('.acts .button'), /waiting in Galka's wagon, equip it at camp/);
  const was = await bag();
  await press('KeyE');
  assert.deepEqual(await bag(), was);
});

test('“down” does not jump to an item hidden by scroll', async () => {
  await go('state=results-full');
  await settle();
  await press('ArrowUp');
  for (let i = 0; i < 9; i++) {
    await press('ArrowDown');
    assert.ok(await run(() => { const r = document.activeElement!.getBoundingClientRect(), l = document.querySelector('.finds .list')!, b = l.getBoundingClientRect(); return !l.contains(document.activeElement) || (r.top >= b.top - 1 && r.bottom <= b.bottom + 1); }), `move ${i}`);
  }
  const jump = await run(() => {
    const l = document.querySelector('.finds .list')!; l.scrollTop = 0;
    (document.querySelector('.finds .tile') as HTMLElement).focus({ preventScroll: true });
    document.querySelector<HTMLElement>('.acts .button')!.focus({ preventScroll: true });
    document.dispatchEvent(new KeyboardEvent('keydown', { code: 'ArrowUp', bubbles: true }));
    return l.scrollTop;
  });
  assert.equal(jump, 0, 'up from a button lands in the visible row');
});

test('results numbers, comparison and arrow', async () => {
  await go('state=results-full');
  assert.match((await page.locator('.facts .fact b').allTextContents()).map(flat).join(' | '), /^1:07:05 \| 12,460 \| 1 of [1-9] \| \+134,857 \| \+1,402,300$/);
  await go('state=results-lost');
  assert.match(flat(await page.locator('.facts .fact b').nth(2).textContent()), /^0 of [1-9]/);
  await go('state=results-full');
  assert.equal(await text('.grown'), '+3 levels, +3 points for charms');
  assert.match(await text('.wagon'), /27 items waiting in Galka's wagon\. To head out again, salvage 7 items/);
  const wrong = await run((ui) => {
    const { sim } = ui, p = sim.w.profile, items = sim.w.mod.campaign.summary.found.map((u: string) => sim.loot.find(u)).sort((a: any, b: any) => b.power - a.power);
    return [...document.querySelectorAll('.finds .tile')].map((n, i) => {
      const it = items[i], d = Math.round(it.power) - Math.round(sim.loot.find(p.worn[it.slot]).power), t = n.querySelector('.trend')?.innerHTML ?? '';
      const want = d > 0 ? ui.parts.icons.up : d < 0 ? ui.parts.icons.down : '', box = document.createElement('i'); box.innerHTML = want;
      return n.querySelector('.power')!.textContent === String(it.power) && t === box.innerHTML ? '' : `${it.uid} ${it.power} ${d}`;
    }).filter(Boolean);
  });
  assert.deepEqual(wrong, []);
  assert.equal(flat(await text('.detail .versus')), 'stronger by 94');
});

test('the Abyss and trial speak in their own words', async () => {
  const say = async (state: string): Promise<string> => { await go(`state=${state}`); return flat(await run(() => [...document.querySelectorAll('.screen,.fallen:not([hidden])')].map((n) => n.textContent).join(' '))); };
  assert.match(await say('results-abyss'), /Left below: 12,400 embers and 7 items/);
  assert.doesNotMatch(await say('results-abyss'), /Salvaged on the way/);
  assert.match(await say('results-abyss-empty'), /The finds stayed below.*Left below: 225 embers and 2 items/);
  assert.match(await say('down-abyss'), /The fire went out.*stay below/);
  assert.match(await say('down-trial'), /Trial failed/);
  assert.match(await say('pause-trial'), /Trial: .*The trial won't count/);
  assert.match(await say('results-trial'), /Trial complete.*Daily reward571 embers and a rare item.*Key to Tikhon's chest/);
  assert.match(await say('results-trial-lost'), /Trial failed/);
  for (const id of ['down-trial', 'pause-trial', 'results-trial', 'results-trial-lost', 'results-abyss', 'down-abyss']) assert.doesNotMatch(await say(id), /[Bb]eacon/, id);
});

test("first beacon: “What's new” fully visible, decorations in one line", async () => {
  await go('state=results-first');
  const got = await run(() => { const low = document.querySelector('.results>.body')!.getBoundingClientRect().bottom; return [...document.querySelectorAll('.fresh-news .line')].map((n) => [n.querySelector('b')!.textContent, n.querySelector('small')!.textContent, n.getBoundingClientRect().bottom <= low + 1]); });
  assert.ok(got.length > 3 && got.every((l: unknown[]) => l[2]), JSON.stringify(got));
  assert.equal(got[0][0], 'Zahar');
  assert.equal(got.filter((l: unknown[]) => l[0] === 'Camp decorations').length, 1);
});

test('key labels by layout: shelf, open screen, message', async () => {
  await go('state=results-win');
  await settle();
  const keys = (): Promise<string> => run(() => [...document.querySelectorAll('.dock .key,.acts .key')].map((k) => k.textContent).join(' '));
  assert.equal(await keys(), 'LMB RMB R 1 2 3 Q E X');
  await page.evaluate(() => dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyJ', key: 'о' })));
  assert.equal(await keys(), 'LMB RMB К 1 2 3 Й У Ч');
  await press('ArrowUp', 'ArrowRight');
  await page.evaluate(() => document.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyX', key: 'ч', bubbles: true })));
  assert.match(await text('.notice'), /UndoЯ/);
  await page.evaluate(() => dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyJ', key: 'j' })));
  assert.match(await text('.notice'), /UndoZ/);
});

test('results by keyboard: deaf for the first half second, equip, salvage, undo', () => stopped('state=results-win', async (pass) => {
  // Reopen with the clock already stopped.
  await run((ui) => { ui.hud.world(ui.sim); ui.hud.update(0); });
  const old = await bag(), deaf = [old, [], 'results'];
  await pass(499);
  await press('KeyE', 'KeyX', 'Enter', 'Escape');
  assert.deepEqual([await bag(), await run((ui) => ui.sent), await top()], deaf, 'combat keys did nothing');
  await pass(1);
  await press('KeyE');
  const now = await bag();
  assert.notEqual(now.worn, old.worn);
  assert.match(await text('.acts'), /already equipped.*equipped/, 'buttons dimmed and say why');
  await press('ArrowUp', 'ArrowRight');
  assert.ok(await run(() => document.activeElement!.closest('.finds')), await focused());
  await press('KeyX');
  assert.match(await text('.notice'), /Salvaged: \d+ ember.*UndoZ/);
  assert.equal((await bag()).waits.length, 1);
  await press('KeyZ');
  assert.deepEqual([(await bag()).bag, (await bag()).waits, await page.locator('.notice').count()], [old.bag, [], 0], 'returned');
  await press('Enter');
  assert.notEqual((await bag()).worn, now.worn, 'Enter equips the focused one');
}));

test('unfinished salvage: embers arrive on time and on quit', () => stopped('state=results-win', async (pass) => {
  const start = await bag();
  await press('ArrowUp', 'ArrowRight', 'KeyX');
  await pass(9999);
  assert.deepEqual([(await bag()).embers, (await bag()).waits.length], [start.embers, 1], 'time still running');
  await pass(2);
  const end = await bag();
  assert.ok(end.embers > start.embers && end.waits.length === 0 && end.bag.length === start.bag.length - 1);
  await press('KeyX', 'Escape');
  const out = await bag();
  assert.ok(out.embers > end.embers && out.waits.length === 0, 'quit finishes salvage');
  assert.equal((await run((ui) => ui.sent)).at(-1), 'goHome', 'Esc same as “To camp”');
}));

const go2 = '.panel.results .foot .button.main';
test('“to camp”: a refusal returns the button in a moment, held Esc does not press', () => stopped('state=results-win', async (pass) => {
  const sent = (): Promise<string[]> => run((ui) => ui.sent), state = async (): Promise<unknown[]> => [await page.locator(go2).isDisabled(), await page.locator('.notice').count()];
  // World with no way home: command goes, nothing changes.
  await run((ui) => { ui.sim.command = () => {}; ui.sim.w.mod.campaign.away = false; });
  // Key held since the fight: only repeats reach the screen.
  await run(() => { for (let i = 0; i < 3; i++) document.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', repeat: true, bubbles: true, cancelable: true })); });
  assert.deepEqual([await sent(), await top()], [[], 'results'], 'held Esc');
  await press('Escape');
  assert.deepEqual([await sent(), await state()], [['goHome'], [true, 0]]);
  await pass(399);
  assert.deepEqual(await state(), [true, 0]);
  await pass(2);
  assert.deepEqual(await state(), [false, 1]);
  assert.match(await text('.notice'), /The road didn't open/);
  assert.match(await focused(), /To camp/, 'focus on the button');
  // Road opened: assembly takes us away, not a word about refusal.
  await run((ui) => { ui.notices.drop('home'); ui.sim.w.mod.campaign.away = true; });
  await press('Enter'); await pass(1000);
  assert.deepEqual(await state(), [true, 0]);
}));

test('pause: attempts, secrets, quit failed', async () => {
  await go('state=pause');
  const lamps = (): Promise<number[]> => run((ui) => { const on = ui.parts.svg(ui.parts.icons.lamp).innerHTML, all = [...document.querySelectorAll('.tries .glyph')]; return [all.length, all.filter((n) => n.innerHTML === on).length]; });
  assert.deepEqual(await lamps(), [3, 2]);
  const secrets = async (n: number, tries: number): Promise<string> => { await run((ui, [a, b]) => { ui.screens.closeAll(); Object.assign(ui.sim.w.run, { secrets: a, tries: b }); ui.hud.pause(); }, [n, tries]); return flat(await run(() => [...document.querySelectorAll('.screen:not(.leaving) .fact')].find((f) => f.textContent!.includes('Secrets'))!.querySelector('b')!.textContent)); };
  const all = await run((ui) => ui.sim.map.spots.filter((p: any) => p.kind === 'secret').length);
  assert.ok(all > 0);
  assert.deepEqual([await secrets(0, 1), await secrets(1, 3)], [`0 of ${all}`, `1 of ${all}`]);
  await page.waitForFunction(() => document.querySelectorAll('.tries').length === 1);
  assert.deepEqual(await lamps(), [3, 3]);
  await run((ui) => { ui.stage.quitFails = true; });
  await page.getByText('Save and quit').click();
  await page.waitForSelector('.notice');
  assert.match(await text('.notice'), /Couldn't save/);
  assert.match(await focused(), /Save and quit/);
  assert.equal(await run(() => (document.activeElement as HTMLButtonElement).disabled), false, 'can try again');
  assert.equal(await top(), 'pause');
  await run((ui) => { ui.stage.quitFails = false; });
  await press('Enter');
  assert.equal(await run(() => [...document.querySelectorAll('button')].find((b) => b.textContent!.includes('Save and quit'))!.disabled), true, 'cannot press twice while quitting');
});

test('failure message does not cover headings and buttons at 140% large', async () => {
  await go('state=pause-error&scale=1.4&big');
  await page.waitForFunction(() => document.querySelector<HTMLElement>('.notices')!.dataset.at);
  assert.deepEqual(await broken(), []);
  // Another screen opened over this message: it seeks a place anew.
  await page.getByText('Back to camp').click();
  assert.match(await top(), /^leave/);
  await run(() => { for (const a of document.getAnimations()) if (a.effect!.getComputedTiming().endTime !== Infinity) a.finish(); });
  await page.waitForTimeout(200);
  assert.deepEqual(await broken(), []);
  await run((ui) => { ui.screens.closeAll(); });
  assert.equal(await run(() => document.querySelector<HTMLElement>('.notices')!.dataset.at), undefined, 'in combat the spot is as before');
});

test('a new world closes and forgets everything from the old one', async () => {
  const state = (): Promise<unknown[]> => run((ui) => [ui.screens.top?.id ?? '', ui.input.enabled, document.querySelectorAll('.notice').length]);
  await go('state=pause-confirm');
  assert.deepEqual(await state(), ['leave', false, 0]);
  await run((ui) => ui.hud.world(ui.sim));
  assert.deepEqual(await state(), ['', true, 0], 'question over pause');
  assert.deepEqual(await run((ui) => ui.sent), [], 'a closed question is a refusal');
  await go('state=pause-error');
  await page.waitForSelector('.notice');
  await run((ui) => ui.hud.world(ui.sim));
  assert.deepEqual(await state(), ['', true, 0], 'quit failure message');
  await go('state=results-win');
  await settle();
  await press('KeyE', 'ArrowUp', 'ArrowRight', 'KeyX');
  assert.deepEqual([(await state())[2], (await bag()).waits.length], [1, 1]);
  await run((ui) => { ui.sim.w.mod.campaign.summary = null; ui.sim.w.run.over = ''; ui.hud.world(ui.sim); ui.hud.update(0); });
  assert.deepEqual([await state(), (await bag()).waits], [['', true, 0], []], 'results closed, salvage finished');
});
