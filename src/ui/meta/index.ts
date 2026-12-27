import type { Sim } from '../../core/api.ts';
import { openAbyss, openAbyssRest } from './abyss.ts';
import { newMemory, openBook } from './book.ts';
import { openDecor } from './decor.ts';
import { IDS } from './host.ts';
import type { Kit, MetaKit } from './host.ts';
import type { PageId } from './pages.ts';
import { openTrials } from './trials.ts';

export { metaCss } from './style.ts';
export type { MetaKit } from './host.ts';
export type { AbyssPart, AbyssRun, MetaPart, Trial, TrialsDay } from './needs.ts';
export type { PageId } from './pages.ts';

/**
 * Book, trials, Abyss, decorations. Styles: mount([hudCss, metaCss]).
 *   const meta = makeMeta(kit); … meta.world(s) at each new place; meta.refresh() after the clock command.
 */
export function makeMeta(parts: MetaKit) {
  const memory = newMemory();
  let s: Sim | null = null, day: { refresh(): void } | null = null;
  const kit: Kit = { host: parts.host, screens: parts.screens, notices: parts.notices, here: (w) => w === s };
  const at = (open: (s: Sim) => void) => (): void => { if (s) open(s); };
  return {
    world(next: Sim): void { s = next; for (const id of IDS) kit.screens.close(id); },
    book(page?: PageId): void { if (page) memory.page = page; if (s) openBook(s, kit, memory); },
    trials: at((w) => { day ??= openTrials(w, kit, () => { day = null; }); }),
    abyss: at((w) => openAbyss(w, kit)),
    abyssRest: at((w) => openAbyssRest(w, kit)),
    decor: at((w) => openDecor(w, kit)),
    /** The board is drawn under a chest, question or pause too: came back and a new day is on it. */
    refresh(): void { day?.refresh(); },
  };
}
export type Meta = ReturnType<typeof makeMeta>;
