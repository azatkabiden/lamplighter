import type { Sim } from '../../core/api.ts';
import type { GameEvent } from '../../core/events.ts';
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

/** После этих событий открытый экран перерисовывается: мир мог идти под ним. */
const NEWS = new Set<GameEvent['type']>(['pickup', 'embers', 'levelUp', 'equipped', 'unlock']);

/**
 * Экраны вещей. Стили: mount([hudCss, itemsCss]). kit тот же, что у экрана боя, и необязательный host.hero.
 *   const items = makeItems({ host, screens, notices }); … createSim(spec, profile, { listeners: [(e) => items.event(e)] });
 *   items.world(s) на каждом новом месте; items.refresh() после команды clock.
 * Tab: onMenu('bag') → screens.menu('bag') || (!screens.open && (items.open('bag'), true)).
 * Лагерь: сундук 'chest', Захар 'forge', Галка 'shop', Мята 'herbs', Искра 'gems'; своя вкладка и строка жителя: open('forge', { tab: 'scrap', talk: 'Захар: «Тише»' }).
 * Раскладка или назначения сменились: input onLabels → hud.relabel() (или relabel() набора). Он перечитает клавиши и на открытом экране вещей, своего звать не нужно.
 * Экран открыт: сборка ставит паузу по screens onChange. Команда выполняется сразу: ответ виден на следующей строке.
 */
export function makeItems(parts: ItemsKit) {
  const filter: Filter = { slot: '', rarity: '', sort: 'power' };
  let s: Sim | null = null, ctx: Ctx | null = null, lost = 0, due = false;
  const kit: Kit = { host: parts.host, screens: parts.screens, notices: parts.notices, here: (w) => w === s };
  const close = (): void => { for (const id of IDS) kit.screens.close(id); };
  return {
    world(next: Sim): void { s = next; close(); ctx = null; lost = 0; kit.notices.drop('items'); kit.notices.drop('wagon'); },
    event(e: GameEvent): void {
      if (e.type === 'pickup' && e.wagon) { lost++; kit.notices.show({ id: 'wagon', icon: 'bag', title: 'Сумка полна', text: `${count(lost, WORDS.item)} ${plural(lost, ['ждёт', 'ждут', 'ждут'])} в повозке Галки.`, time: 5 }); }
      if (!due && ctx && NEWS.has(e.type)) { due = true; queueMicrotask(() => { due = false; ctx?.update(); ctx?.scrap.sync(); }); }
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
    /** Новый день или товар: открытый экран перечитывает мир, под вопросом тоже. */
    refresh(): void { ctx?.update(); },
    close,
    dispose: close,
  };
}
export type Items = ReturnType<typeof makeItems>;
