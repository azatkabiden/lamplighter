// Live behavior: conversation from keyboard, layout, fight around hint, death, screens, area.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { go, page, problems, run, shape, stand } from './stand.test.ts';

stand('talk');
const top = (): Promise<string> => run((ui) => ui.screens.top?.id ?? ''), said = (): Promise<string> => page.evaluate(() => document.querySelector('.talk-said')?.textContent ?? '');
const focus = (): Promise<string> => page.evaluate(() => document.activeElement?.textContent ?? '');
const seen = (q: string): Promise<boolean> => run((_ui, sel) => { const n = document.querySelector(sel); return !!n && n.getClientRects().length > 0 && getComputedStyle(n).visibility !== 'hidden'; }, q);

test('talk by keyboard: action at once, next, exit', async () => {
  await go('chat-zahar');
  assert.equal(await focus(), 'Upgrade an item');
  const first = await said(), told = (): Promise<string[]> => run((ui) => ui.s.w.profile.parts.story.said);
  assert.deepEqual((await told()).length, 1, 'remembers only the seen');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  assert.notEqual(await said(), first);
  assert.deepEqual((await told()).length, 2);
  await page.keyboard.press('Enter');
  // Lines ran out: selection went to the action, not lost.
  assert.equal(await focus(), 'Upgrade an item');
  await page.keyboard.press('Enter');
  assert.equal(await top(), '');
  assert.deepEqual(await run((ui) => ui.log.filter((x: string) => x.startsWith('deed'))), ['deed:zahar']);
  await go('chat-ignat');
  await page.keyboard.press('Escape');
  assert.equal(await top(), '');
});

test('E flips the window too: to the last phrase, then leaves without pressing the action', async () => {
  await go('chat-zahar');
  const count = await page.evaluate(() => document.querySelectorAll('.talk-beads i').length), seen = new Set([await said()]);
  assert.ok(count > 1);
  for (let i = 1; i < count; i++) { await page.keyboard.press('KeyE'); seen.add(await said()); assert.equal(await top(), 'talk'); }
  assert.equal(seen.size, count);
  await page.keyboard.press('KeyE');
  assert.equal(await top(), '');
  assert.deepEqual(await run((ui) => ui.log.filter((x: string) => x.startsWith('deed'))), []);
});

test('layout changed: hint, line and talk labels are new without rebuilding', async () => {
  const keys = (q: string): Promise<string[]> => run((_ui, sel) => [...document.querySelectorAll(`${sel} .key`)].map((n) => n.textContent!), q), swap = (on: boolean): Promise<void> => run((ui, v) => ui.keys(v), on);
  await go('hint-walk');
  assert.deepEqual(await keys('.talk-hint'), ['W', 'A', 'S', 'D']);
  await run(() => { (window as any).was = document.querySelector('.talk-hint .key'); });
  await swap(true);
  const now = await keys('.talk-hint');
  assert.ok(now.length === 4 && now.every((k) => k.length > 3), now.join());
  assert.ok(await run(() => (window as any).was.isConnected));
  await go('say-rescue');
  await swap(true);
  assert.ok((await keys('.talk-line'))[0].length > 3);
});

test('fight around: the plate avoids hero and foes every frame and does not jitter', async () => {
  await go('hint-crowd');
  await shape(1280, 720, 1.4, true);
  const { hit, moves } = await run((ui) => {
    const foes = ui.s.w.actors.filter((a: any) => a.team === 'foe'), me = ui.s.hero.actor(), hint = document.querySelector<HTMLElement>('.talk-hint')!;
    let hit = 0, moves = 0, was: DOMRect | null = null;
    for (let i = 0; i < 480; i++) {
      foes.forEach((a: any, k: number) => { const t = i / 90 + k * 1.3, far = 0.8 + ((k * 0.7 + i / 200) % 2.6); a.x = me.x + Math.cos(t) * far; a.z = me.z + Math.sin(t) * far; });
      ui.frame();
      const r = hint.getBoundingClientRect();
      for (const b of ui.bodies()) if (Math.min(r.right, b.right) - Math.max(r.left, b.left) > 1 && Math.min(r.bottom, b.bottom) - Math.max(r.top, b.top) > 1) hit++;
      if (was && Math.hypot(r.left - was.left, r.top - was.top) > 60) moves++;
      was = r;
    }
    return { hit, moves };
  });
  assert.equal(hit, 0);
  assert.ok(moves > 0 && moves < 20, `${moves} jumps in 8 s`);
});

test('an open screen and results hide all, after the screen the line is back; death and a new world remove it', async () => {
  await go('say-rescue');
  assert.ok(await seen('.talk-line'));
  const text = await page.evaluate(() => document.querySelector('.talk-line')!.textContent);
  await run((ui) => ui.hud.pause());
  assert.equal(await seen('.talk-line'), false);
  // World under the screen could go on: line time stands.
  await run((ui) => ui.run(20));
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !document.querySelector('.screen'));
  assert.ok(await seen('.talk-line'));
  assert.equal(await page.evaluate(() => document.querySelector('.talk-line')!.textContent), text);
  await run((ui) => { ui.s.hero.actor().hp = 0; ui.s.w.tick++; ui.frame(); });
  assert.equal(await seen('.talk-line'), false);
  await go('say-boss');
  await run((ui) => { ui.s.hero.actor().hp = 0; ui.s.w.tick++; ui.frame(); });
  assert.equal(await seen('.talk-line'), false);
  await go('note');
  await run((ui) => ui.story.world(ui.s));
  assert.equal(await seen('.talk-line'), false);
  await go('note');
  await run((ui) => { ui.s.w.run.over = 'win'; ui.frame(); });
  assert.equal(await seen('.talk-line'), false);
});

test('area at 1728×1117: hint with combat screen within 4%, usual line up to 1%, longest up to 1.5%', async () => {
  const share = async (state: string, q: string): Promise<number> => { await go(state); await shape(1728, 1117, 1, false); return run((_ui, sel) => { const r = document.querySelector(sel)!.getBoundingClientRect(); return (r.width * r.height) / innerWidth / innerHeight * 100; }, q); };
  const hud = await (async () => { await go('hint-use'); await shape(1728, 1117, 1, false); return run(() => ['.compass', '.purse', '.weapons', '.life', '.arts', '.talk-hint'].reduce((sum, q) => { const r = document.querySelector(q)!.getBoundingClientRect(); return sum + (r.width * r.height * (q === '.compass' ? Math.PI / 4 : 1)) / innerWidth / innerHeight * 100; }, 0)); })();
  const hint = await share('hint-use', '.talk-hint'), line = await share('say-rescue', '.talk-line'), long = await share('say-long', '.talk-line');
  console.log(`area: combat screen with hint ${hud.toFixed(2)}%, hint ${hint.toFixed(2)}%, line ${line.toFixed(2)}%, longest ${long.toFixed(2)}%`);
  assert.ok(hud <= 4 && hint < 0.5 && line <= 1 && long <= 1.5);
  assert.deepEqual(problems, []);
});
