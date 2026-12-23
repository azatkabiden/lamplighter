// Настоящие сохранения app/save на диске, который переживает перезагрузку: ничего не пропадает молча.
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import type { Page } from 'playwright-core';
import { click, focused, go, log, page, press, problems, run, stand, text, top, topIs, until } from './stand.test.ts';

stand();
const TITLE = 'real&state=title-first';
const disk = (slot: number): Promise<string[]> => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? '[]') as string[], `slot${slot}`);
const put = (slot: number, copies: string[]): Promise<void> => page.evaluate(([k, v]) => localStorage.setItem(k, v), [`slot${slot}`, JSON.stringify(copies)]);
/** Сломать или починить диск этой страницы. */
const fail = (what: Record<string, unknown>): Promise<void> => page.evaluate((o) => { Object.assign(window, o); }, what);
/** Угольки: метка, по которой видно, какую запись открыли. */
const embers = (set?: number): Promise<number> => page.evaluate((v) => { const p = (window as any).__sim.w.profile; if (v !== undefined) p.embers = v; return p.embers; }, set);
const flush = (): Promise<boolean> => page.evaluate(() => (window as any).__writer.flush());
const place = (n: number): string => `.place[data-slot="${n}"]`;
const deed = (n: number, d: string): Promise<void> => page.click(`${place(n)} [data-deed="${d}"]`);
async function wipe(n: number): Promise<void> {
  await deed(n, 'wipe');
  await page.waitForSelector('.confirm:not(.leaving), [role=alertdialog]:not(.leaving)');
  await page.locator('button', { hasText: 'Удалить навсегда' }).last().click({ delay: 1700 });
}
/** Чистый диск, на нём игра: первая запись 11 угольков, свежая 22. */
async function played(): Promise<void> {
  await go(TITLE);
  await page.evaluate(() => localStorage.clear());
  await go(TITLE);
  await click('Новая игра');
  await topIs('');
  await embers(11);
  assert.equal(await flush(), true);
  await embers(22);
  assert.equal(await flush(), true);
}
beforeEach(() => { problems.length = 0; });

test('новая игра пишется сразу, после перезапуска «Продолжить» открывает свежую запись', async () => {
  await played();
  assert.ok((await disk(1)).length >= 3, 'запись и копии на диске');
  await go(TITLE);
  assert.match(await focused(), /^Продолжить/);
  assert.match(await text('.stack .main'), /Старая тропа · меньше минуты/);
  await press('Enter');
  await topIs('');
  assert.equal(await embers(), 22);
  // Вторая новая игра не ложится поверх первой.
  await go(TITLE);
  await click('Новая игра');
  await topIs('');
  assert.ok((await disk(2)).length > 0);
  await go('real&state=saves-empty');
  assert.deepEqual([await text(`${place(1)} h3`), await text(`${place(2)} h3`), await text(`${place(3)} h3`)], ['Старая тропа', 'Старая тропа', 'Свободно']);
  assert.match(await text(`${place(1)} .saved`), /^Сохранено сегодня в \d+:\d\d$/);
  assert.deepEqual(problems, []);
});

test('свежий файл не читается: копию берут только сами и с вопросом', async () => {
  await played();
  await go(TITLE);
  await fail({ __sick: 'fresh' });
  await click('Продолжить');
  await topIs('message');
  assert.match(await text('.message'), /Файл не читается.*Оно может быть цело/, 'старую копию молча не подсунули');
  // Диск ожил: повтор открывает свежую, ничего не потеряно.
  await fail({ __sick: '' });
  await click('Попробовать снова');
  await topIs('');
  assert.equal(await embers(), 22);

  // Уходя, страница записала бы ещё раз: копии берём заново.
  await played();
  await go(TITLE);
  await fail({ __sick: 'fresh' });
  await click('Сохранения');
  await topIs('saves');
  assert.match(await text(`${place(1)} .mark`), /Свежий файл не читается. Это целая копия, она старше/);
  assert.equal(await page.locator(`${place(1)} [data-deed=wipe]`).count(), 0, 'удалить целую копию рядом не предлагаем');
  await deed(1, 'copy');
  await until(() => text('.screen h2'), (t) => t.includes('Взять копию?'), 'вопрос');
  assert.match(await text('.screen p'), /Игра продолжится с копии: сегодня в \d+:\d\d\./, 'какая копия, сказано');
  await click('Подождать');
  await topIs('saves');
  assert.match(await focused(), /Взять копию/, 'выбор вернулся');
  await deed(1, 'copy');
  await page.locator('.screen:not([inert]) .main', { hasText: 'Взять копию' }).click();
  await topIs('');
  assert.equal(await embers(), 11, 'игра идёт с копии');
  await embers(33);
  assert.equal(await flush(), true);
  // Прежний свежий файл потом прочитался: новая дорога всё равно свежее.
  await go(TITLE);
  await click('Продолжить');
  await topIs('');
  assert.equal(await embers(), 33);
  assert.deepEqual(problems, []);
});

test('список не читается совсем: не «свободно», повтор словами, потом всё на месте', async () => {
  await played();
  await go(TITLE);
  await fail({ __sick: true });
  await click('Сохранения');
  await topIs('saves');
  assert.equal(await text('.place h3'), 'Файл не читается | Файл не читается | Файл не читается');
  assert.equal(await page.locator('[data-deed=new]').count(), 0, 'новую игру поверх нечитаемой не начать');
  await deed(1, 'again');
  await until(() => text('.saves .say'), (t) => /Место 1 всё ещё не читается/.test(t), 'отказ словами');
  assert.match(await focused(), /Прочитать ещё раз/, 'выбор на той же кнопке');
  await fail({ __sick: '' });
  await press('Enter');
  await until(() => text('.place h3'), (t) => t === 'Старая тропа | Свободно | Свободно', 'диск ожил');
  // Из меню за новой игрой при больном диске: сперва читать, а не удалять.
  await fail({ __sick: true });
  await deed(2, 'new');
  await topIs('message');
  await click('Не сейчас');
  await topIs('saves');
  await press('Escape');
  await topIs('title');
  await click('Новая игра');
  await topIs('saves');
  assert.match(await text('.saves .say'), /Прочитай ещё раз, прежде чем удалять/);
  assert.match(await focused(), /Прочитать ещё раз/);
  assert.deepEqual(problems, []);
});

test('удаление: вопрос, удержание, отказ диска словами, копии тоже стёрты', async () => {
  await played();
  await go('real&state=saves-empty');
  await deed(1, 'wipe');
  await until(() => text('.screen h2'), (t) => t.includes('Удалить место 1?'), 'вопрос');
  assert.match(await text('.screen p'), /Пропадёт всё: .*герой 1-го уровня.*Копии тоже сотрутся/);
  await press('Enter');
  await topIs('saves');
  assert.ok((await disk(1)).length, 'с ходу Enter ничего не стирает');
  await fail({ __stuck: true });
  await wipe(1);
  await until(() => text('.message'), (t) => /Удалить не вышло.*Сохранение на месте/.test(t), 'отказ словами');
  await click('Понятно');
  await topIs('saves');
  assert.equal(await text(`${place(1)} h3`), 'Старая тропа');
  assert.match(await focused(), /Удалить/);
  assert.equal(await text('.saves .say'), '', 'стёртым не назвали');
  await fail({ __stuck: false });
  await wipe(1);
  await until(() => text('.saves .say'), (t) => t === 'Место 1 свободно.', 'удалено');
  assert.deepEqual(await disk(1), []);
  assert.equal(await page.evaluate(() => localStorage.getItem('slot1-bad')), null);
  await go('real&state=saves-empty');
  assert.equal(await text('.place h3'), 'Свободно | Свободно | Свободно');
  assert.deepEqual(problems, []);
});

test('открыто в другом окне: ни открыть, ни удалить, закрыли окно и пошло', async () => {
  await played();
  await go(TITLE);
  // Второе настоящее окно того же браузера держит место.
  const [other] = await Promise.all([page.waitForEvent('popup'), page.evaluate(() => { window.open(location.href); })]) as [Page, unknown];
  await other.waitForFunction(() => (window as any).__ready === true, null, { timeout: 60_000 });
  await other.locator('button', { hasText: 'Продолжить' }).click();
  await other.waitForFunction(() => !!(window as any).__writer);
  await click('Продолжить');
  await topIs('message');
  assert.match(await text('.message'), /Место занято другим окном/);
  await click('Не сейчас');
  await topIs('title');
  await click('Сохранения');
  await topIs('saves');
  await wipe(1);
  await until(() => text('.message'), (t) => /Место занято другим окном.*Ничего не стёрто/.test(t), 'занято');
  await click('Понятно');
  await topIs('saves');
  assert.ok((await disk(1)).length > 0);
  await deed(1, 'continue');
  await topIs('message');
  await other.close();
  await click('Попробовать снова');
  await topIs('');
  assert.equal(await embers(), 22);
  assert.deepEqual(problems, []);
});

test('испорчен свежий файл, испорчены все, записано новой игрой', async () => {
  await played();
  const [, copy] = await disk(1);
  await put(1, ['мусор', copy]);
  await put(2, ['мусор', '{"v":1', 'fonar 2 00000000\n{}\n{}']);
  await page.evaluate(async () => { const { seal } = await import('/src/app/save/format.ts' as string); localStorage.setItem('slot3', JSON.stringify([seal({ seq: 9, time: 1, packed: false, card: null }, '{"новое":1}', 99)])); });
  const future = await disk(3);
  await go(TITLE);
  assert.match(await text('.trouble'), /Не открываются места 2 и 3/);
  await click('Сохранения');
  await topIs('saves');
  assert.equal(await text(`${place(1)} .mark`), 'Восстановлено из копии');
  assert.match(await text(place(2)), /Сохранение испорчено.*Освободить место/);
  assert.match(await text(place(3)), /Сохранение новее игры.*Обнови игру/);
  assert.equal(await page.locator(`${place(2)} button, ${place(3)} button`).count(), 2, 'открыть их нечем');
  await deed(1, 'continue');
  await topIs('');
  assert.equal(await embers(), 11);
  assert.deepEqual(await disk(3), future, 'файл новой игры никто не тронул');
  // Освободить испорченное: спросят другими словами, потом там новая игра.
  await go('real&state=saves-empty');
  await wipe(2);
  await until(() => text('.saves .say'), (t) => t === 'Место 2 свободно.', 'освобождено');
  await deed(2, 'new');
  await topIs('');
  assert.ok((await disk(2)).length > 0);
  assert.deepEqual(await disk(3), future);
  assert.deepEqual(problems, []);
});

test('файл цел, а мир из него не поднимается: игра идёт с копии, файл отложен, потеря названа', async () => {
  await played();
  const [fresh, copy] = await disk(1);
  // Верная сумма, а прогресса внутри нет. Наиграно на две минуты больше, чем в копии.
  const bad = await page.evaluate(async ([fresh]) => {
    const { seal, unseal } = await import('/src/app/save/format.ts' as string), f = unseal(fresh), body = JSON.parse(f.body);
    delete body.w.profile;
    return seal({ ...f.head, card: { ...f.head.card, seconds: f.head.card.seconds + 130 } }, JSON.stringify(body)) as string;
  }, [fresh]);
  await go(TITLE);
  await put(1, [bad, copy]);
  await click('Продолжить');
  await topIs('');
  assert.equal(await embers(), 11);
  await until(() => text('.notice'), (t) => /Взята прежняя копия.*с копии: сегодня в \d+:\d\d\. Пропало игры: 2 мин\./.test(t), 'сказано честно');
  assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('slot1-bad')!) as string[]), [bad], 'файл отложен дословно');
  await embers(55);
  assert.equal(await flush(), true);
  await go(TITLE);
  await click('Продолжить');
  await topIs('');
  assert.equal(await embers(), 55);
  assert.equal(await text('.notice'), '', 'второй раз говорить не о чем');
  // Ни одной годной копии: испорчено, новая игра поверх не ложится.
  await go(TITLE);
  await put(1, [bad, 'мусор']);
  await click('Продолжить');
  await topIs('message');
  assert.match(await text('.message'), /Сохранение испорчено.*Ни файл, ни его копии не открываются/);
  assert.deepEqual(await disk(1), [bad, 'мусор']);
  assert.deepEqual(problems, []);
});

test('нет места и сбой записи: сообщение висит, прежнее цело, после починки снято', async () => {
  for (const [code, title] of [['nospace', 'На диске нет места'], ['io', 'Запись не удалась']]) {
    await played();
    const was = await disk(1);
    await fail({ __full: code });
    await embers(44);
    assert.equal(await flush(), false);
    await until(() => text('.notice'), (t) => t.includes(title) && t.includes('Прежнее сохранение цело') && t.includes('~/Library'), code);
    await page.waitForTimeout(600);
    await flush();
    assert.equal(await page.locator('.notice:not(.leaving)').count(), 1, 'повтор сбоя не плодит сообщений');
    assert.deepEqual(await disk(1), was, 'прежняя запись цела');
    await fail({ __full: '' });
    assert.equal(await flush(), true);
    await until(() => text('.notice'), (t) => t.includes('Запись снова идёт') && !t.includes(title), 'снято');
    await go(TITLE);
    await click('Продолжить');
    await topIs('');
    assert.equal(await embers(), 44);
  }
  // Новая игра на полном диске тоже говорит, а не молчит.
  await page.evaluate(() => localStorage.clear());
  await go(TITLE);
  await fail({ __full: 'nospace' });
  await click('Новая игра');
  await until(() => text('.notice'), (t) => t.includes('На диске нет места'), 'первая же запись');
  assert.deepEqual(problems, []);
});

test('сохранения недоступны: держит, молчит на повтор, удалось и отдаёт', async () => {
  await go('state=none');
  await page.evaluate(async () => {
    const w = window as any, { openNoSaves } = await import('/src/ui/menu/index.ts' as string);
    w.__calls = 0; w.__got = null;
    void openNoSaves(w.__menu.kit.screens, () => new Promise((ok, no) => { w.__calls++; w.__end = (v: unknown) => (v ? ok(v) : no(new Error('io'))); })).then((v: unknown) => { w.__got = v; });
  });
  const calls = (): Promise<number> => page.evaluate(() => (window as any).__calls), end = (v: unknown): Promise<void> => page.evaluate((v) => { (window as any).__end(v); }, v);
  await press('Escape');
  assert.equal(await top(), 'nosaves', 'мимо не пройти');
  await press('Enter', 'Enter');
  assert.equal(await calls(), 1);
  assert.match(await focused(), /Ищу сохранения/);
  await end(null);
  await until(() => text('.message .also'), (t) => /Пока не вышло/.test(t), 'первый отказ');
  await press('Enter');
  await end(null);
  await until(() => text('.message .also'), (t) => /запусти её снова/.test(t), 'второй отказ');
  assert.match(await focused(), /Попробовать снова/);
  await press('Enter');
  await end('диск');
  await topIs('');
  assert.equal(await page.evaluate(() => (window as any).__got), 'диск');
  assert.ok((await log('sound')).length > 0);
  assert.deepEqual(problems, []);
});
