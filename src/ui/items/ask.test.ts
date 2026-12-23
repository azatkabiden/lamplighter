// Дорогая вещь перед разбором спрашивает. События мира, раскладка, живой герой.
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { data } from '../../data/index.ts';
import { scrapValue } from '../../data/formulas.ts';
import { aim, deed, focused, go, kinds, page, press, problems, prof, run, sent, stand, text, tile, top, waiting } from './stand.test.ts';

stand();
beforeEach(() => { problems.length = 0; });

/** Сделать вещь с Силой 18 дорогой. */
const dress = (how: 'upgrades' | 'level' | 'legend'): Promise<void> => run((ui, how) => { const it = ui.sim.w.profile.bag.find((o: any) => o.power === 18); if (how === 'upgrades') it.upgrades = 1; else if (how === 'level') Object.assign(it.charms[0], { pick: 0, level: 1 }); else { it.rarity = 'legendary'; it.legend = 'forge'; } ui.items.refresh(); }, how);

test('легендарная, улучшенная или с очками чар: вопрос, выбор на отказе, Tab и Esc ничего не разбирают', async () => {
  for (const [how, words] of [['upgrades', 'улучшена +1'], ['level', 'в чарах 1 очко'], ['legend', 'легендарная']] as const) for (const [screen, out] of [['bag', 'Tab'], ['bag', 'Escape'], ['chest', 'Escape']] as const) {
    const it = `${how} ${screen} ${out}`;
    await go(screen, page, '');
    await dress(how);
    await aim(18);
    const was = await prof(), uid = was.bag.find((o) => o.power === 18)!.uid, price = scrapValue(was.bag.find((o) => o.power === 18)!);
    await kinds();
    await press('KeyX');
    assert.equal(await top(), 'items-ask', it);
    assert.equal(await focused(), 'Не надо', it);
    assert.match(await text('.panel.small p'), new RegExp(`» исчезнет: ${words.replace('+', '\\+')}\\. Получишь ${price} угол[а-яё]+${how === 'level' ? ', очки чар вернутся' : ''}\\.$`), it);
    await press('Enter');
    assert.equal(await top(), screen, it);
    await press('KeyX', out, 'Escape', 'Escape');
    assert.deepEqual(await kinds(), [], `${it}: ни одной команды`);
    assert.ok((await prof()).bag.some((o) => o.uid === uid), it);
    assert.equal((await prof()).embers, was.embers, it);
  }
  await go('bag');
  await dress('legend');
  await aim(18);
  await press('KeyX', 'ArrowRight', 'Enter');
  assert.equal((await waiting()).length, 1, 'согласился: ждёт разбора');
  assert.match(await text('.undo'), /Вернуть/);
  await press('KeyZ');
  assert.equal((await waiting()).length, 0, 'и ещё можно вернуть');
});

test('обычная и редкая без вложений разбираются одной клавишей', async () => {
  for (const power of [18, 37]) { await go('bag'); await aim(power); await press('KeyX'); assert.equal(await top(), 'bag'); assert.equal((await waiting()).length, 1); }
});

test('кузница: один вопрос на весь список, дорогие названы, отметки после отказа целы', async () => {
  await go('scrap');
  await run((ui) => { const { bag, worn } = ui.sim.w.profile, own = Object.values(worn); let n = 0; for (const it of bag) if (!it.locked && !own.includes(it.uid) && it.rarity === 'common' && n < 5) { it.upgrades = 1; it.invested = 1000 * ++n; } ui.items.refresh(); });
  const marked = await page.locator('.marked').count(), p = await prof(), dear = p.bag.filter((it) => it.upgrades === 1).sort((a, b) => scrapValue(b) - scrapValue(a));
  assert.equal(dear.length, 5);
  await sent();
  await press('KeyE');
  assert.equal(await top(), 'items-ask');
  const words = await text('.panel.small p'), names = [...words.matchAll(/«(.+?)»/g)].map((m) => m[1]);
  assert.match(words, /^Исчезнет 14 вещей, среди них дорогие: .* и ещё 2\. Получишь/);
  assert.equal(names.length, 3);
  assert.equal(names[0], data[dear[0].slot][dear[0].family].name, 'самая дорогая первой');
  await press('Enter');
  assert.equal(await page.locator('.marked').count(), marked);
  assert.deepEqual(await kinds(), []);
  await press('KeyE', 'ArrowRight', 'Enter');
  assert.deepEqual((await sent()).map((x) => [x.c.type, (x.c as { uids: string[] }).uids.length]), [['scrap', 14]]);
  assert.equal(await page.locator('.marked').count(), 0);
});

test('мир сменился под вопросом о разборе: ничего не разбирает и говорит об этом', async () => {
  for (const change of ['bag.splice(bag.indexOf(it), 1)', 'it.invested += 5000', 'it.locked = true']) {
    await go('bag');
    await dress('legend');
    await aim(18);
    await press('KeyX');
    await kinds();
    await run((ui, code) => { const bag = ui.sim.w.profile.bag, it = bag.find((o: any) => o.power === 18); new Function('bag', 'it', code)(bag, it); ui.items.refresh(); }, change);
    await press('ArrowRight', 'Enter');
    assert.deepEqual(await kinds(), [], change);
    assert.match(await text('.notice'), /всё изменилось|Под замком/, change);
  }
});

test('метка «новое» уходит, когда от вещи отвернулись, и не раньше', async () => {
  await go('bag');
  const first = await tile(35).locator('.fresh').count();
  assert.equal(first, 1);
  await aim(35);
  assert.equal(await tile(35).locator('.fresh').count(), 1, 'пока смотришь, метка видна');
  await sent();
  await aim(33);
  assert.equal(await tile(35).locator('.fresh').count(), 0);
  assert.deepEqual((await sent()).map((x) => x.c.type), ['seen']);
});

test('Ctrl+F и другие сочетания не ставят замок и не разбирают', async () => {
  await go('bag');
  await aim(18);
  for (const k of ['Control+KeyF', 'Alt+KeyF', 'Meta+KeyF', 'Control+KeyX']) await press(k);
  assert.deepEqual(await kinds(), []);
  assert.equal(await top(), 'bag');
});

test('повозка: счёт находок на новом месте начинается заново', async () => {
  await go('bag');
  const drop = (): Promise<void> => run((ui) => ui.items.event({ type: 'pickup', wagon: true }));
  await drop(); await drop();
  assert.match(await text('.notice'), /2 вещи ждут в повозке/);
  await run((ui) => ui.move());
  assert.equal(await text('.notice'), '', 'старое сообщение ушло');
  await drop();
  assert.match(await text('.notice'), /1 вещь ждёт в повозке/);
});

test('живой герой встаёт на место рисунка, переодевается вместе с вещью и уходит с экраном', async () => {
  await go('bag', page, '&bare&hero');
  assert.deepEqual([await page.locator('.stand canvas').count(), await page.locator('.stand .drawn').count()], [1, 0]);
  const log = (): Promise<string[]> => run((ui) => ui.out.hero.splice(0));
  await log();
  await aim(35);
  assert.deepEqual(await log(), [], 'выбор вещи героя не трогает');
  await press('KeyE');
  assert.deepEqual(await log(), ['переоделся']);
  await press('Escape');
  assert.deepEqual(await log(), ['ушёл']);
});

test('раскладка сменилась: новые клавиши на открытом экране, на соседних вкладках и в подсказке', async () => {
  const caps = (): Promise<string[]> => page.evaluate(() => [...document.querySelectorAll('.screen .key')].filter((n) => !n.closest('[hidden]')).map((n) => n.textContent!));
  for (const [id, tabs] of [['bag', 3], ['forge', 3], ['chest', 1], ['shop', 1], ['herbs', 1], ['gems', 1]] as const) {
    await go(id);
    const seen: string[] = [];
    // Сначала обойти вкладки: их кнопки уже созданы со старыми подписями.
    for (let i = 0; i < tabs; i++) if (tabs > 1) await page.locator('.items [role=tab]').nth(i).click();
    await run((ui) => { for (const k of ['KeyE', 'KeyX', 'KeyF', 'KeyC', 'KeyR', 'KeyG', 'KeyZ', 'Digit1', 'Digit2', 'Digit3', 'Escape']) ui.KEYS[k] = `n${k.at(-1)}`; ui.relabel(); });
    for (let i = 0; i < tabs; i++) { if (tabs > 1) await page.locator('.items [role=tab]').nth(i).click(); seen.push(...await caps()); }
    assert.deepEqual(seen.filter((k) => !/^n.$/.test(k)), [], id);
    assert.ok(seen.length > 1, id);
    if (id === 'bag') assert.equal(await text('.clue.keys'), 'n1n2n3 ставят артефакт на место');
  }
  assert.deepEqual(problems, []);
});
