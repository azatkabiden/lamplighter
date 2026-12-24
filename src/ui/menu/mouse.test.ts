// Мышь: щелчки, двойные щелчки, удержание, ползунки, назначение кнопки мыши.
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { click, focused, log, page, press, problems, run, show, stand, stopped, text, top, topIs } from './stand.test.ts';

stand();
beforeEach(() => { problems.length = 0; });

const value = (id: string): Promise<unknown> => run((m, id) => m.options.values[id], id);
const at = async (sel: string): Promise<{ x: number; y: number; width: number; height: number }> => (await page.locator(sel).first().boundingBox())!;
const pin = (id: string) => page.locator('.pin', { hasText: id });

test('меню: наведение выбор не двигает, щелчок открывает, двойной не проваливается дальше', async () => {
  await show('title-full');
  await page.locator('[data-go=settings]').hover();
  assert.match(await focused(), /^Продолжить/);
  await page.locator('[data-go=saves]').dblclick();
  assert.equal(await top(), 'saves', 'второй щелчок не нажал кнопку на новом экране');
  assert.deepEqual(await log('enter'), []);
  await click('Назад');
  assert.equal(await top(), 'title');
  await page.mouse.click(1200, 80);
  assert.equal(await focused(), 'Сохранения', 'щелчок мимо выбор не снял');
  await page.locator('[data-go=continue]').dblclick();
  await topIs('');
  assert.equal((await log('enter')).length, 1, 'двойной щелчок открывает одну игру');
});

test('удаление держат мышью: отпустил или увёл раньше, ничего не стёрто', async () => {
  // Часы стоят: сколько держали, решает тест, а не загрузка машины.
  await stopped('state=saves-full', async (pass) => {
    await pass(1000);
    await click('Удалить');
    await pass(1000);
    const b = await at('.panel.small .button.main'), x = b.x + b.width / 2, y = b.y + b.height / 2, places = (): Promise<number> => page.locator('.place.empty').count();
    await page.mouse.click(x, y);
    await pass(3000);
    assert.match(await top(), /confirm/, 'щелчок не удаляет');
    await page.mouse.move(x, y);
    await page.mouse.down();
    await pass(1400);
    await page.mouse.move(x, y - 200);
    await pass(3000);
    assert.match(await top(), /confirm/, 'увёл курсор: не удаляет');
    await page.mouse.up();
    await page.mouse.move(x, y);
    await page.mouse.down();
    await pass(1400);
    await page.mouse.up();
    await pass(3000);
    assert.match(await top(), /confirm/, 'отпустил раньше: не удаляет');
    assert.equal(await places(), 0);
    await page.mouse.down();
    await pass(1600);
    await page.mouse.up();
    await pass(1000);
    assert.deepEqual([await top(), await places()], ['saves', 1]);
    assert.match(await text('.saves .say'), /Место 1 свободно/);
  });
});

test('карта мира: щелчок выбирает, двойной ведёт в путь, кнопка тоже', async () => {
  await show('world-boss');
  await pin('1-1').click();
  assert.equal(await text('.world h3'), 'Старая тропа');
  assert.deepEqual(await log('send'), [], 'одного щелчка мало');
  await page.waitForTimeout(600);
  await pin('1-2').dblclick();
  assert.deepEqual((await log('send')).map(([c]) => c.level), ['1-2']);
  await page.waitForSelector('.notice');
  await page.locator('.world .deeds .main').dblclick();
  assert.equal((await log('send')).length, 1);
  await pin('5-3').dblclick();
  assert.deepEqual(await log('send'), [], 'закрытое не едет');
  await page.locator('.world .tab', { hasText: 'Ночь' }).click();
  assert.match(await text('.world .state'), /Гасильщика/);
  await click('Закрыть');
  assert.equal(await top(), '');
});

test('сложность сменили, не трогая выбора: он переходит на показанный маяк', async () => {
  await show('world-night');
  // WebKit кнопке под мышью выбора не даёт: он остаётся на маяке.
  await page.evaluate(() => { document.querySelector<HTMLElement>('.world .tab')!.click(); });
  assert.equal(await page.evaluate(() => document.activeElement!.className), 'pin big picked');
  assert.equal(await page.evaluate(() => document.activeElement!.textContent), '5-3');
});

test('уехали: экран закрыт сборкой, отказа не бывает', async () => {
  await show('world-early');
  await run((m) => { const send = m.kit.host.send; m.kit.host.send = (c: unknown) => { send(c); m.kit.screens.closeAll(); }; });
  await click('В путь');
  await page.waitForTimeout(600);
  assert.equal(await top(), '');
  assert.equal(await text('.notice'), '');
});

test('настройки: переключатель, выбор стрелками, ползунок, масштаб после отпускания', async () => {
  await show('settings-picture');
  const arrow = await at('[data-option=quality] .arrow.next');
  await page.mouse.click(arrow.x + 3, arrow.y + 5);
  assert.equal(await value('quality'), 'low');
  const back = await at('[data-option=quality] .arrow:not(.next)');
  await page.mouse.click(back.x + 3, back.y + 5);
  assert.equal(await value('quality'), 'auto');
  await page.locator('[data-option=blur]').click();
  assert.equal(await value('blur'), false);
  const s = await at('[data-option=scale] input'), y = s.y + s.height / 2;
  await page.mouse.move(s.x + s.width * 0.34, y);
  await page.mouse.down();
  await page.mouse.move(s.x + s.width * 0.6, y, { steps: 4 });
  assert.match(await text('[data-option=scale] output'), /11\d%/, 'число идёт сразу');
  assert.equal(await value('scale'), 100, 'пока держим, экран под курсором не едет');
  await page.mouse.up();
  assert.ok((await value('scale') as number) >= 110);
  await press('Escape');
  await show('settings-sound');
  const m = await at('[data-option=music] input');
  await page.mouse.click(m.x + 2, m.y + m.height / 2);
  assert.equal(await value('music'), 0);
  // WebKit сам кнопку по щелчку не выбирает: рамка всё равно уходит на нажатую вкладку.
  await page.evaluate(() => addEventListener('mousedown', (e) => e.preventDefault(), { capture: true }));
  await page.locator('.settings .tab').first().click();
  assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('.settings .tab')].map((n, i) => (n === document.activeElement || n.getAttribute('aria-selected') === 'true' ? i : -1)).filter((i) => i >= 0)), [0]);
});

test('кнопка мыши назначается и ничего под собой не нажимает', async () => {
  await show('settings-keys');
  await page.locator('[data-action=dodge]').click();
  const done = await at('.settings .foot .main');
  await page.mouse.click(done.x + 20, done.y + 20, { button: 'middle' });
  await page.waitForFunction(() => (window as any).__menu.options.controls.keys.dodge === 'Mouse1');
  assert.match(await text('[data-action=dodge]'), /СКМ/);
  await page.locator('[data-action=flash]').click();
  await page.mouse.click(done.x + 20, done.y + 20);
  await page.waitForFunction(() => (window as any).__menu.options.controls.keys.flash === 'Mouse0');
  assert.equal(await top(), 'settings', 'щелчок назначения не нажал «Готово»');
  await click('Готово');
  assert.equal(await top(), '');
  assert.deepEqual(problems, []);
});
