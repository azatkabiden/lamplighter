// Каждый экран с одной клавиатуры и переназначение клавиш.
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { focused, log, page, press, problems, run, show, stand, text, top, topIs } from './stand.test.ts';

stand();
beforeEach(() => { problems.length = 0; });

const ways = (): Promise<unknown> => run((m) => m.options.controls.keys);
/** Клавиша этого дела по-настоящему: event.code. */
const code = (a: string): Promise<string> => run((m, a) => m.options.controls.keys[a], a);
const bind = async (action: string, ...keys: string[]): Promise<void> => { await page.evaluate((a) => document.querySelector<HTMLElement>(`[data-action="${a}"]`)!.focus(), action); await press('Enter', ...keys); await page.waitForTimeout(30); };
const row = (a: string): Promise<string> => text(`[data-action="${a}"]`);

test('главное меню: ход по кругу, Enter открывает, Esc и повтор ничего не ломают', async () => {
  await show('title-full');
  await log('sound');
  assert.match(await focused(), /^Продолжить/, 'сразу на «Продолжить»');
  await press('ArrowUp');
  assert.equal(await focused(), 'Выход', 'вверх с первой: на последнюю');
  assert.ok((await log('sound')).some(([n]) => n === 'ui.focus'));
  await press('ArrowDown', 'KeyS');
  assert.equal(await focused(), 'Новая игра');
  await press('Escape');
  assert.equal(await top(), 'title', 'из меню Esc не выбрасывает');
  await press('Enter');
  await topIs('saves');
  assert.match(await text('.saves .say'), /Все три места заняты/);
  assert.equal(await focused(), 'Удалить', 'пришли освобождать');
  await press('Escape');
  assert.equal(await focused(), 'Новая игра', 'выбор вернулся');
  assert.deepEqual(await log('enter'), [], 'никакая игра не началась');
});

test('главное меню: продолжить и новая игра уходят один раз, держать Enter бесполезно', async () => {
  await show('title-saved');
  await page.keyboard.down('Enter');
  for (let i = 0; i < 5; i++) await page.keyboard.down('Enter');
  await page.keyboard.up('Enter');
  await topIs('');
  assert.deepEqual(await log('enter'), [[1, 'continue']]);
  await show('title-saved');
  await press('ArrowDown', 'Enter');
  await topIs('');
  assert.deepEqual(await log('enter'), [[2, 'new']], 'новая игра в первое свободное место');
});

test('живой вид за меню по последней игре и убран на выходе', async () => {
  await show('title-first');
  assert.deepEqual(await log('backdrop'), [[null]], 'до первого маяка мёртвый костёр');
  assert.equal(await page.evaluate(() => document.querySelector('.menu-title')!.classList.contains('cold') && !document.querySelector('.lantern .glow')), true, 'фонарь вывески не горит');
  await show('title-full');
  assert.deepEqual(await log('backdrop'), [[5]], '15 маяков: последний этап');
  assert.equal(await page.evaluate(() => !!document.querySelector('.lantern .glow')), true);
  await press('Enter');
  await topIs('');
  assert.equal((await log('unhang')).length, 1);
});

test('выход: прощание, отказ словами', async () => {
  await show('title-first');
  await run((m) => { m.kit.host.quit = async () => { throw new Error('io'); }; });
  await press('ArrowUp', 'Enter');
  await page.waitForSelector('.notice');
  assert.match(await text('.notice'), /Выйти не удалось.*Прогресс сохранён/);
  assert.equal(await focused(), 'Выход', 'отказ оставил выбор');
  await run((m) => { m.kit.host.quit = async () => {}; });
  await press('Enter');
  await page.waitForSelector('.farewell');
  assert.match(await text('.farewell'), /До встречи/);
});

test('сохранения: вопрос стоит на отказе, удаляет только удержание, короткое нажатие нет', async () => {
  await show('saves-mixed');
  await press('ArrowDown', 'Enter');
  assert.match(await text('.panel.small'), /Удалить место 1\?.*Пропадёт всё: 24 маяка, герой 31-го уровня/);
  assert.equal(await focused(), 'Оставить');
  await press('Enter');
  assert.equal(await top(), 'saves');
  assert.equal(await focused(), 'Удалить', 'отказ вернул выбор');
  await press('Enter', 'ArrowRight', 'Enter');
  assert.match(await top(), /confirm/, 'короткое нажатие не удаляет');
  await page.keyboard.down('Enter');
  await page.waitForTimeout(700);
  await page.keyboard.up('Enter');
  assert.match(await top(), /confirm/, 'отпустили раньше: не удаляет');
  await page.keyboard.down('Enter');
  await topIs('saves');
  // Клавишу всё ещё держат: новая игра сама не начнётся.
  for (let i = 0; i < 4; i++) await page.keyboard.down('Enter');
  await page.keyboard.up('Enter');
  await page.waitForFunction(() => document.querySelector('[data-slot="1"]')!.classList.contains('empty'));
  assert.match(await text('.saves .say'), /Место 1 свободно/);
  assert.equal(await focused(), 'Новая игра');
  assert.equal(await page.evaluate(() => (document.activeElement!.closest('[data-slot]') as HTMLElement).dataset.slot), '1');
  assert.deepEqual(await log('enter'), []);
});

test('пока место перечитывают, ни повтор, ни соседняя кнопка не срабатывают', async () => {
  await show('saves-unread');
  await run((m) => { const w = window as any, saves = m.kit.host.saves, list = saves.list; w.__lists = 0; saves.list = () => { w.__lists++; return new Promise((ok) => { w.__give = () => { saves.list = list; ok(list()); }; }); }; });
  await press('Enter', 'Enter');
  assert.equal(await page.evaluate(() => document.activeElement!.getAttribute('aria-busy')), 'true', 'ждёт, но не гаснет');
  await page.evaluate(() => document.querySelector<HTMLElement>('[data-slot="2"] [data-deed=new]')!.click());
  assert.equal(await page.evaluate(() => (window as any).__lists), 1);
  assert.equal(await top(), 'saves');
  assert.deepEqual(await log('enter'), []);
  await page.evaluate(() => (window as any).__give());
  await page.waitForFunction(() => /всё ещё не читается/.test(document.querySelector('.saves .say')!.textContent!));
  assert.match(await focused(), /Прочитать ещё раз/);
});

test('отказ открыть место: слова, повтор, выбор на той же кнопке', async () => {
  await show('saves-busy');
  await topIs('message');
  assert.match(await text('.message'), /занято другим окном/);
  assert.equal((await log('enter')).length, 1);
  await press('Enter');
  await page.waitForFunction(() => (window as any).__menu.log.some((l: unknown[]) => l[0] === 'enter'));
  await topIs('message');
  await press('Escape');
  await topIs('saves');
  await page.waitForFunction(() => document.activeElement?.textContent === 'Продолжить');
});

test('карта мира: ход по маякам, Enter ведёт в путь один раз, отказ словами', async () => {
  await show('world-boss');
  assert.match(await focused(), /дорога открыта/);
  await press('ArrowLeft');
  assert.match(await text('.world h3'), /./);
  const done = await focused();
  assert.match(done, /маяк горит/);
  assert.match(await text('.world .deeds'), /Повторить/);
  assert.ok(done.startsWith(await text('.world h3')), 'лист про выбранный маяк');
  await press('Enter', 'Enter', 'Enter');
  const sent = await log('send');
  assert.equal(sent.length, 1, 'частый Enter уходит одной командой');
  assert.equal(sent[0][0].type, 'travel');
  assert.equal(sent[0][0].difficulty, 'dusk');
  await page.waitForSelector('.notice');
  assert.match(await text('.notice'), /Дорога не открылась/);
  assert.equal(await focused(), done, 'выбор на месте');
  await press('Enter');
  assert.equal((await log('send')).length, 1, 'после отказа можно снова');
});

test('карта мира: в закрытое не едет, сложность листают Q и E, Esc закрывает', async () => {
  await show('world-closed');
  assert.match(await focused(), /закрыто/);
  await log('sound');
  await press('Enter');
  assert.deepEqual(await log('send'), []);
  assert.ok((await log('sound')).some(([n]) => n === 'ui.error'));
  assert.match(await text('.world .state'), /Сначала зажги маяк «/);
  await press('KeyE');
  assert.match(await text('.world [aria-selected=true]'), /Ночь/);
  assert.match(await text('.world .state'), /Сначала победи Гасильщика на Сумерках/);
  assert.match(await focused(), /, закрыто, Сила/, 'выбор остался на карте');
  await press('KeyE');
  assert.match(await text('.world .state'), /Гасильщика на Ночи/);
  await press('KeyE', 'KeyQ');
  assert.match(await text('.world [aria-selected=true]'), /Тьма/);
  await press('Escape');
  assert.equal(await top(), '');
  await show('world-wagon');
  await press('Enter');
  assert.deepEqual(await log('send'), [], 'с полной повозкой не едет');
  assert.match(await text('.world .why'), /Разбери ещё 7 вещей/);
});

test('настройки: разделы Q и E, строки стрелками, сброс спрашивает', async () => {
  await show('settings-picture');
  await press('KeyE');
  assert.equal(await text('.settings [aria-selected=true]'), 'Звук');
  await press('ArrowDown', 'ArrowLeft', 'ArrowLeft');
  assert.equal(await run((m) => m.options.values.all), 90);
  await press('KeyE');
  assert.match(await focused(), /Удар и выстрел/, 'с середины раздела в начало следующего');
  await press('ArrowRight');
  assert.equal(await run((m) => m.options.values.mode), 'press');
  await press('ArrowDown', 'Space');
  assert.equal(await run((m) => m.options.values.assist), false);
  await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('.settings .foot button')][0].focus());
  await press('Enter');
  assert.match(await text('.panel.small'), /Раздел «Игра».*Другие разделы не изменятся/);
  assert.equal(await focused(), 'Не надо');
  await press('ArrowRight', 'Enter');
  await page.waitForFunction(() => (window as any).__menu.options.values.assist === true);
  assert.deepEqual(await run((m) => [m.options.values.mode, m.options.values.all]), ['hold', 90], 'звук не тронут');
  await press('Escape');
  assert.equal(await top(), '');
});

test('клавиши: новая, занятая, негодная, отмена, сброс', async () => {
  await show('settings-keys');
  await bind('dodge', 'KeyF');
  assert.equal(await code('dodge'), 'KeyF');
  assert.match(await focused(), /^Перекат/, 'выбор на той же строке');
  // Занятая: предупреждение у обоих, работают обе.
  await bind('flash', 'KeyF');
  assert.match(await text('.settings .say'), /одна клавиша/);
  assert.match(await row('flash'), /и перекат/);
  assert.match(await row('dodge'), /и вспышка/);
  await bind('flash', 'KeyG');
  assert.doesNotMatch(await text('.settings .say'), /одна клавиша/);
  // Отмена.
  const was = await ways();
  await bind('potion', 'Escape');
  assert.equal(await top(), 'settings', 'Esc отменил ожидание, а не закрыл экран');
  assert.deepEqual(await ways(), was);
  assert.doesNotMatch(await text('.settings .say'), /нажми клавишу/);
  // Негодная: говорим и ждём дальше.
  await bind('potion', 'F9');
  assert.match(await text('.settings .say'), /забирает система/);
  assert.deepEqual(await ways(), was);
  await press('KeyH');
  await page.waitForFunction(() => (window as any).__menu.options.controls.keys.potion === 'KeyH');
  // Клавиши самого меню тоже годятся и ничего не нажимают мимоходом.
  await bind('use', 'Tab');
  assert.equal(await code('use'), 'Tab');
  await bind('use', 'Enter');
  assert.equal(await code('use'), 'Enter');
  assert.doesNotMatch(await text('.settings .say'), /Нажми клавишу|нажми клавишу или/);
  // Пауза забирает и Esc.
  await bind('pause', 'KeyP');
  await bind('pause', 'Escape');
  assert.equal(await code('pause'), 'Escape');
  await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('.settings .foot button')][0].focus());
  await press('Enter', 'ArrowRight', 'Enter');
  await page.waitForFunction(() => (window as any).__menu.options.controls.keys.dodge === 'Space');
  assert.equal(await code('use'), 'KeyE');
  assert.match(await row('dodge'), /Пробел/);
  assert.deepEqual(problems, []);
});

test('закрыли экран во время ожидания: клавиша не назначится потом', async () => {
  await show('settings-wait');
  const was = await ways();
  await run((m) => m.kit.screens.close());
  await page.evaluate(() => { (window as any).__got = 0; document.body.addEventListener('keydown', () => { (window as any).__got++; }); });
  await press('KeyJ');
  assert.equal(await page.evaluate(() => (window as any).__got), 1, 'первая же клавиша не съедена');
  await page.waitForTimeout(50);
  assert.deepEqual(await ways(), was);
});

test('русская раскладка: подписи меняются на открытом экране сами', async () => {
  await show('settings-keys');
  assert.match(await row('use'), /E$/);
  await page.evaluate(() => { for (const type of ['keydown', 'keyup']) document.body.dispatchEvent(new KeyboardEvent(type, { code: 'KeyB', key: 'и', bubbles: true, cancelable: true })); });
  assert.deepEqual([await row('use'), await row('flash'), await row('up'), await row('map')], ['ДействиеУ', 'ВспышкаЙ', 'ВверхЦ', 'КартаЬ']);
  assert.match(await text('.settings .strip'), /^Й.*У$/, 'и у разделов');
  await page.evaluate(() => { for (const type of ['keydown', 'keyup']) document.body.dispatchEvent(new KeyboardEvent(type, { code: 'KeyB', key: 'b', bubbles: true, cancelable: true })); });
  assert.match(await row('use'), /E$/);
});

test('карта уровня закрывается своей клавишей, Esc и кнопкой', async () => {
  for (const key of ['KeyM', 'Escape', 'Enter']) {
    await show('map-half');
    await press(key);
    assert.equal(await top(), '', key);
  }
  await show('world-early');
  await press('KeyM');
  assert.equal(await top(), '', 'и карта мира');
});
