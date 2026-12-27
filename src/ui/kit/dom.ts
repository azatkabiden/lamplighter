export type Child = Node | string | null | undefined | false;

/** A number doesn't separate from its word: "10 s", "1 of 3", "7 items" (in Russian). Strings in el and textCell pass through here by themselves. */
export const glue = (text: string): string => text.replace(/([\d%]) (?=\p{L})/gu, '$1\u00a0');

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', ...kids: Child[]): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  for (const kid of kids) if (kid) node.append(typeof kid === 'string' ? glue(kid) : kid);
  return node;
}
/** Drawing from an SVG string: own drawings, never foreign text here. */
export function svg(markup: string | undefined, cls = ''): HTMLElement {
  const box = el('span', cls);
  box.innerHTML = markup ?? '';
  box.setAttribute('aria-hidden', 'true');
  return box;
}

/**
 * A cell remembers the last value and touches the page only when it changed:
 *   const ammo = cell((v: number) => { label.textContent = num(v); }); … every frame: ammo(w.hero.ammo);
 * Round to what's visible before the call.
 */
export function cell<T extends string | number | boolean>(apply: (v: T) => void): (v: T) => void {
  let last: T | undefined;
  return (v) => { if (v !== last) { last = v; apply(v); } };
}
export const textCell = (node: Node): ((v: string) => void) => cell((v) => { node.textContent = glue(v); });
export const classCell = (node: Element, name: string): ((v: boolean) => void) => cell((v) => { node.classList.toggle(name, v); });

/** Restart a short animation without reading layout: two identical names in turn. */
export function replay(node: HTMLElement, name: string): void {
  node.dataset.play = node.dataset.play === `${name}-a` ? `${name}-b` : `${name}-a`;
}
