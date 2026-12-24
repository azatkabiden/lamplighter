import type { PropBehaviour, Sim } from '../../../core/api.ts';
import { blow } from '../../../core/make.ts';
import { atan2, cos, hypot, sin, TAU } from '../../../core/math.ts';
import type { Actor, Prop, Vec } from '../../../core/types.ts';
import { data } from '../../../data/index.ts';

const N = data.worlds.mines.numbers;
/** Сигнал горит и вагонетка дрожит WARN с, едет SPEED м/с, потом стоит REST с. Без героя ближе NEAR м стоит. */
export const WARN = 1.8, REST = 7;
const SPEED = 9, NEAR = 24, STEP = 0.5, FAR = 60, END = 1;
const CARTS = ['mines.cart', 'mines.cart.ore', 'mines.cart.gem'];
const isCart = (p: Prop): boolean => CARTS.includes(p.def);
const knock = (base: number) => blow({ tag: 'cart', kind: 'hazard', scale: 'percent', base, push: 2 });
const BLOWS = { hero: knock(N.cartHero), foe: knock(N.cartFoe), elite: knock(N.cartElite), big: knock(N.cartBig) };
const far = (a: Vec, b: Vec): number => hypot(a.x - b.x, a.z - b.z);
/** Ближайший предмет вида def к точке, не дальше r. */
function closest(s: Sim, at: Vec, r: number, ok: (p: Prop) => boolean): Prop | null {
  let best: Prop | null = null;
  for (const p of s.w.props) if (!p.dead && ok(p) && far(p, at) < r) { best = p; r = far(p, at); }
  return best;
}

/** Идти по рельсам прямо, пока они не кончатся, до завала или до стрелки. */
function along(s: Sim, from: Vec, face: number, skip: Prop | null, most = FAR): { end: Vec; fork: Prop | null; len: number } {
  const c = cos(face), n = sin(face), at = { x: from.x, z: from.z };
  let len = 0;
  while (len < most) {
    const x = at.x + c * STEP, z = at.z + n * STEP, next = { x, z };
    if (s.nav.ground(x, z) !== 'rail' || closest(s, next, 2.4, (p) => p.def === 'mines.cavein' && p.state === 'idle')) break;
    at.x = x; at.z = z; len += STEP;
    const fork = closest(s, at, STEP * 0.8, (p) => p.def === 'mines.fork' && p !== skip);
    if (fork) return { end: at, fork, len };
  }
  return { end: at, fork: null, len };
}
/** Стороны, куда от точки уходят рельсы, самая длинная первой. Оси берутся у земли под точкой. */
function sides(s: Sim, at: Vec, skip: Prop | null): { face: number; len: number }[] {
  const g = s.map.grounds.find((q) => { const c = cos(q.face), n = sin(q.face), dx = at.x - q.x, dz = at.z - q.z; return q.kind === 'rail' && Math.abs(dx * c + dz * n) <= q.hw && Math.abs(dz * c - dx * n) <= q.hd; });
  return [0, 1, 2, 3].map((i) => { const face = (g?.face ?? 0) + (i * TAU) / 4; return { face, len: along(s, at, face, skip).len }; }).sort((a, b) => b.len - a.len);
}
/** Путь от вагонетки до конца рельсов: на каждой включённой стрелке сворачивает на ветку. */
export function track(s: Sim, p: Prop): Vec[] {
  const way: Vec[] = [{ x: p.x, z: p.z }];
  let face = sides(s, p, null)[0].face, skip: Prop | null = null;
  for (let i = 0; i < 6; i++) {
    const leg = along(s, way[way.length - 1], face, skip);
    if (!leg.fork) {
      // Не до самого края: вагонетка длинная.
      const cut = Math.min(END, leg.len);
      if (leg.len > cut) way.push({ x: leg.end.x - cos(face) * cut, z: leg.end.z - sin(face) * cut });
      break;
    }
    skip = leg.fork;
    if (leg.fork.state !== 'on') { way.push({ x: leg.fork.x, z: leg.fork.z }); continue; }
    const at = { x: leg.fork.x, z: leg.fork.z }, turn = sides(s, at, skip).find((q) => q.len > 1.5 && Math.abs(cos(q.face - face)) < 0.7);
    way.push(at);
    if (turn) face = turn.face;
  }
  return way;
}
const wayOf = (p: Prop): Vec[] => Array.from({ length: p.data.n }, (_, i) => ({ x: p.data[`x${i}`], z: p.data[`z${i}`] }));

/** Зажечь сигнал: полоса на рельсах, потом вагонетка поедет. */
function call(s: Sim, p: Prop): void {
  const d = p.data;
  if (p.state !== 'idle') return;
  // Уехала: назад той же дорогой. Дома: дорога по нынешним стрелкам.
  let way = d.away ? wayOf(p).reverse() : track(s, p);
  if (way.length < 2) { d.next = s.w.time + REST; return; }
  if (way.length > 8) way = way.slice(0, 8);
  d.n = way.length;
  way.forEach((q, i) => { d[`x${i}`] = q.x; d[`z${i}`] = q.z; });
  const go = s.w.time + WARN;
  let t = go;
  for (let i = 1; i < way.length; i++) {
    const a = way[i - 1], b = way[i], len = far(a, b);
    t += len / SPEED;
    s.addZone({ def: 'warn', x: a.x, z: a.z, face: atan2(b.z - a.z, b.x - a.x), shape: { kind: 'line', len, w: p.r * 2 }, hitAt: go, until: t, data: { cart: p.id } });
  }
  lamp(s, p, 'go');
  s.level.setProp(p, 'hot', WARN);
  s.emit('cue', { id: 'mines.signal', actor: 0, x: p.x, z: p.z, value: WARN });
}
function lamp(s: Sim, p: Prop, state: string): void { for (const q of s.w.props) if (q.def === 'mines.signal' && q.state !== state && cartOf(s, q) === p) s.level.setProp(q, state); }
/** Сигнал служит ближайшей вагонетке своего куска: по месту, где она стояла сначала. */
const cartOf = (s: Sim, q: Prop): Prop | null => {
  let best: Prop | null = null, d = 1e9;
  for (const p of s.w.props) if (isCart(p) && !p.dead && p.data.room === q.data.room) { const k = hypot((p.data.hx ?? p.x) - q.x, (p.data.hz ?? p.z) - q.z); if (k < d) { d = k; best = p; } }
  return best;
};

function bump(s: Sim, p: Prop, a: Actor): void {
  const key = `h${a.id}`, big = a.rank === 'guard' || a.rank === 'boss';
  if (p.data[key] || a.dead || a.layer !== 'ground') return;
  p.data[key] = 1;
  s.combat.hit(a, a.id === s.w.hero.id ? BLOWS.hero : big ? BLOWS.big : a.rank === 'elite' ? BLOWS.elite : BLOWS.foe, { source: p.data.by ?? 0, team: 'none', x: p.x, z: p.z });
}
function park(s: Sim, p: Prop): void {
  const d = p.data;
  p.vx = p.vz = 0;
  p.solid = true;
  s.level.setProp(p, 'idle');
  s.w.navVersion++;
  for (const k of Object.keys(d)) if (k[0] === 'h' && k !== 'hx' && k !== 'hz') delete d[k];
  d.away = d.away ? 0 : 1;
  d.next = s.w.time + REST;
  d.by = d.leg = 0;
  lamp(s, p, 'stop');
  const cave = closest(s, p, 4.5, (q) => q.def === 'mines.cavein' && q.state === 'idle');
  s.emit('cue', { id: cave ? 'mines.crash' : 'mines.cart.stop', actor: 0, x: p.x, z: p.z, value: p.r });
  if (cave) { cave.solid = false; s.w.navVersion++; s.level.setProp(cave, 'open'); }
}

/** Вагонетка (idle, hot, run; data.leg — к какой точке пути едет): ездит по рельсам по сигналу, сбивает всех на пути долей здоровья, с разгона пробивает завал. */
export const cart: PropBehaviour = {
  step(s, p, dt) {
    const d = p.data, me = s.hero.actor();
    d.hx ??= p.x; d.hz ??= p.z;
    if (p.state === 'idle') {
      d.next ??= s.w.time + REST * 0.5;
      if (s.w.time >= d.next && far(me, p) < NEAR) call(s, p);
      return;
    }
    if (p.state === 'hot') return;
    for (const a of [...s.near(p.x, p.z, p.r)]) bump(s, p, a);
    const to = { x: d[`x${d.leg}`], z: d[`z${d.leg}`] }, dx = to.x - p.x, dz = to.z - p.z, left = hypot(dx, dz);
    if (left < 0.05) {
      if (++d.leg >= d.n) { park(s, p); return; }
      cart.step!(s, p, dt);
      return;
    }
    const v = Math.min(SPEED, left / dt);
    p.vx = (dx / left) * v; p.vz = (dz / left) * v;
    p.face = atan2(p.vz, p.vx);
  },
  expire(s, p) {
    if (p.state !== 'hot') return;
    // Стоявшая загораживала дорогу, едущая сбивает.
    p.solid = false;
    s.w.navVersion++;
    p.data.leg = 1;
    s.level.setProp(p, 'run');
    s.emit('cue', { id: 'mines.cart.go', actor: 0, x: p.x, z: p.z, value: p.r });
  },
};
/** Лампа у рельсов: E пускает вагонетку сразу. */
export const signal: PropBehaviour = {
  usable(s, p) { const c = cartOf(s, p); return !!c && c.state === 'idle'; },
  use(s, p, by) { const c = cartOf(s, p); if (c) { c.data.by = by.id; call(s, c); } },
};
/** Рычаг стрелки: E или удар переводит ближайшую стрелку своего куска. */
export const points: PropBehaviour = {
  use: (s, p) => turn(s, p),
  hit(s, p, hit) { if (hit.source === s.w.hero.id && s.w.time - p.since > 0.4) turn(s, p); },
};
function turn(s: Sim, p: Prop): void {
  const state = p.state === 'on' ? 'idle' : 'on', fork = closest(s, p, 40, (q) => q.def === 'mines.fork' && q.data.room === p.data.room);
  s.level.setProp(p, state);
  if (fork) s.level.setProp(fork, state);
  s.emit('cue', { id: 'mines.switch', actor: 0, x: p.x, z: p.z, value: state === 'on' ? 1 : 0 });
}
