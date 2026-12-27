import type { PropBehaviour, Sim } from '../../../core/api.ts';
import { cos, hypot, sin } from '../../../core/math.ts';
import type { Actor, Prop } from '../../../core/types.ts';
import { data } from '../../../data/index.ts';
import { tag } from '../../../data/worlds/format.ts';
import { crusher } from '../common/crush.ts';
import { repeated } from '../common/ferry.ts';
import { sheltered } from './storm.ts';

const N = data.levels['4-2'].numbers;
/** Wave LANE m wide: several stand side by side on a wide slope. Rumble WARN s, rolls SPEED m/s, next one EVERY s after the last rumble. */
export const LANE = 6, WARN = 3, SPEED = 11, EVERY = 8;
const DEPTH = 1.5, FIRST = 0.5;
const DEF = 'pass.avalanche';
const snow = crusher('avalanche', 4);

/** Outer waves stand next to the one on the map. The slope remembers each: where the top is, width and length. */
export function pile(s: Sim): void {
  for (const p of s.w.props.filter((q) => q.def === DEF)) {
    const top = { x: p.x, z: p.z }, tags = s.map.spots.find((q) => q.id === p.spot)?.tags ?? [], w = tag(tags, 'w', 24), run = tag(tags, 'run', 26), n = Math.max(1, Math.floor(w / LANE + 0.5));
    Object.assign(p.data, { x: p.x, z: p.z, w, run });
    for (let i = 0; i < n; i++) {
      const k = (i - (n - 1) / 2) * (w / n), x = top.x - sin(p.face) * k, z = top.z + cos(p.face) * k;
      if (i === 0) { p.x = p.px = x; p.z = p.pz = z; p.data.hx = x; p.data.hz = z; } else s.level.prop(DEF, x, z, { face: p.face, r: p.r, data: { room: p.data.room ?? 0, lead: p.id, hx: x, hz: z } });
    }
  }
}
/** Slope position: down from the top and sideways from the middle. */
const onSlope = (p: Prop, a: { x: number; z: number }): { down: number; side: number } => { const c = cos(p.face), n = sin(p.face), dx = a.x - p.data.x, dz = a.z - p.data.z; return { down: dx * c + dz * n, side: dz * c - dx * n }; };
const parts = (s: Sim, p: Prop): Prop[] => s.w.props.filter((q) => q === p || (q.def === DEF && q.data.lead === p.id));
const set = (s: Sim, p: Prop, state: string, time?: number): void => { for (const q of parts(s, p)) { q.vx = q.vz = 0; if (q === p) s.level.setProp(q, state, time); else s.level.setProp(q, state); } };
/** Return waves to the top. */
function home(s: Sim, p: Prop): void { for (const q of parts(s, p)) { q.x = q.px = q.data.hx; q.z = q.pz = q.data.hz; } set(s, p, 'idle'); snow.clear(p); }

/**
 * 4-2: the hero stepped on the slope, and waves come from above for 40 s. One behind a wall or in shelter isn't knocked down: hero and foes alike.
 * idle: stands at top; hot: rumble and strip on the ground; run: rolling. The map wave drives states, neighbors follow.
 */
export const avalanche: PropBehaviour = {
  step(s, p, dt) {
    const d = p.data, me = s.hero.actor(), now = s.w.time;
    if (d.lead) return;
    // Died, even under the wave: run again.
    if (me.hp <= 0) d.end = 0;
    if (p.state === 'run') {
      d.way = Math.min(d.run, d.way + SPEED * dt);
      for (const q of parts(s, p)) { q.vx = cos(p.face) * SPEED; q.vz = sin(p.face) * SPEED; }
      for (const a of [...s.near(d.x + cos(p.face) * d.way, d.z + sin(p.face) * d.way, hypot(d.w / 2, DEPTH) + 1)]) sweep(s, p, a);
      if (d.way >= d.run) { s.emit('cue', { id: 'pass.settle', actor: 0, x: d.x + cos(p.face) * d.run, z: d.z + sin(p.face) * d.run, value: d.w / 2 }); home(s, p); }
      return;
    }
    if (p.state === 'hot' || d.done) return;
    if (!d.end) {
      if (me.hp <= 0) return;
      const at = onSlope(p, me);
      if (at.down < 1 || at.down > d.run || Math.abs(at.side) > d.w / 2) return;
      d.end = now + N.time * (repeated(s) ? N.repeat : 1);
      d.next = now + FIRST;
      s.emit('cue', { id: 'pass.slope', actor: 0, x: d.x, z: d.z, value: d.end - now });
    }
    if (now < d.next) return;
    if (now + WARN > d.end) { d.done = 1; s.emit('cue', { id: 'pass.calm', actor: 0, x: me.x, z: me.z, value: 0 }); return; }
    d.next = now + EVERY;
    set(s, p, 'hot', WARN);
    s.addZone({ def: 'warn', x: d.x, z: d.z, face: p.face, shape: { kind: 'line', len: d.run, w: d.w }, hitAt: now + WARN, until: now + WARN + d.run / SPEED, data: { slope: p.id } });
    s.emit('cue', { id: 'pass.rumble', actor: 0, x: d.x, z: d.z, value: WARN });
  },
  expire(s, p) {
    if (p.state !== 'hot') return;
    p.data.way = 0;
    set(s, p, 'run');
    s.emit('cue', { id: 'pass.avalanche', actor: 0, x: p.data.x, z: p.data.z, value: p.data.w / 2 });
  },
};
function sweep(s: Sim, p: Prop, a: Actor): void {
  const at = onSlope(p, a), d = p.data;
  if (Math.abs(at.down - d.way) > DEPTH + a.r || Math.abs(at.side) > d.w / 2 + a.r || sheltered(s, a, p.face)) return;
  snow.hit(s, p, a, 0, { x: a.x - cos(p.face), z: a.z - sin(p.face) });
}
