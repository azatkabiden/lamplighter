// Ход Tab по кнопкам каждого состояния, Esc и размер надписей при смене масштаба.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { each, page, problems, run, shape, show, SHAPES, stand, go, press, top, focused } from './stand.test.ts';

stand();

test('масштаб только увеличивает: ни одна надпись не мельче прежней', { timeout: 240_000 }, async () => {
  await go('state=none');
  for (const id of ['title-saved', 'title-bad', 'saves-mixed', 'saves-bad', 'settings-game', 'settings-twins', 'world-last', 'world-wagon', 'map-all', 'err-again']) {
    await show(id);
    let was: number[] = [];
    for (const scale of [0.8, 0.9, 1, 1.1, 1.15, 1.2, 1.3, 1.4]) {
      await shape(page, [1280, 720, scale, false]);
      const now = await page.evaluate(() => [...document.querySelectorAll('.screen h2,.screen h3,.screen h4,.screen p,.screen b,.screen small,.screen .label,.screen .tab,.screen .key')].map((e) => parseFloat(getComputedStyle(e).fontSize) * ((e as any).currentCSSZoom ?? 1)));
      assert.ok(now.length > 2);
      assert.deepEqual(now.map((v, i) => [i, v, was[i] ?? 0]).filter(([, v, old]) => v < old - 0.05), [], `${id} ${scale}`);
      was = now;
    }
    await shape(page, SHAPES[1280]);
  }
});

/** Esc здесь не выход: меню это дно, загрузка идёт, без сохранений играть нельзя, а ожидание клавиши он отменяет. */
const STAYS = /^(title-|load-|err-nosaves|err-again|err-write|err-notices|settings-wait)/;
test('каждое состояние: до каждой кнопки доходит Tab, выбор виден, Esc закрывает', { timeout: 400_000 }, async () => {
  await each(async (s, on) => {
    // Пока ждём клавишу, любая из них станет новым назначением: ходить нельзя.
    const lost = s.id === 'settings-wait' ? [] : await on.evaluate(() => {
      const shown = [...document.querySelectorAll('.screen:not(.leaving)')].at(-1);
      if (!shown) return [];
      const all = (): HTMLElement[] => [...shown.querySelectorAll<HTMLElement>('button,input')], got = new Set<number>(), bad: string[] = [];
      const want = all().flatMap((n, i) => (n.matches(':not(:disabled,[tabindex="-1"])') && n.getClientRects().length ? [{ i, name: n.textContent, key: n.matches('.world .deeds .main') }] : []));
      // «В путь» относится к выбранному маяку: проход мимо других маяков её меняет, поэтому её клавиша Ввод прямо на маяке.
      // Два круга: лист справа меняется вслед за выбором на карте.
      for (let i = 0; i < want.length * 2; i++) {
        document.dispatchEvent(new KeyboardEvent('keydown', { code: 'Tab', bubbles: true, cancelable: true }));
        const a = document.activeElement as HTMLElement, r = a.getBoundingClientRect(), ring = a.matches('input') ? a.closest('.row')! : a;
        got.add(all().indexOf(a));
        if (r.top < 0 || r.bottom > innerHeight) bad.push(`не на виду: ${a.textContent}`);
        if (getComputedStyle(ring, '::after').content === 'none' && getComputedStyle(a).outlineStyle === 'none') bad.push(`выбор не виден: ${a.textContent}`);
      }
      return [...new Set([...bad, ...want.filter((w) => !got.has(w.i) && !w.key).map((w) => `не дошёл: ${w.name}`)])];
    });
    assert.deepEqual(lost, [], s.id);
    const open = (): Promise<number> => on.evaluate(() => document.querySelectorAll('.screen:not(.leaving)').length), before = await open();
    await on.keyboard.press('Escape');
    assert.equal(await open(), STAYS.test(s.id) ? before : before - 1, `${s.id}: Esc`);
  });
  assert.deepEqual(problems, []);
});

test('открытие любого экрана не дольше 100 мс', async () => {
  await go('state=none');
  // Первый показ греет код: игрок видит меню первым, его и греем.
  await show('title-full');
  for (const id of ['saves-full', 'settings-keys', 'settings-game', 'world-last', 'map-half']) {
    const took: number[] = [];
    for (let i = 0; i < 5; i++) {
      took.push(await run(async (m, id) => {
        const w = window as any, open = { 'saves-full': 'openSaves', 'settings-keys': 'openSettings', 'settings-game': 'openSettings', 'world-last': 'openWorldMap', 'map-half': 'openLevelMap' }[id as string]!;
        const menu = await (0, eval)('import("/src/ui/menu/index.ts")'), s = open === 'openWorldMap' ? m.stage.world({ kind: 'camp', level: 'camp' }, (p: any) => { p.beacons.dusk = 14; }) : open === 'openLevelMap' ? m.stage.world({ level: '1-2' }) : null;
        if (s && open === 'openLevelMap') m.stage.explore(s, 9);
        const from = performance.now();
        await (open === 'openSaves' ? menu.openSaves(m.kit) : open === 'openSettings' ? menu.openSettings(m.kit, (id as string).split('-')[1]) : menu[open](s, m.kit));
        void document.body.offsetHeight;
        const ms = performance.now() - from;
        m.kit.screens.close();
        await new Promise((r) => w.setTimeout(r, 120));
        return ms;
      }, id));
    }
    // Машина занята чужой работой: судим по лучшему разу.
    console.log(id, took.map(Math.round).join(' '));
    assert.ok(Math.min(...took) < 100, `${id}: ${took}`);
  }
});

test('выбор возвращается туда, откуда ушли', async () => {
  await go('state=none');
  await show('title-full');
  await press('ArrowDown', 'ArrowDown', 'Enter');
  assert.equal(await top(), 'saves');
  await press('Escape');
  assert.equal(await top(), 'title');
  assert.equal(await focused(), 'Сохранения');
  await press('ArrowDown', 'Enter');
  assert.equal(await top(), 'settings');
  await press('Escape');
  assert.equal(await focused(), 'Настройки');
});
