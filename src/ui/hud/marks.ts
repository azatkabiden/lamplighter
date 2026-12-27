import { t } from '../../core/text.ts';
import type { Sim } from '../../core/api.ts';
import type { EventMap } from '../../core/events.ts';
import type { Prop } from '../../core/types.ts';
import { HERO } from '../../data/rules.ts';
import { tasks } from '../../data/tasks.ts';
import { cell, classCell, el, icons, keycap, svg, textCell } from '../kit/index.ts';
import type { HudHost, Point } from './host.ts';
import { sweep } from './sweep.ts';
import type { Task } from './task.ts';
import { verb } from './words.ts';
import type { Zones } from './zones.ts';

/** Moves a node only when it shifted a whole pixel. */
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

/** Where to go now: level task, then beacon. No goal: x and z are NaN. */
export interface Goal { on: boolean; x: number; z: number; icon: string }

/** No more attack at once: 3 melee and 2 ranged. */
const ATTACKERS = 5;

/** All tied to a world spot: offscreen marks, key at object, rolls under the hero. */
export function makeMarks(host: HudHost) {
  const root = el('div', 'marks'), at: Point = { x: 0, y: 0, seen: true };
  const edge = (cls: string, icon: string, label: string) => {
    const node = el('div', `edge ${cls}`, el('i', 'arrow'), svg(icons[icon])), name = cell((text: string) => { node.setAttribute('aria-label', text); }), pic = cell((id: string) => { node.lastElementChild!.replaceWith(svg(icons[id])); });
    node.setAttribute('role', 'img');
    name(label);
    root.append(node);
    return { node, show: hidden(node), move: mover(node), name, pic };
  };
  const foes = Array.from({ length: ATTACKERS }, () => ({ ...edge('foe', 'skull', t('Enemy winding up')), actor: 0, until: 0 }));
  const goal = edge('goal', 'beacon', t('Beacon')), camp = edge('camp', 'rest', t('Campfire'));

  const cap = keycap(() => host.label('use')), word = el('span'), hold = el('i', 'hold'), prompt = el('div', 'prompt', el('span', 'cap', cap.root, hold), word);
  root.append(prompt);
  const ask = { show: hidden(prompt), move: mover(prompt), word: textCell(word), long: classCell(prompt, 'long'), hold: cell((v: number) => { hold.style.transform = `scaleX(${v / 100})`; }) };

  const pips = el('div', 'dodges'), row: { full(v: boolean): void; fill(v: number | null): void }[] = [];
  root.append(pips);
  const dodge = { move: mover(pips), show: hidden(pips), max: cell((n: number) => { row.length = 0; pips.replaceChildren(...Array.from({ length: n }, () => { const b = el('b'), node = el('i', '', b); row.push({ full: classCell(node, 'full'), fill: sweep(b, 'scale(0)', 'scale(1)') }); return node; })); }) };
  const quiet = classCell(pips, 'quiet');
  let refill = -1, since = 0, tall = 720, wide = 1280, rem = 10, zones: Readonly<Zones> = { roof: 0, roofHalf: 0, floor: 600 };
  /** This frame's marks: a second at the same spot goes beside. */
  const taken: Point[] = [];

  /** Puts a mark at the edge if the spot is offscreen. Avoids map and shelf corners. */
  function rim(m: { show(on: boolean): void; move(x: number, y: number, turn?: number): void }, x: number, z: number): void {
    host.project(x, 1, z, at);
    const pad = 3.6 * rem, top = 3.6 * rem, low = zones.floor - 6 * rem, cx = wide / 2, cy = (top + low) / 2;
    if (at.seen && at.x > pad * 0.4 && at.x < wide - pad * 0.4 && at.y > 0 && at.y < tall - 6 * rem) { m.show(false); return; }
    const dx = (at.x - cx) * (at.seen ? 1 : -1), dy = (at.y - cy) * (at.seen ? 1 : -1);
    const k = Math.min((cx - pad) / Math.max(1e-3, Math.abs(dx)), (low - top) / 2 / Math.max(1e-3, Math.abs(dy)));
    let ex = cx + dx * k, ey = cy + dy * k;
    // Minimap top right, boss bar top center.
    if (ex > wide - 16 * rem && ey < 19 * rem) { if (ey <= top + 1) ex = wide - 16 * rem; else ey = 19 * rem; }
    if (zones.roof && ey < zones.roof + 2.4 * rem && Math.abs(ex - cx) < zones.roofHalf + 2.4 * rem) ey = zones.roof + 2.4 * rem;
    for (let i = 0; i < taken.length; i++) if (Math.hypot(taken[i].x - ex, taken[i].y - ey) < 3.6 * rem) { if (ey < low - 3.6 * rem) ey = taken[i].y + 3.8 * rem; else ex = taken[i].x + (ex < cx ? 3.8 : -3.8) * rem; i = -1; if (taken.length > 9) break; }
    taken.push({ x: ex, y: ey, seen: true });
    m.show(true);
    m.move(ex, ey, Math.atan2(dy, dx) || 0.001);
  }

  let goalId = 0;
  const aim: Goal = { on: false, x: NaN, z: NaN, icon: 'beacon' };
  const find = (s: Sim, def: string, ok: (p: Prop) => boolean): Prop | null => {
    const me = s.actor(s.w.hero.id)!;
    let best: Prop | null = null, d = Infinity;
    for (const p of s.w.props) if (p.def === def && !p.dead && ok(p)) { const v = (p.x - me.x) ** 2 + (p.z - me.z) ** 2; if (v < d) { d = v; best = p; } }
    return best;
  };
  const open = (s: Sim, p: Prop): boolean => p.uses === 0 && (s.w.mod.level?.seen.includes(p.data.room ?? 0) ?? true);

  return {
    root, goal: aim as Readonly<Goal>,
    resize(w: number, h: number, unit: number, z: Readonly<Zones>): void { wide = w; tall = h; rem = unit; zones = z; },
    /** Another world: its foe and beacon ids are different. */
    reset(): void { goalId = 0; refill = -1; since = 0; for (const f of foes) f.actor = f.until = 0; },
    windup(s: Sim, e: EventMap['windup']): void {
      const f = foes.find((o) => o.actor === e.actor) ?? foes.reduce((a, b) => (b.until < a.until ? b : a));
      f.actor = e.actor;
      f.until = s.w.time + e.time;
    },
    /** task: level task. Until done, the goal mark leads to it, not the beacon. */
    update(s: Sim, task: Task | null): void {
      const { hero: h, time: now, run } = s.w, me = s.actor(h.id);
      if (!me) return;
      taken.length = 0;
      for (const f of foes) {
        const a = f.until > now ? s.actor(f.actor) : null;
        if (a && !a.dead) rim(f, a.x, a.z); else { f.show(false); f.until = 0; }
      }
      const calm = me.hp > 0 && !run.over && run.kind !== 'camp';
      const beacon = calm && !run.done ? (s.prop(goalId) ?? find(s, 'beacon', () => true)) : null;
      goalId = beacon?.id ?? 0;
      const to = task?.at ?? beacon, sign = task?.at ? tasks[task.id] : null;
      goal.name(sign?.mark ?? t('Beacon')); goal.pic(sign?.icon ?? 'beacon');
      aim.on = !!beacon && !!to; aim.x = beacon && to ? to.x : NaN; aim.z = beacon && to ? to.z : NaN; aim.icon = sign?.icon ?? 'beacon';
      if (aim.on) rim(goal, aim.x, aim.z); else goal.show(false);
      const rest = calm && !run.done && s.w.props.length ? find(s, 'rest', (p) => open(s, p)) : null;
      if (rest) rim(camp, rest.x, rest.z); else camp.show(false);

      const p = h.useProp && me.hp > 0 ? s.prop(h.useProp) : null;
      ask.show(!!p);
      if (p) {
        ask.word(verb(p.def));
        // Object near the hero, hint always right of it: finds and messages on the left.
        host.project(me.x, 0.9, me.z, at);
        const right = at.x + 6 * rem;
        host.project(p.x, 1.6, p.z, at);
        ask.move(Math.max(at.x, right), at.y);
        ask.long(h.useTime > 0);
        // −1: hold spent, wait for release.
        ask.hold(h.useTime > 0 && h.useLeft >= 0 ? Math.round((1 - h.useLeft / h.useTime) * 100) : 0);
      }

      const max = HERO.dodge.charges + me.mods.dodgeFlat, d = h.dodge;
      dodge.show(me.hp > 0 && run.kind !== 'camp');
      dodge.max(max);
      row.forEach((r, i) => r.full(i < d.charges));
      quiet(d.charges >= max);
      if (d.refillAt !== refill) { refill = d.refillAt; since = now; }
      row.forEach((r, i) => r.fill(i === d.charges && refill > now ? (now - since) / (refill - since) : null));
      host.project(me.x, 0, me.z, at);
      dodge.move(at.x, at.y + 1.2 * rem);
    },
  };
}
