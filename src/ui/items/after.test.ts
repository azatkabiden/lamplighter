// Надписи после каждого дела, отбор и порядок, выбор вещи: сверка в seen.test.ts.
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { right } from './seen.test.ts';
import { aim, deed, go, page, press, problems, prof, run, spot, stand, text } from './stand.test.ts';

stand();
beforeEach(() => { problems.length = 0; });

test('после каждого дела надписи снова верны: деньги, очки, место, метки', async () => {
  await go('shop');
  await press('KeyE'); await right('куплена вещь', 4);
  await press('KeyR'); await right('обновлён товар', 4);
  await go('forge');
  await press('KeyE'); await right('улучшена', 3);
  await go('melt');
  await press('KeyE');
  // Окончание рода не склоняем: вопрос собран из имён.
  assert.equal(await text('.panel.small p'), '«Горн» получит Силу 40. «Копьё» исчезнет навсегда. Прежние улучшения «Горн» пропадут. Цена: 1 958 угольков.');
  await press('ArrowRight', 'Enter'); await right('переплавлена', 3);
  await go('scrap'); await right('отмечено');
  await press('KeyR'); await right('снято'); await aim(37); await press('Enter'); await right('отмечена одна');
  await go('charms');
  await spot('2-o1').click(); await right('чара выбрана');
  await spot('2-s2').click(); await right('ступени вложены');
  await spot('0-s2').click(); await right('две ступени сняты');
  assert.equal(await text('.have .size'), 'Свободно: 8 очков');
  await press('KeyR'); await right('очки вернулись');
  await go('gems');
  await press('KeyE'); await right('выбор ждёт', 3);
  await go('chest');
  await press('KeyE'); await right('переложена', 6); await press('KeyF'); await right('под замком');
  await go('relics');
  await spot('artifact-hook').focus(); await press('Digit2'); await right('артефакт поставлен', 6); await press('KeyX'); await right('артефакт убран');
  await go('herbs');
  await page.locator('.ware').nth(1).focus(); await press('KeyE'); await right('зелье взято', 4);
  await go('bag');
  await aim(18); await press('KeyX'); await right('ждёт разбора', 4); await aim(40); await press('KeyE'); await right('надета другая', 6);
  await run((ui) => { ui.sim.w.profile.embers += 777; ui.items.event({ type: 'embers' }); }); await right('угольки пришли под экраном');
  await go('bag-full');
  await deed('Замок').click(); await right('миллион', 2);
  await run((ui) => { ui.sim.w.profile.embers -= 1; ui.items.event({ type: 'embers' }); });
  assert.equal(await text('.counter b'), '1 284 559', 'трата одного уголька видна и на миллионе');
  assert.deepEqual(problems, []);
});

test('отбор и порядок: все варианты в сумке, сундуке и кузнице, память между экранами', async () => {
  for (const id of ['bag', 'chest', 'forge', 'scrap', 'gems']) {
    await go(id);
    // Рядом с прежним местом: вещь спрятал отбор, выбор на соседней.
    for (const [n, turns] of [[2, 3], [1, 4], [0, 4]]) for (let i = 0; i < turns; i++) { await page.locator('.filters .button').nth(n).click(); await right(`${id}: кнопка ${n}, нажатие ${i + 1}`); }
  }
  await go('bag');
  for (const n of [0, 1, 1, 2, 2]) await page.locator('.filters .button').nth(n).click();
  const was = await text('.filters .label');
  assert.equal(was, 'Ближний бой | Редкие | Сначала новые');
  await press('Escape');
  await run((ui) => ui.items.open('forge'));
  assert.equal(await text('.filters .label'), was, 'отбор помнится');
  await right('кузница с прежним отбором');
});

test('соседняя вещь: исчезла выбранная, выбор на той, что встала на её место', async () => {
  await go('bag');
  await aim(23);
  const now = (): Promise<string> => page.locator('.items .list .tile.picked .power').innerText(), list = await text('.items .list .power');
  await press('KeyX');
  await run((ui) => { ui.sim.command({ type: 'scrapCommit' }); ui.items.refresh(); });
  const [before, after] = [list.split(' | '), (await text('.items .list .power')).split(' | ')];
  assert.equal(after.length, before.length - 1);
  assert.equal(await now(), before[before.indexOf('23') + 1]);
  await right('после разбора');
});

test('чары открывают и ту вещь, которую отбор спрятал', async () => {
  await go('bag');
  for (let i = 0; i < 3; i++) await page.locator('.filters .button').nth(0).click();
  assert.match(await text('.filters .label'), /^Броня/);
  await press('Escape');
  await run((ui) => ui.items.open('bag', { tab: 'charms' }));
  assert.equal(await text('.charm-head h3'), 'Горн');
  await spot('ranged').click();
  assert.equal(await text('.charm-head h3'), 'Арбалет');
  await right('спрятанная отбором');
});

test('огранщица: у другой вещи выбор снова на первой чаре, перековывают её', async () => {
  await go('gems');
  await page.locator('.charm-row').nth(2).click();
  assert.match(await text('.deed .label'), /Точность/);
  await aim(37);
  assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('.charm-row')].map((n) => n.classList.contains('picked'))), [true, false]);
  await press('KeyE');
  assert.deepEqual((await prof()).parts.enchants.recut.place, 0);
});

test('переплавка: под замком не предлагает, пока есть другая', async () => {
  await go('melt');
  await run((ui) => { ui.sim.w.profile.bag.find((it: any) => it.power === 40).locked = true; ui.items.close(); ui.items.open('forge', { tab: 'transfer' }); });
  assert.equal(await page.locator('.screen:not(.leaving) .items .list').nth(1).locator('.picked .power').innerText(), '35');
  await right('запертая не выбрана');
});

test('пустое гнездо без слов, а кнопки отбора не наезжают при крупном масштабе', async () => {
  for (const id of ['bag', 'chest', 'gems', 'forge']) {
    await go(id);
    assert.deepEqual(await page.locator('.nest.empty').evaluateAll((all) => all.map((n) => n.textContent!.trim()).filter(Boolean)), [], id);
  }
  await go('bag');
  await page.evaluate(() => (window as any).__ui.look({ scale: 1.4, bigText: true }));
  assert.deepEqual(await page.locator('.filters .button').evaluateAll((all) => all.filter((n) => { const a = n.getBoundingClientRect(), b = n.querySelector('.label')!.getBoundingClientRect(); return b.left < a.left || b.right > a.right; }).map((n) => n.textContent)), []);
  await page.evaluate(() => (window as any).__ui.look({ scale: 1, bigText: false }));
});
