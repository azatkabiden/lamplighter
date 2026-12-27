import type { PropBehaviour, Sim } from '../../../core/api.ts';
import { cos, hypot, sin } from '../../../core/math.ts';
import type { Prop } from '../../../core/types.ts';
import { data } from '../../../data/index.ts';
import { repeated } from '../common/ferry.ts';
import { openGate, roomOf } from '../common/gate.ts';

export const GATE = 'city.tower-gate';
export const PREFIX = 'city.portal.';
const ORDER = ['forest', 'swamp', 'mines', 'pass'];
/** Came closer than NEAR m: the frame hums OMEN s and releases foes. One who ran farther than AWAY doesn't hold the fight. */
const NEAR = 5, AWAY = 26, GROUP = 220, GLOW = 6;
export const OMEN = 1.2, REST = 0.8;
const CREW: Record<string, string[]> = { forest: ['bushling', 'bushling', 'sporeling', 'antlerback'], swamp: ['tadpole', 'tadpole', 'tadpole', 'rotling', 'drowner'], mines: ['shard', 'shard', 'flitter', 'stonemason'], pass: ['snowling', 'blizzard', 'icepick', 'icepick'] };

const numberOf = (p: Prop): number => ORDER.indexOf(p.def.slice(PREFIX.length));
const tower = (s: Sim, room: number): Prop[] => s.w.props.filter((p) => p.def.startsWith(PREFIX) && !p.dead && roomOf(p) === room).sort((a, b) => numberOf(a) - numberOf(b));
const groupOf = (p: Prop): number => GROUP + numberOf(p);
function wake(s: Sim, p: Prop): void { p.light = GLOW; s.level.setProp(p, 'lit'); }

/** In each piece the first frame lights. */
export function raise(s: Sim): void { for (const p of s.w.props.filter((q) => q.def.startsWith(PREFIX))) if (tower(s, roomOf(p))[0] === p) wake(s, p); }

/** 5-3: floors of past worlds. One frame is lit, it has one fight; then the next, after the last the gate opens. data.out: time they came out. */
export const portal: PropBehaviour = {
  step(s, p) {
    if (p.state !== 'lit') return;
    const d = p.data, me = s.hero.actor(), now = s.w.time;
    if (!d.out) {
      if (me.hp <= 0 || hypot(me.x - p.x, me.z - p.z) > NEAR) return;
      d.out = now + OMEN;
      s.after(OMEN, 'city.crew', { x: p.x, z: p.z, data: { prop: p.id } });
      s.emit('cue', { id: 'city.portal', actor: 0, x: p.x, z: p.z, value: OMEN });
      return;
    }
    if (now < d.out + 0.1 || s.w.actors.some((a) => a.ai.group === groupOf(p) && a.team === 'foe' && !a.dead && hypot(a.x - p.x, a.z - p.z) < AWAY)) return;
    p.light = 0;
    s.level.setProp(p, 'done');
    const next = tower(s, roomOf(p)).find((q) => q.state === 'idle');
    s.emit('cue', { id: next ? 'city.portal.done' : 'city.tower', actor: 0, x: p.x, z: p.z, value: 3 });
    if (next) wake(s, next); else openGate(s, GATE, roomOf(p));
  },
};
/** Come out fanned in front of the frame. Half as many on level replay. */
export function crew(s: Sim, t: { data: Record<string, number> }): void {
  const p = s.prop(t.data.prop);
  if (!p) return;
  const all = CREW[ORDER[numberOf(p)]], n = repeated(s) ? Math.floor((all.length + 1) / 2) : all.length;
  for (let i = 0; i < n; i++) {
    const a = p.face + (i - (n - 1) / 2) * 0.55, at = s.nav.nearest(p.x + cos(a) * 2.2, p.z + sin(a) * 2.2, data.foes[all[i]].r), it = s.ai.spawn(all[i], at.x, at.z, { group: groupOf(p), face: p.face });
    it.ai.state = 'chase';
    // Came out and look around: the hero stands right by the frame.
    it.restUntil = s.w.time + REST;
    s.emit('cue', { id: 'city.crew', actor: it.id, x: it.x, z: it.z, value: it.r });
  }
}
