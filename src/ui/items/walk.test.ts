// Ход Tab по кнопкам каждого состояния и размер надписей при смене масштаба.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { each, go, page, problems, shape, stand } from './stand.test.ts';

stand();

test('масштаб только увеличивает: ни одна надпись не мельче прежней', { timeout: 120_000 }, async () => {
  for (const id of ['bag-full', 'charms-full', 'relics', 'chest-full', 'forge', 'melt', 'scrap', 'shop', 'gems', 'gems-pick']) {
    await go(id);
    let was: number[] = [];
    for (const scale of [0.8, 0.9, 1, 1.1, 1.15, 1.2, 1.3, 1.4]) {
      await shape(page, [1280, 720, scale, false]);
      const now = await page.evaluate(() => [...document.querySelectorAll('.screen h2,.screen h3,.screen p,.screen b,.screen small,.screen .label')].map((e) => parseFloat(getComputedStyle(e).fontSize) * ((e as any).currentCSSZoom ?? 1)));
      assert.deepEqual(now.filter((v, i) => v < (was[i] ?? 0) - 0.05), [], `${id} ${scale}`);
      was = now;
    }
  }
  await page.setViewportSize({ width: 1280, height: 720 });
});

test('каждое состояние: до каждой кнопки доходит Tab, выбор виден, Esc закрывает', { timeout: 600_000 }, async () => {
  await each(async (s, page) => {
    await go(s.id, page);
    const lost = await page.evaluate(() => {
      // Выбор перерисовывает лист, поэтому кнопку узнаём по месту в порядке хода.
      const all = (): HTMLElement[] => [...[...document.querySelectorAll('.screen')].at(-1)!.querySelectorAll('button')], got = new Set<number>(), bad: string[] = [];
      const want = all().flatMap((n, i) => (n.matches(':not(:disabled,[hidden],[tabindex="-1"])') && n.getClientRects().length ? [{ i, name: n.textContent, key: !!n.querySelector('.key') || n.matches('.charm-row') }] : []));
      // Два круга: список справа меняется вслед за выбором слева.
      for (let i = 0; i < want.length * 2; i++) {
        document.dispatchEvent(new KeyboardEvent('keydown', { code: 'Tab', bubbles: true, cancelable: true }));
        const a = document.activeElement as HTMLElement, r = a.getBoundingClientRect();
        got.add(all().indexOf(a));
        if (r.top < 0 || r.bottom > innerHeight || getComputedStyle(a, '::after').content === 'none') bad.push(`не видно: ${a.textContent}`);
      }
      // Дела артефакта сменяются делом линзы, пока идёшь мимо линз: у каждого есть своя клавиша. К чарам вещи у Искры входят Вводом: keys.test.ts.
      return [...bad, ...want.filter((w) => !got.has(w.i) && !w.key).map((w) => `не дошёл: ${w.name}`)];
    });
    assert.deepEqual(lost, [], s.id);
    const open = (): Promise<number> => page.evaluate(() => document.querySelectorAll('.screen:not(.leaving)').length), before = await open();
    await page.keyboard.press('Escape');
    assert.equal(await open(), before - 1, s.id);
  });
});
