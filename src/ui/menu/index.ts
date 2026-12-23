import type { Sim } from '../../core/api.ts';
import type { MenuKit } from './host.ts';
import { openLevelMap } from './map.ts';
import { openWorldMap } from './world.ts';

/**
 * Меню. Сборка, по порядку:
 *   ui = mount([hudCss, menuCss, …]);  input = makeInput(…)      // ввод раньше меню: он первым перехватывает клавиши
 *   const host = await findHost().catch(() => openNoSaves(screens, findHost));
 *   const options = makeOptions(await loadSettings(host), gear, { read: readControls, doubles, label: input.label, capture: input.capture, cancelCapture: input.cancelCapture });
 *   options.start();                                          // картинка, звук и ввод уже есть; новый мир: options.renew('look', 'quality', 'shake')
 *   const kit = { host: menuHost, screens, notices, options };  // menuHost: MenuHost из host.ts
 *   await openTitle(kit);                                     // сохранения, настройки и загрузку меню откроет само
 * enter(slot, how, progress): saves.open(slot, o), для copy saves.open(slot, o, true), для new saves.create(slot). Не ok: вернуть state, меню скажет словами.
 *   Сразу после открытия, до первой записи: writer.onState(makeSaveNotice(notices, info.savesDir)), иначе первый сбой пройдёт молча.
 *   Opening.copy: copyTaken(notices, copy). loaded.ended: лагерь, потом openEnded(screens, ended). HostInfo.recovered: pictureBack(notices).
 * Ввод: onLabels → relabel() набора или hud.relabel();  onMenu(a) → screens.menu(a) || (a === 'map' && openMap(s, kit)).
 * Пауза: settings: () => openSettings(kit). Событие travel: закрыть экраны и везти, долгое через cover(kit, …).
 * Выход: меню само зовёт options.flush() (это settings.flush()) и ждёт до 2,5 с, потом host.quit(). Кто выходит мимо меню (пауза, before-quit), зовёт settings.flush() сам.
 *   host.quit бросает ошибку, если запись не удалась: иначе меню скажет «Прогресс сохранён».
 * Качество и покой мира: gear.quality ведёт в world.setQuality, а не view.setQuality, gear.look ещё и в world.setComfort({ calm }), gear.lessFlashes в world.setComfort({ lessFlashes }). docs/RENDER.md, «Погода и вода мира».
 * Приёмника пока нет, меню их только хранит и зовёт Gear: предел кадров (fps), звук в фоне (background), подсказки (hints), контур (outline).
 * Экран сменили мимо настроек (событие fullscreen): options.fullscreenIs(on).
 */
export * from './host.ts';
export { makeOptions, OPTIONS, TABS } from './options.ts';
export type { OptionId, Options, Tab, Values } from './options.ts';
export { openTitle } from './title.ts';
export { openSaves } from './saves.ts';
export { openSettings } from './settings.ts';
export { openWorldMap } from './world.ts';
export { openLevelMap } from './map.ts';
export { cover } from './loading.ts';
export { copyTaken, makeSaveNotice, openEnded, openNoSaves, pictureBack } from './errors.ts';
export { menuCss } from './style.ts';

/** Клавиша карты: в лагере доска мира, в вылазке карта уровня. */
export const openMap = (s: Sim, kit: MenuKit): void => (s.w.run.kind === 'camp' ? openWorldMap(s, kit) : openLevelMap(s, kit));
