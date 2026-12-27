import { hypot } from '../../src/core/math.ts';
import type { Sim } from '../../src/core/api.ts';
import type { GameEvent } from '../../src/core/events.ts';
import { FOREVER } from '../../src/core/types.ts';
import type { Id } from '../../src/core/types.ts';
import { data } from '../../src/data/index.ts';
import { CHARGE, foeHealth } from '../../src/data/formulas.ts';
import { AMMO, COMBAT, FLASH, FOES, HERO } from '../../src/data/rules.ts';
import { makeBlows } from './blows.ts';
import { makeHeals } from './heals.ts';
import type { Fault } from './ledger.ts';
import { makeMotion } from './motion.ts';
import { BEAM } from '../../src/sim/worlds/pass/mirrors.ts';

/** Combat rules by data. All checked after each tick without touching the world. Here resources, durations and count of the living; hits, healing and movement nearby. */
const CAP = COMBAT.caps, ROLL = HERO.dodge, EPS = 1e-6, STEP = 1 / 60;
/** A fallen foe still counts toward its clouds and puddles this many seconds. */
const REMAINS = 10;
/** Zones, projectiles and timers per living body and on top: from clean run measurements with 2× margin. */
const CROWD = { each: 2, more: 16, /** Boss volley: a dozen Owl feathers, each also a ground trail. They die by themselves in a couple of seconds. */ boss: 14 };
/** Fire trail of one elite: fire lives 4 s, a bit over twenty pile up while running. The trail outlives its owner, so the shared limit is for two. */
const TRAIL = 50;
/** Only a zone placed on the map lasts longer than this many seconds. */
const LONG = 30;
/** Timed traits: how long they hold. */
const A = data.artifacts, BUFFS: Record<string, number> = {
  'artifact.owl-feather': A['owl-feather'].numbers.time, 'artifact.mirror': A.mirror.numbers.time, 'artifact.drum': A.drum.numbers.time,
  'potion.mint-ice': data.potions['mint-ice'].numbers.immune, 'potion.boiler': data.potions.boiler.numbers.speedTime,
};

export function makeRules() {
  const blows = makeBlows(), heals = makeHeals(), motion = makeMotion();
  let world: Sim | null = null, tries = 0, tick = 0, down = 0, flash = 0, sand = 0;
  let dodge = { charges: 0, refillAt: 0, wait: 0, dash: false }, ammo = { left: 0, max: 0, flying: 0, refillAt: 0, owed: 0, wait: 0 };
  /** Until when potion, flash and artifacts are busy. */
  const ready = new Map<string, number>();
  /** When recent foes died: their clouds and puddles still lie. */
  let fallen: number[] = [];

  /** Flying discs will return: they're stock too. */
  const flying = (s: Sim): number => s.w.shots.reduce((v, o) => v + (!o.dead && o.owner === s.w.hero.id && o.data.part ? o.data.part * s.w.hero.ammoMax : 0), 0);

  function enter(s: Sim, same = false): void {
    const h = s.w.hero;
    world = s; tries = s.w.run.tries; tick = s.w.tick; down = 0; flash = h.flash; sand = 0;
    if (!same) fallen = [];
    dodge = { charges: h.dodge.charges, refillAt: h.dodge.refillAt, wait: 0, dash: s.hero.actor().drive?.mode === 'dash' };
    ammo = { left: h.ammo, max: h.ammoMax, flying: flying(s), refillAt: h.ammoRefillAt, owed: 0, wait: 0 };
    ready.clear();
    for (const [key, c] of Object.entries(s.w.cooldowns)) ready.set(key, c.ready);
    blows.enter(s, same); heals.enter(s, same); motion.enter(s);
  }

  /** Command between ticks: items changed, but stock, charge and health share couldn't increase. */
  function command(s: Sim): Fault {
    if (s !== world) return null;
    const h = s.w.hero, was = ammo, more = h.ammo > was.left + EPS && was.max > 0 && h.ammo / Math.max(1, h.ammoMax) > was.left / was.max + EPS, what = heals.command(s);
    ammo = { ...was, left: h.ammo, max: h.ammoMax, flying: flying(s), refillAt: h.ammoRefillAt, owed: 0 };
    motion.command();
    if (more) return { kind: 'ammo', what: `the command added reserve: was ${was.left.toFixed(1)} of ${was.max}, became ${h.ammo.toFixed(1)} of ${h.ammoMax}` };
    if (h.flash > flash + EPS) return { kind: 'cooldown', what: `the command charged the flash: ${flash.toFixed(1)} and ${h.flash.toFixed(1)}` };
    flash = h.flash;
    for (const id of s.w.profile.artifactSlots) { const c = s.w.cooldowns[`artifact:${id}`]; if (c) ready.set(`artifact:${id}`, Math.max(c.ready, ready.get(`artifact:${id}`) ?? 0)); }
    return what ? { kind: 'heal', what } : null;
  }

  /** Cooldowns: exactly by data and bonuses, didn't fire early and didn't speed up by itself. */
  function cooldowns(s: Sim, events: readonly GameEvent[]): string {
    const { w } = s, now = w.time, m = s.hero.actor().mods, rest = events.some((e) => e.type === 'rest');
    const span = (key: string, base: number, used: boolean, hook: 'artifact' | 'potion' | null): string => {
      const c = w.cooldowns[key], prev = ready.get(key) ?? 0, len = c ? c.ready - c.from : 0;
      if (c) ready.set(key, c.ready);
      if (used && prev > now + EPS) return `${key} triggered ${(prev - now).toFixed(1)} s before ready`;
      // A trait may speed up more, but not past the shared cap.
      const bent = hook && s.hero.actor().perks.some((p) => s.reg.perks[p.id]?.[hook]), low = bent ? Math.min(base, (data.artifacts[key.slice(9)]?.cooldown ?? base) * (1 - CAP.cooldown)) : base;
      // "Hunger": no second potion till the campfire. "Fox Stars": the third artifact is ready at once.
      if (used && ((hook === 'potion' && w.run.conditions.includes('hunger') && c?.ready === FOREVER) || (hook === 'artifact' && len === 0 && events.some((e) => e.type === 'cue' && e.id === 'legend.fox-stars')))) return '';
      if (used && (len < low - 1e-4 || len > base + 1e-4)) return `${key} recharges ${len.toFixed(2)} s, by the data ${base.toFixed(2)}`;
      if (!used && c && prev > now + EPS && c.ready < prev - EPS) return `${key} sped up on its own by ${(prev - c.ready).toFixed(1)} s`;
      return '';
    };
    const drank = events.find((e) => e.type === 'potion'), lit = events.some((e) => e.type === 'flash');
    let bad = '';
    // Campfire returns the potion at once: a tick with drinking and rest together isn't judged.
    if (rest) ready.delete('potion'); else bad = span('potion', data.potions[drank?.type === 'potion' ? drank.id : w.profile.potion].numbers.cooldown - m.potionFlat, !!drank, 'potion');
    bad ||= span('flash', FLASH.every, lit, null);
    const used = new Set(events.flatMap((e) => (e.type === 'artifact' ? [e.id] : [])));
    for (const id of new Set([...used, ...w.profile.artifactSlots])) if (id) bad ||= span(`artifact:${id}`, data.artifacts[id].cooldown * Math.max(1 - CAP.cooldown, 1 - m.artifactRate), used.has(id), 'artifact');
    return bad || charge(s, events, lit);
  }

  /** Flash charge: for kills and for wounding guardians and bosses, a flash spends it. */
  function charge(s: Sim, events: readonly GameEvent[], lit: boolean): string {
    const h = s.w.hero, m = s.hero.actor().mods, top = FLASH.cost * (1 + m.flashFlat), was = flash;
    let gain = 0, big = false;
    for (const e of events) {
      if (e.type === 'kill' && (e.rank === 'plain' || e.rank === 'elite')) gain += (e.rank === 'elite' ? CHARGE.elite : CHARGE[e.weight]) * e.charge;
      // the 1-1 lesson gifts a full charge
      if (e.type === 'cue' && e.id === 'lesson.flash') gain += top;
      // A guardian downed in one hit is no longer in the world, and how much it gave can't be counted: only the scale cap holds from above.
      if (e.type === 'kill' && (e.rank === 'guard' || e.rank === 'boss')) { big = true; gain = Infinity; }
      if (e.type !== 'hit' || e.target === h.id) continue;
      const a = s.actor(e.target), body = (a?.body && s.actor(a.body)) || a;
      if (!body || body.rank === 'guard' || body.rank === 'boss') { big = true; gain += body ? (FLASH.bigCharge * (e.amount + e.absorbed)) / body.maxHp / FLASH.bigShare : top; }
    }
    gain *= 1 + m.flashGain;
    flash = h.flash;
    if (!(flash >= 0) || flash > top + EPS) return `flash charge ${flash}, limit ${top}`;
    if (lit && was < FLASH.cost - EPS) return `the flash fired with charge ${was.toFixed(1)}`;
    const want = Math.min(top, was + gain) - (lit ? FLASH.cost : 0);
    if (flash > Math.max(0, was - (lit ? FLASH.cost : 0)) + gain + 1e-4) return `flash charge ${flash.toFixed(1)}, but ${want.toFixed(1)} due`;
    // Leaving the arena takes what was gained in the boss fight.
    if (!big && !s.boss.active() && flash < want - 1e-4) return `flash charge ${flash.toFixed(1)}, but ${want.toFixed(1)} due`;
    return '';
  }

  /** Rolls: spent one at a time and return one at a time exactly on time. */
  function rolls(s: Sim, events: readonly GameEvent[]): string {
    const { charges, refillAt } = s.w.hero.dodge, me = s.hero.actor(), now = s.w.time, most = ROLL.charges + me.mods.dodgeFlat, was = dodge, time = ROLL.refill / (1 + me.mods.dodgeRate);
    const rolled = events.some((e) => e.type === 'dodge' && e.actor === me.id), back = was.refillAt > 0 && now >= was.refillAt - EPS ? 1 : 0, free = me.perks.some((p) => p.id === 'artifact.owl-feather') || events.some((e) => e.type === 'artifact' && e.id === 'owl-feather');
    // Hit a wall without moving, or water returned to start: the roll doesn't count. "Molehill" carries farther the same tick, and where it ended can't be seen.
    const d = me.drive, dash = d?.mode === 'dash', burrow = was.dash && events.some((e) => e.type === 'cue' && e.id === 'artifact.burrow.out'), missed = burrow || (dash && d.t >= d.time && hypot(me.x - d.x0, me.z - d.z0) < 0.3) ? 1 : 0;
    dodge = { charges, refillAt, wait: charges < most && !refillAt ? was.wait + 1 : 0, dash };
    if (charges < 0 || charges > most + EPS) return `rolls ${charges}, limit ${most}`;
    if (!free && charges > was.charges - (rolled ? 1 : 0) + back + missed) return `rolls were ${was.charges}, became ${charges}, returned ${back}, spent ${rolled ? 1 : 0}`;
    if (refillAt > 0 && refillAt < now - 0.05) return `the roll did not return on time: expected at ${refillAt.toFixed(1)}, now ${now.toFixed(1)}`;
    if (refillAt > 0 && refillAt !== was.refillAt && Math.abs(refillAt - now - time) > 1e-4) return `the roll returns in ${(refillAt - now).toFixed(2)} s, by the data ${time.toFixed(2)}`;
    if (dodge.wait > 3) return `rolls ${charges} of ${most}, but no return is running`;
    return '';
  }

  /** Stock: each shot spends it, melee hits, caught disc and time return exactly by table. */
  function supply(s: Sim, events: readonly GameEvent[]): string {
    const h = s.w.hero, me = s.hero.actor(), family = s.hero.weapon('ranged')?.family ?? '', now = s.w.time, gun = data.ranged[family], was = ammo, air = flying(s);
    ammo = { ...was, left: h.ammo, max: h.ammoMax, flying: air, refillAt: h.ammoRefillAt };
    if (!(h.ammo >= 0) || h.ammo > h.ammoMax + EPS) return `in reserve ${h.ammo} of ${h.ammoMax}`;
    if (!gun || events.some((e) => e.type === 'equipped') || me.perks.some((p) => s.reg.perks[p.id]?.ammoGain || s.reg.perks[p.id]?.ammoSpend)) { ammo.owed = 0; return ''; }
    const due = was.refillAt > 0 && now >= was.refillAt - 2 * EPS ? 1 : 0, swings = events.filter((e) => e.type === 'touch' && e.actor === h.id && e.targets > 0).length, back = Math.max(0, was.flying - air), hunt = events.filter((e) => e.type === 'cue' && e.id === 'legend.good-hunt').length * data.legends['good-hunt'].numbers.ammo, gain = due + hunt + swings * gun.ammoPerSwing + (gun.mode === 'disc' ? 0 : back);
    const tale = `reserve was ${was.left.toFixed(2)}, became ${h.ammo.toFixed(2)}, due for time and hits ${gain.toFixed(2)}`;
    // A disc isn't spent but flies off: stock with flying ones doesn't grow.
    if (h.ammo + (gun.mode === 'disc' ? air - was.flying : 0) > was.left + gain + 1e-4 && h.ammo > was.left + EPS) return tale;
    if (gun.mode === 'disc' && h.ammo + air > was.left + was.flying + gain + 1e-4) return `a disc flew for free: ${tale}`;
    if (gun.mode !== 'disc') {
      const shot = events.some((e) => { const o = e.type === 'shot' && e.owner === h.id && e.def === family ? s.w.shots.find((it) => it.id === e.shot) : null; return o === undefined || (!!o && !o.blow.secondary && !o.chain && o.data.second !== 1); });
      const cost = shot ? (gun.mode === 'beam' ? gun.time : 1 / gun.burst) : 0;
      // A burst pays all at once for the first bolt.
      // A return over full stock was lost or covered this same tick's shot: order unseen, so trust the price but no more than the excess.
      const least = Math.min(h.ammoMax, was.left + gain) - h.ammo, most = was.left + gain - h.ammo, owes = Math.max(-1, was.owed + cost - Math.max(least, Math.min(most, cost)));
      const free = owes > (gun.mode === 'beam' ? 3 * gun.time : 1.2);
      // Report one debt once.
      ammo.owed = free ? 0 : owes;
      if (free) return `shots for free: not paid ${owes.toFixed(1)}, ${tale}`;
      ammo.wait = h.ammo < h.ammoMax - EPS && !h.ammoRefillAt ? was.wait + 1 : 0;
    } else ammo.wait = 0;
    if (h.ammoRefillAt > 0 && h.ammoRefillAt < now - 0.05) return `the charge did not return on time: expected at ${h.ammoRefillAt.toFixed(1)}, now ${now.toFixed(1)}`;
    if (h.ammoRefillAt > 0 && h.ammoRefillAt !== was.refillAt && Math.abs(h.ammoRefillAt - now - AMMO.refill) > 2 * STEP) return `the charge returns in ${(h.ammoRefillAt - now).toFixed(1)} s, by the data ${AMMO.refill}`;
    if (ammo.wait > 3) return `in reserve ${h.ammo.toFixed(1)} of ${h.ammoMax}, but no return is running`;
    return '';
  }

  /** Foe health grows with Power exactly by formula. */
  function born(s: Sim, events: readonly GameEvent[]): string {
    for (const e of events) {
      const a = e.type === 'spawn' ? s.actor(e.actor) : null, row = a && data.foes[a.def];
      if (!a || !row || a.master || a.team !== 'foe' || (a.rank !== 'plain' && a.rank !== 'elite')) continue;
      const want = (a.rank === 'plain' ? row.hp : FOES.elite.health[a.weight]) * foeHealth(a.power);
      // A twin is born with a share of health, Abyss conditions make small ones weaker.
      if (a.maxHp > want * (1 + EPS) || (a.maxHp < want * 0.99 && a.rank === 'plain' && !s.w.run.conditions.length)) return `${a.def} with power ${a.power} has health ${a.maxHp.toFixed(1)}, by the formula ${want.toFixed(1)}`;
    }
    return '';
  }

  /** Attempts are spent one at a time, and the hero returns. */
  function lives(s: Sim, events: readonly GameEvent[]): string {
    const { run } = s.w, was = tries, fell = events.find((e) => e.type === 'heroDown');
    tries = run.tries;
    if (fell?.type === 'heroDown' && (fell.triesLeft !== was - 1 || run.tries !== was - 1)) return `attempts were ${was}, after death ${run.tries}`;
    if (!fell && run.tries > was) return `attempts increased: ${was} and ${run.tries}`;
    down = s.hero.actor().hp > 0 || run.over ? 0 : down + 1;
    return down > (HERO.reviveDelay + 1) * 60 ? `the hero lies ${HERO.reviveDelay + 1} s and doesn't get up` : '';
  }

  /** The extinguished leaves at tick end, the expired doesn't remain, and no more than usual in total. */
  function leaks(s: Sim, events: readonly GameEvent[]): string {
    const { w } = s, now = w.time;
    for (const [name, list] of [['enemies', w.actors], ['projectiles', w.shots], ['zones', w.zones], ['objects', w.props], ['wallCount', w.walls], ['finds', w.drops], ['timers', w.timers]] as const) {
      const dead = (list as readonly { dead: boolean }[]).filter((o) => o.dead).length;
      if (dead) return `dead lamps ${name} left ${dead}`;
    }
    const old = w.timers.find((t) => t.at < now - 1) ?? w.zones.find((z) => z.until < now - 1);
    if (old) return `${old.def} expired and not removed`;
    // A field following a foe (Blizzard, Lampthief) dies with it, from a hit this tick one tick later: not a leak.
    const held = (id: Id): boolean => id !== w.hero.id && (s.actor(id)?.dead === false || events.some((e) => e.type === 'kill' && e.target === id));
    // "Word of Stone" holds till the first step, "Wolf Shadow" till a shot: by rule they have no duration.
    const long = w.zones.filter((z) => z.until > now + LONG && !held(z.follow) && !['legend.stone-word', 'legend.wolf-shadow'].includes(z.def)), own = s.map.spots.filter((p) => p.kind === 'zone').length;
    // The 4-3 beam lies while the chunk door stands: a segment from the telescope and each mirror. An extra segment is a leak.
    const beams = w.zones.filter((z) => z.def === BEAM).length, optics = w.props.filter((p) => !p.dead && (p.def === 'pass.mirror' || p.def === 'pass.telescope')).length;
    if (beams > optics) return `beams ${beams}, but mirrors and telescopes ${optics}`;
    if (long.length > own) return `zones without a duration ${long.length}, on the map ${own}: ${long.at(-1)!.def}`;
    fallen = [...fallen.filter((at) => at > now - REMAINS), ...events.filter((e) => e.type === 'kill').map(() => now)];
    const fire = w.zones.filter((z) => z.def === 'elite.fire').length, n = w.zones.length - long.length - fire - beams + w.shots.length + w.timers.length, most = CROWD.more + CROWD.each * (w.actors.length + fallen.length) + (w.actors.some((a) => a.rank === 'boss') ? CROWD.boss : 0);
    if (fire > TRAIL) return `fire trail of ${fire} flames: usually no more than ${TRAIL}`;
    if (n > most) return `zones ${w.zones.length}, projectiles ${w.shots.length}, timers ${w.timers.length} for ${w.actors.length} alive and ${fallen.length} fallen: usually no more than ${most}`;
    for (const p of s.hero.actor().perks) if (BUFFS[p.id] && p.data.until > now + BUFFS[p.id] + STEP) return `${p.id} for another ${(p.data.until - now).toFixed(1)} s, by the data ${BUFFS[p.id]}`;
    // Flipped again while running ("Fox Stars"): duration from start.
    sand = w.env.foeTempo < 1 ? (events.some((e) => e.type === 'artifact' && e.id === 'hourglass') ? 1 : sand + 1) : 0;
    return sand > (A.hourglass.numbers.time + 0.1) * 60 ? `the hourglass runs ${(sand / 60).toFixed(1)} s, by the data ${A.hourglass.numbers.time}` : '';
  }

  return {
    /** World changed or returned from file: old numbers don't count. */
    enter,
    command,
    after(s: Sim, events: readonly GameEvent[]): Fault {
      if (s !== world || s.w.tick !== tick + 1) { enter(s); return null; }
      tick = s.w.tick;
      const checks: [NonNullable<Fault>['kind'], string][] = [
        ['cooldown', cooldowns(s, events) || rolls(s, events)], ['ammo', supply(s, events)], ['heal', heals.check(s, events)], ['damage', blows.check(s, events) || born(s, events)],
        ['outside', motion.walls(s, events)], ['speed', motion.speed(s, events) || motion.beats(s, events)], ['tries', lives(s, events)], ['leak', leaks(s, events)], ['idle', motion.frozen(s)],
      ];
      const bad = checks.find(([, what]) => what);
      return bad ? { kind: bad[0], what: bad[1] } : null;
    },
  };
}
