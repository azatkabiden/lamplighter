import type { Child } from './dom.ts';
import { cell, el, svg, textCell } from './dom.ts';
import { focusables } from './focus.ts';
import { num, plural, short, shortKey } from './format.ts';
import type { Forms } from './format.ts';
import { icons } from './icons.ts';
import type { IconName } from './icons.ts';
import { LOOK } from './mount.ts';
import { SCREENS } from './screens.ts';
import type { Screens } from './screens.ts';

/** Подпись клавиши. Функция живая: () => host.key('KeyE') перечитает relabel(), строка останется какой была. */
export type KeyLabel = string | (() => string);
const alive = new WeakMap<Element, () => void>();
/** Раскладка или назначения сменились: перечитать все живые подписи внутри root, открытые экраны тоже. */
export function relabel(root: ParentNode = document): void { for (const n of root.querySelectorAll('.key')) alive.get(n)?.(); }

/** Клавиша. Рисуется деревянной фишкой, надпись меняет раскладка. */
export function keycap(label: KeyLabel = ''): { root: HTMLElement; set(label: KeyLabel): void } {
  const root = el('kbd', 'key'), put = textCell(root);
  let from = label;
  const read = (): void => { const short = shortKey(typeof from === 'string' ? from : from()); put(short); root.classList.toggle('long', short.length > 4); };
  alive.set(root, read);
  read();
  return { root, set(v) { from = v; read(); } };
}

/** Имя, написанное в коде, сверяется с набором. Строку, пришедшую переменной, проверить нельзя: без рисунка кнопка останется без значка. */
type Known<I extends string> = I & (string extends I ? string : IconName);
export interface ButtonOptions<I extends string = IconName> {
  label: string; icon?: Known<I>; kind?: 'plain' | 'main' | 'quiet';
  /** Подпись клавиши справа. */
  key?: KeyLabel;
  /** Вторая строка мельче: последствия. */
  note?: string;
  disabled?: boolean;
  /** Держать столько секунд: для необратимого. */
  hold?: number;
  onPress(): void;
}
/** Кнопка из DOM и set: что назвали, то и сменится. note: '' убирает вторую строку. */
export type Button = HTMLButtonElement & { set(o: { label?: string; note?: string; key?: KeyLabel; disabled?: boolean }): void };
export function button<I extends string = IconName>(o: ButtonOptions<I>): Button {
  let key = o.key ? keycap(o.key) : null;
  const label = el('span', 'label'), now = { label: o.label, note: o.note ?? '' };
  const node = el('button', `button ${o.kind ?? 'plain'}`, o.icon && icons[o.icon] && svg(icons[o.icon], 'glyph'), label, key?.root) as Button;
  const write = cell((_: string) => label.replaceChildren(now.label, ...(now.note ? [el('small', '', now.note)] : [])));
  node.set = (v) => {
    if (v.label !== undefined) now.label = v.label;
    if (v.note !== undefined) now.note = v.note;
    write(`${now.label}\n${now.note}`);
    if (v.disabled !== undefined) node.disabled = v.disabled;
    if (v.key !== undefined) { if (key) key.set(v.key); else { key = keycap(v.key); label.after(key.root); } }
  };
  node.set({});
  node.type = 'button';
  node.disabled = !!o.disabled;
  if (!o.hold) { node.addEventListener('click', () => o.onPress()); return node; }
  let timer = 0;
  const time = o.hold * 1000, press = (e: KeyboardEvent): boolean => e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'Space';
  const start = (): void => { if (timer || node.disabled) return; node.classList.add('holding'); timer = window.setTimeout(() => { stop(); o.onPress(); }, time); };
  const stop = (): void => { clearTimeout(timer); timer = 0; node.classList.remove('holding'); };
  node.style.setProperty('--hold', `${o.hold}s`);
  node.append(el('i', 'fill'));
  node.addEventListener('pointerdown', (e) => { if (e.button === 0) start(); });
  node.addEventListener('keydown', (e) => { if (press(e)) { e.preventDefault(); if (!e.repeat) start(); } });
  node.addEventListener('keyup', (e) => { if (press(e)) stop(); });
  for (const type of ['pointerup', 'pointerleave', 'blur']) node.addEventListener(type, stop);
  return node;
}

export interface TabsOptions<T extends string> { label: string; items: { id: T; label: string; badge?: number }[]; value: T; onChange(id: T): void }
/** Вкладки: влево и вправо сразу переключают. */
export function tabs<T extends string>(o: TabsOptions<T>): HTMLElement {
  const root = el('div', 'tabs');
  root.setAttribute('role', 'tablist');
  root.setAttribute('aria-label', o.label);
  const all = o.items.map((it) => {
    const b = el('button', 'tab', it.label, !!it.badge && el('b', 'badge', num(it.badge)));
    b.type = 'button';
    b.dataset.ownX = '';
    b.setAttribute('role', 'tab');
    // WebKit сам кнопку по щелчку не выбирает: рамка осталась бы на прежней вкладке. С другого места выбор не уводим.
    b.addEventListener('click', () => { if (root.contains(document.activeElement)) b.focus({ preventScroll: true }); pick(it.id); });
    root.append(b);
    return b;
  });
  const mark = (id: T): void => all.forEach((b, i) => { const on = o.items[i].id === id; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; });
  let value = o.value;
  const pick = (id: T, focus = false): void => { if (id === value) return; value = id; mark(id); if (focus) all[o.items.findIndex((it) => it.id === id)].focus(); o.onChange(id); };
  root.addEventListener('keydown', (e) => {
    const by = e.code === 'ArrowRight' || e.code === 'KeyD' ? 1 : e.code === 'ArrowLeft' || e.code === 'KeyA' ? -1 : 0;
    if (!by) return;
    e.preventDefault();
    pick(o.items[(o.items.findIndex((it) => it.id === value) + by + o.items.length) % o.items.length].id, true);
  });
  mark(value);
  return root;
}

export interface Bar { root: HTMLElement; /** Доля 0…1 и надпись. */ set(value: number, label?: string): void }
/** Полоса. Потерянное ещё миг светится следом: это делает CSS, без кадров. marks: засечки долями. */
export function bar(kind: 'health' | 'boss' | 'lamp' | 'shield', name: string, marks: readonly number[] = []): Bar {
  const wound = el('i', 'wound'), fill = el('i', `fill fill-${kind}`), label = el('span', 'value');
  const root = el('div', `bar bar-${kind}`, el('div', 'pipe', wound, fill, ...marks.map((m) => { const i = el('i', 'notch'); i.style.left = `${m * 100}%`; return i; })), label);
  root.setAttribute('role', 'meter');
  root.setAttribute('aria-label', name);
  root.setAttribute('aria-valuemin', '0');
  root.setAttribute('aria-valuemax', '100');
  // Тысячные: мельче точки на экране не видно.
  const move = cell((v: number) => { fill.style.transform = wound.style.transform = `translateX(${(v - 1000) / 10}%)`; });
  const say = cell((v: number) => root.setAttribute('aria-valuenow', String(v))), write = textCell(label);
  return { root, set(value, text = '') { const v = Math.min(1, Math.max(0, value)); move(v > 0 ? Math.max(1, Math.round(v * 1000)) : 0); say(Math.round(v * 100)); write(text); } };
}

/** Число со значком: угольки, очки. Слово с окончанием читает экранный диктор. */
export function counter(icon: string, forms: Forms): { root: HTMLElement; set(n: number): void } {
  const value = el('b'), root = el('div', 'counter', svg(icons[icon], 'glyph'), value);
  const set = cell((n: number) => { value.textContent = n < 1e6 ? num(n) : short(n); root.setAttribute('aria-label', `${num(n)} ${plural(n, forms)}`); });
  root.setAttribute('role', 'status');
  root.setAttribute('aria-live', 'off');
  return { root, set };
}

const cover = (a: DOMRect, x: number, y: number, w: number, h: number): number => Math.max(0, Math.min(a.right, x + w) - Math.max(a.left, x)) * Math.max(0, Math.min(a.bottom, y + h) - Math.max(a.top, y));
/** Подсказка у вещи или кнопки: по наведению и по выбору с клавиатуры. Встаёт туда, где не закроет цель и соседей. Одна на весь экран. */
export function tip(target: HTMLElement, content: () => Child): void {
  let box: HTMLElement | null = null, timer = 0, over = false;
  // Строку перерисовали под курсором: ухода не будет, подсказка уходит сама.
  const watch = new MutationObserver(() => { if (!target.isConnected) hide(); });
  const hide = (): void => { clearTimeout(timer); watch.disconnect(); box?.remove(); box = null; target.removeAttribute('aria-describedby'); };
  const show = (): void => {
    const kid = content(), host = target.closest('.screen') ?? target.closest('.ui') ?? document.body;
    if (!kid || !target.isConnected || box) return;
    document.querySelector('.tip')?.remove();
    box = el('div', 'tip', kid);
    box.id = 'ui-tip';
    box.setAttribute('role', 'tooltip');
    host.append(box);
    watch.observe(host, { childList: true, subtree: true });
    target.setAttribute('aria-describedby', box.id);
    const at = target.getBoundingClientRect(), { width: w, height: h } = box.getBoundingClientRect(), gap = 12, edge = 8;
    const group = target.closest('.list') ?? target.parentElement!, all = group.getBoundingClientRect(), near = focusables(group).filter((n) => n !== target).map((n) => n.getBoundingClientRect());
    const midX = at.left + at.width / 2 - w / 2, midY = at.top + at.height / 2 - h / 2;
    const spots = [[midX, at.top - h - gap], [midX, at.bottom + gap], [at.right + gap, midY], [at.left - w - gap, midY], [all.right + gap, midY], [all.left - w - gap, midY], [midX, all.top - h - gap], [midX, all.bottom + gap]];
    let best = Infinity, left = 0, top = 0;
    for (const [px, py] of spots) {
      const x = Math.max(edge, Math.min(innerWidth - w - edge, px)), y = Math.max(edge, Math.min(innerHeight - h - edge, py));
      const cost = cover(at, x, y, w, h) * 100 + near.reduce((v, r) => v + cover(r, x, y, w, h), 0);
      if (cost < best - 1) { best = cost; left = x; top = y; }
    }
    box.style.left = `${Math.round(left)}px`;
    box.style.top = `${Math.round(top)}px`;
  };
  const wait = (): void => { hide(); timer = window.setTimeout(show, 250); };
  target.addEventListener('focus', wait);
  target.addEventListener('blur', () => { if (!over) hide(); });
  target.addEventListener('pointerenter', () => { over = true; if (!box) wait(); });
  target.addEventListener('pointerleave', () => { over = false; if (document.activeElement !== target) hide(); });
}

export interface ListOptions<T> { key(item: T): string; row(item: T): HTMLElement; /** Меняется вид строки, хотя ключ прежний. */ stamp?(item: T): string; empty: string; label: string; grid?: boolean }
/** Список: перерисовывает только новые и изменившиеся строки, прокрутка и выбор остаются. */
export function list<T>(o: ListOptions<T>): { root: HTMLElement; set(items: readonly T[], /** Слова, если вещей нет. */ none?: string): void } {
  const root = el('div', o.grid ? 'list grid' : 'list'), none = el('p', 'empty', o.empty);
  root.setAttribute('role', 'group');
  root.setAttribute('aria-label', o.label);
  const rows = new Map<string, { node: HTMLElement; stamp: string }>();
  return {
    root,
    set(items, words) {
      if (words !== undefined) none.textContent = words;
      // Выбор может стоять и на самой строке, и на кнопке внутри неё.
      const now = document.activeElement, held = root.contains(now) ? [...root.children].findIndex((n) => n.contains(now)) : -1, inner = held < 0 || root.children[held] === now ? -1 : focusables(root.children[held]).indexOf(now as HTMLElement);
      const same = [...rows].find(([, v]) => v.node === root.children[held])?.[0], keep = new Set(items.map(o.key));
      for (const [k, r] of rows) if (!keep.has(k)) { r.node.remove(); rows.delete(k); }
      items.forEach((it, i) => {
        const k = o.key(it), stamp = o.stamp?.(it) ?? '', old = rows.get(k);
        let node = old?.node;
        if (!node || old!.stamp !== stamp) { const next = o.row(it); node?.replaceWith(next); node = next; rows.set(k, { node, stamp }); }
        if (root.children[i] !== node) root.insertBefore(node, root.children[i] ?? null);
      });
      if (items.length) none.remove(); else root.append(none);
      // Строку с выбором перерисовали: выбор на ней же, убрали: на соседней. В строке с кнопками на той же по счёту.
      if (held < 0 || root.contains(document.activeElement)) return;
      const row = rows.get(same ?? '')?.node ?? (root.children[Math.min(held, items.length - 1)] as HTMLElement | undefined);
      const kids = row && inner >= 0 ? focusables(row) : [];
      (kids[Math.min(inner, kids.length - 1)] ?? row)?.focus();
    },
  };
}

export interface SliderOptions { label: string; min: number; max: number; step: number; value: number; show(v: number): string; onChange(v: number): void }
export function slider(o: SliderOptions): HTMLElement {
  const input = el('input'), out = el('output', 'value');
  Object.assign(input, { type: 'range', min: String(o.min), max: String(o.max), step: String(o.step), value: String(o.value) });
  const paint = (): void => {
    const v = Number(input.value);
    input.style.setProperty('--at', String((v - o.min) / (o.max - o.min)));
    out.textContent = o.show(v);
    input.setAttribute('aria-valuetext', o.show(v));
  };
  input.addEventListener('input', () => { paint(); o.onChange(Number(input.value)); });
  // Ход WASD и на ползунке.
  input.addEventListener('keydown', (e) => { const by = e.code === 'KeyD' ? 1 : e.code === 'KeyA' ? -1 : 0; if (by) { e.preventDefault(); input.valueAsNumber += by * o.step; input.dispatchEvent(new Event('input')); } });
  paint();
  return el('label', 'row slider', el('span', 'label', o.label), input, out);
}
export function toggle(o: { label: string; note?: string; value: boolean; onChange(v: boolean): void }): HTMLElement {
  const word = el('span', 'value'), node = el('button', 'row toggle', el('span', 'label', o.label, o.note && el('small', '', o.note)), el('i', 'switch', svg(icons.lamp, 'on'), svg(icons['lamp-off'], 'off')), word);
  node.type = 'button';
  node.setAttribute('role', 'switch');
  let value = o.value;
  const paint = (): void => { node.setAttribute('aria-checked', String(value)); word.textContent = value ? 'Да' : 'Нет'; };
  node.addEventListener('click', () => { value = !value; paint(); o.onChange(value); });
  paint();
  return node;
}
/** Один из нескольких: влево и вправо листают, нажатие берёт следующий. */
export function choice<T extends string>(o: { label: string; items: { id: T; label: string }[]; value: T; onChange(v: T): void }): HTMLElement {
  const word = el('span', 'value'), node = el('button', 'row choice', el('span', 'label', o.label), el('i', 'arrow'), word, el('i', 'arrow next'));
  node.type = 'button';
  node.dataset.ownX = '';
  let at = Math.max(0, o.items.findIndex((it) => it.id === o.value));
  const paint = (): void => { word.textContent = o.items[at].label; node.setAttribute('aria-label', `${o.label}: ${o.items[at].label}`); };
  const go = (by: number): void => { at = (at + by + o.items.length) % o.items.length; paint(); o.onChange(o.items[at].id); };
  node.addEventListener('click', (e) => go((e.target as Element).matches('.arrow:not(.next)') ? -1 : 1));
  node.addEventListener('keydown', (e) => { const by = e.code === 'ArrowRight' || e.code === 'KeyD' ? 1 : e.code === 'ArrowLeft' || e.code === 'KeyA' ? -1 : 0; if (by) { e.preventDefault(); go(by); } });
  paint();
  return node;
}

/** Вложенный список или лист с прокруткой: край тает, пока за ним есть ещё. Стрелки листают его сами, если дальше кнопок нет. Отдаёт тот же узел. */
export function roll<T extends HTMLElement>(node: T): T {
  const look = (): void => { const below = node.scrollTop + node.clientHeight < node.scrollHeight - 4; if (below) node.style.setProperty('--pad', getComputedStyle(node).paddingBottom); node.classList.toggle('more-below', below); node.classList.toggle('more-above', node.scrollTop > 4); };
  node.dataset.roll = '';
  node.addEventListener('scroll', look, { passive: true });
  new ResizeObserver(look).observe(node);
  new MutationObserver(look).observe(node, { childList: true, subtree: true });
  return node;
}

/** Пустые гнёзда за вещами до низа полки: видно, что место есть. Прокрутки не добавляют и вещами не считаются. */
export function nests(root: HTMLElement): void {
  const holes: HTMLElement[] = [];
  const fill = (): void => {
    const css = getComputedStyle(root), wide = css.gridTemplateColumns.split(' ').filter((v) => parseFloat(v) > 0).length, tile = parseFloat(css.gridTemplateColumns), gap = parseFloat(css.rowGap) || 0;
    if (!root.clientHeight || !(tile > 0)) return;
    const things = root.querySelectorAll(':scope>.tile').length, room = root.clientHeight - parseFloat(css.paddingTop) - parseFloat(css.paddingBottom);
    const need = things ? Math.max(Math.ceil(things / wide), Math.floor((room + gap) / (tile + gap))) * wide - things : 0;
    while (holes.length > need) holes.pop()!.remove();
    while (holes.length < need) { const hole = el('i', 'nest empty hole'); hole.setAttribute('aria-hidden', 'true'); holes.push(hole); }
    if (need && (root.lastChild !== holes[need - 1] || holes[0].parentNode !== root)) root.append(...holes);
  };
  new ResizeObserver(fill).observe(root);
  new MutationObserver(fill).observe(root, { childList: true });
}

/** Щит экрана: рама с заголовком, тело прокручивается, низ с кнопками стоит. */
export function panel(o: { title: string; note?: string; body: Child[]; foot?: Child[]; cls?: string }): HTMLElement {
  const body = el('div', 'body', ...o.body), more = el('i', 'more');
  const root = el('section', `panel ${o.cls ?? ''}`, el('header', 'head', el('h2', '', o.title), o.note && el('p', '', o.note)), body, more, o.foot && el('footer', 'foot', ...o.foot));
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-label', o.title);
  const look = (): void => { more.classList.toggle('on', body.scrollTop + body.clientHeight < body.scrollHeight - 4); };
  body.addEventListener('scroll', look, { passive: true });
  const watch = new ResizeObserver(look);
  watch.observe(body);
  for (const kid of body.children) watch.observe(kid);
  return root;
}
let asked = 0;
/** Вопрос перед опасным делом. text называет последствия, выбор стоит на отказе. Вопрос поверх вопроса ждёт свой ответ. */
export function confirm(screens: Screens, o: { title: string; text: string; yes: string; no?: string; hold?: number; /** Чтобы закрыть вопрос снаружи: это отказ. */ id?: string }): Promise<boolean> {
  const id = o.id ?? `confirm-${++asked}`;
  return new Promise((done) => {
    let answer = false;
    const end = (v: boolean): void => { answer = v; screens.sound(v ? 'ui.accept' : 'ui.back'); screens.close(id); };
    const no = button({ label: o.no ?? 'Не надо', onPress: () => end(false) });
    const root = panel({ title: o.title, body: [el('p', '', o.text)], foot: [no, button({ label: o.yes, kind: 'main', hold: o.hold, onPress: () => end(true) })], cls: 'small' });
    root.setAttribute('role', 'alertdialog');
    screens.show({ id, root, first: () => no, onClose: () => done(answer) });
  });
}

export interface Notice { id: string; text: string; title?: string; icon?: IconName; kind?: 'plain' | 'error'; /** Секунд; 0: висит, пока не уберут. */ time?: number; action?: { label: string; onPress(): void; /** event.code: нажатие делает то же, что кнопка, если экран сверху не взял клавишу себе. */ code?: string; /** Подпись этой клавиши: () => host.key('KeyZ'). */ key?: KeyLabel }; /** Время вышло само. */ onEnd?(): void }
/** Места сообщений над открытым экраном, первые лучше. */
const SPOTS = ['top', 'low-right', 'low-left', 'top-right', 'top-left', 'low', 'low-right slim', 'low-left slim', 'top-right slim', 'top-left slim'];
/** Сообщения поверх всего: отмена разбора, сбой записи. Повтор с тем же id обновляет старое. С клавиатуры дело сообщения делает его клавиша: action.code. */
export function makeNotices(host: HTMLElement) {
  const root = el('div', 'notices'), live = new Map<string, { node: HTMLElement; timer: number; n: Notice }>(), off = new AbortController();
  root.setAttribute('role', 'status');
  host.append(root);
  const drop = (id: string): void => { const it = live.get(id); if (!it) return; clearTimeout(it.timer); it.node.remove(); live.delete(id); place(); };
  const words = document.createRange();
  /** Над экраном: туда, где не закрыты заголовки и кнопки. Стоит на месте, пока там чисто. */
  const place = (): void => {
    const box = [...host.querySelectorAll('.screen:not(.leaving)')].pop();
    if (!box || !live.size) { delete root.dataset.at; return; }
    const busy = [...box.querySelectorAll('h2,h3,button,input,p')].map((n) => {
      // Заголовок во всю ширину щита, а слов в нём на треть: меряем слова.
      words.selectNodeContents(n);
      const r = (n.matches('button,input') ? n : words).getBoundingClientRect(), view = n.closest('.list')?.getBoundingClientRect(), body = n.closest('.body')?.getBoundingClientRect();
      const top = Math.max(r.top, view?.top ?? 0, body?.top ?? 0), bottom = Math.min(r.bottom, view?.bottom ?? innerHeight, body?.bottom ?? innerHeight);
      // Обычный текст закрыть можно, если иначе никак.
      return { r: new DOMRect(r.left, top, r.width, Math.max(0, bottom - top)), k: n.matches('p:not(.head p)') ? 0.1 : 1 };
    });
    let best = Infinity, at = '';
    for (const spot of root.dataset.at ? [root.dataset.at, ...SPOTS] : SPOTS) {
      root.dataset.at = spot;
      const r = root.getBoundingClientRect(), cost = busy.reduce((v, b) => v + b.k * cover(b.r, r.left, r.top, r.width, r.height), 0);
      if (cost < best - 1) { best = cost; at = spot; }
    }
    root.dataset.at = at;
  };
  let settle = 0;
  // Щит въезжает десятую секунды: после этого меряем ещё раз.
  const again = (): void => { place(); clearTimeout(settle); settle = window.setTimeout(place, 130); };
  for (const type of [LOOK, SCREENS]) host.addEventListener(type, again, { signal: off.signal });
  const act = (n: Notice): void => { drop(n.id); n.action!.onPress(); };
  // На window: экран на document успевает первым.
  addEventListener('keydown', (e) => {
    if (e.defaultPrevented || e.repeat || e.metaKey || e.ctrlKey || e.altKey || (e.target as Element | null)?.closest?.('input:not([type=range],[type=checkbox]),textarea')) return;
    const hit = [...live.values()].filter((it) => it.n.action?.code === e.code).pop();
    if (hit) { e.preventDefault(); act(hit.n); }
  }, { signal: off.signal });
  // Щелчок по сообщению не уводит выбор с экрана под ним.
  root.addEventListener('mousedown', (e) => e.preventDefault());
  return {
    root,
    show(n: Notice): void {
      const old = live.get(n.id), time = n.time ?? 5;
      const press = n.action && button({ label: n.action.label, key: n.action.key, kind: 'quiet', onPress: () => act(n) });
      const node = el('div', `notice ${n.kind ?? 'plain'}`, svg(icons[n.icon ?? (n.kind === 'error' ? 'warn' : 'lamp')], 'glyph'), el('div', 'words', n.title && el('b', '', n.title), el('span', '', n.text)), press);
      if (time && n.action) { const i = el('i', 'left'); i.style.animationDuration = `${time}s`; node.append(i); }
      if (old) { clearTimeout(old.timer); old.node.replaceWith(node); } else root.append(node);
      live.set(n.id, { node, n, timer: time ? window.setTimeout(() => { drop(n.id); n.onEnd?.(); }, time * 1000) : 0 });
      again();
    },
    drop,
    dispose(): void { off.abort(); clearTimeout(settle); for (const id of [...live.keys()]) drop(id); root.remove(); },
  };
}
