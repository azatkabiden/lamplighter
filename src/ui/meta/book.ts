import type { Sim } from '../../core/api.ts';
import { el, keycap, num, panel, roll, tabs } from '../kit/index.ts';
import { closeButton } from './host.ts';
import type { MetaKit } from './host.ts';
import { known, pages, total } from './pages.ts';
import type { BookPage, Entry, PageId } from './pages.ts';

/** Где игрок остановился: живёт дольше самого экрана. */
export interface BookMemory { page: PageId; at: Partial<Record<PageId, { key: string; top: number }>> }
export const newMemory = (): BookMemory => ({ page: 'foes', at: {} });

const TABS: { id: PageId; label: string }[] = [{ id: 'foes', label: 'Враги' }, { id: 'items', label: 'Вещи' }, { id: 'notes', label: 'Записки' }, { id: 'goals', label: 'Достижения' }, { id: 'people', label: 'Жители' }];

export function openBook(s: Sim, kit: MetaKit, memory: BookMemory): void {
  const { host, screens } = kit, make = pages(s), built = new Map<PageId, { page: BookPage; sheet: HTMLElement; nodes: Map<string, HTMLButtonElement>; entries: Map<string, Entry> }>();
  const shelf = roll(el('div', 'shelf')), detail = roll(el('div', 'detail')), score = el('p', 'score');
  detail.setAttribute('role', 'region');
  detail.setAttribute('aria-label', 'Подробнее');
  let shown = '';

  /** Страница рисуется один раз, при первом взгляде: пока книга открыта, прогресс не меняется. */
  function build(id: PageId) {
    const old = built.get(id);
    if (old) return old;
    const page = make[id](), nodes = new Map<string, HTMLButtonElement>(), entries = new Map<string, Entry>();
    const sheet = el('div', 'sheet', ...page.groups.map((g) => el('section', '', el('h3', '', g.title, ' ', el('small', '', `${num(g.entries.filter((e) => e.known).length)} из ${num(g.entries.length)}`)), el('div', page.look, ...g.entries.map((e) => {
      const node = e.node();
      node.dataset.key = e.key;
      nodes.set(e.key, node);
      entries.set(e.key, e);
      return node;
    })))));
    const made = { page, sheet, nodes, entries };
    built.set(id, made);
    return made;
  }
  const spot = () => (memory.at[memory.page] ??= { key: '', top: 0 });
  const current = (): HTMLButtonElement | undefined => { const { nodes } = build(memory.page); return nodes.get(spot().key) ?? nodes.values().next().value; };
  function pick(node: HTMLElement | undefined): void {
    const key = node?.dataset.key, page = build(memory.page), entry = page.entries.get(key ?? '');
    if (!key || !entry || shown === `${memory.page}:${key}`) return;
    page.sheet.querySelector('.picked')?.classList.remove('picked');
    node.classList.add('picked');
    shown = `${memory.page}:${key}`;
    spot().key = key;
    detail.replaceChildren(...entry.detail().filter((k): k is Node => !!k && typeof k !== 'string'));
    detail.scrollTop = 0;
  }
  function turn(id: PageId): void {
    memory.page = id;
    const { page, sheet } = build(id), { top } = spot();
    shelf.replaceChildren(sheet);
    shelf.setAttribute('aria-label', page.label);
    score.textContent = `${page.found} ${num(known(page))} из ${num(total(page))}`;
    shelf.scrollTop = top;
    pick(current());
  }
  shelf.setAttribute('role', 'group');
  shelf.addEventListener('focusin', (e) => pick((e.target as Element).closest<HTMLElement>('[data-key]') ?? undefined));

  const strip = tabs<PageId>({ label: 'Разделы книги', items: TABS, value: memory.page, onChange: (id) => { screens.sound('ui.accept'); spot().top = shelf.scrollTop; turn(id); } });
  const flip = (by: number): void => {
    const buttons = [...strip.querySelectorAll<HTMLElement>('.tab')], onTab = strip.contains(document.activeElement), next = (TABS.findIndex((t) => t.id === memory.page) + by + TABS.length) % TABS.length;
    buttons[next].click();
    (onTab ? buttons[next] : current())?.focus({ preventScroll: true });
  };
  const side = (code: string): HTMLElement => { const k = keycap(() => host.key(code)).root; k.setAttribute('aria-hidden', 'true'); return k; };
  const root = panel({
    title: 'Книга фонарщика', cls: 'meta book',
    body: [el('div', 'strip', side('KeyQ'), strip, side('KeyE'), score), el('div', 'spread', shelf, el('div', 'page paper', detail))],
    foot: [closeButton(kit, 'book')],
  });
  turn(memory.page);
  screens.show({
    id: 'book', root, first: current, onClose: () => { spot().top = shelf.scrollTop; },
    onKey(e) {
      if (e.metaKey || e.ctrlKey || e.altKey) return false;
      if (e.code === 'KeyQ' || e.code === 'KeyE') { if (!e.repeat) flip(e.code === 'KeyQ' ? -1 : 1); return true; }
      if (e.code === 'PageDown' || e.code === 'PageUp') { detail.scrollBy({ top: detail.clientHeight * (e.code === 'PageDown' ? 0.8 : -0.8) }); return true; }
      // С вкладки вниз: туда, где остановились, а не в ближайшую по расстоянию.
      if ((e.code === 'ArrowDown' || e.code === 'KeyS') && strip.contains(document.activeElement)) { const to = current(); to?.focus({ preventScroll: true }); to?.scrollIntoView({ block: 'nearest' }); return true; }
      return false;
    },
  });
  // До показа у списка нет высоты, и прокрутка не держится.
  shelf.scrollTop = spot().top;
}
