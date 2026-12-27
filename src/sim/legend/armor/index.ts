import type { Content, Sim } from '../../../core/api.ts';
import type { PerkBehaviour } from '../../../core/hooks.ts';
import { status } from '../../../core/make.ts';
import { hypot } from '../../../core/math.ts';
import type { Actor, Hit } from '../../../core/types.ts';
import { FLASH } from '../../../data/rules.ts';
import { data } from '../../../data/index.ts';
import { aura, cue, end, fades, foes, mine, name, numbers, on, second, spend } from '../melee/kit.ts';

const fire = numbers('first-fire'), ignat = numbers('ignat-cloak'), draft = numbers('draft'), letter = numbers('blank-letter'), word = numbers('stone-word'), door = numbers('beacon-door');
const bell = numbers('evening-bell'), third = numbers('third-blow'), wolf = numbers('wolf-shadow'), hunt = numbers('good-hunt'), mint = numbers('mint-wind'), tea = numbers('tea-for-two');
const lamp = numbers('last-lamp'), rock = numbers('bedrock'), circuit = numbers('short-circuit'), fox = numbers('fox-stars'), chain = data.armor.chain.numbers;

const lit = status({ id: 'light' }), hum = status({ id: 'slow', time: bell.time, power: bell.slow }), cool = status({ id: 'slow', time: mint.time, power: mint.slow });
const back = second('third-blow', { kind: 'echo', scale: 'raw', area: false, hitsAir: true });
const spark = second('short-circuit', { kind: 'echo', scale: 'hero', element: 'shock', base: circuit.damage, area: false, hitsAir: true });

const hurt = (hit: Hit): boolean => hit.amount + hit.absorbed > 0;
/** A hero weapon hit, not fire, puddle or echo. */
const own = (hit: Hit): boolean => !hit.secondary && (hit.blow.kind === 'melee' || hit.blow.kind === 'ranged');
/** Moved: walking, rolling or pushed. A raft underfoot doesn't count. */
const moves = (a: Actor): boolean => hypot(a.vx, a.vz) > 0.1 || hypot(a.kx, a.kz) > 0.5 || (a.drive !== null && a.drive.t < a.drive.time);
/** For a zone on the hero its height is enough: needed so the property is visible. */
const BODY = 0.7;

/** Holds while the condition is true: a short duration pushed back every tick, so no forgotten zone remains. */
const HELD = 1;
const keep = (s: Sim, me: Actor, id: string): void => { for (const z of mine(s, me, id)) z.until = s.w.time + HELD; };

const perks: Record<string, PerkBehaviour> = {
  // ───────────── Cloaks
  'first-fire': {
    ...fades('first-fire'),
    flash(s, me) { aura(s, me, 'first-fire', fire.time, BODY, { light: true }); cue(s, 'first-fire', me); },
    // Heals once per swing: otherwise a wide hit on a crowd would restore from one health.
    dealt(s, me, perk, hit, target) {
      if (!own(hit) || !on(s, me, 'first-fire')) return;
      s.combat.status(target, lit, me.id, 0);
      if (perk.data.swing === hit.swing) return;
      perk.data.swing = hit.swing;
      s.combat.heal(me, me.maxHp * fire.heal, 'hit');
    },
  },
  // While the second charge is in reserve, the cloak glows.
  'ignat-cloak': {
    ...fades('ignat-cloak'),
    mods(_s, _me, _perk, m) { m.flashFlat += ignat.charges; },
    step(s, me) {
      keep(s, me, 'ignat-cloak');
      const full = s.w.hero.flash >= FLASH.cost * 2, was = on(s, me, 'ignat-cloak');
      if (full && !was) { aura(s, me, 'ignat-cloak', HELD, BODY); cue(s, 'ignat-cloak', me); }
      if (!full && was) end(s, me, 'ignat-cloak');
    },
  },

  // ───────────── Jackets
  draft: {
    dodgeStart(s, me) {
      const def = name('draft');
      for (const a of s.w.actors) if (a.def === def && a.master === me.id) a.dead = true;
      const it = s.ai.spawn(def, me.x, me.z, { team: me.team, master: me.id, face: me.face });
      it.r = me.r;
      it.charge = 0;
      it.wardUntil = s.w.time + draft.time;
      s.ai.lure(it, draft.radius, draft.time);
      s.after(draft.time, def, { owner: it.id });
      cue(s, 'draft', it);
    },
  },
  'blank-letter': {
    ...fades('blank-letter'),
    equip(s, _me, perk) { perk.data.at = s.w.time; },
    mods(s, me, _perk, m) { if (on(s, me, 'blank-letter')) { m.move += letter.move; m.damage += letter.damage; } },
    step(s, me, perk) {
      keep(s, me, 'blank-letter');
      if (s.w.time - perk.data.at < letter.wait || on(s, me, 'blank-letter')) return;
      aura(s, me, 'blank-letter', HELD, BODY);
      cue(s, 'blank-letter', me);
    },
    taken(s, me, perk, hit) {
      if (!hurt(hit)) return;
      perk.data.at = s.w.time;
      if (on(s, me, 'blank-letter')) cue(s, 'blank-letter.lost', me);
      end(s, me, 'blank-letter');
    },
  },

  // ───────────── Shells
  'stone-word': {
    ...fades('stone-word'),
    equip(s, _me, perk) { perk.data.at = s.w.time; },
    mods(s, me, _perk, m) { if (on(s, me, 'stone-word')) m.taken += word.taken; },
    step(s, me, perk) {
      keep(s, me, 'stone-word');
      if (moves(me)) { perk.data.at = s.w.time; end(s, me, 'stone-word'); } else if (s.w.time - perk.data.at >= word.wait && !on(s, me, 'stone-word')) {
        aura(s, me, 'stone-word', HELD, BODY);
        cue(s, 'stone-word', me);
      }
    },
  },
  'beacon-door': {
    ...fades('beacon-door'),
    lethal(s, me, perk) {
      if (!spend(s, perk, 'door', door.cooldown)) return;
      me.hp = 1;
      me.wardUntil = s.w.time + door.safe;
      aura(s, me, 'beacon-door', door.safe, BODY, { light: true });
      cue(s, 'beacon-door', me);
    },
  },

  // ───────────── Mails
  // The set itself knocks back, the item teaches it to ring more often and stickier.
  'evening-bell': {
    dealt(s, me, _perk, hit, target) { if (hit.blow.tag === 'kit.chain') s.combat.status(target, hum, me.id, 0); },
    // The set trait fired earlier: its cooldown just started.
    taken(s, me, perk) {
      const key = `${perk.from}:ring`, left = (s.w.cooldowns[key]?.ready ?? 0) - s.w.time;
      if (left <= bell.cooldown) return;
      s.cooldown(key, bell.cooldown);
      cue(s, 'evening-bell', me, chain.radius);
    },
  },
  // After the second hit the mail hums: the next comes back.
  'third-blow': {
    ...fades('third-blow'),
    taken(s, me, perk, hit, source) {
      const { kind } = hit.blow, d = perk.data;
      if (!hurt(hit) || kind === 'status' || kind === 'zone' || kind === 'hazard') return;
      d.count = Math.min(third.every, (d.count ?? 0) + 1);
      if (d.count === third.every - 1) { aura(s, me, 'third-blow', HELD, BODY); cue(s, 'third-blow.ready', me); }
      // Nobody to hit (shooter already dead): the count waits for a living one.
      if (d.count < third.every || !source || source.team === me.team || !s.combat.canHit(me.team, source, back)) return;
      d.count = 0;
      end(s, me, 'third-blow');
      cue(s, 'third-blow', me, source.id);
      s.combat.hit(source, back, { source: me.id, team: me.team, x: me.x, z: me.z, mul: (hit.amount + hit.absorbed) * third.share });
    },
  },

  // ───────────── Hunter's coats
  'wolf-shadow': {
    ...fades('wolf-shadow'),
    step(s, me) { keep(s, me, 'wolf-shadow'); },
    dodgeStart(s, me) { aura(s, me, 'wolf-shadow', HELD, BODY); },
    // A shot is everything flying from one press: fan arrows and burst bolts. Shards come later and already carry their bonus.
    shotFire(s, me, perk, shot) {
      if (shot.blow.kind !== 'ranged' || shot.blow.secondary || shot.data.second === 1) return;
      const d = perk.data, now = s.w.time, left = s.w.mod.ranged.burst;
      const ready = on(s, me, 'wolf-shadow'), same = d.swing === shot.swing && d.at === now, next = left === d.left - 1;
      if (!ready && !same && !next) return;
      shot.add = (shot.add ?? 0) + wolf.damage;
      d.swing = shot.swing;
      d.at = now;
      d.left = left;
      if (!ready) return;
      end(s, me, 'wolf-shadow');
      cue(s, 'wolf-shadow', me);
    },
  },
  'good-hunt': {
    kill(s, me, _perk, hit, victim) {
      if (hit.blow.kind !== 'ranged') return;
      s.ranged.addAmmo(hunt.ammo);
      cue(s, 'good-hunt', victim, me.id);
    },
  },

  // ───────────── Herbalist's robes
  'mint-wind': {
    potion(s, me) {
      s.combat.cleanse(me);
      for (const a of foes(s, me, me.x, me.z, mint.radius, spark)) s.combat.status(a, cool, me.id, 0);
      cue(s, 'mint-wind', me, mint.radius);
    },
  },
  'tea-for-two': {
    ...fades('tea-for-two'),
    mods(_s, _me, _perk, m) { m.potionFull += 1; },
    potion(s, me) {
      if (me.hp < me.maxHp) return;
      s.combat.shield(me, me.maxHp * tea.shield, tea.time);
      aura(s, me, 'tea-for-two', tea.time, BODY);
      cue(s, 'tea-for-two', me);
    },
    step(s, me) { if (me.shield <= 0) end(s, me, 'tea-for-two'); },
  },

  // ───────────── Miner's jackets
  'last-lamp': {
    ...fades('last-lamp'),
    step(s, me) {
      keep(s, me, 'last-lamp');
      const low = me.hp > 0 && me.hp < me.maxHp * lamp.below, was = on(s, me, 'last-lamp');
      if (low && !was) { aura(s, me, 'last-lamp', HELD, lamp.radius, { light: true }); cue(s, 'last-lamp', me); }
      if (!low && was) end(s, me, 'last-lamp');
    },
    taking(s, me, _perk, hit, source) {
      if (source && source.team !== me.team && hypot(source.x - me.x, source.z - me.z) <= lamp.radius + source.r && on(s, me, 'last-lamp')) hit.mul *= 1 - lamp.weaken;
    },
  },
  bedrock: {
    mods(_s, _me, perk, m) { m.health += Math.min(rock.max, rock.health * (perk.data.count ?? 0)); },
    // Summons give no reward: can't farm on them.
    kill(s, me, perk, _hit, victim) {
      const count = perk.data.count ?? 0;
      if (victim.rank !== 'elite' || victim.reward <= 0 || count * rock.health >= rock.max) return;
      perk.data.count = count + 1;
      cue(s, 'bedrock', me, count + 1);
    },
  },

  // ───────────── Mantles
  'short-circuit': {
    artifact(s, me) {
      const near = foes(s, me, me.x, me.z, circuit.radius, spark), far = (a: Actor): number => hypot(a.x - me.x, a.z - me.z);
      near.sort((a, b) => far(a) - far(b) || a.id - b.id);
      for (const a of near.slice(0, circuit.targets)) {
        cue(s, 'short-circuit', me, a.id);
        s.combat.hit(a, spark, { source: me.id, team: me.team, x: me.x, z: me.z });
      }
    },
  },
  // Remembers the times of the last two uses.
  'fox-stars': {
    artifact(s, me, perk, ctx) {
      const d = perk.data, now = s.w.time, never = -fox.window - 1, before = d.before ?? never, last = d.last ?? never;
      d.before = last;
      d.last = now;
      if (now - before > fox.window || !spend(s, perk, 'fox', fox.cooldown)) {
        if (s.ready(`${perk.from}:fox`)) cue(s, `fox-stars.${now - last > fox.window ? 1 : 2}`, me);
        return;
      }
      s.cooldown(`artifact:${ctx.id}`, 0);
      d.before = d.last = never;
      cue(s, 'fox-stars', me);
    },
  },
};

export const content: Content = {
  perks: Object.fromEntries(Object.entries(perks).map(([id, perk]) => [name(id), perk])),
  timers: {
    // Not a death: the double dispersed.
    [name('draft')](s, t) { const a = s.actor(t.owner); if (a && !a.dead) { a.dead = true; cue(s, 'draft.end', a); } },
  },
};
