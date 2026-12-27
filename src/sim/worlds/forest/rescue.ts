import type { PropBehaviour, Sim } from '../../../core/api.ts';
import { clamp, hypot } from '../../../core/math.ts';
import type { Prop } from '../../../core/types.ts';

/** Trouble near the resident, m: on a foreign map they may stand separately. */
const NEAR = 8;
/** Resident still there: a chest replaced a rescued one. Until the trouble is cleared they can't be helped. */
function trapped(s: Sim, block: string): Prop | null {
  const by = s.map.spots.find((q) => q.kind === 'block' && q.tags.includes(block)), p = (by && s.w.props.find((q) => q.def === 'rescue' && q.state === 'idle' && hypot(q.x - by.x, q.z - by.z) < NEAR)) ?? null;
  if (p) s.level.setProp(p, 'trapped');
  return p;
}
const captive = (s: Sim): Prop | undefined => s.w.props.find((p) => p.def === 'rescue' && p.state === 'trapped');

/** 1-1: a cart pinned Zahar. Hold E: the cart gets on its wheels, Zahar is free. Object data.k: lift share for the view. */
const lift: PropBehaviour = {
  usable: (_s, p) => p.state === 'idle', hold: 1.6,
  use(s, p) {
    p.data.k = 1;
    s.level.setProp(p, 'open');
    s.emit('cue', { id: 'forest.cart', actor: 0, x: p.x, z: p.z, value: p.r });
    const who = captive(s);
    if (who) { s.level.setProp(who, 'idle'); s.reg.props.rescue.use?.(s, who, s.hero.actor()); }
  },
  step(s, p, dt) {
    if (p.state !== 'idle') return;
    const h = s.w.hero, k = h.useProp === p.id && h.useTime > 0 && h.useLeft >= 0 ? 1 - h.useLeft / h.useTime : 0;
    // Released: the cart settles rather than drops.
    p.data.k = Math.max(k, (p.data.k ?? 0) - dt * 2);
  },
};
export const cart = {
  lift,
  start(s: Sim): void {
    const wall = s.w.walls.find((w) => w.def === 'forest.cart' && !w.dead), who = wall && trapped(s, 'forest.cart');
    if (!wall || !who) return;
    const x = (wall.x + wall.x2) / 2, z = (wall.z + wall.z2) / 2, dx = who.x - x, dz = who.z - z, d = hypot(dx, dz) || 1;
    // The object draws the cart: the wall under it stays but empty.
    s.level.dropWall(wall.id);
    s.level.wall({ def: 'forest.cart.base', x: wall.x, z: wall.z, x2: wall.x2, z2: wall.z2, r: wall.r });
    const spot = s.map.spots.find((p) => p.kind === 'block' && p.tags.includes('forest.cart'));
    // The cart is long: E measures to its axis, not middle.
    s.level.prop('forest.lift', x, z, { r: 1.4, face: spot?.face ?? 0, data: { ax: (wall.x2 - wall.x) / 2, az: (wall.z2 - wall.z) / 2 } });
    // Zahar lies right by the side where their map spot is.
    const lx = wall.x2 - wall.x, lz = wall.z2 - wall.z, len = lx * lx + lz * lz || 1;
    let out = 0;
    const gap = (px: number, pz: number): number => { const t = clamp(((px - wall.x) * lx + (pz - wall.z) * lz) / len, 0, 1); return hypot(px - wall.x - lx * t, pz - wall.z - lz * t); };
    while (out < 4 && gap(x + (dx / d) * out, z + (dz / d) * out) < wall.r + who.r) out += 0.1;
    who.x = who.px = x + (dx / d) * out; who.z = who.pz = z + (dz / d) * out;
    s.w.navVersion++;
  },
};

/** 1-2: Galka in a web cocoon. It tears from hits, burns from flash and fire, then you can help. */
const THREADS = 4;
const cocoon: PropBehaviour = {
  hit(s, p, hit) {
    if (p.state !== 'idle') return;
    p.hp -= hit.blow.kind === 'flash' || hit.blow.element === 'fire' ? THREADS : hit.blow.heavy ? 2 : 1;
    s.emit('cue', { id: 'forest.web', actor: 0, x: p.x, z: p.z, value: Math.max(0, p.hp) });
    if (p.hp > 0) return;
    s.level.setProp(p, 'open');
    const who = captive(s);
    if (who) s.level.setProp(who, 'idle');
  },
};
export const web = {
  cocoon,
  start(s: Sim): void {
    const who = trapped(s, 'forest.wagon');
    if (who) s.level.prop('forest.cocoon', who.x, who.z, { r: 0.8, hp: THREADS, face: who.face });
  },
};
