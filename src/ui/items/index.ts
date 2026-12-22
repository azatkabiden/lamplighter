import type { Sim } from '../../core/api.ts';
import type { GameEvent } from '../../core/events.ts';
import { count, WORDS } from '../kit/index.ts';
import { openBag } from './bag.ts';
import type { BagTab } from './bag.ts';
import { openChest } from './chest.ts';
import { makeCtx } from './common.ts';
import type { Ctx, Filter, ScreenId } from './common.ts';
import { openForge } from './forge.ts';
import type { ForgeTab } from './forge.ts';
import { openGems } from './gems.ts';
import { openHerbs } from './herbs.ts';
import type { ItemsKit } from './host.ts';
import { openShop } from './shop.ts';
import { TALK } from './words.ts';

export type { HeroStand, ItemsHost, ItemsKit } from './host.ts';
export type { ScreenId } from './common.ts';
export { itemsCss } from './style.ts';

const IDS: readonly ScreenId[] = ['bag', 'chest', 'forge', 'shop', 'herbs', 'gems'];
/** После этих событий открытый экран перерисовывается: мир мог идти под ним. */
const NEWS = new Set<GameEvent['type']>(['pickup', 'embers', 'levelUp', 'equipped', 'unlock']);

/**
 * Экраны вещей. listeners: [(e) => items.event(e)] при создании мира, items.world(s) после него и на каждом новом месте.
 *   items.open('forge', { tab: 'scrap', talk: 'Захар: «Тише»' })
 */
export function makeItems(kit: ItemsKit) {
  const filter: Filter = { slot: '', rarity: '', sort: 'power' };
  let s: Sim | null = null, ctx: Ctx | null = null, lost = 0, due = false;
  const close = (): void => { for (const id of IDS) kit.screens.close(id); };
  return {
    world(next: Sim): void { close(); s = next; ctx = null; lost = 0; },
    event(e: GameEvent): void {
      if (e.type === 'pickup' && e.wagon) { lost++; kit.notices.show({ id: 'wagon', icon: 'bag', title: 'Сумка полна', text: `${count(lost, WORDS.item)} ${lost === 1 ? 'ждёт' : 'ждут'} в повозке Галки.`, time: 5 }); }
      if (!due && ctx && NEWS.has(e.type) && IDS.some((id) => kit.screens.top?.id === id)) { due = true; queueMicrotask(() => { due = false; ctx?.update(); }); }
    },
    /** talk: строка жителя вместо обычной. */
    open(id: ScreenId, o: { tab?: BagTab | ForgeTab; talk?: string } = {}): void {
      if (!s || kit.screens.open) return;
      ctx = makeCtx(kit, s, filter, { ...TALK, ...(o.talk ? { [id]: o.talk } : {}) });
      if (id === 'bag') openBag(ctx, o.tab as BagTab);
      else if (id === 'chest') openChest(ctx);
      else if (id === 'forge') openForge(ctx, o.tab as ForgeTab);
      else ({ shop: openShop, herbs: openHerbs, gems: openGems })[id](ctx);
    },
    close,
    dispose: close,
  };
}
export type Items = ReturnType<typeof makeItems>;
