// Случайные нажатия по всем экранам: вещи и угольки целы.
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { int, makeRng, pick } from '../../core/rng.ts';
import type { Item } from '../../core/types.ts';
import { scrapValue, transferCost, upgradeCost } from '../../data/formulas.ts';
import type { Look, Sent } from './page/index.ts';
import { priceRecut } from './why.ts';
import { focused, go, page, press, problems, sent, stand, top } from './stand.test.ts';

stand();
beforeEach(() => { problems.length = 0; });

/** Что должно остаться после команды: ни одной лишней или пропавшей вещи, ни одного лишнего уголька. */
function check(x: Sent): string {
  const { c, before: a, after: b } = x, old = new Map(a.items.map((it) => [it.uid, it as Item])), ids = b.items.map((it) => it.uid);
  if (new Set(ids).size !== ids.length) return 'вещь удвоилась';
  const gone = a.items.filter((it) => !ids.includes(it.uid)).map((it) => it.uid).sort(), came = ids.filter((uid) => !old.has(uid)), paid = a.embers - b.embers, is = (l: Look): string => JSON.stringify(l);
  if (b.worn.some((uid) => uid && !ids.includes(uid))) return 'надета вещь, которой нет';
  if (is(a) === is(b)) return '';
  let lost: string[] = [], price = 0, plus = 0;
  if (c.type === 'scrapCommit' || (c.type === 'scrap' && gone.length)) { lost = [...a.waits].sort(); price = -lost.reduce((v, uid) => v + scrapValue(old.get(uid)!), 0); }
  else if (c.type === 'upgrade') price = a.free ? 0 : upgradeCost(old.get(c.uid)!.power, old.get(c.uid)!.upgrades);
  else if (c.type === 'transfer') { lost = [c.from]; price = transferCost(old.get(c.legend)!.power, old.get(c.from)!.power); }
  else if (c.type === 'recut') price = priceRecut(old.get(c.uid)!);
  else if (c.type === 'buy') { price = (c.index < a.shop!.items.length ? a.shop!.items[c.index] : a.shop!.artifact)!; plus = c.index < a.shop!.items.length ? 1 : 0; }
  else if (c.type === 'refreshShop') price = a.shop!.refresh;
  if (gone.join() !== lost.join()) return `пропало ${gone}, ждали ${lost}`;
  if (came.length !== plus) return `появилось ${came.length}, ждали ${plus}`;
  return paid === price ? '' : `угольков ушло ${paid}, ждали ${price}`;
}

test('случайные нажатия: вещи и угольки не теряются и не удваиваются, выбор не пропадает', { timeout: 120_000 }, async () => {
  const KEYS = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter', 'Enter', 'Space', 'Tab', 'KeyE', 'KeyE', 'KeyX', 'KeyF', 'KeyC', 'KeyR', 'KeyG', 'KeyZ', 'Digit1', 'Digit2', 'Digit3', 'PageDown', 'Escape'];
  const done = new Map<string, number>();
  for (const [n, id] of ['bag-full', 'chest', 'chest-full', 'forge', 'melt', 'scrap', 'shop', 'gems', 'charms', 'relics', 'herbs'].entries()) {
    const r = makeRng(n + 1, 'mash');
    await go(id, page, '');
    const screen = await top();
    let act = '';
    for (let i = 0; i < 160; i++) {
      if (!(await top())) await page.evaluate((v) => (window as any).__ui.items.open(v), screen);
      const way = int(r, 0, 9);
      const key = pick(r, KEYS), x = int(r, 40, 1240), y = int(r, 50, 700);
      act = way < 7 ? key : `${way < 9 ? 'щелчок' : 'двойной'} ${x},${y}`;
      if (way < 7) await press(key); else await page.mouse.click(x, y, { clickCount: way < 9 ? 1 : 2 });
      if (await top()) assert.notEqual(await focused(), '', `${id}, шаг ${i}, ${act}: выбор пропал`);
    }
    for (const x of await sent()) { done.set(x.c.type, (done.get(x.c.type) ?? 0) + 1); assert.equal(check(x), '', `${id}: ${JSON.stringify(x.c)}`); }
  }
  console.log(`команд: ${[...done].map(([k, v]) => `${k} ${v}`).join(', ')}`);
  assert.ok(done.size >= 12, 'случай дошёл до разных команд');
  assert.deepEqual(problems, []);
});
