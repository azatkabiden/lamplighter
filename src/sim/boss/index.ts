import type { Module, Sim } from '../../core/api.ts';
import { cos, sin, TAU } from '../../core/math.ts';
import type { Actor } from '../../core/types.ts';
import { FOES } from '../../data/rules.ts';
import { active, blankFight, calm, engaged, heroNow, peace, repay, restart, settings, start, step } from './core/fight.ts';
import { guards } from './core/guard.ts';

/**
 * Guardian and boss framework. A fight starts with s.boss.start(def, x, z), then the framework runs the intro (once per game),
 * phases, 1.5 s of invulnerability on phase change, projectile removal, pauses, elite traits on Night and Darkness, the hero's return
 * and restart after quitting. Hero died or left the arena: the guardian is invulnerable and waits in place. level handles doors.
 *
 * A GUARDIAN is ready without code: attacks from data.guards, damage 12 and 22, melee hit, alternation. Only its own attack is needed.
 * Old Bruin in full (world folder, sim/mobs/forest):
 *
 *   const row = data.attacks['bruin.roar'];
 *   attacks: { 'bruin.roar': { windup: row.windup, tail: row.tail, seat: 'free', touch(s, me) { s.boss.summon(me, 'rustle', row.numbers.summon); } } }
 *
 * bosses.<guardian> is taken by the framework. Additions go into mobs.<guardian>:
 *   spawn        own health (mind foeHealth), size, speed, me.data.turn: the framework won't overwrite them;
 *   start(s, me, again), resume(s, me)   place arena objects and reset them, once per fight, me is the main body;
 *   think        called every tick before the framework, during attacks too: check me.action and me.restUntil. Started an attack there,
 *                the framework stays silent. me.data.own = 1: the framework doesn't drive at all, think decides everything;
 *   together     attacks in which all bodies hit at once.
 *
 * Two bodies with shared health (numbers.bodies places them, the second's body is the main one's id). think is called for each,
 * they strike in turns, pincer together. The Twins: the one the hero looks at stands, the other walks:
 *
 *   mobs: { twins: {
 *     together: ['twins.pincer'],
 *     think(s, me) {
 *       const h = s.hero.actor(), off = (a: Actor) => Math.abs(turn(h.face, atan2(a.z - h.z, a.x - h.x)));
 *       const twin = s.w.actors.find((a) => a !== me && !a.dead && (a.body || a.id) === (me.body || me.id));
 *       me.data.own = off(me) < numbers.view / 2 && (!twin || off(me) < off(twin)) ? 1 : 0;
 *       if (me.data.own) me.move.mode = 'stay';
 *     },
 *   } },
 *   attacks: { 'twins.pincer': { windup: row.windup, tail: row.tail, seat: 'free', warn: row.warn!, atTarget: true, blow: hurt } }
 *
 * Own think: the Street Sweeper every 8 s walks to a lit lantern and puts it out, otherwise fights like everyone:
 *
 *   think(s, me) {
 *     const lamp = s.w.props.find((p) => p.def === 'lamp' && p.light > 0);
 *     me.data.own = lamp && (me.data.snuffAt ??= s.w.time + 8) <= s.w.time ? 1 : 0;
 *     if (!me.data.own || me.action || me.restUntil > s.w.time) return;
 *     if (hypot(lamp!.x - me.x, lamp!.z - me.z) > 2) Object.assign(me.move, { mode: 'to', x: lamp!.x, z: lamp!.z, stop: 1.5, speed: 1 });
 *     // Off screen a guardian can't start an attack: can't wait for refusal forever.
 *     else me.data.snuffAt = s.w.time + (s.ai.attack(me, 'lampthief.snuff', lamp!) ? 8 : 3);
 *   }
 *
 * A BOSS: bosses.<id> with phases, start, phase, resume and think. think is called when the boss can act, but also during
 * an attack and breather: check me.action and me.restUntil. Helpers are in core/arena.ts:
 *
 *   start(s, me) { ring(s, me, 'trunk', 4, 9, { solid: true, r: 1 }); },
 *   think(s, me, phase) {
 *     Object.assign(me.move, { mode: 'stay' });
 *     combo(s, me, phase === 0 ? ['stump.roots', 'stump.fist'] : ['stump.roll']);   // 1.5–2.5 s breather after a combo
 *   },
 *   // in the charge tailStep: hit a trunk, trunk gone, boss sits 4 s
 *   const trunk = crash(s, me, 'trunk', 4); if (trunk) trunk.dead = true;
 *
 * An attack's cancel is called when it's interrupted: stun, phase change, hero died or left the arena. There remove everything
 * start and windupStep set up: own zones, me.data flags, safeUntil, hidden, objects. cancel isn't called after touch: whatever
 * lives in the tail and beyond must end on its own (until). The framework removes the under and air layer, jump, combo and s.ai.repeat.
 * Hero returned: the fight continues after 1 s from the same phase, start, phase and resume aren't called, me.data as before.
 *
 * me.data belongs to the boss, except phase, link, acted, order, used, since, helpAt, called, comboAt, outAt and ai settings (turn, notice, near, far).
 * On resume it holds only those settings. me.data.peace = 1: the fight ended in peace,
 * elite traits stay silent.
 */
function summon(s: Sim, a: Actor, def: string, count: number): number {
  const master = a.body || a.id, room = FOES.summoned - s.w.actors.filter((o) => o.master === master && !o.dead).length;
  const n = Math.max(0, Math.min(count, room));
  for (let i = 0; i < n; i++) {
    const turn = (i / n) * TAU, at = s.nav.nearest(a.x + cos(turn) * (a.r + 2.5), a.z + sin(turn) * (a.r + 2.5), 0.6);
    s.ai.spawn(def, at.x, at.z, { master, power: a.power, face: turn, group: a.ai.group }).ai.state = 'chase';
  }
  return n;
}

/** Leaving and returning gains nothing: the guardian or boss fight restarts, and the hero is no richer than on entry. */
function resume(s: Sim): void {
  const loose = s.w.actors.filter(engaged);
  if (loose.length || s.w.mod.boss.id) repay(s);
  // A guardian placed without a fight: whole again and in place.
  for (const a of loose) {
    if (a.dead || a.ai.state === 'boss') continue;
    calm(s, a);
    a.data = settings(a);
    a.ai.state = 'idle';
  }
  restart(s);
  s.w.mod.boss.enter = heroNow(s);
}

export const boss: Module<'boss'> = {
  name: 'boss',
  api: (s) => ({
    start: (def, x, z) => start(s, def, x, z),
    phase: (a) => a.data.phase ?? 0,
    active: () => active(s),
    summon: (a, def, count) => summon(s, a, def, count),
  }),
  start(s) { s.w.mod.boss = blankFight(); },
  steps: { think: step },
  resume,
  on: {
    // A return is paid with an attempt: quitting can't take away full health. The guardian already got its due for it.
    revive(s) { Object.assign(s.w.mod.boss.enter, { hp: 1, shield: 0 }); },
    kill(s, e) {
      const f = s.w.mod.boss;
      if (e.target !== f.id) return;
      f.id = 0;
      delete f.props[e.def];
      for (const a of s.w.actors) if (a.master === e.target && !a.dead) s.combat.kill(a, 0, 'boss.end');
      peace(s);
      s.emit('bossEnd', { actor: e.target, def: e.def });
    },
  },
  content: guards,
};
