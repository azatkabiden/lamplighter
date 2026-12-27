// Intro and credits. Own canvas on top of everything: the game underneath is stopped and hears nothing.
// const film = openCinema(document.body, 'intro', { quality: 'high' });
// await film.done;                           watched, skipped or the picture failed to open: play on
// Skip at any moment, even while loading: Esc at once, any key or mouse button by holding.
import * as text from '../../data/text/cinema.ts';
import { smooth } from '../anim/vec.ts';
import * as campfire from './camp.ts';
import * as snow from './intro.ts';
import { openSet, type CinemaSet, type SetOptions } from './set.ts';

export type FilmName = 'intro' | 'credits';
export type FilmEnd = 'end' | 'skip' | 'error';
export interface FilmOptions extends SetOptions { /** stand still and wait for seek */ hold?: boolean }
export interface Film { ready: Promise<void>; done: Promise<FilmEnd>; readonly time: number; readonly total: number; seek(t: number): void; skip(): void }

/** Fade to dark and back between pictures, s. How long to hold to skip, ms. */
const FADE = 0.55, HOLD = 650, PIXELS = 3.7e6;
const CSS = `.film{position:fixed;inset:0;z-index:900;background:#05060d;overflow:hidden;color:#ffeccb;font:600 clamp(20px,2.7vh,34px)/1.4 Podkova,ui-serif,Georgia,serif;cursor:none;user-select:none;text-shadow:0 2px 10px #000a,0 0 2px #000c}
.film canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.film .say{position:absolute;left:8%;right:8%;bottom:9%;text-align:center;text-wrap:balance}
.film .veil{position:absolute;inset:auto 0 0;height:30%;background:linear-gradient(#05060d00,#05060dc0)}
.film .hold{position:absolute;right:2.2rem;top:1.8rem;font-size:max(15px,.62em);display:flex;align-items:center;gap:.7em;opacity:.75}
.film .hold i{width:1.5em;height:1.5em;border-radius:50%;background:conic-gradient(#ffc46a calc(var(--k,0)*1turn),#ffeccb33 0);-webkit-mask:radial-gradient(circle,#0000 52%,#000 55%);mask:radial-gradient(circle,#0000 52%,#000 55%)}
.film.credits .say{left:8%;right:44%}
.film.credits .hold{right:auto;left:2.2rem;top:auto;bottom:1.8rem}
.film.credits .veil{inset:0 0 0 auto;width:56%;height:auto;background:linear-gradient(90deg,#05060d00,#05060dcc 60%)}
.film .roll{position:absolute;right:4%;width:min(33%,28em);top:100%;text-align:center;will-change:transform}
.film .roll h1{font-size:2.6em;line-height:1.1;margin:0 0 1.6em;font-weight:800;color:#ffc46a}.film .roll h2{font-size:.8em;font-weight:500;margin:2.6em 0 .5em;color:#e9b98a}.film .roll p{margin:0}
.film .last{position:absolute;right:4%;width:min(33%,28em);top:42%;text-align:center;font-size:1.25em;text-wrap:balance;opacity:0}`;

const add = (parent: HTMLElement, tag: string, name = '', words = ''): HTMLElement => { const e = document.createElement(tag); e.className = name; e.textContent = words; parent.append(e); return e; };

export function openCinema(parent: HTMLElement, name: FilmName, o: FilmOptions): Film {
  const root = add(parent, 'div', `film ${name}`), style = add(root, 'style', '', CSS), canvas = document.createElement('canvas'), off = new AbortController();
  style.after(canvas); canvas.style.opacity = '0'; root.setAttribute('role', 'img');
  add(root, 'div', 'veil');
  const say = add(root, 'div', 'say'), hint = add(root, 'div', 'hold'), ring = add(hint, 'i'); hint.append(text.skip); say.setAttribute('aria-live', 'polite');
  const rolls = name === 'credits' ? titles(root) : null;
  let set: CinemaSet | null = null, shots: snow.Picture[] = [], time = 0, total = 0, last = 0, held = -1, over = false, shown = -1, finish!: (how: FilmEnd) => void;
  const done = new Promise<FilmEnd>((ok) => { finish = ok; });

  function end(how: FilmEnd): void {
    if (over) return;
    over = true; off.abort(); set?.dispose(); set = null; root.remove(); finish(how);
  }
  const fail = (e: unknown): void => { if (over) return; console.error('cutscene:', e); end('error'); };

  // Presses don't pass beyond the picture: the menu or game is underneath.
  const down = new Set<string>(), drop = (id: string): void => { down.delete(id); if (!down.size) held = -1; };
  const hear = (type: string, act: (e: Event) => void): void => addEventListener(type, (e) => { if (e instanceof KeyboardEvent && (e.metaKey || e.key === 'F11')) return; e.stopImmediatePropagation(); if (e.cancelable && type !== 'pointerdown') e.preventDefault(); act(e); }, { capture: true, passive: false, signal: off.signal });
  // the key that picked "New game" is still held and repeating: it doesn't count
  hear('keydown', (e) => { const k = e as KeyboardEvent; if (k.repeat) return; if (k.code === 'Escape') { end('skip'); return; } if (!down.size) held = performance.now(); down.add(k.code); });
  hear('keyup', (e) => drop((e as KeyboardEvent).code));
  hear('pointerdown', () => { if (!down.size) held = performance.now(); down.add('mouse'); });
  for (const t of ['pointerup', 'pointercancel']) hear(t, () => drop('mouse'));
  for (const t of ['click', 'wheel', 'contextmenu', 'mousedown', 'mouseup']) hear(t, () => {});
  addEventListener('blur', () => { down.clear(); held = -1; }, { signal: off.signal });
  canvas.addEventListener('webglcontextlost', () => fail(new Error('the video card lost the picture')), { signal: off.signal });

  const fit = (): void => { if (!set) return; const w = innerWidth, h = innerHeight, d = Math.min(devicePixelRatio, Math.sqrt(PIXELS / (w * h))); set.size(w * d, h * d); };
  addEventListener('resize', fit, { signal: off.signal });

  /** Frame at time t: which picture, light, caption. */
  function paint(t: number, dt: number): void {
    let i = 0, from = 0;
    while (i < shots.length - 1 && t >= from + shots[i].time) from += shots[i++].time;
    const p = shots[i], local = Math.min(t - from, p.time), light = smooth(0, FADE, local) * (1 - smooth(p.time - FADE, p.time, local));
    if (i !== shown) { shown = i; set!.env.weather = p.weather; if (name === 'intro') say.textContent = text.intro[i]; root.setAttribute('aria-label', name === 'intro' ? text.intro[i] : text.credits.title); }
    p.frame(local); set!.draw(dt);
    canvas.style.opacity = String(light); hint.style.opacity = String(0.75 * smooth(0.6, 1.4, t)); say.style.opacity = String(smooth(0.5, 1.2, local) * (1 - smooth(p.time - 0.7, p.time - 0.1, local)));
    if (rolls) {
      const said = campfire.SAID.find((x) => t >= x.from && t < x.to);
      if (said && say.textContent !== said.line) say.textContent = said.line;
      say.style.opacity = String(said ? smooth(said.from, said.from + 0.4, t) * (1 - smooth(said.to - 0.5, said.to, t)) : 0);
      rolls(t, p.time);
    }
  }
  function loop(now: number): void {
    if (over) return;
    requestAnimationFrame(loop);
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 0; last = now;
    const k = held < 0 ? 0 : (performance.now() - held) / HOLD; ring.style.setProperty('--k', String(Math.min(1, k)));
    if (k >= 1) { end('skip'); return; }
    if (!set || o.hold) return;
    time += dt;
    if (time >= total) { end('end'); return; }
    try { paint(time, dt); } catch (e) { fail(e); }
  }
  const ready = (async () => {
    const film = name === 'intro' ? snow : campfire, opened = await openSet(canvas, name === 'intro' ? 'pass' : 'camp', film.MOODS, film.MODELS, o);
    if (over) { opened.dispose(); return; }
    set = opened; shots = name === 'intro' ? snow.intro(set) : [campfire.camp(set)]; total = shots.reduce((n, p) => n + p.time, 0);
    fit();
    // the first frame compiles shaders in the dark, time is counted after it
    paint(0, 0); set.view.sync(); last = 0;
  })().catch(fail);
  requestAnimationFrame(loop);
  return { ready, done, get time() { return time; }, get total() { return total; }, skip: () => end('skip'), seek(t) { if (!set) return; time = t; for (let i = 0; i < 3; i++) paint(t, i ? 1 / 60 : 1); } };
}

/** Scrolling lines: come in from the bottom and go up, one phrase remains at the end. */
function titles(root: HTMLElement): (t: number, all: number) => void {
  const roll = add(root, 'div', 'roll'), last = add(root, 'div', 'last', text.credits.end), START = 1.5, STOP = 9;
  add(roll, 'h1', '', text.credits.title);
  for (const c of text.credits.list) { add(roll, 'h2', '', c.head); for (const l of c.lines) add(roll, 'p', '', l); }
  return (t, all) => {
    const way = innerHeight + roll.offsetHeight;
    roll.style.transform = `translateY(${-Math.max(0, Math.min(1, (t - START) / (all - STOP - START))) * way}px)`;
    last.style.opacity = String(smooth(all - STOP + 0.5, all - STOP + 2.5, t) * (1 - smooth(all - 1, all - 0.2, t)));
  };
}
