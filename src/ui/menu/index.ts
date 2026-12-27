import type { Sim } from '../../core/api.ts';
import type { MenuKit } from './host.ts';
import { openLevelMap } from './map.ts';
import { openWorldMap } from './world.ts';

/**
 * Menu. Assembly, in order:
 *   ui = mount([hudCss, menuCss, …]);  input = makeInput(…)      // input before menu: it intercepts keys first
 *   const host = await findHost().catch(() => openNoSaves(screens, findHost));
 *   const options = makeOptions(await loadSettings(host), gear, { read: readControls, doubles, label: input.label, capture: input.capture, cancelCapture: input.cancelCapture });
 *   options.start();                                          // picture, sound and input exist; new world: options.renew('look', 'quality', 'shake')
 *   const kit = { host: menuHost, screens, notices, options };  // menuHost: MenuHost from host.ts
 *   await openTitle(kit);                                     // the menu opens saves, settings and loading itself
 * enter(slot, how, progress): saves.open(slot, o), for copy saves.open(slot, o, true), for new saves.create(slot). Not ok: return state, the menu says it in words.
 *   Right after opening, before the first write: writer.onState(makeSaveNotice(notices, info.savesDir)), else the first failure passes silently.
 *   Opening.copy: copyTaken(notices, copy). loaded.ended: camp, then openEnded(screens, ended). HostInfo.recovered: pictureBack(notices).
 * Input: onLabels → the kit's relabel() or hud.relabel();  onMenu(a) → screens.menu(a) || (a === 'map' && openMap(s, kit)).
 * Pause: settings: () => openSettings(kit). travel event: close screens and take, a long one via cover(kit, …).
 * Quit: the menu calls options.flush() (that's settings.flush()) and waits up to 2.5 s, then host.quit(). Whoever quits past the menu (pause, before-quit) calls settings.flush() themselves.
 *   host.quit throws if the write failed: else the menu says "Progress saved".
 * Quality and calm of the world: gear.quality goes to world.setQuality, not view.setQuality, gear.look also to world.setComfort({ calm }), gear.lessFlashes to world.setComfort({ lessFlashes }). docs/RENDER.md, "World weather and water".
 * No receiver yet, the menu only stores them and calls Gear: frame cap (fps), background sound (background), hints (hints), outline (outline).
 * Screen changed past settings (fullscreen event): options.fullscreenIs(on).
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

/** Map key: world board in camp, level map during a run. */
export const openMap = (s: Sim, kit: MenuKit): void => (s.w.run.kind === 'camp' ? openWorldMap(s, kit) : openLevelMap(s, kit));
