import type { Sim } from '../../core/api.ts';
import type { MenuKit } from './host.ts';
import { openLevelMap } from './map.ts';
import { openWorldMap } from './world.ts';

/**
 * Меню. Сборка:
 *   const options = makeOptions(settings, gear, { read: readControls, doubles, label: input.label, capture: input.capture, cancelCapture: input.cancelCapture });
 *   options.start();                                         // картинка, звук и ввод уже есть
 *   const kit = { host, screens, notices, options };
 *   await openTitle(kit);                                    // меню само откроет сохранения и настройки
 *   onLabels ввода: relabel() набора (или hud.relabel());  onMenu ввода: screens.menu(a) || a === 'map' && openMap(s, kit)
 *   openMap(s, kit);                                         // клавиша карты; pause.settings: () => openSettings(kit)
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
