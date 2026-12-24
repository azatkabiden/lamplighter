// Чего не должно случиться: двойное нажатие, удержание, смена мира, молчание игры, вещь на время, полные сумки.
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { transferCost, upgradeCost } from '../../data/formulas.ts';
import { aim, deed, focused, go, held, kinds, page, press, problems, prof, run, sent, sounds, spot, stand, stopped, text, tile, top, waiting } from './stand.test.ts';

stand();
beforeEach(() => { problems.length = 0; });

/** Держать клавишу: первое нажатие и двадцать повторов. */
const hold = async (key: string): Promise<void> => { for (let i = 0; i < 21; i++) await page.keyboard.down(key); await page.keyboard.up(key); };

test('двойное нажатие не покупает, не платит и не выбирает дважды', async () => {
  await go('shop');
  await deed('Купить').dblclick();
  let p = await prof();
  assert.equal(p.embers, 12_400 - 2122);
  assert.deepEqual(await kinds(), ['buy']);
  await go('bag');
  await aim(40);
  await deed('Надеть').dblclick();
  assert.deepEqual(await kinds(), ['equip']);
  await go('scrap');
  await deed('Разобрать').dblclick();
  assert.equal((await waiting()).length, 14, 'второй щелчок не вернул и не разобрал сразу');
  await go('melt');
  await deed('Переплавить').dblclick();
  assert.equal(await top(), 'items-ask');
  assert.deepEqual(await kinds(), []);
  await stopped('gems', async (pass) => {
    await deed('Перековать').dblclick();
    await press('KeyE');
    assert.deepEqual(await kinds(), ['recut'], 'выбор из трёх навсегда: второй щелчок его не берёт');
    assert.ok((await prof()).parts.enchants.recut);
    await pass(400);
    await press('KeyE');
    assert.deepEqual(await kinds(), ['recutPick']);
  });
});

test('удержание Ввода и клавиши дела срабатывает один раз', async () => {
  // Часы стоят: между нажатиями проходит ровно столько, сколько сказано.
  await stopped('forge', async (pass) => {
    await deed('Улучшить').focus();
    await hold('Enter');
    assert.equal((await held()).power, 35);
    await pass(399);
    await hold('KeyE');
    assert.equal((await held()).power, 35, 'второе платное улучшение сразу за первым не проходит');
    await pass(1);
    await hold('KeyE');
    assert.equal((await held()).power, 36);
    assert.equal((await prof()).embers, 12_400 - upgradeCost(34, 3) - upgradeCost(35, 4));
  });
  await stopped('bag', async () => {
    await aim(18);
    await hold('KeyX');
    assert.equal((await waiting()).length, 1);
    await hold('KeyZ');
    assert.equal((await waiting()).length, 0);
    assert.deepEqual(await kinds(), ['scrap', 'scrapUndo']);
  });
  await stopped('melt', async () => {
    await hold('KeyE');
    await hold('Enter');
    assert.deepEqual(await kinds(), [], 'удержание прошло мимо вопроса');
  });
});

test('новое место закрывает экран и вопрос; старые кнопки и срок в новый мир не пишут', async () => {
  await stopped('bag', async (pass) => {
    await aim(18);
    await press('KeyX');
    await run((ui) => { ui.old = [...document.querySelectorAll('.items button')]; ui.sent.length = 0; ui.move(true); });
    assert.equal(await top(), '');
    assert.deepEqual(await kinds(), [], 'закрытие старого экрана новому миру ничего не шлёт');
    const was = await prof();
    await run((ui) => { for (const b of ui.old) b.click(); });
    await pass(11_000);
    await press('KeyE', 'KeyX', 'KeyZ');
    assert.deepEqual((await sent()).map((x) => x.c.type), []);
    assert.deepEqual(await prof(), was);
  });
  // Здесь дела разрешены: молчать их заставляет только смена мира.
  await go('bag');
  await aim(40);
  await run((ui) => { ui.old = [...document.querySelectorAll('.items button')]; ui.move(); for (const b of ui.old) b.click(); });
  assert.deepEqual(await kinds(), []);
  await go('melt');
  await press('KeyE');
  assert.equal(await top(), 'items-ask');
  const was = (await prof()).embers;
  await run((ui) => { ui.old = [...document.querySelectorAll('.screen button')]; ui.move(); for (const b of ui.old) b.click(); });
  await press('Enter');
  assert.equal(await top(), '');
  assert.deepEqual(await kinds(), []);
  assert.equal((await prof()).embers, was);
  assert.equal((await held()).power, 34);
});

test('мир сменился под вопросом: по другой цене и другую вещь молча не отдаёт', async () => {
  for (const change of [(p: any) => { p.bag.find((it: any) => it.power === 40).power = 44; }, (p: any) => { p.bag.splice(p.bag.findIndex((it: any) => it.power === 40), 1); }]) {
    await go('melt');
    await press('KeyE');
    await run((ui, f) => { (0, eval)(`(${f})`)(ui.sim.w.profile); ui.items.refresh(); }, change.toString());
    assert.equal(await top(), 'items-ask', 'вопрос на месте');
    await press('ArrowRight', 'Enter');
    assert.match(await text('.notice'), /всё изменилось/);
    assert.deepEqual(await kinds(), []);
    assert.equal((await prof()).embers, 12_400);
    assert.equal(await top(), 'forge');
    assert.notEqual(await focused(), '');
  }
  await go('melt');
  await press('KeyE');
  await run((ui) => ui.items.refresh());
  await press('ArrowRight', 'Enter');
  assert.equal((await prof()).embers, 12_400 - transferCost(34, 40), 'без перемен сделка идёт');
  await go('shop');
  await run((ui) => { ui.sim.w.profile.parts.loot.shop.items[0].price = 5; ui.items.refresh(); });
  assert.match(await text('.deed.main'), /5 угольков/);
});

test('игра не ответила: честные слова, звук отказа, выбор на той же кнопке', async () => {
  const FAIL = /Не вышло, ничего не потрачено/;
  const cases: [state: string, on: () => Promise<unknown>, keys: string[], kind: string][] = [
    ['bag', () => aim(40), ['KeyE'], 'equip'], ['bag', () => aim(18), ['KeyX'], 'scrap'], ['bag', () => deed('Замок').focus(), ['Enter'], 'lock'],
    ['charms', () => spot('2-o1').focus(), ['Enter'], 'charmPick'], ['charms', () => spot('2-s1').focus(), ['Enter'], 'charmLevel'], ['charms', () => deed('Вернуть очки').focus(), ['Enter'], 'charmsReset'],
    ['relics', () => spot('artifact-hook').focus(), ['Digit2'], 'artifactSlot'], ['relics', () => spot('lens-heat').focus(), ['Enter'], 'lens'],
    ['chest', () => deed('В сундук').focus(), ['Enter'], 'take'], ['forge', () => deed('Улучшить').focus(), ['Enter'], 'upgrade'], ['scrap', () => deed('Разобрать').focus(), ['Enter'], 'scrap'],
    ['shop', () => deed('Купить').focus(), ['Enter'], 'buy'], ['shop', () => deed('Обновить').focus(), ['Enter'], 'refreshShop'], ['herbs', () => page.locator('.ware').nth(1).focus(), ['Enter'], 'potion'],
    ['gems', () => deed('Перековать').focus(), ['Enter'], 'recut'], ['gems-pick', () => deed('Взять').focus(), ['Enter'], 'recutPick'],
  ];
  for (const [state, on, keys, kind] of cases) {
    await go(state);
    await run((ui) => { ui.out.deaf = true; });
    await on();
    await sent();
    await sounds();
    const was = await focused(), before = await prof();
    await press(...keys);
    assert.deepEqual(await kinds(), [kind], `${state} ${kind}`);
    assert.match(await text('.notice'), FAIL, `${state} ${kind}`);
    const heard = await sounds();
    assert.ok(heard.includes('ui.error') && !heard.includes('ui.accept'), `${state} ${kind}: ${heard}`);
    assert.equal(await focused(), was, `${state} ${kind}`);
    assert.equal(await text('.undo'), '');
    assert.deepEqual(await prof(), before);
  }
  await go('melt');
  await run((ui) => { ui.out.deaf = true; });
  await press('KeyE', 'ArrowRight', 'Enter');
  assert.match(await text('.notice'), FAIL);
  assert.equal(await top(), 'forge');
  assert.notEqual(await focused(), '');
});

test('запретное дело говорит причину и не уводит выбор', async () => {
  await go('forge-poor');
  await deed('Улучшить').focus();
  await press('Enter', 'Enter');
  assert.match(await focused(), /Улучшить/);
  assert.match(await text('.notice'), /Не хватает 725 угольков/);
  // force: наблюдатель считает погашенное неживым, а щелчок человека до кнопки доходит.
  await deed('Улучшить').click({ force: true });
  assert.match(await focused(), /Улучшить/);
  assert.deepEqual(await kinds(), []);
  await go('relics-full');
  await deed('Место 2').click({ force: true });
  assert.match(await text('.notice'), /закончи бой/);
  await go('melt-closed');
  await press('KeyE');
  assert.match(await text('.notice'), /Захар пока не умеет/);
  assert.equal(await top(), 'forge');
});

test('оружие дано на испытание: место под замком, ни кнопкой, ни клавишей, ни мышью своё не надеть', async () => {
  await go('bag-trial');
  const lent = (await prof()).worn.melee;
  assert.match((await page.locator('.items .gear>*').first().getAttribute('aria-label'))!, /дано на испытание/);
  assert.equal(await page.locator('.items .gear>*').first().locator('.locked').count(), 1);
  await aim(41);
  assert.match(await text('.items .side'), /Оружие дано на испытание. Эту вещь можно надеть после него/);
  await press('KeyE');
  await tile(41).dblclick();
  await deed('Надеть').click({ force: true });
  assert.match(await text('.notice'), /Оружие дано на испытание/);
  assert.deepEqual([await kinds(), (await prof()).worn.melee], [[], lent]);
  const { bag, worn } = await prof(), other = bag.find((it) => it.slot === 'ranged' && it.uid !== worn.ranged && bag.filter((o) => o.power === it.power).length === 1)!;
  await aim(other.power);
  await press('KeyE');
  assert.equal((await prof()).worn.ranged, other.uid, 'остальное менять можно');
});

test('вещь на время испытания: надеть можно, разобрать, улучшить, убрать, перековать нельзя', async () => {
  const lend = (): Promise<void> => run((ui) => { ui.sim.w.profile.bag.find((it: any) => it.power === 40).temporary = true; ui.items.refresh(); });
  const no = async (state: string, key: string): Promise<void> => {
    await go(state);
    await lend();
    await aim(40);
    await press(key);
    assert.match(await text('.notice'), /Выдана на испытание/, `${state} ${key}`);
    assert.deepEqual(await kinds(), [], `${state} ${key}`);
  };
  await no('bag', 'KeyX');
  assert.match(await text('.have .size'), /^Сумка 16 из 60/, 'места не занимает');
  await press('KeyE');
  assert.equal((await held()).power, 40);
  await no('chest', 'KeyE');
  await no('chest', 'KeyX');
  await no('forge', 'KeyE');
  await no('gems', 'KeyE');
  await go('scrap');
  await press('KeyR');
  await lend();
  await tile(40).click();
  assert.match(await text('.notice'), /Выдана на испытание/);
  await press('KeyG', 'KeyE');
  const uid = (await prof()).bag.find((it) => it.power === 40)!.uid;
  assert.ok(!(await waiting()).includes(uid));
  assert.equal((await waiting()).length, 13);
  // Своя вещь, снятая на время испытания, тоже ждёт хозяина.
  await go('bag');
  await run((ui) => { const p = ui.sim.w.profile; p.parts.loot.lent.melee = p.bag.find((it: any) => it.power === 40).uid; ui.items.refresh(); });
  await aim(40);
  await press('KeyX');
  assert.match(await text('.notice'), /Вернётся после испытания/);
  assert.deepEqual(await kinds(), []);
});

test('под замком и надетое не разобрать ни с одного экрана', async () => {
  for (const [state, power, why] of [['bag', 30, /Под замком/], ['bag', 31, /На тебе/], ['chest', 30, /Под замком/], ['chest', 34, /На тебе/]] as const) {
    await go(state);
    await aim(power);
    await press('KeyX');
    assert.match(await text('.notice'), why, `${state} ${power}`);
    assert.deepEqual(await kinds(), []);
  }
  await go('scrap');
  await press('KeyR');
  for (const power of [38, 31]) { await tile(power).click(); assert.equal(await text('.sum'), 'Ничего не отмечено', 'отметка не встала'); }
  assert.deepEqual(await kinds(), []);
});

test('пределы: сумка 60, сундук 120, повозка; лишнее и купленное не пропадает', async () => {
  await go('chest-full');
  assert.match(await text('.foot .size'), /ещё 7 вещей из повозки/);
  await page.locator('.store').nth(1).locator('.tile').first().focus();
  await press('KeyE');
  assert.match(await text('.notice'), /Сумка полна/);
  await aim(127);
  await press('KeyE');
  assert.match(await text('.notice'), /Сундук полон/);
  assert.deepEqual(await kinds(), []);
  await run((ui) => { ui.sim.w.profile.bag.pop(); ui.items.refresh(); });
  await page.locator('.store').nth(1).locator('.tile').first().focus();
  await press('KeyE');
  let p = await prof();
  assert.deepEqual([p.bag.length, p.wagon.length], [60, 26]);
  assert.match(await text('.foot .size'), /ещё 6 вещей/);
  await press('KeyX');
  assert.match(await text('.foot .size'), /ещё 5 вещей/, 'ждущая разбора место уже не держит');
  await go('shop-full');
  await run((ui) => { ui.sim.w.profile.chest.pop(); ui.items.refresh(); });
  await press('ArrowDown', 'KeyE');
  p = await prof();
  assert.deepEqual([p.bag.length, p.chest.length], [60, 120]);
  assert.match(await text('.notice'), /Сумка полна, лежит в сундуке/);
  await press('ArrowDown', 'KeyE');
  assert.match(await text('.notice'), /Сумка и сундук полны/);
  assert.deepEqual(await kinds(), ['buy']);
});

test('подбор в повозку виден сообщением и на открытом экране', async () => {
  await go('chest');
  await run((ui) => { const p = ui.sim.w.profile; p.wagon.push(p.chest.pop()); ui.items.event({ type: 'pickup', wagon: true }); });
  assert.match(await text('.notice'), /Сумка полна.*1 вещь ждёт в повозке/);
  await page.waitForTimeout(50);
  assert.match(await text('[role=tab]'), /Повозка1/);
  await run((ui) => { ui.items.event({ type: 'pickup', wagon: true }); });
  assert.match(await text('.notice'), /2 вещи ждут/);
});
