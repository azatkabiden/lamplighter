import { t } from '../../core/text.ts';
import type { Sim } from '../../core/api.ts';
import type { GameEvent } from '../../core/events.ts';
import { forms } from '../../core/text.ts';
import { count, plural, WORDS } from '../kit/index.ts';
import { openBag } from './bag.ts';
import type { BagTab } from './bag.ts';
import { openChest } from './chest.ts';
import { IDS, makeCtx } from './common.ts';
import type { Ctx, Filter, ScreenId } from './common.ts';
import { openForge } from './forge.ts';
import type { ForgeTab } from './forge.ts';
import { openGems } from './gems.ts';
import { openHerbs } from './herbs.ts';
import type { ItemsKit, Kit } from './host.ts';
import { openShop } from './shop.ts';
import { TALK } from './words.ts';

export type { HeroStand, ItemsHost, ItemsKit } from './host.ts';
export type { ScreenId } from './common.ts';
export { itemsCss } from './style.ts';

/** After these events an open screen redraws: the world could go on under it. */
const NEWS = new Set<GameEvent['type']>(['pickup', 'embers', 'levelUp', 'equipped', 'unlock']);

/**
 * Item screens. Styles: mount([hudCss, itemsCss]). kit same as the combat screen's, optional host.hero.
 *   const items = makeItems({ host, screens, notices }); … createSim(spec, profile, { listeners: [(e) => items.event(e)] });
 *   items.world(s) at each new place; items.refresh() after the clock command.
 * Tab: onMenu('bag') → screens.menu('bag') || (!screens.open && (items.open('bag'), true)).
 * Camp: chest 'chest', Zahar 'forge', Galka 'shop', Mint 'herbs', Spark 'gems'; own tab and resident line: open('forge', { tab: 'scrap', talk: 'Zahar: "Quiet"' }).
 * Layout or bindings changed: input onLabels → hud.relabel() (or the kit's relabel()). It rereads keys on an open item screen too, no need to call your own.
 * Screen open: assembly pauses via screens onChange. A command runs at once: the reply shows on the next line.
 */
export function makeItems(parts: ItemsKit) {
  const filter: Filter = { slot: '', rarity: '', sort: 'power' };
  let s: Sim | null = null, ctx: Ctx | null = null, lost = 0, due = false;
  const kit: Kit = { host: parts.host, screens: parts.screens, notices: parts.notices, here: (w) => w === s };
  const close = (): void => { for (const id of IDS) kit.screens.close(id); };
  return {
    world(next: Sim): void { s = next; close(); ctx = null; lost = 0; kit.notices.drop('items'); kit.notices.drop('wagon'); },
    event(e: GameEvent): void {
      if (e.type === 'pickup' && e.wagon) { lost++; kit.notices.show({ id: 'wagon', icon: 'bag', title: t('Bag is full'), text: t`${count(lost, WORDS.item)} ${plural(lost, forms('is waiting', 'are waiting'))} in Galka's wagon.`, time: 5 }); }
      if (!due && ctx && NEWS.has(e.type)) { due = true; queueMicrotask(() => { due = false; ctx?.update(); ctx?.scrap.sync(); }); }
    },
    /** talk: resident line instead of the usual. */
    open(id: ScreenId, o: { tab?: BagTab | ForgeTab; talk?: string } = {}): void {
      if (!s || kit.screens.open) return;
      ctx = makeCtx(kit, s, filter, { ...TALK, ...(o.talk ? { [id]: o.talk } : {}) });
      if (id === 'bag') openBag(ctx, o.tab as BagTab);
      else if (id === 'chest') openChest(ctx);
      else if (id === 'forge') openForge(ctx, o.tab as ForgeTab);
      else ({ shop: openShop, herbs: openHerbs, gems: openGems })[id](ctx);
    },
    /** New day or goods: an open screen rereads the world, under the question too. */
    refresh(): void { ctx?.update(); },
    close,
    dispose: close,
  };
}
export type Items = ReturnType<typeof makeItems>;
