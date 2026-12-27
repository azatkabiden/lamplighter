// "Panel visibility in combat" at work: real combat screen, pause, settings, back to fight.
// SHOTS=1 puts a sheet into shots/T35/panels.jpg.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { beforeEach, test } from 'node:test';
import { go, page, press, problems, ROOT, stand, text, topIs } from './stand.test.ts';

stand();
beforeEach(() => { problems.length = 0; });

/** Fight on this page: calm hero, the combat screen gets frames itself. */
const fight = (): Promise<void> => page.evaluate(async () => {
  const w = window as any, m = w.__menu, { makeHud } = await import('/src/ui/hud/index.ts' as string), { openSettings } = await import('/src/ui/menu/index.ts' as string);
  const keys = w.__input.controls.keys, s = m.stage.world({ level: '1-2' }, (p: any) => { p.beacons.dusk = 1; });
  m.stage.explore(s, 4);
  const hud = makeHud(m.ui.root, { screens: m.kit.screens, notices: m.kit.notices, host: { label: (a: string) => w.__input.label(keys[a]), key: w.__input.label, project(_x: number, _y: number, _z: number, out: any) { out.x = innerWidth / 2; out.y = innerHeight / 2; out.seen = false; }, send() {}, settings: () => openSettings(m.kit, 'game'), quit: async () => {} } });
  hud.world(s);
  w.__hud = hud;
  w.__calm = () => { for (let i = 0; i < 300; i++) { s.w.tick++; hud.update(1 / 60); } };
  w.__calm();
});
/** Part opacity at rest, accounting for all parents. */
const dense = (): Promise<Record<string, number>> => page.evaluate(() => {
  (window as any).__calm();
  for (const a of document.getAnimations()) if (a.effect?.getComputedTiming().endTime !== Infinity) a.finish();
  return Object.fromEntries(['.potion', '.compass', '.life .bar'].map((q) => { let v = 1; for (let n = document.querySelector(q); n; n = n.parentElement) v *= Number(getComputedStyle(n).opacity); return [q, Math.round(v * 100)]; }));
});

test('slider from pause changes panel density in combat', async () => {
  await go('state=none');
  await fight();
  const shots: string[] = [], shot = async (): Promise<void> => { if (process.env.SHOTS) shots.push((await page.screenshot({ type: 'jpeg', quality: 90 })).toString('base64')); };
  assert.deepEqual(await dense(), { '.potion': 55, '.compass': 55, '.life .bar': 70 }, 'normal');
  await shot();
  for (const [key, want] of [['Home', { '.potion': 30, '.compass': 30, '.life .bar': 45 }], ['End', { '.potion': 100, '.compass': 100, '.life .bar': 100 }]] as const) {
    await page.evaluate(() => (window as any).__hud.pause());
    await topIs('pause');
    await page.locator('.pause button', { hasText: 'Settings' }).click();
    await topIs('settings');
    await page.locator('.settings [data-option=panels] input').focus();
    await press(key);
    assert.match(await text('.settings [data-option=panels]'), key === 'Home' ? /30\s?%$/ : /100\s?%$/);
    if (key === 'Home') { await page.evaluate(() => { for (const a of document.getAnimations()) if (a.effect?.getComputedTiming().endTime !== Infinity) a.finish(); }); await shot(); }
    await press('Escape');
    await topIs('pause');
    await press('Escape');
    await topIs('');
    await page.waitForSelector('.screen', { state: 'detached' });
    assert.deepEqual(await dense(), want, key);
    await shot();
  }
  assert.deepEqual(problems, []);
  if (process.env.SHOTS) {
    await page.setViewportSize({ width: 2560, height: 100 });
    await page.setContent(`<link rel="icon" href="data:,"><body style="margin:0;background:#000;display:grid;grid-template-columns:1fr 1fr;gap:8px">${shots.map((d) => `<img style="width:100%;display:block" src="data:image/jpeg;base64,${d}">`).join('')}`);
    await page.waitForFunction(() => [...document.images].every((n) => n.complete));
    await page.screenshot({ path: join(ROOT, 'shots/T35/panels.jpg'), type: 'jpeg', quality: 84, fullPage: true });
  }
});
