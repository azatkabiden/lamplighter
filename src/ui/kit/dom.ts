export type Child = Node | string | null | undefined | false;

/** Число не отрывается от своего слова: «10 с», «1 из 3», «7 вещей». Строки в el и textCell проходят здесь сами. */
export const glue = (text: string): string => text.replace(/([\d%]) (?=[а-яё])/gi, '$1\u00a0');

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', ...kids: Child[]): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  for (const kid of kids) if (kid) node.append(typeof kid === 'string' ? glue(kid) : kid);
  return node;
}
/** Рисунок из строки SVG: свои рисунки, чужого текста здесь не бывает. */
export function svg(markup: string | undefined, cls = ''): HTMLElement {
  const box = el('span', cls);
  box.innerHTML = markup ?? '';
  box.setAttribute('aria-hidden', 'true');
  return box;
}

/**
 * Ячейка помнит последнее значение и трогает страницу, только когда оно сменилось:
 *   const ammo = cell((v: number) => { label.textContent = num(v); }); … каждый кадр: ammo(w.hero.ammo);
 * Округлять до того, что видно, нужно до вызова.
 */
export function cell<T extends string | number | boolean>(apply: (v: T) => void): (v: T) => void {
  let last: T | undefined;
  return (v) => { if (v !== last) { last = v; apply(v); } };
}
export const textCell = (node: Node): ((v: string) => void) => cell((v) => { node.textContent = glue(v); });
export const classCell = (node: Element, name: string): ((v: boolean) => void) => cell((v) => { node.classList.toggle(name, v); });

/** Перезапуск короткой анимации без чтения размеров: два одинаковых имени по очереди. */
export function replay(node: HTMLElement, name: string): void {
  node.dataset.play = node.dataset.play === `${name}-a` ? `${name}-b` : `${name}-a`;
}
