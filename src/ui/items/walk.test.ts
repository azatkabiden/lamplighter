// Tab walk over buttons of each state and label size on scale change.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { each, go, page, problems, shape, stand } from './stand.test.ts';

stand();

test('scale only enlarges: no label smaller than before', { timeout: 120_000 }, async () => {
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

test('every state: Tab reaches every button, focus visible, Esc closes', { timeout: 600_000 }, async () => {
  await each(async (s, page) => {
    await go(s.id, page);
    const lost = await page.evaluate(() => {
      // Selection redraws the sheet, so identify the button by its walk order.
      const all = (): HTMLElement[] => [...[...document.querySelectorAll('.screen')].at(-1)!.querySelectorAll('button')], got = new Set<number>(), bad: string[] = [];
      const want = all().flatMap((n, i) => (n.matches(':not(:disabled,[hidden],[tabindex="-1"])') && n.getClientRects().length ? [{ i, name: n.textContent, key: !!n.querySelector('.key') || n.matches('.charm-row') }] : []));
      // Two rounds: the right list changes following the left selection.
      for (let i = 0; i < want.length * 2; i++) {
        document.dispatchEvent(new KeyboardEvent('keydown', { code: 'Tab', bubbles: true, cancelable: true }));
        const a = document.activeElement as HTMLElement, r = a.getBoundingClientRect();
        got.add(all().indexOf(a));
        if (r.top < 0 || r.bottom > innerHeight || getComputedStyle(a, '::after').content === 'none') bad.push(`not visible: ${a.textContent}`);
      }
      // Artifact actions are replaced by the lens action while passing lenses: each has its own key. Spark's item charms are entered with Enter: keys.test.ts.
      return [...bad, ...want.filter((w) => !got.has(w.i) && !w.key).map((w) => `did not reach: ${w.name}`)];
    });
    assert.deepEqual(lost, [], s.id);
    const open = (): Promise<number> => page.evaluate(() => document.querySelectorAll('.screen:not(.leaving)').length), before = await open();
    await page.keyboard.press('Escape');
    assert.equal(await open(), before - 1, s.id);
  });
});

test('contrast: every label in shop, herbalist and gem cutter rows at least 4.5, row selected or not', { timeout: 120_000 }, async () => {
  const bad: string[] = [];
  let n = 0;
  for (const id of ['shop', 'shop-early', 'herbs', 'gems', 'gems-pick']) for (const scheme of ['plain', 'red-green', 'blue-yellow']) {
    await go(id, page, `&bare&calm&scheme=${scheme}`);
    for (const at of [0, 1]) {
      await page.locator('.ware').nth(at).focus();
      const words = await page.evaluate(() => { const row = document.activeElement!, box = row.getBoundingClientRect(); return [...row.querySelectorAll<HTMLElement>('b,small,.versus,b+span')].filter((e) => e.textContent).map((e) => { const r = e.getBoundingClientRect(); return { text: e.textContent!, color: getComputedStyle(e).color, x: r.left - box.left, y: r.top - box.top, w: r.width, h: r.height }; }); });
      // Background shot without labels: boards under each line differ.
      await page.addStyleTag({ content: '.ware:focus>*{visibility:hidden!important}' }).then((e) => e.evaluate((s) => { (s as HTMLElement).id = 'hush'; }));
      const shot = (await page.locator('.ware').nth(at).screenshot()).toString('base64');
      await page.evaluate(() => document.getElementById('hush')!.remove());
      const low = await page.evaluate(async ([shot, words]) => {
        const img = new Image();
        img.src = `data:image/png;base64,${shot}`;
        await img.decode();
        const c = Object.assign(document.createElement('canvas'), { width: img.width, height: img.height }), g = c.getContext('2d', { willReadFrequently: true })!;
        g.drawImage(img, 0, 0);
        const light = (rgb: number[]): number => { const [r, gr, b] = rgb.map((v) => { const x = v / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * gr + 0.0722 * b; };
        return words.map((w) => {
          const d = g.getImageData(Math.round(w.x), Math.round(w.y), Math.max(1, Math.round(w.w)), Math.max(1, Math.round(w.h))).data, all: number[] = [];
          for (let i = 0; i < d.length; i += 16) all.push(light([d[i], d[i + 1], d[i + 2]]));
          // Nine pixels of ten darker than this: one light board streak doesn't hide a letter.
          all.sort((a, b) => a - b);
          const ink = light(w.color.match(/[\d.]+/g)!.slice(0, 3).map(Number)), back = all[Math.floor(all.length * 0.9)];
          return [w.text, (Math.max(ink, back) + 0.05) / (Math.min(ink, back) + 0.05)] as const;
        });
      }, [shot, words] as const);
      for (const [text, v] of low) { n++; if (v < 4.5) bad.push(`${id} ${scheme} ${at}: ${text} ${v.toFixed(2)}`); }
    }
  }
  assert.deepEqual(bad, []);
  assert.ok(n > 80, `labels ${n}`);
  assert.deepEqual(problems, []);
});
