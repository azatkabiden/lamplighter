import type { Sim } from '../../core/api.ts';
import type { EventMap } from '../../core/events.ts';
import type { Prop } from '../../core/types.ts';
import { HERO } from '../../data/rules.ts';
import { cell, classCell, el, icons, keycap, replay, svg, textCell } from '../kit/index.ts';
import type { HudHost, Point } from './host.ts';
import { verb } from './words.ts';

/** Двигает узел, только когда он сдвинулся на целую точку. */
function mover(node: HTMLElement): (x: number, y: number, turn?: number) => void {
  let px = NaN, py = NaN, pt = NaN;
  return (x, y, turn = 0) => {
    const nx = Math.round(x), ny = Math.round(y), nt = Math.round(turn * 60) / 60;
    if (nx === px && ny === py && nt === pt) return;
    px = nx; py = ny; pt = nt;
    node.style.transform = `translate(${nx}px,${ny}px)`;
    if (turn) node.style.setProperty('--turn', `${nt}rad`);
  };
}
const hidden = (node: HTMLElement): ((on: boolean) => void) => { node.hidden = true; return cell((on: boolean) => { node.hidden = !on; }); };

/** Больше сразу не бьют: 3 вблизи и 2 издали. */
const ATTACKERS = 5;

/** Всё, что привязано к месту мира: метки за краем экрана, клавиша у предмета, перекаты под героем. */
export function makeMarks(host: HudHost) {
  const root = el('div', 'marks'), at: Point = { x: 0, y: 0, seen: true };
  const edge = (cls: string, icon: string, label: string) => {
    const node = el('div', `edge ${cls}`, el('i', 'arrow'), svg(icons[icon]));
    node.setAttribute('role', 'img');
    node.setAttribute('aria-label', label);
    root.append(node);
    return { node, show: hidden(node), move: mover(node) };
  };
  const foes = Array.from({ length: ATTACKERS }, () => ({ ...edge('foe', 'skull', 'Враг замахнулся'), actor: 0, until: 0 }));
  const goal = edge('goal', 'beacon', 'Маяк'), camp = edge('camp', 'rest', 'Привал');

  const cap = keycap(host.label('use')), word = el('span'), hold = el('i', 'hold'), prompt = el('div', 'prompt', el('span', 'cap', cap.root, hold), word);
  root.append(prompt);
  const ask = { show: hidden(prompt), move: mover(prompt), word: textCell(word), long: classCell(prompt, 'long'), hold: cell((v: number) => { hold.style.transform = `scaleX(${v / 100})`; }) };

  const pips = el('div', 'dodges'), row: { node: HTMLElement; full(v: boolean): void }[] = [];
  root.append(pips);
  const dodge = { move: mover(pips), show: hidden(pips), max: cell((n: number) => { row.length = 0; pips.replaceChildren(...Array.from({ length: n }, () => { const node = el('i', '', el('b')); row.push({ node, full: classCell(node, 'full') }); return node; })); }) };
  const quiet = classCell(pips, 'quiet');
  let refill = -1, tall = 720, wide = 1280, rem = 10;

  /** Ставит метку на край, если место за экраном. Углы карты и полки обходит. */
  function rim(m: { show(on: boolean): void; move(x: number, y: number, turn?: number): void }, x: number, z: number): void {
    host.project(x, 1, z, at);
    const pad = 4.8 * rem, top = 4.8 * rem, low = tall - 12.5 * rem, cx = wide / 2, cy = (top + low) / 2;
    if (at.seen && at.x > pad * 0.4 && at.x < wide - pad * 0.4 && at.y > 0 && at.y < tall - 6 * rem) { m.show(false); return; }
    const dx = (at.x - cx) * (at.seen ? 1 : -1), dy = (at.y - cy) * (at.seen ? 1 : -1);
    const k = Math.min((cx - pad) / Math.max(1e-3, Math.abs(dx)), (low - top) / 2 / Math.max(1e-3, Math.abs(dy)));
    let ex = cx + dx * k, ey = cy + dy * k;
    // Мини-карта справа сверху, полоса босса по центру сверху.
    if (ex > wide - 23 * rem && ey < 27 * rem) { if (ey <= top + 1) ex = wide - 23 * rem; else ey = 27 * rem; }
    if (ey < 11 * rem && Math.abs(ex - cx) < 30 * rem) ey = 11 * rem;
    m.show(true);
    m.move(ex, ey, Math.atan2(dy, dx) || 0.001);
  }

  let goalId = 0;
  const find = (s: Sim, def: string, ok: (p: Prop) => boolean): Prop | null => {
    const me = s.actor(s.w.hero.id)!;
    let best: Prop | null = null, d = Infinity;
    for (const p of s.w.props) if (p.def === def && !p.dead && ok(p)) { const v = (p.x - me.x) ** 2 + (p.z - me.z) ** 2; if (v < d) { d = v; best = p; } }
    return best;
  };
  const open = (s: Sim, p: Prop): boolean => p.uses === 0 && (s.w.mod.level?.seen.includes(p.data.room ?? 0) ?? true);

  return {
    root,
    relabel(): void { cap.set(host.label('use')); },
    resize(w: number, h: number, unit: number): void { wide = w; tall = h; rem = unit; },
    windup(s: Sim, e: EventMap['windup']): void {
      const f = foes.find((o) => o.actor === e.actor) ?? foes.reduce((a, b) => (b.until < a.until ? b : a));
      f.actor = e.actor;
      f.until = s.w.time + e.time;
    },
    update(s: Sim): void {
      const { hero: h, time: now, run } = s.w, me = s.actor(h.id);
      if (!me) return;
      for (const f of foes) {
        const a = f.until > now ? s.actor(f.actor) : null;
        if (a && !a.dead) rim(f, a.x, a.z); else { f.show(false); f.until = 0; }
      }
      const calm = me.hp > 0 && !run.over && run.kind !== 'camp';
      const beacon = calm && !run.done ? (s.prop(goalId) ?? find(s, 'beacon', () => true)) : null;
      goalId = beacon?.id ?? 0;
      if (beacon) rim(goal, beacon.x, beacon.z); else goal.show(false);
      const rest = calm && !run.done && s.w.props.length ? find(s, 'rest', (p) => open(s, p)) : null;
      if (rest) rim(camp, rest.x, rest.z); else camp.show(false);

      const p = h.useProp && me.hp > 0 ? s.prop(h.useProp) : null;
      ask.show(!!p);
      if (p) {
        host.project(p.x, 1.6, p.z, at);
        ask.move(at.x, at.y);
        ask.word(verb(p.def));
        ask.long(h.useTime > 0);
        // −1: удержание потрачено, ждём отпускания.
        ask.hold(h.useTime > 0 && h.useLeft >= 0 ? Math.round((1 - h.useLeft / h.useTime) * 100) : 0);
      }

      const max = HERO.dodge.charges + me.mods.dodgeFlat, d = h.dodge;
      dodge.show(me.hp > 0 && run.kind !== 'camp');
      dodge.max(max);
      row.forEach((r, i) => r.full(i < d.charges));
      quiet(d.charges >= max);
      if (d.refillAt !== refill) {
        refill = d.refillAt;
        const next = row[Math.min(max - 1, d.charges)];
        if (refill > now && next) { const b = next.node.firstElementChild as HTMLElement; b.style.animationDuration = `${(refill - now).toFixed(2)}s`; replay(b, 'fill'); }
      }
      host.project(me.x, 0, me.z, at);
      dodge.move(at.x, at.y + 1.2 * rem);
    },
  };
}
