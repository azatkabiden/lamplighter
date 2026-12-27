// Shared layout check: in place, no smaller than 14, doesn't cover hero, foes and shelf. layout-*.test.ts call it, each in its own process.
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { go, page, problems, run, shape } from './stand.test.ts';

const SHOTS = process.env.SHOTS;
const SHAPES: [width: number, height: number, scale: number, large: boolean][] = [[1024, 600, 1, false], [1280, 720, 1, false], [1280, 720, 1.2, false], [1280, 720, 1.4, true], [1728, 1117, 1, false], [2560, 1440, 1, false], [1024, 600, 1.4, true]];

/** Spilled, clipped, small, covered hero, nearby foe or a combat screen part. */
const broken = (): Promise<{ bad: string[]; seen: string }> => run((ui) => {
  for (const a of document.getAnimations()) if (a.effect?.getComputedTiming().endTime !== Infinity) a.finish();
  const bad: string[] = [], list = [...document.querySelectorAll<HTMLElement>('.talk-hint,.talk-line,.talk-chat')].filter((n) => n.getClientRects().length && getComputedStyle(n).visibility !== 'hidden');
  const cross = (a: any, b: any): boolean => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
  for (const box of list) {
    const r = box.getBoundingClientRect(), chat = box.matches('.talk-chat');
    if (r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight) bad.push('off window');
    if (!chat) {
      if (box.scrollWidth > box.clientWidth + 1) bad.push('wider than itself');
      for (const q of ['.weapons', '.life', '.arts', '.compass', '.purse', '.boss', '.herald', '.notice', '.find', '.prompt', '.status', '.dodges']) for (const o of document.querySelectorAll(q)) if (o.getClientRects().length && getComputedStyle(o).visibility !== 'hidden' && cross(r, o.getBoundingClientRect())) bad.push(`covered ${q}`);
      for (const b of ui.bodies()) if (cross(r, b)) bad.push(`covered: ${b.name}`);
    }
    const walk = document.createTreeWalker(box, NodeFilter.SHOW_TEXT), range = document.createRange();
    while (walk.nextNode()) {
      const n = walk.currentNode, t = n.textContent!.trim();
      range.selectNodeContents(n);
      const w = range.getBoundingClientRect();
      if (!t || !w.width) continue;
      if (w.left < r.left || w.right > r.right || w.top < r.top - 1 || w.bottom > r.bottom + 1) bad.push(`wider than frame: ${t}`);
      if (parseFloat(getComputedStyle(n.parentElement!).fontSize) < 14) bad.push(`small: ${t}`);
      if (/[{}]|undefined/.test(t)) bad.push(`not substituted: ${t}`);
    }
  }
  return { bad, seen: list.map((n) => n.className.split(' ').find((c) => c.startsWith('talk-'))).join() };
});

/** Runs states whose name matched across all windows. SHOTS=folder puts there a frame per state and window. */
export async function layout(which: RegExp): Promise<void> {
  await go('hint-walk');
  const ids = (await page.evaluate(() => (window as any).__states as string[])).filter((id) => which.test(id)), wrong: string[] = [];
  if (SHOTS) mkdirSync(resolve(SHOTS), { recursive: true });
  for (const id of ids) {
    await go(id);
    const want = id === 'unlock-wait' ? '' : id.startsWith('hint') ? 'talk-hint' : id.startsWith('chat') ? 'talk-chat' : 'talk-line';
    for (const [width, height, scale, large] of SHAPES) {
      const name = `${id}-${width}-${Math.round(scale * 100)}`;
      await shape(width, height, scale, large);
      const { bad, seen } = await broken();
      wrong.push(...bad.map((b) => `${name}: ${b}`));
      if (seen !== want) wrong.push(`${name}: screen shows “${seen}” instead of “${want}”`);
      if (SHOTS) await page.screenshot({ path: join(resolve(SHOTS), `${name}.jpg`), type: 'jpeg', quality: 85 });
    }
    await page.setViewportSize({ width: 1280, height: 720 });
  }
  assert.deepEqual(wrong, []);
  assert.deepEqual(problems, []);
}
