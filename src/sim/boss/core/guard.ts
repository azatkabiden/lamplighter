import type { BossBehaviour, Content, Sim } from '../../../core/api.ts';
import { blow } from '../../../core/make.ts';
import { hypot } from '../../../core/math.ts';
import type { Actor } from '../../../core/types.ts';
import { data } from '../../../data/index.ts';
import { guardDamage } from '../../../data/foes.ts';
import type { AttackDef } from '../../../data/types.ts';
import { pause, TIME } from './fight.ts';

const SWING = 'guard.swing', swing = data.attacks[SWING];

/** What a guardian can do: base attacks, melee hit, its own, support (no damage, every every). Built from tables once. */
interface Kit { base: string[]; swing: string[]; own: string[]; help: string[] }
const kits = new WeakMap<Sim['reg'], Map<string, Kit>>();
function kitOf(s: Sim, def: string): Kit {
  let all = kits.get(s.reg);
  if (!all) kits.set(s.reg, (all = new Map()));
  let kit = all.get(def);
  if (kit) return kit;
  // While an attack isn't in the registry, the guardian manages with the rest. The first attack starts ".second" itself.
  const list = data.guards[def].attacks.filter((id) => s.reg.attacks[id] && !id.endsWith('.second')), own = list.filter((id) => id.startsWith(`${def}.`));
  const others = list.filter((id) => id !== SWING && !own.includes(id));
  const base = others.filter((id) => data.attacks[id].damage > 0);
  kit = { base, swing: list.includes(SWING) || !(base.length + own.length) ? [SWING] : [], own, help: others.filter((id) => data.attacks[id].damage === 0 && data.attacks[id].numbers.every) };
  all.set(def, kit);
  return kit;
}

/** Distance to start from: slightly inside the zone edge. */
function reachOf(a: AttackDef): number {
  if (!a.warn || a.atTarget) return Math.min(9, a.numbers.range ?? 9);
  return (a.warn.kind === 'line' ? Math.min(9, a.warn.len!) : a.warn.r!) * 0.8;
}

/** Closer than this the body is surely in frame: ai won't start an attack off screen. */
const SEEN = 6;

const go = (me: Actor, t: Actor, stop: number, speed = 1): void => { Object.assign(me.move, { mode: 'to', x: t.x, z: t.z, stop, speed }); };

/** Another body attacks: this one doesn't stand idle but slowly circles the hero. Blocked: the other way. */
function around(me: Actor, t: Actor, far: number): void {
  if (me.move.stuck > 0.4) { me.data.side = -(me.data.side ?? 1); me.move.stuck = 0; }
  const side = (me.data.side ??= me.id % 2 ? 1 : -1) / (far || 1);
  Object.assign(me.move, { mode: 'dir', x: (me.z - t.z) * side, z: (t.x - me.x) * side, stop: 0, speed: 0.35 });
}

/** Order: base attack, melee hit right after it, breather, own attack, breather. Didn't reach in 3 s: the next. */
function think(s: Sim, me: Actor, _phase: number, dt: number): void {
  s.reg.mobs[me.def]?.think?.(s, me, dt);
  const d = me.data, now = s.w.time, t = s.ai.target(me);
  if (me.action || d.own || !t) return;
  const kit = kitOf(s, me.def), far = hypot(t.x - me.x, t.z - me.z);
  if (me.restUntil > now) {
    // The second body waits for it for the pincer.
    if ((d.called ?? 0) > now) go(me, t, s.nav.sees(me, t) ? 4 : 1);
    else if (far > 5) go(me, t, 4, 0.7); else if (s.w.actors.some((o) => o !== me && !o.dead && o.action && (o.body || o.id) === (me.body || me.id))) around(me, t, far);
    else me.move.mode = 'stay';
    d.since = now;
    return;
  }
  for (const id of kit.help) if ((d.helpAt ?? 0) <= now && s.ai.attack(me, id)) { d.helpAt = now + data.attacks[id].numbers.every; return; }
  const turns = [kit.base, kit.swing, kit.own], turn = d.order ?? 0, ids = turns[turn];
  const next = (): void => { d.order = (turn + 1) % 3; d.since = now; };
  if (!ids.length) { next(); return; }
  const id = ids[(d.used ?? 0) % ids.length], reach = reachOf(data.attacks[id]) + t.r;
  // The melee hit follows up the base attack. Without a base, it walks up for it.
  if (turn === 1 && far > reach && kit.base.length) { next(); me.restUntil = now + pause(s, me); return; }
  if (far <= reach && s.nav.sees(me, t)) {
    // Bodies with shared health strike in turns, but close the pincer at once.
    const main = me.body || me.id, others = s.w.actors.filter((o) => o !== me && !o.dead && (o.id === main || o.body === main));
    const together = others.length > 0 && s.reg.mobs[me.def]?.together?.includes(id);
    const h = s.hero.actor(), late = together ? others.filter((o) => o.action || o.tempo === 0 || (o.drive && o.drive.t < o.drive.time) || !s.nav.sees(o, t) || hypot(o.x - h.x, o.z - h.z) > SEEN) : [];
    if (late.length) {
      // Waiting for the rest: none of them starts its own attack, but approaches.
      for (const o of others) { o.restUntil = Math.max(o.restUntil, now + 0.1); o.data.called = now + 0.1; }
      me.move.mode = 'stay';
      d.since ??= now;
      // One driven by think (stands while watched) can't be waited for.
      if (now - d.since > 5 || late.some((o) => o.data.own)) next();
      return;
    }
    d.link = turn === 0 && kit.swing.length ? 1 : 0;
    if (s.ai.attack(me, id)) {
      if (turn === 2) d.used = (d.used ?? 0) + 1;
      next();
      for (const o of others) {
        if (together && s.ai.attack(o, id)) Object.assign(o.data, { order: 0, link: 0, since: now });
        else o.restUntil = Math.max(o.restUntil, now + me.action!.windup + TIME.gap);
      }
      return;
    }
  }
  go(me, t, Math.max(me.r + t.r + 0.3, Math.min(reach, far - 0.5) * 0.8));
  if (now - (d.since ?? now) > 3) next();
  d.since ??= now;
}

const guard: BossBehaviour = {
  phases: [], think,
  start(s, me, again) { s.reg.mobs[me.def]?.start?.(s, me, again); },
  resume(s, me) { s.reg.mobs[me.def]?.resume?.(s, me); },
};

export const guards: Content = {
  bosses: Object.fromEntries(Object.keys(data.guards).map((id) => [id, guard])),
  attacks: { [SWING]: { windup: swing.windup, tail: swing.tail, seat: 'free', warn: swing.warn!, blow: blow({ tag: SWING, base: swing.damage, push: 1 }) } },
  perks: {
    /** Base attacks use guardian damage: 12 and 22. */
    'boss.guard': {
      dealing(_s, me, _p, hit) {
        const row = data.attacks[hit.blow.tag];
        if (row?.damage) hit.mul *= guardDamage(row, me.def) / row.damage;
      },
    },
  },
};
