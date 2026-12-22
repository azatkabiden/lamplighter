import type { Child } from './dom.ts';
import { cell, el, svg, textCell } from './dom.ts';
import { num, plural, short, shortKey } from './format.ts';
import type { Forms } from './format.ts';
import { icons } from './icons.ts';
import type { Screens } from './screens.ts';

/** Клавиша. Рисуется деревянной фишкой, надпись меняет раскладка. */
export function keycap(label = ''): { root: HTMLElement; set(label: string): void } {
  const root = el('kbd', 'key', shortKey(label)), put = textCell(root), set = (v: string): void => { const short = shortKey(v); put(short); root.classList.toggle('long', short.length > 4); };
  set(label);
  return { root, set };
}

export interface ButtonOptions {
  label: string; icon?: string; kind?: 'plain' | 'main' | 'quiet';
  /** Подпись клавиши справа. */
  key?: string;
  /** Вторая строка мельче: последствия. */
  note?: string;
  disabled?: boolean;
  /** Держать столько секунд: для необратимого. */
  hold?: number;
  onPress(): void;
}
export function button(o: ButtonOptions): HTMLButtonElement {
  const node = el('button', `button ${o.kind ?? 'plain'}`, o.icon && svg(icons[o.icon], 'glyph'), el('span', 'label', o.label, o.note && el('small', '', o.note)), o.key && keycap(o.key).root);
  node.type = 'button';
  node.disabled = !!o.disabled;
  if (!o.hold) { node.addEventListener('click', () => o.onPress()); return node; }
  let timer = 0;
  const time = o.hold * 1000, press = (e: KeyboardEvent): boolean => e.code === 'Enter' || e.code === 'Space';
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
    b.addEventListener('click', () => pick(it.id));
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

/** Подсказка у вещи или кнопки: по наведению и по выбору с клавиатуры. */
export function tip(target: HTMLElement, content: () => Child): void {
  let box: HTMLElement | null = null, timer = 0;
  const hide = (): void => { clearTimeout(timer); box?.remove(); box = null; target.removeAttribute('aria-describedby'); };
  const show = (): void => {
    const kid = content();
    if (!kid || !target.isConnected || box) return;
    box = el('div', 'tip', kid);
    box.id = 'ui-tip';
    box.setAttribute('role', 'tooltip');
    (target.closest('.ui') ?? document.body).append(box);
    target.setAttribute('aria-describedby', box.id);
    const at = target.getBoundingClientRect(), me = box.getBoundingClientRect(), gap = 12;
    // Над целью, не влезла: под ней. По бокам не вылезает.
    const y = at.top - me.height - gap >= 8 ? at.top - me.height - gap : Math.min(innerHeight - me.height - 8, at.bottom + gap);
    box.style.left = `${Math.round(Math.max(8, Math.min(innerWidth - me.width - 8, at.left + at.width / 2 - me.width / 2)))}px`;
    box.style.top = `${Math.round(Math.max(8, y))}px`;
  };
  target.addEventListener('focus', () => { hide(); timer = window.setTimeout(show, 250); });
  target.addEventListener('blur', hide);
  target.addEventListener('pointerleave', () => { if (document.activeElement !== target) hide(); });
}

export interface ListOptions<T> { key(item: T): string; row(item: T): HTMLElement; /** Меняется вид строки, хотя ключ прежний. */ stamp?(item: T): string; empty: string; label: string; grid?: boolean }
/** Список: перерисовывает только новые и изменившиеся строки, прокрутка и выбор остаются. */
export function list<T>(o: ListOptions<T>): { root: HTMLElement; set(items: readonly T[]): void } {
  const root = el('div', o.grid ? 'list grid' : 'list'), none = el('p', 'empty', o.empty);
  root.setAttribute('role', 'group');
  root.setAttribute('aria-label', o.label);
  const rows = new Map<string, { node: HTMLElement; stamp: string }>();
  return {
    root,
    set(items) {
      const held = root.contains(document.activeElement) ? [...root.children].indexOf(document.activeElement as Element) : -1, keep = new Set(items.map(o.key));
      for (const [k, r] of rows) if (!keep.has(k)) { r.node.remove(); rows.delete(k); }
      items.forEach((it, i) => {
        const k = o.key(it), stamp = o.stamp?.(it) ?? '', old = rows.get(k);
        let node = old?.node;
        if (!node || old!.stamp !== stamp) { const next = o.row(it); node?.replaceWith(next); node = next; rows.set(k, { node, stamp }); }
        if (root.children[i] !== node) root.insertBefore(node, root.children[i] ?? null);
      });
      if (items.length) none.remove(); else root.append(none);
      // Строку с выбором убрали или перерисовали: выбор на соседней.
      if (held >= 0 && !root.contains(document.activeElement)) (root.children[Math.min(held, items.length - 1)] as HTMLElement | undefined)?.focus();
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
/** Вопрос перед опасным делом. text называет последствия, выбор стоит на отказе. */
export function confirm(screens: Screens, o: { title: string; text: string; yes: string; no?: string; hold?: number }): Promise<boolean> {
  return new Promise((done) => {
    let answer = false;
    const end = (v: boolean): void => { answer = v; screens.sound(v ? 'ui.accept' : 'ui.back'); screens.close('confirm'); };
    const no = button({ label: o.no ?? 'Не надо', onPress: () => end(false) });
    const root = panel({ title: o.title, body: [el('p', '', o.text)], foot: [no, button({ label: o.yes, kind: 'main', hold: o.hold, onPress: () => end(true) })], cls: 'small' });
    root.setAttribute('role', 'alertdialog');
    screens.show({ id: 'confirm', root, first: () => no, onClose: () => done(answer) });
  });
}

export interface Notice { id: string; text: string; title?: string; icon?: string; kind?: 'plain' | 'error'; /** Секунд; 0: висит, пока не уберут. */ time?: number; action?: { label: string; onPress(): void }; /** Время вышло само. */ onEnd?(): void }
/** Сообщения поверх всего: отмена разбора, сбой записи. Повтор с тем же id обновляет старое. */
export function makeNotices(host: HTMLElement) {
  const root = el('div', 'notices'), live = new Map<string, { node: HTMLElement; timer: number }>();
  root.setAttribute('role', 'status');
  host.append(root);
  const drop = (id: string): void => { const it = live.get(id); if (!it) return; clearTimeout(it.timer); it.node.remove(); live.delete(id); };
  return {
    show(n: Notice): void {
      const old = live.get(n.id), time = n.time ?? 5;
      const act = n.action && button({ label: n.action.label, kind: 'quiet', onPress: () => { drop(n.id); n.action!.onPress(); } });
      const node = el('div', `notice ${n.kind ?? 'plain'}`, svg(icons[n.icon ?? (n.kind === 'error' ? 'warn' : 'lamp')], 'glyph'), el('div', 'words', n.title && el('b', '', n.title), el('span', '', n.text)), act);
      if (time && n.action) { const i = el('i', 'left'); i.style.animationDuration = `${time}s`; node.append(i); }
      if (old) { clearTimeout(old.timer); old.node.replaceWith(node); } else root.append(node);
      live.set(n.id, { node, timer: time ? window.setTimeout(() => { drop(n.id); n.onEnd?.(); }, time * 1000) : 0 });
    },
    drop,
  };
}
