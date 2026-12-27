import type { PropBehaviour, Sim } from '../../../core/api.ts';
import type { PerkBehaviour } from '../../../core/hooks.ts';
import { blow, shape } from '../../../core/make.ts';
import { hypot } from '../../../core/math.ts';
import type { Actor, Prop } from '../../../core/types.ts';
import { data } from '../../../data/index.ts';
import { kindles } from '../common/fire.ts';

const N = data.worlds.city.numbers;
/** Window light, m. */
export const GLOW = 5;
export const SHADOW = 'city.shadow', ECHO = 'city.echo';
const WINDOW = 'city.window';
const hurt = blow({ tag: ECHO, kind: 'hazard', base: N.shadowDamage, secondary: true });

function kindle(s: Sim, p: Prop): void {
  p.light = GLOW;
  // Still burning: a flash extends it.
  if (p.state === 'lit') { p.until = s.w.time + N.windowTime; return; }
  s.level.setProp(p, 'lit', N.windowTime);
  s.emit('cue', { id: 'city.window', actor: 0, x: p.x, z: p.z, value: GLOW });
}
export const pane: PropBehaviour = {
  usable: (_s, p) => p.state === 'idle', hold: N.hold, use: kindle,
  hit(s, p, hit) { if (kindles(hit)) kindle(s, p); },
  expire(s, p) { p.light = 0; s.level.setProp(p, 'idle'); s.emit('cue', { id: 'city.window.out', actor: 0, x: p.x, z: p.z, value: 0 }); },
};
/** Stands in a lit window's light: a wall between blocks it. The window hangs on a wall, so the ray is cast from the hero and the last meter doesn't count. */
export const inWindow = (s: Sim, a: Actor): boolean => s.w.props.some((p) => { const d = hypot(p.x - a.x, p.z - a.z); return p.def === WINDOW && p.state === 'lit' && !p.dead && d < GLOW && (d < 1 || s.nav.ray(a.x, a.z, p.x, p.z, false) * d >= d - 1); });

/** The trait lives on the hero while in the city: nobody removes it, so hang once and check. */
export function haunt(s: Sim): void {
  const me = s.hero.actor(), on = me.perks.some((p) => p.id === SHADOW);
  // In the Snuffer fight there are no windows and nowhere to hide: the boss has its own shadow there.
  if (s.boss.active()) { if (on) s.dropPerk(me, SHADOW); } else if (!on) s.addPerk(me, SHADOW);
}

/** The shadow stands where the hero ended the series and hits the same shadowDelay s after their hit. */
function rise(s: Sim, me: Actor, d: Record<string, number>): void {
  const now = s.w.time, hitAt = d.at + N.shadowDelay;
  d.open = 0;
  if (inWindow(s, me) || hitAt < (d.last ?? -9) + N.shadowEvery) return;
  d.last = hitAt;
  const { shape: kind, arc } = data.melee[Object.keys(data.melee)[d.family]].hits[d.step];
  s.addZone({ def: ECHO, team: 'foe', x: d.x, z: d.z, face: d.face, shape: shape({ kind, r: d.r, arc }), hitAt: Math.max(hitAt, now + 0.5), until: Math.max(hitAt, now + 0.5) + 0.25, blow: hurt });
  s.emit('cue', { id: ECHO, actor: 0, x: d.x, z: d.z, value: d.face });
}
export const shadow: PerkBehaviour = {
  swingDone(s, me, p, act) { Object.assign(p.data, { open: 1, at: s.w.time, x: me.x, z: me.z, face: act.face, r: act.data.reach, step: act.step, family: Object.keys(data.melee).indexOf(act.id) }); },
  comboEnd(s, me, p) { if (p.data.open) rise(s, me, p.data); },
  step(s, me, p) {
    const d = p.data;
    // Series dropped: this hit stayed last.
    if (d.open && !me.action && s.w.time > s.w.hero.comboUntil) rise(s, me, d);
    const lit = me.hp > 0 && inWindow(s, me) ? 1 : 0;
    if (lit) for (const z of s.w.zones) if (z.def === ECHO && !z.dead && z.hitAt > s.w.time) { z.dead = true; s.emit('cue', { id: 'city.echo.gone', actor: 0, x: z.x, z: z.z, value: 0 }); }
    d.lit = lit;
  },
  taking(_s, _me, p, hit, source) { if (p.data.lit && source?.team === 'foe') hit.mul *= 1 - N.windowWeaken; },
};
