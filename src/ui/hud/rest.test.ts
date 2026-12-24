// Пауза и итоги в настоящем Chromium: раскладка, клавиатура, мышь, отказы.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { states } from '../kit/page/states.ts';
import { broken, flat, focused, go, layout, page, press, problems, run, settle, stand, stopped, text, top } from '../kit/stand.test.ts';

stand('rest');

/** Состояния этого файла. Остальные проверяет fight.test.ts. */
const MINE = /^(pause|results|down)/;
test('все состояния паузы, итогов и гибели: ничего не вылезло, не обрезано, не накрыто и не мельче 14', { timeout: 180_000 }, async () => {
  assert.deepEqual(await layout(states.map((s) => s.id).filter((id) => MINE.test(id))), []);
  assert.deepEqual(problems, []);
});

test('итоги при любом масштабе не мельче, чем при 100%', async () => {
  await go('state=results-win');
  const sizes = await run((ui) => [1, 1.05, 1.1, 1.15, 1.2, 1.25, 1.3, 1.35, 1.4].map((scale) => {
    ui.ui.look({ scale });
    const n = document.querySelector('.fact b')!, r = document.querySelector('.panel.results')!.getBoundingClientRect(), list = document.querySelector('.panel.results .body')!;
    return { scale, tall: n.getBoundingClientRect().height, inside: r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth && list.scrollHeight <= list.clientHeight + 4 };
  }));
  for (const s of sizes) assert.ok(s.inside && s.tall >= sizes[0].tall - 0.1 && (s.scale < 1.1 || s.tall >= sizes[0].tall * 1.08), JSON.stringify(sizes));
});

test('пауза с клавиатуры: ход, вопрос, отказ, выход', async () => {
  await go('state=pause');
  assert.match(await focused(), /Продолжить/);
  await press('ArrowDown', 'KeyS');
  assert.match(await focused(), /Вернуться в лагерь/);
  await press('Enter');
  assert.match(await top(), /^leave/);
  assert.match(await focused(), /Не надо/, 'выбор на отказе');
  assert.equal(await run(() => (document.querySelector('[data-screen=pause]') as HTMLElement).inert), true, 'нижний экран неживой');
  await press('Escape');
  assert.equal(await top(), 'pause');
  assert.match(await focused(), /Вернуться в лагерь/, 'выбор вернулся туда, откуда ушёл');
  assert.deepEqual(await run((ui) => ui.sent), []);
  await press('Tab');
  assert.match(await focused(), /Сохранить и выйти/);
  await press('Tab');
  assert.match(await focused(), /Продолжить/, 'по кругу');
  assert.ok(await run(() => getComputedStyle(document.activeElement!, '::after').content !== 'none'), 'выбор виден');
  await press('Escape');
  assert.equal(await top(), '');
  assert.equal(await run((ui) => ui.input.enabled), true);
  await press('Escape');
  assert.equal(await top(), 'pause', 'Esc из боя открывает паузу');
});

const bag = (): Promise<{ worn: string; all: string[]; bag: string[]; embers: number; waits: string[] }> => run((ui) => { const p = ui.sim.w.profile; return { worn: p.worn.melee, all: Object.values(p.worn) as string[], bag: p.bag.map((i: any) => i.uid), embers: p.embers, waits: [...(p.parts.loot?.scrap?.uids ?? [])] }; });
const picked = (): Promise<string> => text('.detail h3');

test('итоги мышью: разбирается та вещь, на которую щёлкнули', async () => {
  await go('state=results-win');
  await settle();
  const tiles = page.locator('.finds .tile'), first = await picked();
  await tiles.nth(3).hover();
  assert.equal(await picked(), first, 'наведение не выбирает');
  await tiles.nth(2).click();
  const mine = await picked(), before = await bag();
  assert.notEqual(mine, first);
  // Курсор едет к кнопке через соседние вещи.
  await tiles.nth(4).hover();
  await page.getByText('Разобрать').hover();
  await page.getByText('Разобрать').click();
  const { waits } = await bag();
  assert.equal(await run((ui, uid) => ui.parts.itemName(ui.sim.loot.find(uid)), waits[0]), mine);
  assert.equal(waits.length, 1);
  // Ждущую разбора можно надеть: разбор отменяется сам.
  await page.getByText('Надеть').click();
  const after = await bag();
  assert.deepEqual([after.all.includes(waits[0]), after.waits, after.embers, await page.locator('.notice').count()], [true, [], before.embers, 0]);
  await tiles.nth(0).dblclick();
  assert.notDeepEqual((await bag()).all, after.all, 'двойной щелчок надевает');
});

test('повозка Галки: находка и причина на итогах', async () => {
  await go('state=loot-wagon');
  assert.match(await text('.find'), /в повозку Галки/);
  await go('state=results-wagon');
  await settle();
  assert.match(await text('.acts .button'), /ждёт в повозке Галки, надеть можно в лагере/);
  const was = await bag();
  await press('KeyE');
  assert.deepEqual(await bag(), was);
});

test('«вниз» не прыгает на вещь, спрятанную прокруткой', async () => {
  await go('state=results-full');
  await settle();
  await press('ArrowUp');
  for (let i = 0; i < 9; i++) {
    await press('ArrowDown');
    assert.ok(await run(() => { const r = document.activeElement!.getBoundingClientRect(), l = document.querySelector('.finds .list')!, b = l.getBoundingClientRect(); return !l.contains(document.activeElement) || (r.top >= b.top - 1 && r.bottom <= b.bottom + 1); }), `ход ${i}`);
  }
  const jump = await run(() => {
    const l = document.querySelector('.finds .list')!; l.scrollTop = 0;
    (document.querySelector('.finds .tile') as HTMLElement).focus({ preventScroll: true });
    document.querySelector<HTMLElement>('.acts .button')!.focus({ preventScroll: true });
    document.dispatchEvent(new KeyboardEvent('keydown', { code: 'ArrowUp', bubbles: true }));
    return l.scrollTop;
  });
  assert.equal(jump, 0, 'вверх с кнопки попадает в видимый ряд');
});

test('итоги по числам, сравнение и стрелка', async () => {
  await go('state=results-full');
  assert.match((await page.locator('.facts .fact b').allTextContents()).map(flat).join(' | '), /^1:07:05 \| 12 460 \| 1 из [1-9] \| \+134 857 \| \+1 402 300$/);
  await go('state=results-lost');
  assert.match(flat(await page.locator('.facts .fact b').nth(2).textContent()), /^0 из [1-9]/);
  await go('state=results-full');
  assert.equal(await text('.grown'), '+3 уровня, +3 очка чар');
  assert.match(await text('.wagon'), /ждёт 27 вещей\. Чтобы выйти снова, разбери ещё 7 вещей/);
  const wrong = await run((ui) => {
    const { sim } = ui, p = sim.w.profile, items = sim.w.mod.campaign.summary.found.map((u: string) => sim.loot.find(u)).sort((a: any, b: any) => b.power - a.power);
    return [...document.querySelectorAll('.finds .tile')].map((n, i) => {
      const it = items[i], d = Math.round(it.power) - Math.round(sim.loot.find(p.worn[it.slot]).power), t = n.querySelector('.trend')?.innerHTML ?? '';
      const want = d > 0 ? ui.parts.icons.up : d < 0 ? ui.parts.icons.down : '', box = document.createElement('i'); box.innerHTML = want;
      return n.querySelector('.power')!.textContent === String(it.power) && t === box.innerHTML ? '' : `${it.uid} ${it.power} ${d}`;
    }).filter(Boolean);
  });
  assert.deepEqual(wrong, []);
  assert.equal(flat(await text('.detail .versus')), 'сильнее на 94');
});

test('Бездна и испытание говорят своими словами', async () => {
  const say = async (state: string): Promise<string> => { await go(`state=${state}`); return flat(await run(() => [...document.querySelectorAll('.screen,.fallen:not([hidden])')].map((n) => n.textContent).join(' '))); };
  assert.match(await say('results-abyss'), /Осталось внизу: 12 400 угольков и 7 вещей/);
  assert.doesNotMatch(await say('results-abyss'), /Разобрано по дороге/);
  assert.match(await say('results-abyss-empty'), /Находки остались внизу.*Осталось внизу: 225 угольков и 2 вещи/);
  assert.match(await say('down-abyss'), /Огонь погас.*останется внизу/);
  assert.match(await say('down-trial'), /Испытание не пройдено/);
  assert.match(await say('pause-trial'), /Испытание: .*Испытание не засчитается/);
  assert.match(await say('results-trial'), /Испытание пройдено.*Награда дня571 уголёк и редкая вещь.*Ключ от сундука Тихона/);
  assert.match(await say('results-trial-lost'), /Испытание не пройдено/);
  for (const id of ['down-trial', 'pause-trial', 'results-trial', 'results-trial-lost', 'results-abyss', 'down-abyss']) assert.doesNotMatch(await say(id), /[Мм]аяк/, id);
});

test('первый маяк: «Что нового» видно целиком, украшения одной строкой', async () => {
  await go('state=results-first');
  const got = await run(() => { const low = document.querySelector('.results>.body')!.getBoundingClientRect().bottom; return [...document.querySelectorAll('.fresh-news .line')].map((n) => [n.querySelector('b')!.textContent, n.querySelector('small')!.textContent, n.getBoundingClientRect().bottom <= low + 1]); });
  assert.ok(got.length > 3 && got.every((l: unknown[]) => l[2]), JSON.stringify(got));
  assert.equal(got[0][0], 'Захар');
  assert.equal(got.filter((l: unknown[]) => l[0] === 'Украшения лагеря').length, 1);
});

test('подписи клавиш по раскладке: полка, открытый экран, сообщение', async () => {
  await go('state=results-win');
  await settle();
  const keys = (): Promise<string> => run(() => [...document.querySelectorAll('.dock .key,.acts .key')].map((k) => k.textContent).join(' '));
  assert.equal(await keys(), 'ЛКМ ПКМ R 1 2 3 Q E X');
  await page.evaluate(() => dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyJ', key: 'о' })));
  assert.equal(await keys(), 'ЛКМ ПКМ К 1 2 3 Й У Ч');
  await press('ArrowUp', 'ArrowRight');
  await page.evaluate(() => document.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyX', key: 'ч', bubbles: true })));
  assert.match(await text('.notice'), /ВернутьЯ/);
  await page.evaluate(() => dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyJ', key: 'j' })));
  assert.match(await text('.notice'), /ВернутьZ/);
});

test('итоги с клавиатуры: первые полсекунды глухи, надеть, разобрать, вернуть', () => stopped('state=results-win', async (pass) => {
  // Открываем заново уже при остановленных часах.
  await run((ui) => { ui.hud.world(ui.sim); ui.hud.update(0); });
  const old = await bag(), deaf = [old, [], 'results'];
  await pass(499);
  await press('KeyE', 'KeyX', 'Enter', 'Escape');
  assert.deepEqual([await bag(), await run((ui) => ui.sent), await top()], deaf, 'клавиши из боя ничего не сделали');
  await pass(1);
  await press('KeyE');
  const now = await bag();
  assert.notEqual(now.worn, old.worn);
  assert.match(await text('.acts'), /уже на тебе.*на тебе/, 'кнопки погасли и говорят почему');
  await press('ArrowUp', 'ArrowRight');
  assert.ok(await run(() => document.activeElement!.closest('.finds')), await focused());
  await press('KeyX');
  assert.match(await text('.notice'), /Разобрано: \d+ угол.*ВернутьZ/);
  assert.equal((await bag()).waits.length, 1);
  await press('KeyZ');
  assert.deepEqual([(await bag()).bag, (await bag()).waits, await page.locator('.notice').count()], [old.bag, [], 0], 'вернулась');
  await press('Enter');
  assert.notEqual((await bag()).worn, now.worn, 'Enter надевает выбранную');
}));

test('незавершённый разбор: угольки приходят по сроку и при выходе', () => stopped('state=results-win', async (pass) => {
  const start = await bag();
  await press('ArrowUp', 'ArrowRight', 'KeyX');
  await pass(9999);
  assert.deepEqual([(await bag()).embers, (await bag()).waits.length], [start.embers, 1], 'срок ещё идёт');
  await pass(2);
  const end = await bag();
  assert.ok(end.embers > start.embers && end.waits.length === 0 && end.bag.length === start.bag.length - 1);
  await press('KeyX', 'Escape');
  const out = await bag();
  assert.ok(out.embers > end.embers && out.waits.length === 0, 'выход завершает разбор');
  assert.equal((await run((ui) => ui.sent)).at(-1), 'goHome', 'Esc то же, что «В лагерь»');
}));

const go2 = '.panel.results .foot .button.main';
test('«в лагерь»: отказ через миг возвращает кнопку, удержанный Esc не жмёт', () => stopped('state=results-win', async (pass) => {
  const sent = (): Promise<string[]> => run((ui) => ui.sent), state = async (): Promise<unknown[]> => [await page.locator(go2).isDisabled(), await page.locator('.notice').count()];
  // Мир без дороги домой: команда уходит, ничего не меняется.
  await run((ui) => { ui.sim.command = () => {}; ui.sim.w.mod.campaign.away = false; });
  // Клавишу держали с боя: до экрана доходят одни повторы.
  await run(() => { for (let i = 0; i < 3; i++) document.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', repeat: true, bubbles: true, cancelable: true })); });
  assert.deepEqual([await sent(), await top()], [[], 'results'], 'удержанный Esc');
  await press('Escape');
  assert.deepEqual([await sent(), await state()], [['goHome'], [true, 0]]);
  await pass(399);
  assert.deepEqual(await state(), [true, 0]);
  await pass(2);
  assert.deepEqual(await state(), [false, 1]);
  assert.match(await text('.notice'), /Дорога не открылась/);
  assert.match(await focused(), /В лагерь/, 'выбор на кнопке');
  // Дорога открылась: сборка увозит, об отказе ни слова.
  await run((ui) => { ui.notices.drop('home'); ui.sim.w.mod.campaign.away = true; });
  await press('Enter'); await pass(1000);
  assert.deepEqual(await state(), [true, 0]);
}));

test('пауза: попытки, секреты, выход не удался', async () => {
  await go('state=pause');
  const lamps = (): Promise<number[]> => run((ui) => { const on = ui.parts.svg(ui.parts.icons.lamp).innerHTML, all = [...document.querySelectorAll('.tries .glyph')]; return [all.length, all.filter((n) => n.innerHTML === on).length]; });
  assert.deepEqual(await lamps(), [3, 2]);
  const secrets = async (n: number, tries: number): Promise<string> => { await run((ui, [a, b]) => { ui.screens.closeAll(); Object.assign(ui.sim.w.run, { secrets: a, tries: b }); ui.hud.pause(); }, [n, tries]); return flat(await run(() => [...document.querySelectorAll('.screen:not(.leaving) .fact')].find((f) => f.textContent!.includes('Секреты'))!.querySelector('b')!.textContent)); };
  const all = await run((ui) => ui.sim.map.spots.filter((p: any) => p.kind === 'secret').length);
  assert.ok(all > 0);
  assert.deepEqual([await secrets(0, 1), await secrets(1, 3)], [`0 из ${all}`, `1 из ${all}`]);
  await page.waitForFunction(() => document.querySelectorAll('.tries').length === 1);
  assert.deepEqual(await lamps(), [3, 3]);
  await run((ui) => { ui.stage.quitFails = true; });
  await page.getByText('Сохранить и выйти').click();
  await page.waitForSelector('.notice');
  assert.match(await text('.notice'), /Не удалось сохранить/);
  assert.match(await focused(), /Сохранить и выйти/);
  assert.equal(await run(() => (document.activeElement as HTMLButtonElement).disabled), false, 'можно попробовать ещё раз');
  assert.equal(await top(), 'pause');
  await run((ui) => { ui.stage.quitFails = false; });
  await press('Enter');
  assert.equal(await run(() => [...document.querySelectorAll('button')].find((b) => b.textContent!.includes('Сохранить и выйти'))!.disabled), true, 'второй раз не нажать, пока выходим');
});

test('сообщение о сбое не закрывает заголовков и кнопок при 140% крупно', async () => {
  await go('state=pause-error&scale=1.4&big');
  await page.waitForFunction(() => document.querySelector<HTMLElement>('.notices')!.dataset.at);
  assert.deepEqual(await broken(), []);
  // Над этим же сообщением открылся другой экран: оно ищет место заново.
  await page.getByText('Вернуться в лагерь').click();
  assert.match(await top(), /^leave/);
  await run(() => { for (const a of document.getAnimations()) if (a.effect!.getComputedTiming().endTime !== Infinity) a.finish(); });
  await page.waitForTimeout(200);
  assert.deepEqual(await broken(), []);
  await run((ui) => { ui.screens.closeAll(); });
  assert.equal(await run(() => document.querySelector<HTMLElement>('.notices')!.dataset.at), undefined, 'в бою место прежнее');
});

test('новый мир закрывает и забывает всё от прежнего', async () => {
  const state = (): Promise<unknown[]> => run((ui) => [ui.screens.top?.id ?? '', ui.input.enabled, document.querySelectorAll('.notice').length]);
  await go('state=pause-confirm');
  assert.deepEqual(await state(), ['leave', false, 0]);
  await run((ui) => ui.hud.world(ui.sim));
  assert.deepEqual(await state(), ['', true, 0], 'вопрос поверх паузы');
  assert.deepEqual(await run((ui) => ui.sent), [], 'закрытый вопрос это отказ');
  await go('state=pause-error');
  await page.waitForSelector('.notice');
  await run((ui) => ui.hud.world(ui.sim));
  assert.deepEqual(await state(), ['', true, 0], 'сообщение о сбое выхода');
  await go('state=results-win');
  await settle();
  await press('KeyE', 'ArrowUp', 'ArrowRight', 'KeyX');
  assert.deepEqual([(await state())[2], (await bag()).waits.length], [1, 1]);
  await run((ui) => { ui.sim.w.mod.campaign.summary = null; ui.sim.w.run.over = ''; ui.hud.world(ui.sim); ui.hud.update(0); });
  assert.deepEqual([await state(), (await bag()).waits], [['', true, 0], []], 'итоги закрыты, разбор завершён');
});
