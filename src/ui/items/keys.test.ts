// Каждый экран с одной клавиатуры и срок разбора.
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { aim, focused, go, kinds, page, press, problems, prof, sent, sounds, spot, stand, stopped, text, top } from './stand.test.ts';

stand();
beforeEach(() => { problems.length = 0; });

test('инвентарь с клавиатуры: Tab открывает и закрывает, надеть, замок, отбор, вкладки', async () => {
  await go('bag', page, '');
  await press('Tab');
  assert.equal(await top(), '', 'второй Tab закрыл');
  await press('Tab');
  assert.equal(await top(), 'bag');
  await sounds();
  await aim(40);
  const uid = (await prof()).bag.find((it) => it.power === 40)!.uid;
  await press('Enter');
  assert.equal((await prof()).worn.melee, uid, 'Ввод надел');
  assert.ok((await sounds()).includes('ui.accept'));
  assert.match(await focused(), /Сила 40, на тебе/, 'видно сразу, выбор на месте');
  await press('KeyF');
  assert.equal((await prof()).bag.find((it) => it.uid === uid)!.locked, true);
  await press('KeyX');
  assert.match(await text('.notice'), /на тебе|замк/i, 'отказ словами');
  assert.ok((await sounds()).includes('ui.error'));
  assert.deepEqual(await kinds(), ['equip', 'lock'], 'отказ не слал команд');
  await press('KeyC');
  assert.match(await text('[aria-selected=true]'), /Чары/);
  await press('KeyC', 'Escape');
  assert.equal(await top(), '');
});

test('чары с клавиатуры: выбрать, вложить, вернуть', async () => {
  await go('charms');
  const charm = async (i: number): Promise<{ pick: number; level: number }> => { const p = await prof(); return p.bag.find((it) => it.uid === p.worn.melee)!.charms[i]; }, spot = (id: string): Promise<void> => page.evaluate((v) => document.querySelector<HTMLElement>(`[data-spot="${v}"]`)!.focus(), id);
  await spot('2-o1');
  await press('Enter');
  assert.equal((await charm(2)).pick, 1);
  await spot('2-s2');
  await press('Enter');
  assert.equal((await charm(2)).level, 2, 'две ступени одним нажатием');
  assert.match(await text('.have .size'), /Свободно: 3 очка/);
  await press('Enter');
  assert.equal((await charm(2)).level, 1, 'повтор возвращает верхнюю');
  await spot('0-o1');
  await press('Enter');
  assert.match(await text('.notice'), /верни очки/);
  await press('KeyR');
  assert.deepEqual([(await charm(0)).level, (await charm(1)).level], [0, 0]);
  assert.deepEqual(await kinds(), ['charmPick', 'charmLevel', 'charmLevel', 'charmsReset']);
});

test('артефакты и линза с клавиатуры', async () => {
  await go('relics');
  await page.evaluate(() => document.querySelector<HTMLElement>('[data-spot=artifact-hook]')!.focus());
  await press('Digit2');
  assert.deepEqual((await prof()).artifactSlots, ['top', 'hook', 'bell']);
  await press('KeyX');
  assert.equal((await prof()).artifactSlots[1], '');
  await press('Enter');
  assert.equal((await prof()).artifactSlots[1], 'hook', 'Ввод ставит на свободное');
  await page.evaluate(() => document.querySelector<HTMLElement>('[data-spot=lens-heat]')!.focus());
  await press('KeyE');
  assert.equal((await prof()).lens, 'heat');
});

test('сундук с клавиатуры: туда, обратно, из повозки; полный отказывает словами', async () => {
  await go('chest');
  await aim(18);
  const uid = (await prof()).bag.find((it) => it.power === 18)!.uid;
  await press('Enter');
  assert.ok((await prof()).chest.some((it) => it.uid === uid));
  assert.notEqual(await focused(), '');
  await page.evaluate(() => (document.querySelectorAll('.store')[1].querySelector('.tile') as HTMLElement).focus());
  await press('KeyE');
  assert.equal((await prof()).chest.length, 31);
  await go('chest-full');
  await press('KeyE');
  assert.match(await text('.notice'), /полон/);
  assert.deepEqual(await kinds(), []);
});

test('кузница с клавиатуры: Ввод не тратит угольки с вещи; улучшить, переплавить через вопрос', async () => {
  await go('forge');
  await press('Enter');
  assert.deepEqual(await kinds(), []);
  assert.match(await focused(), /Улучшить/);
  await press('Enter');
  let p = await prof();
  assert.equal(p.bag.find((it) => it.uid === p.worn.melee)!.power, 35);
  assert.equal(p.embers, 12_400 - 845);
  // Второе нажатие сразу за первым угольков не тратит, спустя 0,4 с улучшает снова.
  await press('KeyE');
  assert.equal((await prof()).embers, 12_400 - 845);
  await page.waitForTimeout(450);
  await press('KeyE');
  p = await prof();
  assert.equal(p.bag.find((it) => it.uid === p.worn.melee)!.power, 36);
  await go('melt');
  await press('KeyE');
  assert.equal(await top(), 'items-ask');
  await press('Enter');
  assert.deepEqual(await kinds(), [], 'выбор стоял на отказе');
  await press('KeyE', 'ArrowRight', 'Enter');
  p = await prof();
  assert.equal(p.bag.find((it) => it.uid === p.worn.melee)!.power, 40);
  assert.equal(p.bag.length, 16);
  assert.equal(await top(), 'forge');
  assert.notEqual(await focused(), '');
});

test('лавка, травница, огранщица с клавиатуры; Tab там ходит по кнопкам', async () => {
  await go('shop');
  await press('ArrowDown', 'ArrowDown', 'KeyE');
  let p = await prof();
  assert.equal(p.embers, 12_400 - 2061);
  assert.equal(p.bag.length, 18);
  await press('KeyE');
  assert.equal((await prof()).embers, p.embers, 'второй раз не купить');
  await press('ArrowDown', 'KeyE');
  assert.ok((await prof()).artifacts.includes('glow-jar'));
  await press('KeyR');
  assert.equal((await prof()).parts.loot.shop.refreshed, true);
  const was = await focused();
  await press('Tab');
  assert.equal(await top(), 'shop');
  assert.notEqual(await focused(), was);
  await go('herbs');
  await press('ArrowDown', 'Enter');
  const [{ c }] = await sent();
  assert.deepEqual(c, { type: 'potion', id: (await prof()).potion });
  assert.notEqual((await prof()).potion, 'resin');
  await go('gems');
  await press('Enter');
  for (const name of [/^Первый удар/, /^Острота/, /^Точность/]) { assert.match(await focused(), name, 'Ввод вошёл в чары вещи, Tab идёт по ним'); await press('Tab'); }
  await go('gems');
  await press('KeyE');
  p = await prof();
  assert.equal(p.embers, 12_400 - 1230);
  assert.match(await focused(), /Новая/);
  await page.waitForTimeout(450);
  await press('ArrowRight', 'ArrowRight', 'Enter');
  assert.ok((await prof()).parts.enchants.recut, 'Ввод только перевёл на кнопку');
  await press('Enter');
  assert.equal((await prof()).parts.enchants.recut ?? null, null);
});

test('разбор: вернуть до срока, надеть ждущую, перековать нельзя, сам через 10 с и при выходе', { timeout: 60_000 }, async () => {
  await go('bag');
  await aim(23);
  await press('KeyX');
  let p = await prof();
  assert.equal(p.parts.loot.scrap.uids.length, 1);
  assert.equal(p.embers, 12_400, 'угольки только после срока');
  await press('KeyZ');
  p = await prof();
  assert.equal(p.bag.length, 17);
  assert.equal(p.parts.loot.scrap?.uids.length ?? 0, 0);
  await aim(23);
  await press('KeyX', 'KeyE');
  p = await prof();
  assert.equal(p.parts.loot.scrap?.uids.length ?? 0, 0, 'надетая не разбирается');
  assert.equal(p.bag.find((it) => it.uid === p.worn.melee)!.power, 23);
  assert.equal(await text('.notice'), '');
  await aim(18);
  await press('KeyX', 'Escape');
  p = await prof();
  assert.equal(p.bag.length, 16, 'выход разобрал');
  assert.equal(p.embers, 12_425);
  await go('gems');
  await page.evaluate(() => { const { sim } = (window as any).__ui; sim.command({ type: 'scrap', uids: [sim.w.profile.bag.find((it: any) => it.power === 23).uid] }); });
  await aim(23);
  await press('KeyE');
  assert.match(await text('.notice'), /разбор/i);
  await stopped('scrap', async (pass) => {
    const before = await prof();
    await press('KeyE');
    assert.match(await text('.undo'), /Вернуть.*14 вещей, \+493/);
    await pass(9900);
    assert.equal((await prof()).embers, before.embers, 'раньше срока не разбирает');
    await pass(200);
    p = await prof();
    assert.equal(p.embers, before.embers + 493);
    assert.equal(p.bag.length, before.bag.length - 14);
    assert.equal(await text('.undo'), '', 'вернуть уже нечего');
    assert.equal(await top(), 'forge');
    assert.notEqual(await focused(), '');
  });
});

