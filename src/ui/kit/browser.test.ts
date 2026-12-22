// Набор деталей в настоящем Chromium: клавиатура и мышь с настоящим вводом, стопка экранов, сообщения.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { flat, focused, go, page, press, problems, run, stand, stopped, text, top } from './stand.test.ts';

stand('kit');

test('Escape сначала спрашивает сам экран, и при настоящем вводе тоже', async () => {
  await go('state=kit');
  const got = await run((ui) => {
    const { panel, button } = ui.parts, keys: string[] = [];
    (window as any).__keys = keys;
    ui.screens.show({ id: 'own', root: panel({ title: 'Свой', body: [button({ label: 'Да', onPress() {} })] }), onKey(e: KeyboardEvent) { keys.push(e.code); return keys.length < 2; } });
    return ui.screens.top.id;
  });
  assert.equal(got, 'own');
  await press('Escape');
  assert.equal(await top(), 'own', 'экран взял Escape себе');
  await press('Escape');
  assert.equal(await top(), 'kit', 'отказался: закрылся');
  assert.deepEqual(await run(() => (window as any).__keys), ['Escape', 'Escape'], 'спросили по разу');
});

test('выбор не теряется: кнопка погасла под вопросом, строка списка перерисована', async () => {
  await go('state=kit');
  await run((ui) => {
    const { panel, button, confirm } = ui.parts, all = ['Раз', 'Два', 'Три'].map((label) => button({ label, onPress: () => { void confirm(ui.screens, { title: label, text: '', yes: 'Да' }); } }));
    (window as any).__b = all;
    ui.screens.show({ id: 'own', root: panel({ title: 'Свой', body: all }), first: () => all[1] });
  });
  await press('Enter');
  await run(() => { (window as any).__b[1].disabled = true; });
  await press('Escape');
  assert.match(await focused(), /Три/, 'соседняя живая кнопка');
  // Сразу, не дожидаясь кадра: следующее нажатие не должно уйти в погасшую.
  assert.match(await run(async () => { (window as any).__b[1].disabled = false; (window as any).__b[2].disabled = true; await null; await null; return document.activeElement!.textContent!; }), /Два|Раз/, 'погасла под выбором на открытом экране');
  await run(() => { (window as any).__b[1].remove(); (window as any).__b[2].remove(); });
  assert.match(await focused(), /Раз/);
  await run((ui) => {
    const { panel, button, list, el } = ui.parts, l = list({ key: (r: any) => r.id, stamp: (r: any) => String(r.n), label: 'Строки', empty: 'Пусто', row: (r: any) => el('div', 'line', button({ label: `минус ${r.id}`, onPress() {} }), button({ label: `плюс ${r.id} ${r.n}`, onPress() {} })) });
    l.set([{ id: 'а', n: 1 }, { id: 'б', n: 1 }]);
    (window as any).__l = l;
    ui.screens.show({ id: 'rows', root: panel({ title: 'Строки', body: [l.root] }), first: () => l.root.querySelectorAll('button')[3] });
  });
  await run(() => (window as any).__l.set([{ id: 'а', n: 1 }, { id: 'б', n: 2 }]));
  assert.equal(flat(await focused()), 'плюс б 2');
  await run(() => (window as any).__l.set([{ id: 'а', n: 1 }]));
  assert.equal(flat(await focused()), 'плюс а 1');
  await run(() => { const l = (window as any).__l; l.set([{ id: 'а', n: 1 }, { id: 'б', n: 1 }, { id: 'в', n: 1 }]); l.root.querySelectorAll('button')[2].focus(); l.set([{ id: 'б', n: 2 }, { id: 'в', n: 1 }]); });
  assert.equal(flat(await focused()), 'минус б', 'та же кнопка той же строки, хотя строк стало меньше');
});

test('щелчок по погашенной кнопке и мимо кнопок выбор не снимает', async () => {
  await go('state=kit');
  await run((ui) => { const { panel, button } = ui.parts; ui.screens.show({ id: 'own', root: panel({ title: 'Свой', body: [button({ label: 'Раз', onPress() {} }), button({ label: 'Два', note: 'нельзя', disabled: true, onPress() {} }), button({ label: 'Три', onPress() {} })] }), first: () => document.querySelectorAll<HTMLElement>('[data-screen=own] button')[2] }); });
  for (const spot of ['button >> nth=1', 'h2']) {
    const r = (await page.locator(`[data-screen=own] ${spot}`).boundingBox())!;
    await page.mouse.click(r.x + r.width / 2, r.y + r.height / 2);
    await page.waitForFunction(() => document.activeElement?.textContent === 'Три', undefined, { timeout: 2000 }).catch(() => {});
    assert.equal(await focused(), 'Три', spot);
  }
  // Клавиша раньше таймера: ход всё равно от прежнего места.
  assert.equal(await run(() => { (document.activeElement as HTMLElement).blur(); document.dispatchEvent(new KeyboardEvent('keydown', { code: 'Tab', shiftKey: true, bubbles: true })); return document.activeElement!.textContent; }), 'Раз');
  await press('Tab');
  await press('Tab');
  assert.equal(await focused(), 'Раз');
});

test('экран без кнопок листается стрелками', async () => {
  await go('state=kit');
  await run((ui) => { const { panel, el } = ui.parts; ui.screens.show({ id: 'read', root: panel({ title: 'Письмо', body: Array.from({ length: 60 }, (_, i) => el('p', '', `Строка ${i}`)) }) }); });
  const at = (): Promise<number> => run(() => document.querySelector('[data-screen=read] .body')!.scrollTop);
  await press('ArrowDown');
  assert.ok((await at()) > 100);
  await press('KeyW');
  assert.equal(await at(), 0);
});

test('пустое гнездо: своё место в сетке, выбор с клавиатуры, нажатие', async () => {
  await go('state=kit');
  const size = await run((ui) => {
    const { panel, emptyTile, el } = ui.parts, tiles = [emptyTile('Пусто', undefined, () => { (window as any).__n = 'да'; }), emptyTile('Закрыто', 'lock')];
    ui.screens.show({ id: 'own', root: panel({ title: 'Гнёзда', body: [el('div', 'list grid', ...tiles)] }) });
    tiles[0].parentElement.style.width = '200px';
    return tiles.map((t: HTMLElement) => [t.offsetWidth, t.offsetHeight, t === document.activeElement, t.offsetTop === tiles[0].offsetTop]);
  });
  assert.deepEqual(size, [[60, 60, true, true], [60, 60, false, true]]);
  await press('Enter');
  assert.equal(await run(() => (window as any).__n), 'да');
});

test('подсказка по наведению, соседей и цель не закрывает', async () => {
  await go('state=kit-paper');
  for (const n of [0, 5, 15, 16, 20]) {
    const was = await focused();
    await page.locator('.list.grid .tile').nth(n).hover();
    await page.waitForFunction((i) => document.querySelectorAll('.list.grid .tile')[i].hasAttribute('aria-describedby'), n);
    const over = await run(() => { const t = document.querySelector('.tip')!.getBoundingClientRect(); return [...document.querySelector('.list.grid')!.children].filter((c) => { const r = c.getBoundingClientRect(); return Math.min(r.right, t.right) - Math.max(r.left, t.left) > 1 && Math.min(r.bottom, t.bottom) - Math.max(r.top, t.top) > 1; }).length; });
    assert.equal(over, 0, `вещь ${n}`);
    assert.equal(await page.locator('.tip').count(), 1);
    assert.equal(await focused(), was, 'наведение выбор не двигает');
  }
});

test('цветовая схема меняет ободок и стрелку', async () => {
  const look = async (scheme: string): Promise<string[]> => { await go(`state=results-win&scheme=${scheme}`); return run(() => { const ui = document.querySelector('.ui')!, s = getComputedStyle(ui); return [s.getPropertyValue('--m-nest-legendary'), s.getPropertyValue('--m-nest-rare'), getComputedStyle(document.querySelector('.trend path')!).fill, s.getPropertyValue('--m-boards').slice(0, 200)]; }); };
  const plain = await look('plain'), blue = await look('blue-yellow'), red = await look('red-green');
  assert.deepEqual(plain.map((v, i) => v === blue[i]), [false, false, false, true]);
  assert.notEqual(plain[2], red[2]);
});

/** Экран 'own' из кнопок, нажатия в window.__n. Возвращает место каждой. */
const own = (o: { labels: string[]; hold?: number; guard?: number; closable?: boolean }): Promise<{ x: number; y: number }[]> => run((ui, a) => {
  const { panel, button } = ui.parts, log: string[] = ((window as any).__n = []);
  const all = a.labels.map((label: string) => button({ label, hold: a.hold, onPress: () => log.push(label) }));
  ui.screens.show({ id: 'own', root: panel({ title: 'Свой', body: all }), guard: a.guard, closable: a.closable });
  return all.map((b: HTMLElement) => { const r = b.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
}, o);
const pressed = (): Promise<string[]> => run(() => (window as any).__n);

test('вопрос поверх вопроса: у каждого свой ответ; двойной щелчок не попадает в «да»', () => stopped('state=kit', async (pass) => {
  const answers = (): Promise<unknown[]> => run(() => (window as any).__a);
  await run((ui) => { const a: unknown[] = ((window as any).__a = ['ждёт', 'ждёт']); for (const i of [0, 1]) ui.parts.confirm(ui.screens, { title: `Вопрос ${i}`, text: 'Точно?', yes: 'Да' }).then((v: boolean) => { a[i] = v; }); });
  assert.deepEqual(await answers(), ['ждёт', 'ждёт']);
  await press('ArrowRight', 'Enter');
  assert.deepEqual(await answers(), ['ждёт', true]);
  assert.match(await focused(), /Не надо/);
  await press('Enter');
  assert.deepEqual(await answers(), [false, true]);
  // Кнопка ровно там, где вопрос поставит своё «да».
  await pass(100);
  await run((ui) => { void ui.parts.confirm(ui.screens, { title: 'Удалить?', text: '', yes: 'Да' }); for (const a of document.getAnimations()) if (a.effect!.getComputedTiming().endTime !== Infinity) a.finish(); });
  const yes = (await page.locator('.screen:last-child .button.main').boundingBox())!, x = yes.x + yes.width / 2, y = yes.y + yes.height / 2;
  await press('Escape');
  await pass(100);
  await run((ui, r) => {
    const { button, confirm } = ui.parts, b = button({ label: 'Удалить', onPress() { void confirm(ui.screens, { title: 'Удалить?', text: '', yes: 'Да' }).then((v: boolean) => { (window as any).__a = [v]; }); } });
    b.style.cssText = `position:fixed;left:${r.x}px;top:${r.y}px;width:${r.width}px;height:${r.height}px`;
    ui.screens.show({ id: 'del', root: b });
    (window as any).__a = ['ждёт'];
  }, yes);
  await pass(100);
  await page.mouse.dblclick(x, y);
  assert.deepEqual([await answers(), (await top()).slice(0, 7)], [['ждёт'], 'confirm']);
  await pass(400);
  await page.mouse.click(x, y);
  assert.deepEqual(await answers(), [true], 'обычный щелчок попадает');
}));

test('удержание: рано отпустил, держал, цифровой Enter; подпись и последствие меняются', () => stopped('state=kit', async (pass) => {
  await own({ labels: ['Стереть'], hold: 0.3 });
  for (const key of ['Enter', 'NumpadEnter', 'Space']) {
    const was = (await pressed()).length;
    await page.keyboard.down(key); await pass(299); await page.keyboard.up(key); await pass(300);
    assert.equal((await pressed()).length, was, `${key}: отпустил рано`);
    await page.keyboard.down(key); await pass(301); await page.keyboard.up(key);
    assert.equal((await pressed()).length, was + 1, key);
  }
  await run(() => { (window as any).__h = document.querySelector('[data-screen=own] button'); });
  await run(() => (window as any).__h.set({ label: 'Удалить', note: '7 вещей', key: 'X' }));
  assert.equal(flat(await focused()), 'Удалить7 вещейX');
  await run(() => (window as any).__h.set({ note: '', disabled: true }));
  assert.equal(await run(() => { const b = (window as any).__h; return `${b.textContent} ${b.disabled}`; }), 'УдалитьX true');
}));

test('удержание мышью: увёл или отпустил раньше, правая кнопка не держит', () => stopped('state=kit', async (pass) => {
  const [at] = await own({ labels: ['Стереть'], hold: 0.3 });
  await page.mouse.move(at.x, at.y);
  await page.mouse.down(); await pass(301);
  assert.deepEqual(await pressed(), ['Стереть'], 'держал');
  await page.mouse.up();
  await page.mouse.down(); await pass(200); await page.mouse.up(); await pass(300);
  assert.equal((await pressed()).length, 1, 'отпустил раньше');
  await page.mouse.down(); await pass(200); await page.mouse.move(5, 5); await pass(300); await page.mouse.up();
  assert.equal((await pressed()).length, 1, 'увёл курсор');
  await page.mouse.move(at.x, at.y);
  await page.mouse.down({ button: 'right' }); await pass(400); await page.mouse.up({ button: 'right' });
  assert.equal((await pressed()).length, 1, 'правая кнопка');
}));

test('экран выскочил сам: ни щелчок, ни клавиша, ни удержание до срока не считаются', () => stopped('state=kit', async (pass) => {
  const [at] = await own({ labels: ['Раз'], guard: 500 });
  await pass(499);
  await page.mouse.click(at.x, at.y); await press('Enter', 'Escape');
  assert.deepEqual([await pressed(), await top()], [[], 'own']);
  await pass(1);
  await page.mouse.click(at.x, at.y); await press('Enter');
  assert.deepEqual(await pressed(), ['Раз', 'Раз']);
  await press('Escape');
  await pass(100);
  const [hold] = await own({ labels: ['Держать'], guard: 500, hold: 0.3 });
  await page.mouse.move(hold.x, hold.y);
  await page.mouse.down(); await pass(490); await page.mouse.up();
  assert.deepEqual(await pressed(), [], 'удержание началось до срока');
}));

test('удержанный Enter из боя кнопку не жмёт', async () => {
  await go('state=kit');
  await page.keyboard.down('Enter');
  await own({ labels: ['Раз'] });
  // Второй и третий раз down: повтор от удержания.
  await page.keyboard.down('Enter'); await page.keyboard.down('Enter');
  assert.deepEqual(await pressed(), []);
  await page.keyboard.up('Enter');
  await press('Enter');
  assert.deepEqual(await pressed(), ['Раз']);
});

test('закрытие: нельзя закрыть клавишей, нижний закрывается по имени, верхний остаётся', async () => {
  await go('state=kit');
  await own({ labels: ['Раз'], closable: false });
  await press('Escape');
  assert.equal(await top(), 'own', 'closable: false');
  assert.equal(await run((ui) => ui.screens.menu('pause')), true, 'клавиша потрачена');
  assert.equal(await top(), 'own');
  await run((ui) => { ui.screens.show({ id: 'over', root: ui.parts.panel({ title: 'Верхний', body: [ui.parts.button({ label: 'Верх', onPress() {} })] }) }); ui.screens.close('own'); ui.screens.close('nobody'); });
  assert.deepEqual([await top(), await focused(), await run(() => [...document.querySelectorAll('.screen:not(.leaving)')].map((n) => (n as HTMLElement).dataset.screen))], ['over', 'Верх', ['kit', 'over']]);
  await press('Escape');
  assert.equal(await top(), 'kit');
  assert.ok(await run(() => document.activeElement!.closest('[data-screen=kit]')), 'выбор вернулся на живой экран');
});

test('сообщения: повтор обновляет прежнее и начинает срок заново, клавиша без Ctrl', () => stopped('state=kit', async (pass) => {
  const show = (words: string): Promise<void> => run((ui, t) => { (window as any).__n ??= []; ui.notices.show({ id: 'n', text: t, time: 5, action: { label: 'Вернуть', code: 'KeyZ', onPress: () => (window as any).__n.push(t) } }); }, words);
  const all = (): Promise<string[]> => run(() => [...document.querySelectorAll('.notice .words')].map((n) => n.textContent!));
  await show('Первое'); await pass(3000); await show('Второе');
  assert.deepEqual(await all(), ['Второе']);
  await pass(3000);
  assert.deepEqual(await all(), ['Второе'], 'срок первого второе не убирает');
  for (const mod of ['Control', 'Alt', 'Meta']) await press(`${mod}+KeyZ`);
  assert.deepEqual([await all(), await pressed()], [['Второе'], []], 'Ctrl+Z не наша');
  await press('KeyZ');
  assert.deepEqual([await all(), await pressed()], [[], ['Второе']]);
  await show('Третье'); await pass(5001);
  assert.deepEqual(await all(), []);
}));

test('ползунок, переключатель и вкладки: WASD, стрелки, что слышит диктор', async () => {
  await go('state=kit');
  await run((ui) => {
    const { panel, slider, toggle, tabs } = ui.parts, log: unknown[] = ((window as any).__n = []), on = (v: unknown): void => void log.push(v);
    ui.screens.show({ id: 'own', root: panel({ title: 'Свой', body: [
      tabs({ label: 'Разделы', value: 'b', items: [{ id: 'a', label: 'А' }, { id: 'b', label: 'Б' }, { id: 'c', label: 'В' }], onChange: on }),
      slider({ label: 'Звук', min: 0, max: 100, step: 5, value: 50, show: (v: number) => `${v}%`, onChange: on }), toggle({ label: 'Доводка', value: false, onChange: on })] }) });
  });
  const at = (q: string): Promise<void> => page.locator(`[data-screen=own] ${q}`).focus();
  await at('input');
  await press('KeyD', 'KeyD', 'KeyA', 'ArrowRight');
  assert.deepEqual(await pressed(), [55, 60, 55, 60]);
  assert.equal(await page.locator('[data-screen=own] input').getAttribute('aria-valuetext'), '60%');
  await at('.toggle');
  const said = (): Promise<string | null> => page.locator('[data-screen=own] .toggle').getAttribute('aria-checked');
  assert.equal(await said(), 'false');
  await press('Enter');
  assert.deepEqual([await said(), (await pressed()).at(-1), await text('[data-screen=own] .toggle .value')], ['true', true, 'Да']);
  const tabs = (): Promise<string[]> => run(() => [...document.querySelectorAll('[data-screen=own] .tab')].map((b) => `${b.textContent} ${b.getAttribute('aria-selected')} ${(b as HTMLElement).tabIndex}`));
  assert.deepEqual(await tabs(), ['А false -1', 'Б true 0', 'В false -1']);
  await at('.tab >> nth=1');
  await press('KeyD');
  assert.deepEqual([await tabs(), await focused(), (await pressed()).at(-1)], [['А false -1', 'Б false -1', 'В true 0'], 'В', 'c']);
  await press('ArrowRight');
  assert.equal(await focused(), 'А', 'по кругу');
});

test('«меньше движения»: по настройке и по системе ничего не едет', async () => {
  const moving = (): Promise<string[]> => run((ui) => {
    ui.screens.show({ id: 'own', root: ui.parts.panel({ title: 'Свой', body: [ui.parts.button({ label: 'Раз', onPress() {} })] }) });
    ui.notices.show({ id: 'n', text: 'Раз', time: 0 });
    return document.getAnimations().filter((a) => ((a.effect as KeyframeEffect).target as Element).closest('[data-screen=own],.notice')).map((a) => (a as CSSAnimation).animationName).filter((n) => /^ui-(in|fade)$/.test(n)).sort();
  });
  await go('state=kit');
  assert.deepEqual(await moving(), ['ui-fade', 'ui-in', 'ui-in'], 'обычно экран и сообщение въезжают');
  await go('state=kit&calm');
  assert.deepEqual(await moving(), []);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await go('state=kit');
  assert.deepEqual(await moving(), [], 'системная настройка');
  await page.emulateMedia({ reducedMotion: null });
});

test('кнопка с незнакомым значком стоит без него', async () => {
  await go('state=kit');
  assert.equal(await run((ui) => { const { button, svg, icons } = ui.parts; const odd = button({ label: 'Да', icon: 'nope', onPress() {} }); return `${odd.textContent}|${odd.children.length}|${svg(icons.nope).textContent}|${button({ label: 'Да', icon: 'lamp', onPress() {} }).querySelectorAll('svg').length}`; }), 'Да|1||1');
  assert.deepEqual(problems, []);
});
