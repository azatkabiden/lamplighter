// Каждая настройка руками на экране: действует сразу на настоящие картинку, звук, эффекты и ввод и переживает перезапуск.
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { OPTIONS } from './options.ts';
import type { OptionId, Tab } from './options.ts';
import { click, go, log, page, press, problems, run, stand, text, until } from './stand.test.ts';

stand();
beforeEach(() => { problems.length = 0; });
const PAGE = 'real&gear&state=none';
type Real = Record<string, unknown>;
const real = (): Promise<Real> => page.evaluate(() => ({ ...(window as any).__real(), panels: document.querySelector<HTMLElement>('.ui')!.style.getPropertyValue('--panels') || getComputedStyle(document.querySelector('.ui')!).getPropertyValue('--panels').trim() }));

/**
 * Что поставить, что от этого меняется у приёмника, что ушло приёмнику, которого ещё нет: [имя, значение].
 * Порядок строк как у OPTIONS: общая громкость раньше остальных.
 */
const TRY: Record<OptionId, { to: unknown; real?: Real; sent?: [string, unknown] }> = {
  quality: { to: 'medium', real: { scale: 0 }, sent: ['quality', 'medium'] },
  fps: { to: 'free', sent: ['fps', 0] },
  fullscreen: { to: true, real: { full: true } },
  blur: { to: false, real: { dof: false } },
  scale: { to: 120, real: { unit: '12px' } },
  all: { to: 50, real: { music: 0.25, combat: 0.25, ambient: 0.25, ui: 0.25 } },
  music: { to: 50, real: { music: 0.0625, combat: 0.25 } },
  combat: { to: 0, real: { combat: 0, music: 0.0625 } },
  ambient: { to: 80, real: { ambient: 0.16 } },
  background: { to: true, sent: ['background', true] },
  mode: { to: 'press', real: { mode: 'press' } },
  assist: { to: false, real: { assist: false } },
  shake: { to: false, real: { shake: false } },
  lessFlashes: { to: true, real: { flashes: true } },
  numbers: { to: false, real: { numbers: false } },
  hints: { to: false, sent: ['hints', false] },
  panels: { to: 30, real: { panels: '0.3' } },
  less: { to: true, real: { less: true } },
  outline: { to: true, sent: ['outline', true] },
  scheme: { to: 'red-green', real: { scheme: 'red-green', uiScheme: 'red-green' } },
  bigText: { to: true, real: { big: '1.25' } },
  calm: { to: true, real: { calm: true, uiCalm: true } },
  pace: { to: 80, real: { pace: 0.8 } },
};
const values = (): Promise<Record<OptionId, unknown>> => run((m) => ({ ...m.options.values }));
const near = (a: unknown, b: unknown): boolean => (typeof a === 'number' && typeof b === 'number' ? Math.abs(a - b) < 1e-6 : a === b);
const openTab = (tab: Tab): Promise<void> => page.evaluate(async (tab) => { const { openSettings } = await import('/src/ui/menu/index.ts' as string), m = (window as any).__menu; m.kit.screens.close('settings'); openSettings(m.kit, tab); }, tab);
/** Как игрок: выбрать строку и жать стрелки или Enter, пока значение не то. */
async function turn(id: OptionId, to: unknown): Promise<void> {
  const d = OPTIONS.find((o) => o.id === id)!;
  await page.evaluate((id) => { const n = document.querySelector<HTMLElement>(`.settings [data-option="${id}"]`)!; (n.matches('button') ? n : n.querySelector('input')!).focus(); }, id);
  for (let i = 0; i < 40; i++) {
    const now = (await values())[id];
    if (now === to) return;
    await press(d.kind === 'toggle' ? 'Enter' : d.kind === 'choice' || (now as number) < (to as number) ? 'ArrowRight' : 'ArrowLeft');
  }
  assert.fail(`${id} не дошла до ${to}`);
}
const onDisk = (): Promise<string> => page.evaluate(() => (JSON.parse(localStorage.getItem('settings') ?? '[]') as string[])[0] ?? '');
/** Записалось само: никто не зовёт flush. */
const written = (part: string): Promise<string> => until(onDisk, (t) => t.includes(part), `на диске ${part}`);
async function clean(): Promise<void> { await go(PAGE); await page.evaluate(() => localStorage.clear()); await go(PAGE); await log('fps'); }
/** Поставить всё из TRY и проверить каждую сразу. */
async function all(): Promise<void> {
  let tab = '';
  for (const d of OPTIONS) {
    if (d.tab !== tab) { tab = d.tab; await openTab(d.tab); }
    const want = TRY[d.id], was = await real();
    await run((m) => { m.log.length = 0; });
    await turn(d.id, want.to);
    if (d.id === 'fullscreen') await page.waitForTimeout(30);
    const now = await real();
    if (d.id === 'quality') assert.notEqual(now.scale, was.scale, 'качество картинки сменилось');
    else for (const [k, v] of Object.entries(want.real ?? {})) { assert.ok(near(now[k], v), `${d.id}: ${k} стало ${now[k]}, а надо ${v}`); }
    if (want.sent) assert.equal((await log(want.sent[0])).at(-1)?.[0], want.sent[1], `${d.id}: дошло до приёмника`);
    assert.ok(want.sent || Object.entries(want.real!).some(([k]) => !near(was[k], now[k])), `${d.id}: до этого было иначе`);
  }
}

test('каждая настройка действует сразу и переживает перезапуск', async () => {
  await clean();
  assert.deepEqual(Object.keys(TRY), OPTIONS.map((d) => d.id), 'у каждой настройки есть проверка');
  for (const d of OPTIONS) assert.notEqual(TRY[d.id].to, d.value, `${d.id}: проверяем перемену`);
  await all();
  const set = await values(), was = await real();
  await written('"pace":80');
  await written('"mode":"press"');
  await go(PAGE);
  assert.deepEqual(await values(), set);
  assert.deepEqual(await real(), was, 'и после перезапуска всё так же действует');
  for (const [id, { sent }] of Object.entries(TRY)) if (sent) assert.equal((await log(sent[0])).at(-1)?.[0], sent[1], `${id}: приёмник узнал при запуске`);
  // Экран показывает то, что стоит.
  await openTab('game');
  assert.match(await text('[data-option=panels]'), /30\s?%/);
  assert.match(await text('[data-option=mode]'), /Нажатие$/);
  assert.deepEqual(problems, []);
});

test('«Как было вначале» возвращает только свой раздел, и это тоже записано', async () => {
  await clean();
  const start = await real(), usual = await values();
  await all();
  for (const tab of ['picture', 'sound', 'game', 'ease'] as const) {
    const before = await values();
    await openTab(tab);
    await click('Как было вначале');
    await page.locator('.screen:not([inert]) button', { hasText: /^Вернуть/ }).click();
    await until(values, (v) => OPTIONS.every((d) => v[d.id] === (d.tab === tab ? d.value : before[d.id])), `сброс ${tab}`);
  }
  await until(real, (r) => JSON.stringify(r) === JSON.stringify(start), 'всё снова действует как вначале');
  await written('"pace":100');
  await written('"mode":"hold"');
  await go(PAGE);
  assert.deepEqual(await values(), usual);
  assert.deepEqual(problems, []);
});

test('полный экран не дали: переключатель вернулся, сказано словами, в файле правда', async () => {
  await clean();
  await openTab('picture');
  await page.evaluate(() => { (window as any).__noFull = true; });
  await page.locator('.settings [data-option=fullscreen]').click();
  await until(() => text('.notice'), (t) => /Полный экран не включился/.test(t), 'отказ');
  assert.equal((await values()).fullscreen, false);
  assert.match(await text('[data-option=fullscreen]'), /Нет$/);
  await page.waitForTimeout(700);
  assert.doesNotMatch(await onDisk(), /"fullscreen":true/);
  // При запуске отказ молчит, выбор игрока остаётся.
  await page.evaluate(() => { (window as any).__noFull = false; });
  await page.locator('.settings [data-option=fullscreen]').click();
  await written('"fullscreen":true');
  await page.addInitScript(() => { (window as any).__noFull = !sessionStorage.getItem('fine'); });
  await go(PAGE);
  assert.equal(await text('.notice'), '');
  assert.match(await onDisk(), /"fullscreen":true/);
  await page.evaluate(() => { sessionStorage.setItem('fine', '1'); });
  assert.deepEqual(problems, []);
});

test('чужой файл настроек: битое и лишнее не мешают, поля новой игры целы', async () => {
  await clean();
  await page.evaluate(() => { const s = (window as any).__store; s.set('picture', { quality: 'ультра', fps: 60, scale: 1e9, blur: 'да', лучи: 7 }); s.set('sound', { all: -5, music: null, combat: 33 }); s.set('game', 'что?'); s.set('ease', null); });
  await written('лучи');
  await until(onDisk, (t) => t.includes('что?'), 'записано');
  await go(PAGE);
  const v = await values();
  assert.deepEqual([v.quality, v.fps, v.scale, v.blur, v.all, v.music, v.combat, v.panels, v.scheme], ['auto', '120', 140, true, 0, 100, 35, 55, 'plain']);
  await run((m) => m.options.set('blur', false));
  await until(onDisk, (t) => /"blur":false/.test(t) && /"лучи":7/.test(t), 'чужое поле осталось');
  assert.deepEqual(problems, []);
});
