/** The page draws the crosshair: WebKit hides the system cursor after key presses. */
const SIZE = 34;
const ring = (stroke: string, width: number): string => `<g fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round"><circle cx="17" cy="17" r="9"/><path d="M17 3v5M17 26v5M3 17h5M26 17h5"/></g>`;

export function makeCursor() {
  const el = document.createElement('div'), style = document.createElement('style');
  el.className = 'aim-cursor';
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = `<svg width="${SIZE}" height="${SIZE}" viewBox="0 0 34 34">${ring('#1a1420', 4.5)}${ring('#ffd48a', 2)}<circle cx="17" cy="17" r="2.6" fill="#1a1420"/><circle cx="17" cy="17" r="1.5" fill="#fff3d6"/></svg>`;
  style.textContent = `.aim-cursor{position:fixed;left:${-SIZE / 2}px;top:${-SIZE / 2}px;width:${SIZE}px;height:${SIZE}px;pointer-events:none;z-index:1000;will-change:transform}.aim-cursor svg{display:block}.aim-cursor[hidden]{display:none}.aiming,.aiming *{cursor:none!important}`;
  document.head.append(style);
  document.body.append(el);
  return {
    move(x: number, y: number): void { el.style.transform = `translate(${x}px,${y}px)`; },
    show(on: boolean): void { el.hidden = !on; document.documentElement.classList.toggle('aiming', on); },
    remove(): void { el.remove(); style.remove(); document.documentElement.classList.remove('aiming'); },
  };
}
