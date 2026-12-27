import type { Content, Sim } from '../../core/api.ts';
import { blow, shape, status } from '../../core/make.ts';
import { cos, hypot, sin, TAU } from '../../core/math.ts';
import type { Actor, Vec, Zone } from '../../core/types.ts';
import { N } from './numbers.ts';
import { ride, toss, toward } from './place.ts';
import { boost, cue, mine } from './state.ts';
import type { Use } from './state.ts';

/** Instantly on foes: Ice Bell, Jar of Thunder, Hook. And helpers: Fireflies. */

const chill = blow({ tag: 'artifact.bell', kind: 'artifact', element: 'cold', scale: 'hero', area: true, hitsAir: true, statuses: [status({ id: 'cold', stacks: N.bell.stacks })] });
const bolt = blow({ tag: 'artifact.thunder-jar', kind: 'artifact', element: 'shock', scale: 'hero', base: N.jar.damage, hitsAir: true });
const grab = blow({ tag: 'artifact.hook', kind: 'artifact', scale: 'hero', hitsAir: true });
// A helper burns a little at a time, like a puddle: a direct hit twice a second would break every windup of small foes.
const spark = blow({ tag: 'artifact.fireflies', kind: 'zone', element: 'light', scale: 'hero', base: N.fireflies.damage * N.fireflies.every, hitsAir: true });

const bell: Use = (s, me) => { s.combat.strike(shape({ r: N.bell.radius }), me.x, me.z, 0, chill, { ...mine(me), swing: s.newId() }); };

const near = (at: Vec) => (a: Actor, b: Actor): number => hypot(a.x - at.x, a.z - at.z) - hypot(b.x - at.x, b.z - at.z) || a.id - b.id;
const sees = (s: Sim, p: Vec, a: Actor): boolean => s.nav.ray(p.x, p.z, a.x, a.z, false) === 1;

/** Hidden ones aren't targeted, same as with hero hits. */
const seen = (s: Sim, a: Actor): boolean => !a.hidden || a.revealUntil > s.w.time;

const thunder: Use = (s, me, aim) => {
  // Jumps from the aim point, but the first target is no farther than the throw itself.
  const first = (o: Actor): boolean => hypot(o.x - me.x, o.z - me.z) <= N.jar.reach + o.r;
  const n = N.jar, at = toss(s, me, aim, n.reach), swing = s.newId(), done: number[] = [];
  let from: Vec = at, mul = 1;
  for (let i = 0; i < n.targets; i++) {
    const a = s.near(from.x, from.z, n.radius).filter((o) => !done.includes(o.id) && (i > 0 || first(o)) && seen(s, o) && s.combat.canHit(me.team, o, bolt) && sees(s, from, o)).sort(near(from))[0];
    if (!a) break;
    done.push(a.id);
    // The dead go back to the pool; the spot is needed after the hit too.
    const next = { x: a.x, z: a.z };
    cue(s, 'thunder-jar', a.id, next, i);
    s.combat.hit(a, bolt, { source: me.id, team: me.team, x: from.x, z: from.z, swing, index: i, mul, secondary: i > 0 });
    from = next;
    mul *= 1 - n.falloff;
  }
  return done.length > 0;
};

/** Light ones are pulled to the hero, for others the hero is pulled to them. Wall in the way: can't hook. */
const hook: Use = (s, me, aim) => {
  const n = N.hook, to = toward(me, aim);
  const along = (a: Actor): number => (a.x - me.x) * to.x + (a.z - me.z) * to.z;
  const list = s.near(me.x, me.z, n.reach).filter((a) =>
    seen(s, a) && s.combat.canHit(me.team, a, grab) && a.drive?.mode !== 'leap' && along(a) > 0 &&
    Math.abs((a.z - me.z) * to.x - (a.x - me.x) * to.z) <= a.r + n.width && sees(s, me, a)).sort((a, b) => along(a) - along(b) || a.id - b.id);
  for (const a of list) {
    const light = a.rank === 'plain' && a.weight !== 'heavy', mover = light ? a : me, rest = light ? me : a;
    const dx = mover.x - rest.x, dz = mover.z - rest.z, d = hypot(dx, dz) || 1, gap = a.r + me.r + n.gap;
    const at = ride(s, mover, rest.x + (dx / d) * gap, rest.z + (dz / d) * gap);
    if (d <= gap + n.least || !at || hypot(at.x - mover.x, at.z - mover.z) < n.least) continue;
    s.combat.hit(a, grab, mine(me));
    if (a.dead) return true;
    if (light) { s.ai.interrupt(a); s.w.mod.artifacts.hooked = a.id; }
    s.nav.pull(mover, at.x, at.z, n.time);
    cue(s, 'hook', a.id, a, light ? 0 : 1);
    return true;
  }
  return false;
};
/** The hook moves frozen and slowed ones just as fast. After ai and before nav: it won't start thinking about a target, and combat restores its tempo at the tick start. */
export function stepHook(s: Sim): void {
  const st = s.w.mod.artifacts, a = st.hooked ? s.actor(st.hooked) : null, d = a?.drive;
  if (!a || a.dead || d?.mode !== 'pull' || d.t >= d.time) st.hooked = 0;
  else a.tempo = 1;
}

const fireflies: Use = (s, me) => {
  const n = N.fireflies;
  for (let i = 0; i < n.count; i++) {
    s.addZone({ def: 'artifact.firefly', owner: me.id, team: me.team, x: me.x, z: me.z, shape: { r: 0.2 }, until: s.w.time + n.time, data: { i, target: 0, next: s.w.time } });
  }
};
function fly(s: Sim, z: Zone, dt: number): void {
  const n = N.fireflies, me = s.actor(z.owner), d = z.data;
  if (!me || me.hp <= 0) { z.until = s.w.time; return; }
  const fits = (a: Actor | null, r: number): boolean => a !== null && s.combat.canHit(z.team, a, spark) && hypot(a.x - me.x, a.z - me.z) <= r + a.r;
  let prey = s.actor(d.target);
  if (!fits(prey, n.radius + 1)) { prey = null; d.target = 0; }
  if (s.w.time >= d.next) {
    d.next += n.every;
    if (!prey) {
      const list = s.near(me.x, me.z, n.radius).filter((a) => fits(a, n.radius) && seen(s, a) && sees(s, me, a)).sort(near(me));
      prey = list[d.i % Math.max(1, list.length)] ?? null;
      d.target = prey?.id ?? 0;
    }
    if (prey && hypot(prey.x - z.x, prey.z - z.z) <= prey.r + n.touch) s.combat.hit(prey, spark, { source: me.id, team: z.team, x: z.x, z: z.z, via: z.id, mul: boost(me) });
  }
  const turn = s.w.time * 2 + (d.i / n.count) * TAU, home = prey && !prey.dead ? prey : { x: me.x + cos(turn) * n.orbit, z: me.z + sin(turn) * n.orbit };
  const dx = home.x - z.x, dz = home.z - z.z, far = hypot(dx, dz), k = far > 0 ? Math.min(1, (n.speed * dt) / far) : 0;
  z.x += dx * k;
  z.z += dz * k;
}

export const strikes: Content = {
  artifacts: { bell: { use: bell }, 'thunder-jar': { use: thunder }, hook: { use: hook }, fireflies: { use: fireflies } },
  zones: { 'artifact.firefly': { step: fly } },
};
