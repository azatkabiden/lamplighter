// Parts kit in real Chromium: keyboard and mouse with real input, screen stack, messages.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { flat, focused, go, page, press, problems, run, stand, stopped, text, top } from './stand.test.ts';

stand('kit');

test('Escape asks the screen itself first, with real input too', async () => {
  await go('state=kit');
  const got = await run((ui) => {
    const { panel, button } = ui.parts, keys: string[] = [];
    (window as any).__keys = keys;
    ui.screens.show({ id: 'own', root: panel({ title: 'Own', body: [button({ label: 'Yes', onPress() {} })] }), onKey(e: KeyboardEvent) { keys.push(e.code); return keys.length < 2; } });
    return ui.screens.top.id;
  });
  assert.equal(got, 'own');
  await press('Escape');
  assert.equal(await top(), 'own', 'the screen took Escape');
  await press('Escape');
  assert.equal(await top(), 'kit', 'declined: closed');
  assert.deepEqual(await run(() => (window as any).__keys), ['Escape', 'Escape'], 'asked once each');
});

test('focus is not lost: a button dimmed under a question, a list row redrawn', async () => {
  await go('state=kit');
  await run((ui) => {
    const { panel, button, confirm } = ui.parts, all = ['One', 'Two', 'Three'].map((label) => button({ label, onPress: () => { void confirm(ui.screens, { title: label, text: '', yes: 'Yes' }); } }));
    (window as any).__b = all;
    ui.screens.show({ id: 'own', root: panel({ title: 'Own', body: all }), first: () => all[1] });
  });
  await press('Enter');
  await run(() => { (window as any).__b[1].disabled = true; });
  await press('Escape');
  assert.match(await focused(), /Three/, 'the neighbor live button');
  // At once, without waiting a frame: the next press mustn't go into a disabled one.
  assert.match(await run(async () => { (window as any).__b[1].disabled = false; (window as any).__b[2].disabled = true; await null; await null; return document.activeElement!.textContent!; }), /Two|One/, 'dimmed under focus on an open screen');
  await run(() => { (window as any).__b[1].remove(); (window as any).__b[2].remove(); });
  assert.match(await focused(), /One/);
  await run((ui) => {
    const { panel, button, list, el } = ui.parts, l = list({ key: (r: any) => r.id, stamp: (r: any) => String(r.n), label: 'Rows', empty: 'Empty', row: (r: any) => el('div', 'line', button({ label: `minus ${r.id}`, onPress() {} }), button({ label: `plus ${r.id} ${r.n}`, onPress() {} })) });
    l.set([{ id: 'é', n: 1 }, { id: 'b', n: 1 }]);
    (window as any).__l = l;
    ui.screens.show({ id: 'rows', root: panel({ title: 'Rows', body: [l.root] }), first: () => l.root.querySelectorAll('button')[3] });
  });
  await run(() => (window as any).__l.set([{ id: 'é', n: 1 }, { id: 'b', n: 2 }]));
  assert.equal(flat(await focused()), 'plus b 2');
  await run(() => (window as any).__l.set([{ id: 'é', n: 1 }]));
  assert.equal(flat(await focused()), 'plus é 1');
  await run(() => { const l = (window as any).__l; l.set([{ id: 'é', n: 1 }, { id: 'b', n: 1 }, { id: 'v', n: 1 }]); l.root.querySelectorAll('button')[2].focus(); l.set([{ id: 'b', n: 2 }, { id: 'v', n: 1 }]); });
  assert.equal(flat(await focused()), 'minus b', 'same button of the same row, though there are fewer rows');
});

test('clicking a dimmed button and outside buttons does not drop focus', async () => {
  await go('state=kit');
  await run((ui) => { const { panel, button } = ui.parts; ui.screens.show({ id: 'own', root: panel({ title: 'Own', body: [button({ label: 'One', onPress() {} }), button({ label: 'Two', note: 'forbidden', disabled: true, onPress() {} }), button({ label: 'Three', onPress() {} })] }), first: () => document.querySelectorAll<HTMLElement>('[data-screen=own] button')[2] }); });
  for (const spot of ['button >> nth=1', 'h2']) {
    const r = (await page.locator(`[data-screen=own] ${spot}`).boundingBox())!;
    await page.mouse.click(r.x + r.width / 2, r.y + r.height / 2);
    await page.waitForFunction(() => document.activeElement?.textContent === 'Three', undefined, { timeout: 2000 }).catch(() => {});
    assert.equal(await focused(), 'Three', spot);
  }
  // Key before timer: walk is still from the old place.
  assert.equal(await run(() => { (document.activeElement as HTMLElement).blur(); document.dispatchEvent(new KeyboardEvent('keydown', { code: 'Tab', shiftKey: true, bubbles: true })); return document.activeElement!.textContent; }), 'One');
  await press('Tab');
  await press('Tab');
  assert.equal(await focused(), 'One');
});

test('a screen without buttons scrolls with arrows', async () => {
  await go('state=kit');
  await run((ui) => { const { panel, el } = ui.parts; ui.screens.show({ id: 'read', root: panel({ title: 'Letter', body: Array.from({ length: 60 }, (_, i) => el('p', '', `Line ${i}`)) }) }); });
  const at = (): Promise<number> => run(() => document.querySelector('[data-screen=read] .body')!.scrollTop);
  await press('ArrowDown');
  assert.ok((await at()) > 100);
  await press('KeyW');
  assert.equal(await at(), 0);
});

test('empty slot: its own grid cell, keyboard focus, press', async () => {
  await go('state=kit');
  const size = await run((ui) => {
    const { panel, emptyTile, el } = ui.parts, tiles = [emptyTile('Empty', undefined, () => { (window as any).__n = 'yes'; }), emptyTile('Closed', 'lock')];
    ui.screens.show({ id: 'own', root: panel({ title: 'Slots', body: [el('div', 'list grid', ...tiles)] }) });
    tiles[0].parentElement.style.width = '200px';
    return tiles.map((t: HTMLElement) => [t.offsetWidth, t.offsetHeight, t === document.activeElement, t.offsetTop === tiles[0].offsetTop]);
  });
  assert.deepEqual(size, [[60, 60, true, true], [60, 60, false, true]]);
  await press('Enter');
  assert.equal(await run(() => (window as any).__n), 'yes');
});

test('hover tooltip does not cover neighbors or target', async () => {
  await go('state=kit-paper');
  for (const n of [0, 5, 15, 16, 20]) {
    const was = await focused();
    await page.locator('.list.grid .tile').nth(n).hover();
    await page.waitForFunction((i) => document.querySelectorAll('.list.grid .tile')[i].hasAttribute('aria-describedby'), n);
    const over = await run(() => { const t = document.querySelector('.tip')!.getBoundingClientRect(); return [...document.querySelector('.list.grid')!.children].filter((c) => { const r = c.getBoundingClientRect(); return Math.min(r.right, t.right) - Math.max(r.left, t.left) > 1 && Math.min(r.bottom, t.bottom) - Math.max(r.top, t.top) > 1; }).length; });
    assert.equal(over, 0, `item ${n}`);
    assert.equal(await page.locator('.tip').count(), 1);
    assert.equal(await focused(), was, 'hover does not move focus');
  }
});

test('color scheme changes rim and arrow', async () => {
  const look = async (scheme: string): Promise<string[]> => { await go(`state=results-win&scheme=${scheme}`); return run(() => { const ui = document.querySelector('.ui')!, s = getComputedStyle(ui); return [s.getPropertyValue('--m-nest-legendary'), s.getPropertyValue('--m-nest-rare'), getComputedStyle(document.querySelector('.trend path')!).fill, s.getPropertyValue('--m-boards').slice(0, 200)]; }); };
  const plain = await look('plain'), blue = await look('blue-yellow'), red = await look('red-green');
  assert.deepEqual(plain.map((v, i) => v === blue[i]), [false, false, false, true]);
  assert.notEqual(plain[2], red[2]);
});

/** Screen 'own' of buttons, presses into window.__n. Returns each one's position. */
const own = (o: { labels: string[]; hold?: number; guard?: number; closable?: boolean }): Promise<{ x: number; y: number }[]> => run((ui, a) => {
  const { panel, button } = ui.parts, log: string[] = ((window as any).__n = []);
  const all = a.labels.map((label: string) => button({ label, hold: a.hold, onPress: () => log.push(label) }));
  ui.screens.show({ id: 'own', root: panel({ title: 'Own', body: all }), guard: a.guard, closable: a.closable });
  return all.map((b: HTMLElement) => { const r = b.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
}, o);
const pressed = (): Promise<string[]> => run(() => (window as any).__n);

test('question over question: each has its own answer; a double click does not hit “yes”', () => stopped('state=kit', async (pass) => {
  const answers = (): Promise<unknown[]> => run(() => (window as any).__a);
  await run((ui) => { const a: unknown[] = ((window as any).__a = ['is waiting', 'is waiting']); for (const i of [0, 1]) ui.parts.confirm(ui.screens, { title: `Question ${i}`, text: 'Sure?', yes: 'Yes' }).then((v: boolean) => { a[i] = v; }); });
  assert.deepEqual(await answers(), ['is waiting', 'is waiting']);
  await press('ArrowRight', 'Enter');
  assert.deepEqual(await answers(), ['is waiting', true]);
  assert.match(await focused(), /Never mind/);
  await press('Enter');
  assert.deepEqual(await answers(), [false, true]);
  // Button exactly where the question will put its "yes".
  await pass(100);
  await run((ui) => { void ui.parts.confirm(ui.screens, { title: 'Delete?', text: '', yes: 'Yes' }); for (const a of document.getAnimations()) if (a.effect!.getComputedTiming().endTime !== Infinity) a.finish(); });
  const yes = (await page.locator('.screen:last-child .button.main').boundingBox())!, x = yes.x + yes.width / 2, y = yes.y + yes.height / 2;
  await press('Escape');
  await pass(100);
  await run((ui, r) => {
    const { button, confirm } = ui.parts, b = button({ label: 'Delete', onPress() { void confirm(ui.screens, { title: 'Delete?', text: '', yes: 'Yes' }).then((v: boolean) => { (window as any).__a = [v]; }); } });
    b.style.cssText = `position:fixed;left:${r.x}px;top:${r.y}px;width:${r.width}px;height:${r.height}px`;
    ui.screens.show({ id: 'del', root: b });
    (window as any).__a = ['is waiting'];
  }, yes);
  await pass(100);
  await page.mouse.dblclick(x, y);
  assert.deepEqual([await answers(), (await top()).slice(0, 7)], [['is waiting'], 'confirm']);
  await pass(400);
  await page.mouse.click(x, y);
  assert.deepEqual(await answers(), [true], 'an ordinary click hits');
}));

test('hold: released early, held, numpad Enter; label and effect change', () => stopped('state=kit', async (pass) => {
  await own({ labels: ['Erase'], hold: 0.3 });
  for (const key of ['Enter', 'NumpadEnter', 'Space']) {
    const was = (await pressed()).length;
    await page.keyboard.down(key); await pass(299); await page.keyboard.up(key); await pass(300);
    assert.equal((await pressed()).length, was, `${key}: released early`);
    await page.keyboard.down(key); await pass(301); await page.keyboard.up(key);
    assert.equal((await pressed()).length, was + 1, key);
  }
  await run(() => { (window as any).__h = document.querySelector('[data-screen=own] button'); });
  await run(() => (window as any).__h.set({ label: 'Delete', note: '7 items', key: 'X' }));
  assert.equal(flat(await focused()), 'Delete7 itemsX');
  await run(() => (window as any).__h.set({ note: '', disabled: true }));
  assert.equal(await run(() => { const b = (window as any).__h; return `${b.textContent} ${b.disabled}`; }), 'DeleteX true');
}));

test('mouse hold: moved off or released early, right button does not hold', () => stopped('state=kit', async (pass) => {
  const [at] = await own({ labels: ['Erase'], hold: 0.3 });
  await page.mouse.move(at.x, at.y);
  await page.mouse.down(); await pass(301);
  assert.deepEqual(await pressed(), ['Erase'], 'held');
  await page.mouse.up();
  await page.mouse.down(); await pass(200); await page.mouse.up(); await pass(300);
  assert.equal((await pressed()).length, 1, 'released early');
  await page.mouse.down(); await pass(200); await page.mouse.move(5, 5); await pass(300); await page.mouse.up();
  assert.equal((await pressed()).length, 1, 'cursor moved off');
  await page.mouse.move(at.x, at.y);
  await page.mouse.down({ button: 'right' }); await pass(400); await page.mouse.up({ button: 'right' });
  assert.equal((await pressed()).length, 1, 'right button');
}));

test('a screen popped up by itself: no click, key or hold counts before the delay', () => stopped('state=kit', async (pass) => {
  const [at] = await own({ labels: ['One'], guard: 500 });
  await pass(499);
  await page.mouse.click(at.x, at.y); await press('Enter', 'Escape');
  assert.deepEqual([await pressed(), await top()], [[], 'own']);
  await pass(1);
  await page.mouse.click(at.x, at.y); await press('Enter');
  assert.deepEqual(await pressed(), ['One', 'One']);
  await press('Escape');
  await pass(100);
  const [hold] = await own({ labels: ['Hold'], guard: 500, hold: 0.3 });
  await page.mouse.move(hold.x, hold.y);
  await page.mouse.down(); await pass(490); await page.mouse.up();
  assert.deepEqual(await pressed(), [], 'the hold started before the delay');
}));

test('Enter held from combat does not press the button', async () => {
  await go('state=kit');
  await page.keyboard.down('Enter');
  await own({ labels: ['One'] });
  // Second and third down: hold repeat.
  await page.keyboard.down('Enter'); await page.keyboard.down('Enter');
  assert.deepEqual(await pressed(), []);
  await page.keyboard.up('Enter');
  await press('Enter');
  assert.deepEqual(await pressed(), ['One']);
});

test('closing: cannot close by key, the lower closes by name, the upper stays', async () => {
  await go('state=kit');
  await own({ labels: ['One'], closable: false });
  await press('Escape');
  assert.equal(await top(), 'own', 'closable: false');
  assert.equal(await run((ui) => ui.screens.menu('pause')), true, 'key consumed');
  assert.equal(await top(), 'own');
  await run((ui) => { ui.screens.show({ id: 'over', root: ui.parts.panel({ title: 'Upper', body: [ui.parts.button({ label: 'Top', onPress() {} })] }) }); ui.screens.close('own'); ui.screens.close('nobody'); });
  assert.deepEqual([await top(), await focused(), await run(() => [...document.querySelectorAll('.screen:not(.leaving)')].map((n) => (n as HTMLElement).dataset.screen))], ['over', 'Top', ['kit', 'over']]);
  await press('Escape');
  assert.equal(await top(), 'kit');
  assert.ok(await run(() => document.activeElement!.closest('[data-screen=kit]')), 'focus returned to the live screen');
});

test('messages: a repeat updates the old and restarts its time, key without Ctrl', () => stopped('state=kit', async (pass) => {
  const show = (words: string): Promise<void> => run((ui, t) => { (window as any).__n ??= []; ui.notices.show({ id: 'n', text: t, time: 5, action: { label: 'Undo', code: 'KeyZ', onPress: () => (window as any).__n.push(t) } }); }, words);
  const all = (): Promise<string[]> => run(() => [...document.querySelectorAll('.notice .words')].map((n) => n.textContent!));
  await show('First'); await pass(3000); await show('Second');
  assert.deepEqual(await all(), ['Second']);
  await pass(3000);
  assert.deepEqual(await all(), ['Second'], "the first's time does not remove the second");
  for (const mod of ['Control', 'Alt', 'Meta']) await press(`${mod}+KeyZ`);
  assert.deepEqual([await all(), await pressed()], [['Second'], []], 'Ctrl+Z is not ours');
  await press('KeyZ');
  assert.deepEqual([await all(), await pressed()], [[], ['Second']]);
  await show('Third'); await pass(5001);
  assert.deepEqual(await all(), []);
}));

test('slider, toggle and tabs: WASD, arrows, what the screen reader hears', async () => {
  await go('state=kit');
  await run((ui) => {
    const { panel, slider, toggle, tabs } = ui.parts, log: unknown[] = ((window as any).__n = []), on = (v: unknown): void => void log.push(v);
    ui.screens.show({ id: 'own', root: panel({ title: 'Own', body: [
      tabs({ label: 'Sections', value: 'b', items: [{ id: 'a', label: 'F' }, { id: 'b', label: 'B' }, { id: 'c', label: 'D' }], onChange: on }),
      slider({ label: 'Sound', min: 0, max: 100, step: 5, value: 50, show: (v: number) => `${v}%`, onChange: on }), toggle({ label: 'Aim assist', value: false, onChange: on })] }) });
  });
  const at = (q: string): Promise<void> => page.locator(`[data-screen=own] ${q}`).focus();
  await at('input');
  await press('KeyD', 'KeyD', 'KeyA', 'ArrowRight');
  assert.deepEqual(await pressed(), [55, 60, 55, 60]);
  assert.equal(await page.locator('[data-screen=own] input').getAttribute('aria-valuetext'), '60%');
  await at('.toggle');
  const said = (): Promise<string | null> => page.locator('[data-screen=own] .toggle').getAttribute('aria-checked');
  assert.equal(await said(), 'false');
  await press('Enter');
  assert.deepEqual([await said(), (await pressed()).at(-1), await text('[data-screen=own] .toggle .value')], ['true', true, 'Yes']);
  const tabs = (): Promise<string[]> => run(() => [...document.querySelectorAll('[data-screen=own] .tab')].map((b) => `${b.textContent} ${b.getAttribute('aria-selected')} ${(b as HTMLElement).tabIndex}`));
  assert.deepEqual(await tabs(), ['F false -1', 'B true 0', 'D false -1']);
  await at('.tab >> nth=1');
  await press('KeyD');
  assert.deepEqual([await tabs(), await focused(), (await pressed()).at(-1)], [['F false -1', 'B false -1', 'D true 0'], 'D', 'c']);
  await press('ArrowRight');
  assert.equal(await focused(), 'F', 'around the loop');
});

test('“less motion”: by setting and by system nothing moves', async () => {
  const moving = (): Promise<string[]> => run((ui) => {
    ui.screens.show({ id: 'own', root: ui.parts.panel({ title: 'Own', body: [ui.parts.button({ label: 'One', onPress() {} })] }) });
    ui.notices.show({ id: 'n', text: 'One', time: 0 });
    return document.getAnimations().filter((a) => ((a.effect as KeyframeEffect).target as Element).closest('[data-screen=own],.notice')).map((a) => (a as CSSAnimation).animationName).filter((n) => /^ui-(in|fade)$/.test(n)).sort();
  });
  await go('state=kit');
  assert.deepEqual(await moving(), ['ui-fade', 'ui-in', 'ui-in'], 'normally screen and message slide in');
  await go('state=kit&calm');
  assert.deepEqual(await moving(), []);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await go('state=kit');
  assert.deepEqual(await moving(), [], 'system setting');
  await page.emulateMedia({ reducedMotion: null });
});

test('a button with an unknown icon stands without it', async () => {
  await go('state=kit');
  assert.equal(await run((ui) => { const { button, svg, icons } = ui.parts; const odd = button({ label: 'Yes', icon: 'nope', onPress() {} }); return `${odd.textContent}|${odd.children.length}|${svg(icons.nope).textContent}|${button({ label: 'Yes', icon: 'lamp', onPress() {} }).querySelectorAll('svg').length}`; }), 'Yes|1||1');
  assert.deepEqual(problems, []);
});
