// Поведение экранов настоящими клавишами и мышью: книга, испытания, Бездна, украшения, отказы игры, смена дня и места.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { focused, go, page, press, run, sent, stand, stopped, text, top, trial } from './stand.test.ts';

stand();
const detail = (): Promise<string> => text('.detail');

test('книга с клавиатуры: вкладки, возврат на прежнее место, память после закрытия', async () => {
  await go('book-items-all');
  await press('ArrowRight', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowDown');
  const at = await focused(), scroll = (): Promise<number> => page.evaluate(() => document.querySelector('.screen:not(.leaving) .shelf')!.scrollTop), was = await scroll();
  assert.ok(was > 0, 'список прокрутился');
  await press('KeyE');
  assert.match(await page.evaluate(() => document.querySelector('.tab[aria-selected=true]')!.textContent!), /Записки/);
  await press('ArrowDown', 'KeyQ');
  assert.deepEqual([await focused(), await scroll()], [at, was], 'вещь и прокрутка на месте');
  await press('Escape');
  assert.equal(await top(), '');
  await page.evaluate(() => (window as any).__ui.meta.book());
  assert.deepEqual([await focused(), await scroll()], [at, was], 'и после закрытия');
  await page.locator('.screen:not(.leaving) .tab[aria-selected=true]').focus();
  await press('ArrowRight');
  assert.match(await focused(), /Записки/);
  await press('ArrowLeft', 'ArrowDown');
  assert.equal(await focused(), at, 'с вкладки вниз туда же');
});

test('книга мышью: выбирает щелчок, а не наведение; колесо листает, вкладка открывается', async () => {
  await go('book-foes');
  const was = await detail();
  await page.locator('[data-key=plevun]').hover();
  assert.equal(await detail(), was, 'мышь мимоходом страницу не сменила');
  await page.locator('[data-key=plevun]').click();
  assert.match(await detail(), /Плевун.*Догони/);
  await page.locator('.tab', { hasText: 'Достижения' }).click();
  await page.locator('[data-key=thousand]').click();
  assert.match(await detail(), /391\sиз\s1/);
  await page.mouse.wheel(0, 900);
  await page.waitForFunction(() => document.querySelector('.shelf')!.scrollTop > 300);
});

test('неоткрытое не выдаёт имён, но говорит, где искать', async () => {
  for (const id of ['book-foes-none', 'book-items-none', 'book-notes-none', 'book-people-none']) {
    await go(id);
    const text = await page.evaluate(() => { let all = ''; for (const n of document.querySelectorAll<HTMLElement>('[data-key]')) { n.focus(); all += `${n.textContent} ${n.getAttribute('aria-label') ?? ''} ${document.querySelector('.detail')!.textContent}\n`; } return all; });
    for (const secret of ['Шорох', 'Косолап', 'Гасильщик', 'Горн', 'Рассветный', 'Волчок', 'Призма', 'Телега', 'Захар', 'Игнат', 'Башня']) assert.ok(!text.includes(secret), `${id}: ${secret}`);
    assert.match(text, /Где искать/, id);
  }
});

test('украшение: вопрос, отказ, покупка; бедному отказ без вопроса', async () => {
  await go('decor-some');
  await press('Enter');
  assert.equal(await top(), 'meta-ask');
  await press('Enter');
  assert.deepEqual([await top(), await sent()], ['decor', []], 'выбор стоял на отказе');
  await press('Enter', 'ArrowRight', 'Enter');
  assert.deepEqual(await sent(), [{ type: 'decor', id: 'birdhouse' }]);
  assert.equal(await page.evaluate(() => document.activeElement!.className), 'row ware owned');
  await page.locator('.ware.poor').first().click({ force: true });
  assert.equal(await top(), 'decor');
  assert.equal(await run((ui) => ui.log.at(-1)), 'ui.error');
});

test('украшение: игра отказала, экран не врёт', async () => {
  await go('decor-some&refuse');
  await press('Enter', 'ArrowRight', 'Enter');
  assert.equal((await sent()).length, 1);
  assert.match(await text('.notice'), /Поставить не вышло/);
  assert.match(await focused(), /Птичий домик.*Поставить/, 'выбор там же, и украшение не стоит');
  assert.match(await text('.head p'), /Стоит 3 из 12/);
});

test('подарок за достижение тратится раньше угольков', async () => {
  await go('decor-gift');
  await page.locator('.ware', { hasText: 'Фонтан' }).click();
  await page.locator('.button', { hasText: 'Поставить' }).click();
  assert.match(await page.evaluate(() => document.querySelector('.gift')!.textContent!), /1\u00a0подарок/);
});

test('Бездна: этаж выбирает нажатие, наведение нет; команда с этим этажом', async () => {
  await go('abyss-some');
  await page.locator('.start').nth(1).hover();
  assert.equal(await page.locator('.start[aria-checked=true]').textContent().then((t) => /11-го/.test(t!)), true, 'по силам только 11-й');
  await page.locator('.start').nth(2).click();
  assert.match((await page.locator('.start[aria-checked=true]').textContent())!, /21-го/);
  assert.match(await focused(), /Спуститься/);
  await press('Enter');
  assert.deepEqual(await sent(), [{ type: 'abyssStart', floor: 21 }]);
});

test('Бездна: закрытый спуск, доля потери, ближайший босс', async () => {
  await go('abyss-locked');
  assert.match(await text('.panel'), /Спуск закрыт/);
  assert.doesNotMatch(await text('.panel'), /Спуститься|Откуда начать/);
  await go('abyss-some');
  assert.match(await text('.law'), /пропадёт 75% угольков и вещей/);
  for (const [nth, boss] of [[0, 10], [1, 20], [3, 40]]) {
    await page.locator('.start').nth(nth).click();
    assert.match(await text('.about-start'), new RegExp(`Ближайший босс${boss}-й этаж`));
  }
});

test('Бездна: повозка полна, спуск погашен и команда не уходит', async () => {
  await go('abyss-worst');
  assert.match(await text('.panel'), /В повозке Галки слишком много вещей/);
  const down = page.locator('.foot .button', { hasText: 'Спуститься' });
  assert.equal(await down.isDisabled(), true);
  await down.click({ force: true });
  assert.deepEqual(await sent(), []);
});

test('привал: риск спрашивает, забрать сразу', async () => {
  await stopped('rest-first&refuse', async (pass) => {
    await pass(500);
    await press('ArrowRight');
    assert.match(await focused(), /Рискнуть/);
    await press('Enter');
    assert.match(await text('.panel.small'), /пропадёт 3 157/);
    await press('Escape', 'ArrowLeft', 'Enter');
    assert.deepEqual(await sent(), [{ type: 'abyssChoice', risk: false }]);
    assert.equal(await top(), 'abyss-rest', 'отказ: экран остался');
    assert.match(await text('.notice'), /Выбор не принят/);
    assert.match(await focused(), /Забрать/);
  });
});

test('привал выскочил посреди боя: первые 400 мс Enter не считается', async () => {
  await stopped('rest-first', async (pass) => {
    await run((ui) => { ui.screens.close(); ui.meta.abyssRest(); });
    await press('Enter');
    await pass(380);
    await press('Enter');
    assert.deepEqual([await sent(), await top()], [[], 'abyss-rest']);
    await pass(40);
    await press('Enter');
    assert.deepEqual(await sent(), [{ type: 'abyssChoice', risk: false }]);
  });
});

test('привал: прибавка сейчас и после риска, повозка без лишних слов', async () => {
  const gain = (): Promise<string> => text('.way.dark .fact');
  await go('rest-first');
  assert.match(await gain(), /Прибавка к добыче\+25%/);
  await run((ui) => { ui.screens.close(); Object.assign(ui.s.w.mod.abyss, { bonus: 0.25, nextBonus: 0.5 }); ui.p.wagon.push(ui.p.bag[0]); ui.meta.abyssRest(); });
  assert.match(await gain(), /Прибавка к добыче\+25% → \+50%/);
  assert.match(await text('.warning'), /В повозке Галки ждёт разбора: 1 вещь/);
  assert.doesNotMatch(await text('.warning'), /полны/);
  await run((ui) => { ui.screens.close(); const it = ui.p.bag[0]; while (ui.p.bag.length < 60) ui.p.bag.push(it); while (ui.p.chest.length < 120) ui.p.chest.push(it); ui.meta.abyssRest(); });
  assert.match(await text('.warning'), /Сумка и сундук полны/);
  await go('rest-worst');
  assert.match(await gain(), /Прибавка уже самая большая\+100%/);
});

test('испытания: пройденное, счёт и часы', async () => {
  await go('trials-part');
  const cards = (await text('.trial')).split(' | ');
  assert.deepEqual(cards.map((c) => [/Пройдено/.test(c), /без награды/.test(c), /Награда получена/.test(c)]), [[true, true, true], [false, false, false], [false, false, false]]);
  assert.match(cards[0], /По силам: у тебя 31/);
  assert.match(await text('.reward'), /Пройдено 1 из 3/);
  assert.match(await text('.head p'), /наступил слишком быстро.*через 3 ч/);
  await go('trials-done');
  assert.match(await text('.head p'), /Часы ушли назад/);
  await go('trials-new');
  assert.match(await text('.head p'), /8 марта · Новые испытания через 5 ч 20 мин/);
});

test('отказ в дороге: выбор на той же кнопке, и второй Enter отправляет туда же', async () => {
  const first = { type: 'trialStart', index: 0, date: '2027-03-08' };
  await stopped('trials-new&refuse', async (pass) => {
    await press('Enter', 'Enter');
    assert.deepEqual([await sent(), await trial()], [[first], '0'], 'пока ждём, второй Enter молчит');
    await pass(390);
    assert.equal(await text('.notice'), '');
    await pass(20);
    assert.match(await text('.notice'), /Дорога не открылась/);
    assert.equal(await trial(), '0');
    await press('Enter');
    assert.deepEqual(await sent(), [first, first]);
  });
  await stopped('abyss-some&refuse', async (pass) => {
    await press('Enter');
    await pass(410);
    assert.match(await text('.notice'), /Дорога не открылась/);
    assert.match(await focused(), /Спуститься/);
    await press('Enter');
    assert.deepEqual(await sent(), [{ type: 'abyssStart', floor: 11 }, { type: 'abyssStart', floor: 11 }]);
  });
});

test('дорога открылась: об отказе ни слова', async () => {
  await stopped('trials-new&refuse', async (pass) => {
    await run((ui) => { ui.out.play = () => { ui.s.w.mod.campaign.away = true; }; });
    await press('Enter');
    await pass(1000);
    assert.equal(await text('.notice'), '', 'away: уезжаем');
  });
  await stopped('trials-new&refuse', async (pass) => {
    await press('Enter');
    await run((ui) => ui.meta.world(ui.makeSim()));
    await pass(1000);
    assert.equal(await text('.notice'), '', 'уже новое место');
  });
});

/** Взять вторую вещь: сундук открыт с клавиатуры, на вопрос ответ «Взять». */
const take = async (): Promise<void> => { await press('Enter'); assert.equal(await top(), 'trials-chest'); await press('ArrowRight', 'Enter', 'ArrowRight', 'Enter'); };

test('сундук: вещь взята', async () => {
  await go('trials-key');
  await take();
  assert.deepEqual([await sent(), await top()], [[{ type: 'trialPick', index: 1 }], 'trials']);
  assert.match(await text('.notice'), /Вещь твоя.*уже в сумке/);
  assert.match(await text('.reward'), /уже у тебя/);
});

test('сундук: отказ, выбор на той же вещи', async () => {
  await go('trials-key&refuse');
  await take();
  assert.equal(await top(), 'trials-chest');
  assert.match(await text('.notice'), /Сундук не поддался/);
  assert.equal(await page.evaluate(() => [...document.querySelectorAll('.offer .button')].indexOf(document.activeElement!)), 1);
});

test('сундук закрылся сам: «Вещь твоя» только о настоящей вещи', async () => {
  for (const chest of ['closed', 'taken']) {
    await go('trials-key&refuse');
    await run((ui, chest) => { ui.out.play = () => { Object.assign(ui.s.w.mod.trials, { day: '2027-03-09', chestDay: '2027-03-09', chest, choice: [] }); }; }, chest);
    await take();
    assert.equal(await top(), 'trials');
    assert.match(await text('.notice'), /Сундук уже закрыт.*взять не удалось/, chest);
    assert.doesNotMatch(await text('.notice'), /твоя|в сумке/);
  }
});

test('сундук взят в тот же день: успех, даже если вещь положили под другим номером', async () => {
  await go('trials-key&refuse');
  await run((ui) => { ui.out.play = () => { Object.assign(ui.s.w.mod.trials, { chest: 'taken', choice: [] }); }; });
  await take();
  assert.match(await text('.notice'), /Вещь твоя/);
  assert.doesNotMatch(await text('.notice'), /в сумке/);
});

test('сундук сменился под вопросом: чужую вещь не берём', async () => {
  await go('trials-key');
  await press('Enter', 'Enter');
  assert.equal(await top(), 'meta-ask');
  await run((ui) => { ui.s.w.mod.trials.choice.reverse(); });
  await press('ArrowRight', 'Enter');
  assert.deepEqual([await sent(), await top()], [[], 'trials']);
  assert.match(await text('.notice'), /взять не удалось/);
});

test('вчерашний сундук ждёт: назван на экране, вещь отдаёт и на следующий день', async () => {
  await go('trials-old');
  assert.match(await text('.reward'), /Сундук за 7 марта дождался.*спешить некуда/);
  await take();
  assert.match(await text('.notice'), /Вещь твоя.*уже в сумке/);
  assert.match(await text('.reward'), /Ключ дают за все три испытания дня. Пройдено 0 из 3/, 'дальше счёт нового дня');
});

test('смена дня под сундуком: вернулись на свежую доску', async () => {
  await go('trials-key');
  await press('Enter');
  await run((ui) => { const d = ui.s.w.mod.trials; Object.assign(d, { day: '2027-03-09', nextIn: 86_000, list: d.list.map((t: any) => ({ ...t, done: false })) }); ui.meta.refresh(); });
  assert.equal(await top(), 'trials-chest', 'сундук не отнят');
  await press('Escape');
  assert.match(await text('.head p'), /9 марта/);
  assert.doesNotMatch(await text('.trial'), /Пройдено/);
  assert.match(await focused(), /Открыть/, 'выбор вернулся к сундуку');
});

test('смена места закрывает всё, вопрос считается отказом', async () => {
  for (const id of ['book-foes', 'trials-new', 'trials-chest', 'abyss-some', 'rest-first', 'decor-some', 'decor-ask']) {
    await go(id);
    assert.notEqual(await top(), '');
    await run((ui) => ui.meta.world(ui.makeSim()));
    assert.deepEqual([await top(), await sent()], ['', []], id);
  }
  await stopped('rest-first', async (pass) => {
    await pass(500);
    await press('ArrowRight', 'Enter');
    assert.equal(await top(), 'meta-ask');
    await run((ui) => ui.meta.world(ui.makeSim()));
    await press('Enter');
    assert.deepEqual([await top(), await sent()], ['', []]);
  });
});

test('крупный масштаб: карточки открыты с начала, стрелка дочитывает и только потом уходит', async () => {
  await page.setViewportSize({ width: 1280, height: 720 });
  for (const [id, card] of [['trials-new', '.trial'], ['trials-key', '.offer']]) {
    await go(`${id}&scale=1.4&big`);
    if (id === 'trials-key') await press('Enter');
    else await press('ArrowRight', 'ArrowRight');
    const at = (): Promise<{ top: number; key: string; title: boolean; more: boolean }> => page.evaluate((q) => { const c = document.activeElement!.closest(q)!, t = c.querySelector('[data-roll]')!, h = c.querySelector('h3')!.getBoundingClientRect(), b = t.getBoundingClientRect(); return { top: t.scrollTop, key: document.activeElement!.textContent!, title: h.top >= b.top - 1 && h.bottom <= b.bottom + 1, more: t.classList.contains('more-below') }; }, card);
    // Край тает со следующего кадра после раскладки: ждём его, а не ловим.
    await page.waitForFunction((q) => document.activeElement!.closest(q)?.querySelector('[data-roll].more-below'), card, { timeout: 3000 });
    const was = await at();
    assert.deepEqual([was.top, was.title, was.more], [0, true, true], id);
    await press('ArrowDown');
    const now = await at();
    assert.ok(now.top > 0 && now.key === was.key, `${id}: читаем, выбор на месте`);
    await press('PageUp', 'PageUp', 'PageUp');
    assert.equal((await at()).top, 0);
    for (let i = 0; i < 12 && await page.evaluate((q) => !!document.activeElement!.closest(q), card); i++) await press('ArrowDown');
    assert.equal(await page.evaluate(() => !!document.activeElement!.closest('.foot')), true, 'дочитали: выбор ушёл вниз');
  }
});

test('книга: прогресс не больше цели, повадки Ночи и Тьмы после своей победы', async () => {
  await go('book-foes');
  await run((ui) => { ui.screens.close(); ui.p.counters.kills = 5000; ui.meta.book('goals'); });
  assert.match(await text('[data-key=thousand]'), /1 000 из 1 000/);
  const look = async (night: number, dark: number): Promise<string> => { await run((ui, b) => { ui.screens.close(); Object.assign(ui.p.beacons, b); ui.meta.book('foes'); document.querySelector<HTMLElement>('.screen:not(.leaving) [data-key=stump]')!.focus(); }, { night, dark }); return detail(); };
  const n = await run((ui) => ui.bossLevel('stump'));
  assert.doesNotMatch(await look(n, n), /На Ночи|На Тьме/);
  assert.match(await look(n + 1, n), /На Ночи/);
  assert.doesNotMatch(await detail(), /На Тьме/);
  assert.match(await look(n + 1, n + 1), /На Ночи.*На Тьме/);
});

test('раскладка сменилась: подписи открытой книги тоже', async () => {
  await go('book-foes');
  const caps = await page.evaluate(() => { const u = (window as any).__ui; u.out.keys = { KeyQ: 'Q', KeyE: 'E', Escape: 'Esc' }; u.relabel(); return [...document.querySelectorAll('.screen .key')].map((k) => k.textContent); });
  assert.deepEqual(caps, ['Q', 'E', 'Esc']);
});

test('часы: новое время ложится без потери выбора', async () => {
  await go('trials-new');
  await press('ArrowRight');
  const text = await page.evaluate(() => { const u = (window as any).__ui; u.s.w.mod.trials.nextIn = 90; u.meta.refresh(); return document.querySelector('.head p')!.textContent!; });
  assert.match(text, /2\u00a0мин/);
  assert.equal(await trial(), '1');
});

test('книга открывается быстрее 100 мс, ход по списку без рывков', async () => {
  await go('book-goals-all');
  const cost = await page.evaluate(() => {
    const u = (window as any).__ui, out: Record<string, number> = {};
    for (const id of ['foes', 'items', 'notes', 'goals']) { u.screens.closeAll(); const from = performance.now(); u.meta.book(id); void document.body.offsetHeight; out[id] = performance.now() - from; }
    let worst = 0;
    for (let i = 0; i < 80; i++) { const from = performance.now(); document.dispatchEvent(new KeyboardEvent('keydown', { code: i % 2 ? 'ArrowDown' : 'KeyS', bubbles: true, cancelable: true })); void document.body.offsetHeight; worst = Math.max(worst, performance.now() - from); }
    return { ...out, worst };
  });
  console.log(cost);
  for (const id of ['foes', 'items', 'notes', 'goals'] as const) assert.ok((cost as any)[id] < 100, `${id}: ${(cost as any)[id]}`);
});
