import { button, choice, confirm, el, icons, keycap, panel, percent, slider, svg, tabs, toggle } from '../kit/index.ts';
import type { Action, MenuKit } from './host.ts';
import { OPTIONS, TABS } from './options.ts';
import type { OptionDef, Tab } from './options.ts';

const ACTIONS: [title: string, list: [Action, string][]][] = [
  ['Ходьба и бой', [['up', 'Вверх'], ['left', 'Влево'], ['down', 'Вниз'], ['right', 'Вправо'], ['melee', 'Ближний бой'], ['ranged', 'Дальний бой'], ['dodge', 'Перекат'], ['flash', 'Вспышка']]],
  ['Вещи и экраны', [['potion', 'Зелье'], ['use', 'Действие'], ['art1', 'Артефакт 1'], ['art2', 'Артефакт 2'], ['art3', 'Артефакт 3'], ['bag', 'Инвентарь'], ['map', 'Карта'], ['pause', 'Пауза']]],
];
const NAME = Object.fromEntries(ACTIONS.flatMap(([, l]) => l)) as Record<Action, string>;

export function openSettings({ screens, notices, options }: Pick<MenuKit, 'screens' | 'notices' | 'options'>, at: Tab = 'picture'): void {
  let tab = at, waiting: Action | null = null, unfit = false;
  // Строка над списком клавиш не уезжает с прокруткой: в ней и просьба нажать клавишу, и отказ.
  const page = el('div', 'page'), say = el('p', 'say'), off = new AbortController();

  /** Масштаб меняется, когда мышь отпустила ползунок. */
  let later: (() => void) | null = null, held = false;
  addEventListener('pointerdown', () => { held = true; }, { signal: off.signal, capture: true });
  for (const type of ['pointerup', 'pointercancel']) addEventListener(type, () => { held = false; later?.(); later = null; }, { signal: off.signal, capture: true });

  function row(d: OptionDef): HTMLElement {
    const set = (v: unknown): void => options.set(d.id, v as never), now = options.values[d.id];
    const node = d.kind === 'toggle' ? toggle({ label: d.label, note: d.note, value: now as boolean, onChange: (v) => { screens.sound('ui.accept'); set(v); } })
      : d.kind === 'choice' ? choice({ label: d.label, items: d.items, value: now as string, onChange: (v) => { screens.sound('ui.focus'); set(v); } })
      : slider({ label: d.label, min: d.min, max: d.max, step: d.step, value: now as number, show: (v) => percent(v / 100), onChange: (v) => { if (d.late && held) later = () => set(v); else set(v); } });
    // У переключателя пояснение ставит набор, у остальных своего места для него нет.
    if (d.note && d.kind !== 'toggle') node.querySelector('.label')!.append(el('small', '', d.note));
    node.dataset.option = d.id;
    return node;
  }

  // ─── Клавиши
  function keyRow(a: Action, twins: Action[]): HTMLElement {
    const wait = waiting === a, node = el('button', `row bind${twins.length ? ' twin' : ''}${wait ? ' waits' : ''}`, el('span', 'label', NAME[a], twins.length > 0 && !wait && el('small', '', `и ${twins.map((t) => NAME[t].toLowerCase()).join(', ')}`)),
      wait ? el('b', 'press', 'Нажми клавишу') : keycap(() => options.keys.label(options.controls.keys[a])).root);
    node.type = 'button';
    node.dataset.action = a;
    node.addEventListener('click', () => void rebind(a));
    return node;
  }
  async function rebind(a: Action): Promise<void> {
    if (waiting) return;
    waiting = a;
    unfit = false;
    screens.sound('ui.accept');
    paint(a);
    const code = await options.keys.capture();
    waiting = null;
    unfit = false;
    if (off.signal.aborted) return;
    // Esc отменяет, но самой паузе он годится.
    if (code && (code !== 'Escape' || a === 'pause')) { screens.sound('ui.accept'); options.bind(a, code); } else screens.sound('ui.back');
    paint(a);
  }
  // Негодную клавишу ввод пропускает молча, до нас доходит только её отпускание. Годная закончила бы ожидание нажатием:
  // отпустили её сейчас, значит, держали раньше. Негодную, которую держали раньше, помним сами.
  const pressed = new Set<string>(), fits = (code: string): boolean => options.keys.read({ keys: { up: code } }).keys.up === code;
  addEventListener('keydown', (e) => { if (!waiting) pressed.add(e.code); }, { signal: off.signal, capture: true });
  addEventListener('keyup', (e) => {
    if (pressed.delete(e.code) || !waiting || fits(e.code)) return;
    unfit = true;
    screens.sound('ui.error');
    paint(waiting);
  }, { signal: off.signal, capture: true });
  function keysPage(): HTMLElement[] {
    const twins = options.keys.doubles(options.controls.keys), of = (a: Action): Action[] => twins.find((t) => t.actions.includes(a))?.actions.filter((x) => x !== a) ?? [];
    const text = waiting && unfit ? `Эту клавишу забирает система. Для «${NAME[waiting]}» нажми другую${waiting === 'pause' ? '.' : ' или Esc.'}` : waiting ? `«${NAME[waiting]}»: нажми клавишу или кнопку мыши.${waiting === 'pause' ? '' : ' Esc оставит как было.'}`
      : twins.length ? 'У отмеченных дел одна клавиша: сработают все сразу.' : 'Выбери действие, потом нажми новую клавишу.';
    const bad = unfit || (!waiting && twins.length > 0);
    say.className = `say${bad ? ' bad' : ''}`;
    say.replaceChildren(...(bad ? [svg(icons.warn, 'glyph')] : []), text);
    return [el('div', 'binds', ...ACTIONS.map(([title, list]) => el('section', '', el('h3', '', title), ...list.map(([a]) => keyRow(a, of(a))))))];
  }

  function paint(focus?: string): void {
    // Кнопку под выбором сейчас заменят: выбор вернётся на такую же.
    const was = document.activeElement instanceof HTMLElement && page.contains(document.activeElement) ? document.activeElement : null;
    const key = focus ?? was?.dataset.action ?? was?.closest<HTMLElement>('[data-option]')?.dataset.option;
    page.className = `page ${tab}`;
    say.hidden = tab !== 'keys';
    page.replaceChildren(...(tab === 'keys' ? keysPage() : OPTIONS.filter((d) => d.tab === tab).map(row)));
    if (!key || screens.top?.id !== 'settings') return;
    const node = page.querySelector<HTMLElement>(`[data-action="${key}"],[data-option="${key}"]`);
    (node?.matches('button') ? node : node?.querySelector<HTMLElement>('input'))?.focus({ preventScroll: true });
  }

  say.setAttribute('role', 'status');
  const label = (): string => TABS.find((t) => t.id === tab)!.label;
  const reset = button({
    label: 'Как было вначале', kind: 'quiet', onPress: () => void (async () => {
      if (!(await confirm(screens, { title: 'Вернуть обычные настройки?', text: `Раздел «${label()}» станет таким, как в новой игре. Другие разделы не изменятся.`, yes: 'Вернуть' }))) return;
      options.reset(tab);
      paint();
    })(),
  });
  const root = panel({
    title: 'Настройки', cls: 'menu settings',
    body: [page], foot: [reset, button({ label: 'Готово', kind: 'main', key: () => options.keys.label('Escape'), onPress: () => { screens.sound('ui.back'); screens.close('settings'); } })],
  });
  const bar = tabs<Tab>({ label: 'Разделы настроек', items: TABS, value: tab, onChange: (id) => { screens.sound('ui.focus'); tab = id; paint(); root.querySelector('.body')!.scrollTop = 0; } });
  const side = (code: string): HTMLElement => { const k = keycap(() => options.keys.label(code)).root; k.setAttribute('aria-hidden', 'true'); return k; }, sides = [side('KeyQ'), side('KeyE')] as const;
  /** Клавишу забрал инвентарь, карта или пауза: разделы она не листает и не обещает. */
  const promise = (): void => { sides[0].hidden = !options.spare('KeyQ'); sides[1].hidden = !options.spare('KeyE'); };
  /** Как в книге: Q и E листают разделы с любого места. */
  const flip = (by: number): void => {
    const all = [...bar.querySelectorAll<HTMLElement>('.tab')], onTab = bar.contains(document.activeElement), next = all[(TABS.findIndex((t) => t.id === tab) + by + all.length) % all.length];
    next.click();
    (onTab ? next : page.querySelector<HTMLElement>('button,input'))?.focus({ preventScroll: true });
  };
  root.querySelector('.body')!.before(el('div', 'strip', sides[0], bar, sides[1]), say);
  promise();
  // Своё нажатие строка уже показала. Чужое (зелёная кнопка окна, отказ) показываем здесь. Подписи клавиш перечитает relabel набора.
  const stop = options.onChange((id) => {
    if (id === 'keys') { promise(); if (tab === 'keys' && !waiting) paint(); } else if (id === 'fullscreen' && tab === 'picture') paint();
  });
  options.onRefused(() => notices.show({ id: 'fullscreen', kind: 'error', title: 'Полный экран не включился', text: 'Система не разрешила. Попробуй ещё раз.' }));
  paint();
  screens.show({ id: 'settings', root, onKey(e) { if (e.metaKey || e.ctrlKey || e.altKey || (e.code !== 'KeyQ' && e.code !== 'KeyE') || !options.spare(e.code)) return false; if (!e.repeat) flip(e.code === 'KeyQ' ? -1 : 1); return true; }, first: () => bar.querySelector<HTMLElement>('[aria-selected=true]'), onClose() { later?.(); off.abort(); stop(); options.keys.cancelCapture(); options.onRefused(() => {}); } });
}
