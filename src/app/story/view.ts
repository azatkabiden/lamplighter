import type { Chat, HintCard, Line, Spot, TalkView } from '../../ui/talk/index.ts';

/** Экран без экрана: для проверок и прогонов без картинки. */
export function quietView(): TalkView & { seen: { hint: HintCard | null; line: Line | null; chat: Chat | null; spot: Spot | null } } {
  const seen = { hint: null as HintCard | null, line: null as Line | null, chat: null as Chat | null, spot: null as Spot | null };
  return {
    seen, aim(p) { seen.spot = p; }, hint(h) { seen.hint = h; }, line(l) { seen.line = l; }, talk(c) { seen.chat = c; },
    frame() {}, close() { seen.chat = null; }, dispose() {},
  };
}
