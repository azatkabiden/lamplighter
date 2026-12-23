// Каждый экран с одной клавиатуры и переназначение клавиш.
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { focused, log, page, press, problems, run, shape, SHAPES, show, stand, text, top, topIs } from './stand.test.ts';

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
  assert.match(await text('.notice'), /Выйти не удалось.*прежнее сохранение цело/);
  assert.doesNotMatch(await text('.notice'), /Прогресс сохранён|можно закрыть/, 'сбой записи удачей не назван');
  assert.equal(await focused(), 'Выход', 'отказ оставил выбор');
  // Настройки дописаны до того, как окно закроется.
  await run((m) => { const w = window as any, was = w.__store.flush; w.__order = []; w.__store.flush = async () => { await new Promise((r) => setTimeout(r, 60)); w.__order.push('записано'); w.__store.flush = was; await was(); }; m.kit.host.quit = async () => { w.__order.push('закрыто'); }; });
  await press('Enter');
  await page.waitForSelector('.farewell');
  assert.match(await text('.farewell'), /До встречи/);
  assert.deepEqual(await page.evaluate(() => (window as any).__order), ['записано', 'закрыто']);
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

test('все места заняты, тесное окно: пояснение, номера и выбор на виду, край прокрутки обозначен', async () => {
  for (const at of ['1280-120', '1280-large', '1024', '1280']) {
    await show('none');
    await shape(page, SHAPES[at]);
    await run(async (m) => { const { openSaves } = await (0, eval)('import("/src/ui/menu/index.ts")'), w = window as any, card = { kind: 'abyss', level: 'floor-37', difficulty: 'dark', heroLevel: 60, seconds: 4e6, createdAt: 0, beacons: { dusk: 15, night: 15, dark: 15 } }; m.kit.host.saves.list = async () => [1, 2, 3].map((slot) => ({ slot, state: 'ok', card, savedAt: w.Date.now(), recovered: true })); await openSaves(m.kit, { full: true }); });
    await page.waitForTimeout(80);
    const look = () => page.evaluate(() => {
      const seen = (n: Element): boolean => { const r = n.getBoundingClientRect(), x = r.left + r.width / 2; return r.height > 8 && [r.top + 3, r.bottom - 3].every((y) => { const h = document.elementFromPoint(x, y); return !!h && (n.contains(h) || h.contains(n)) && y > 0 && y < innerHeight; }) && [...document.querySelectorAll('.saves .body,.saves .slots')].every((b) => { const q = b.getBoundingClientRect(); return !b.contains(n) || (r.top >= q.top - 1 && r.bottom <= q.bottom + 1); }); };
      const rests = [...document.querySelectorAll('.saves .rest')];
      return { say: document.querySelector('.saves .say')!.textContent, hidden: [...document.querySelectorAll('.saves .say,.saves .number,.saves .deeds button,.saves .foot button')].filter((n) => !seen(n)).map((n) => n.textContent), top: rests.map((r) => r.scrollTop), long: rests.map((r) => r.scrollHeight > r.clientHeight + 4), below: rests.map((r) => r.matches('.more-below')), above: rests.map((r) => r.matches('.more-above')), body: document.querySelector('.saves .body')!.scrollTop };
    });
    const first = await look();
    assert.match(first.say!, /Все три места заняты/);
    assert.deepEqual([first.hidden, first.top, first.body], [[], [0, 0, 0], 0], at);
    assert.deepEqual(first.below, first.long, `${at}: край снизу обозначен`);
    assert.equal(await focused(), 'Удалить');
    if (at === '1280-large') assert.ok(first.long[0], 'случай и правда тесный');
    if (!first.long[0]) continue;
    for (let i = 0; i < 6; i++) await press('PageDown');
    await page.waitForFunction(() => document.querySelector('.saves .rest')!.matches('.more-above:not(.more-below)'), null, { timeout: 4000 }).catch(() => {});
    const last = await look();
    assert.deepEqual([last.above[0], last.below[0], last.above[1]], [true, false, false], `${at}: долистали своё место, край теперь сверху`);
    assert.deepEqual(last.hidden, []);
    for (let i = 0; i < 6; i++) await press('PageUp');
    assert.equal((await look()).top[0], 0);
  }
  await shape(page, SHAPES[1280]);
});

test('Q или E отданы инвентарю: ни подписи, ни листания, свободная работает', async () => {
  await show('settings-keys');
  const caps = (): Promise<boolean[]> => page.evaluate(() => [...document.querySelectorAll('.screen:not(.leaving) .strip>.key')].map((k) => k.getClientRects().length > 0));
  assert.deepEqual(await caps(), [true, true], 'у боевых дел подпись остаётся');
  await bind('bag', 'KeyQ');
  assert.deepEqual(await caps(), [false, true], 'пропала сразу, на открытом экране');
  await press('KeyQ');
  assert.equal(await text('.settings [aria-selected=true]'), 'Клавиши');
  await press('KeyE');
  assert.equal(await text('.settings [aria-selected=true]'), 'Картинка');
  await press('Escape');
  await run(async (m) => { const { openWorldMap } = await (0, eval)('import("/src/ui/menu/index.ts")'); openWorldMap(m.stage.world({ kind: 'camp', level: 'camp' }, (p: any) => { p.beacons.dusk = 4; }), m.kit); });
  assert.deepEqual(await caps(), [false, true]);
  await press('KeyQ');
  assert.match(await text('.world [aria-selected=true]'), /Сумерки/);
  await press('KeyE');
  assert.match(await text('.world [aria-selected=true]'), /Ночь/);
});

test('отпустили клавишу, которую держали до назначения: систему не виним', async () => {
  // W держат ещё с боя: её нажатия экран настроек не видел.
  await show('none');
  await page.keyboard.down('KeyW');
  await run(async (m) => { const { openSettings } = await (0, eval)('import("/src/ui/menu/index.ts")'); openSettings(m.kit, 'keys'); });
  await page.evaluate(() => document.querySelector<HTMLElement>('[data-action=dodge]')!.focus());
  await page.keyboard.down('KeyF');
  await page.keyboard.down('F8');
  await press('Enter');
  await page.keyboard.up('KeyW');
  await page.keyboard.up('KeyF');
  await page.keyboard.up('F8');
  await page.waitForTimeout(30);
  assert.match(await text('.settings .say'), /«Перекат»: нажми клавишу/);
  assert.deepEqual((await log('sound')).filter(([n]) => n === 'ui.error'), []);
  await press('F8');
  await page.waitForTimeout(30);
  assert.match(await text('.settings .say'), /забирает система/, 'нажали сейчас: негодная');
  await press('KeyF');
  await page.waitForFunction(() => (window as any).__menu.options.controls.keys.dodge === 'KeyF');
});

test('«Меньше движения»: отказ на карте не дрожит, а звук и слова на месте', async () => {
  for (const calm of [false, true]) {
    await show('world-closed');
    await run((m, calm) => { m.options.set('calm', calm); }, calm);
    await log('sound');
    await press('Enter');
    assert.equal(await page.evaluate(() => document.querySelector('.world .why')!.getAnimations().length), calm ? 0 : 1);
    assert.ok((await log('sound')).some(([n]) => n === 'ui.error'));
    assert.match(await text('.world .state'), /Сначала зажги маяк/);
  }
});

test('живой вид: этап лагеря по маякам последней игры, после отказа места перечитаны', async () => {
  await show('none');
  const title = (dusk: number): Promise<void> => run(async (m, dusk) => {
    const { openTitle } = await (0, eval)('import("/src/ui/menu/index.ts")'), w = window as any, card = { kind: 'camp', level: 'camp', difficulty: 'dusk', heroLevel: 4, seconds: 60, createdAt: 0, beacons: { dusk, night: 0, dark: 0 } };
    w.__list = [{ slot: 1, state: 'ok', card, savedAt: 5, recovered: false }, { slot: 2, state: 'empty' }, { slot: 3, state: 'empty' }];
    m.kit.host.saves.list = async () => [...w.__list];
    m.kit.host.enter = async () => 'broken';
    m.kit.screens.closeAll();
    // Прежнее меню ещё гаснет: ждём, чтобы не спутать.
    while (document.querySelector('.screen')) await new Promise((r) => setTimeout(r, 20));
    await openTitle(m.kit);
  }, dusk);
  // Те же ступени, что у лагеря: каждые три маяка.
  for (const [dusk, stage] of [[1, 0], [2, 0], [3, 1], [5, 1], [6, 2], [9, 3], [14, 4], [15, 5]]) {
    await title(dusk);
    assert.deepEqual((await log('backdrop')).at(-1), [stage], `${dusk} маяков`);
  }
  for (const go of ['continue', 'new']) {
    await title(4);
    await page.evaluate((go) => document.querySelector<HTMLElement>(`[data-go=${go}]`)!.focus(), go);
    await page.evaluate(() => { (window as any).__list[0] = { slot: 1, state: 'broken' }; });
    await press('Enter');
    await topIs('message');
    await press('Enter');
    await topIs('title');
    await page.waitForFunction(() => /Место\s1\sиспорчено/.test(document.querySelector('.menu-title .trouble')!.textContent!));
    assert.equal(await page.locator('[data-go=continue]').count(), 0, `${go}: «Продолжить» больше не обещаем`);
    assert.deepEqual((await log('backdrop')).at(-1), [null]);
  }
});
