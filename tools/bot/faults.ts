import type { Sim } from '../../src/core/api.ts';
import { hypot } from '../../src/core/math.ts';
import type { Vec } from '../../src/core/types.ts';
import { within } from '../../src/data/worlds/place.ts';

/** Deliberate faults: the watchdog is tested on them. Name before the dot matches the finding kind. */
type Fault = (s: Sim, first: boolean) => void;
/** World where sabotage began: its loaded copy will go differently. */
const marked = new WeakSet<Sim>();
/** Where the hero is pinned in this world. */
const pins = new WeakMap<Sim, Vec>();

/** Spot within map bounds covered by no chunk. */
function gap(s: Sim): Vec | null {
  const b = s.map.bounds;
  for (let x = b.x0 + 1; x < b.x1; x += 2) for (let z = b.z0 + 1; z < b.z1; z += 2) if (!s.map.pieces.some((p) => within(p, x, z, -1.5))) return { x, z };
  return null;
}

export const faults: Record<string, Fault> = {
  nan: (s, first) => { if (first) s.hero.actor().kx = NaN; },
  /** The first projectile or zone from this tick. */
  'nan.shot': (s) => { for (const o of s.w.shots) o.x = NaN; },
  'nan.zone': (s) => { for (const o of s.w.zones) o.z = NaN; },
  outside: (s) => { const me = s.hero.actor(); me.x = s.map.bounds.x1 + 5; },
  /** Inside the map but between chunks: no floor there. */
  'outside.gap': (s) => { const me = s.hero.actor(), at = gap(s); if (at) { me.x = me.px = at.x; me.z = me.pz = at.z; } },
  stuck: (s) => {
    const me = s.hero.actor();
    let at = pins.get(s);
    if (!at) pins.set(s, at = { x: me.x, z: me.z });
    me.x = at.x; me.z = at.z; me.drive = null;
  },
  endless: (s) => { for (const a of s.w.actors) a.wardUntil = s.w.time + 1; },
  items: (s, first) => { if (first) s.w.profile.bag.push({ ...s.w.profile.bag[0], uid: 'i9999' }); },
  /** A bag item, not worn and picked up long ago, vanished silently. */
  'items.lost': (s) => { const p = s.w.profile, i = s.w.tick % 600 ? -1 : p.bag.findIndex((it) => !Object.values(p.worn).includes(it.uid)); if (i >= 0) p.bag.splice(i, 1); },
  embers: (s, first) => { if (first) s.w.profile.embers += 100; },
  crash: (_s, first) => { if (first) throw new Error('deliberate error'); },
  hang: (_s, first) => { while (first); },
  save: (s, first) => { if (first) marked.add(s); if (marked.has(s)) s.hero.actor().hp -= 0.001; },
};

/** Walls per foe: without a limit a shieldbearer behind them is invincible and the fight eternal. */
const WALLS = 6;

/** Not faults but cases ordinary play doesn't reach: the watchdog is silent while sim handles them. */
export const cases: Record<string, Fault> = {
  /** A wall grows between a winding-up foe and the hero: the hit must run into it. */
  wall: (s) => {
    const me = s.hero.actor(), hits = (id: string): boolean => { const a = s.reg.attacks[id]; return !!a?.blow && !a.touch && !a.ground && !a.atTarget; };
    for (const a of s.w.actors) {
      const dx = me.x - a.x, dz = me.z - a.z, d = hypot(dx, dz);
      if (a.team !== 'foe' || a.action?.phase !== 'windup' || !hits(a.action.id) || a.action.data.walled || (a.data.walls ?? 0) >= WALLS || d < 1.4 || d > 5) continue;
      a.action.data.walled = 1;
      a.data.walls = (a.data.walls ?? 0) + 1;
      const x = (me.x + a.x) / 2, z = (me.z + a.z) / 2, kx = (-dz / d) * 2, kz = (dx / d) * 2;
      s.level.wall({ def: 'case.wall', x: x - kx, z: z - kz, x2: x + kx, z2: z + kz, r: 0.15, owner: a.id, until: s.w.time + 2 });
    }
  },
};

export function sabotage(fault: string): (s: Sim, step: number) => void {
  if (!fault) return () => {};
  const [kind, at] = fault.split(':'), from = Number(at), run = faults[kind] ?? cases[kind];
  if (!run || !(from >= 0)) throw new Error(`No sabotage ${fault}, there are: ${[...Object.keys(faults), ...Object.keys(cases)].join(', ')}, and after the colon a step`);
  return (s, step) => { if (step >= from) run(s, step === from); };
}
