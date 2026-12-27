import type { PropBehaviour, Sim } from '../../../core/api.ts';
import { hypot } from '../../../core/math.ts';
import type { Prop } from '../../../core/types.ts';
import { roomOf } from '../common/gate.ts';
import { PREFIX } from './portals.ts';

export const IGNAT = 'city.ignat';
/** Speaks when the hero is within NEAR m. Says the last word and stands LEAVE s more. */
const NEAR = 11, LEAVE = 4, GLOW = 4;
/** Floors passed: all the piece's frames went out. */
const climbed = (s: Sim, room: number): boolean => { const all = s.w.props.filter((q) => q.def.startsWith(PREFIX) && roomOf(q) === room); return all.length > 0 && all.every((q) => q.state === 'done'); };
/** Whoever already calls Ignat to the fire and who descends into the Abyss won't meet him on the tower. */
const away = (s: Sim): boolean => s.w.run.kind !== 'campaign' || s.campaign.unlocked('person:ignat');
/** He doesn't say the name yet: speaks in the Snuffer's voice. */
function speak(s: Sim, p: Prop, state: string, id: string): void { s.level.setProp(p, state); s.emit('say', { who: 'snuffer', id }); }

/** 5-3: Ignat stands with a lantern atop the spiral stairs. Sees the hero, waits for them to pass the floors, and goes up. idle, met, leave. */
export const ignat: PropBehaviour = {
  step(s, p) {
    if (away(s)) { p.dead = true; return; }
    if (p.state === 'leave') return;
    p.light = GLOW;
    const me = s.hero.actor();
    if (climbed(s, roomOf(p))) { speak(s, p, 'leave', 'climb'); p.until = s.w.time + LEAVE; return; }
    if (p.state === 'idle' && me.hp > 0 && hypot(me.x - p.x, me.z - p.z) < NEAR) speak(s, p, 'met', 'tower');
  },
  expire(s, p) { p.dead = true; s.emit('cue', { id: 'city.ignat.gone', actor: 0, x: p.x, z: p.z, value: 1 }); },
};
