import type { Content } from '../../../core/api.ts';
import type { PerkBehaviour } from '../../../core/hooks.ts';
import { status } from '../../../core/make.ts';
import { hypot, lerp } from '../../../core/math.ts';
import { DT } from '../../../core/types.ts';
import type { Actor } from '../../../core/types.ts';
import { data } from '../../../data/index.ts';
import { aura, beat, burst, cue, end, fades, first, foes, last, mine, name, numbers, on, puddle, second, spend, strength, zone } from './kit.ts';

const forge = numbers('forge'), breath = numbers('deep-breath'), dawn = numbers('dawn'), debt = numbers('debt'), whisper = numbers('whisper'), wasp = numbers('wasp');
const needle = numbers('needle'), hitch = numbers('hitch'), harvest = numbers('harvest'), moon = numbers('moon-sickle'), wood = numbers('woodcutter'), smokes = numbers('two-smokes');
const easter = numbers('easter-smoke'), stars = numbers('constellation'), fists = numbers('ember-fists'), clap = numbers('thunderclap');

const EVERY = 0.5;
// An orbiting censer burns like a zone: a direct hit twice a second would break every windup of small foes.
const ground = second('forge', { kind: 'zone', element: 'fire', base: forge.damage * EVERY });
const wave = second('dawn', { element: 'light' }), voices = second('whisper'), spear = second('needle', { area: false });
const share = second('hitch', { scale: 'raw' }), echo = second('two-smokes'), orbit = second('constellation', { kind: 'zone' });
const venom = second('wasp', { base: wasp.damage }), clapping = second('thunderclap');
const sting = status({ id: 'poison', stacks: wasp.stacks }), pinned = status({ id: 'stun', time: hitch.pin }), stunned = status({ id: 'stun', time: clap.stun }), fire = status({ id: 'fire' });
const third = data.melee.hammer.hits[2].reach, chop = data.melee.axe.hits[2].arc, ring = data.melee.censer.hits;
const middle = ring.reduce((sum, h) => sum + h.damage, 0) / ring.length;

const big = (a: Actor): boolean => a.rank === 'guard' || a.rank === 'boss';

const perks: Record<string, PerkBehaviour> = {
  // ───────────── Hammers
  forge: {
    swingDone(s, me, _perk, act) {
      if (last(act)) puddle(s, me, 'forge', forge.time, forge.radius, { blow: ground, hitAt: s.w.time + EVERY, data: { every: EVERY } });
    },
  },
  // While the button is held, the third hit's windup lasts and circle and damage grow. The zone shows how far it reaches.
  'deep-breath': {
    ...fades('deep-breath'),
    swingHold(s, me, perk, act) {
      const d = act.data;
      if (!last(act) || act.held > breath.hold + DT / 2) return;
      if (!d.breath) { d.breath = perk.data.zone = aura(s, me, 'deep-breath', breath.hold + 1, third).id; d.area = act.area; d.power = act.power; }
      const more = Math.max(0, act.t + DT * act.speed - act.windup), k = Math.min(1, act.held / breath.hold);
      act.windup += more;
      act.total += more;
      act.power = d.power * (1 + breath.damage * k);
      const wide = lerp(1, breath.radius / third, k);
      act.area = d.area * wide * wide;
      const z = s.zone(d.breath);
      if (z) { z.shape.r = third * Math.sqrt(act.area * (1 + me.mods.area)) * (1 + me.mods.reach); z.data.full = k; }
      if (k > 1 - DT && !d.full) { d.full = 1; cue(s, 'deep-breath.full', me); }
    },
    swingDone(s, me, perk, act) {
      if (!act.data.breath) return;
      perk.data.zone = 0;
      end(s, me, 'deep-breath');
      cue(s, 'deep-breath', me, act.data.reach);
    },
    // Windup broken by a roll: the circle goes with it.
    step(s, me, perk) {
      if (!perk.data.zone || me.action?.data.breath === perk.data.zone) return;
      perk.data.zone = 0;
      end(s, me, 'deep-breath');
    },
  },

  // ───────────── Swords
  dawn: {
    swingDone(s, me, _perk, act) {
      if (!last(act)) return;
      const shot = s.ranged.fire({
        def: name('dawn'), owner: me.id, team: me.team, x: me.x, z: me.z, face: act.face, speed: dawn.speed, maxDist: dawn.reach, r: dawn.width / 2, pierce: 99,
        blow: wave, mul: strength(act) * dawn.share,
      });
      // The wave skips whoever the hit itself already wounded.
      for (const e of s.events) if (e.type === 'hit' && e.tag === act.id && e.source === me.id && !e.secondary) shot.hits.push(e.target);
    },
  },
  debt: {
    ...fades('debt'),
    dodgeThrough(s, me) { aura(s, me, 'debt', debt.window, me.r); cue(s, 'debt', me); },
    swingTouch(s, me, _perk, act) { if (on(s, me, 'debt')) { act.power *= debt.mul; act.data.debt = 1; } },
    // A miss doesn't clear the debt.
    swingDone(s, me, _perk, act) {
      if (!act.data.debt || !act.data.targets) return;
      end(s, me, 'debt');
      cue(s, 'debt.paid', me, act.face);
    },
  },

  // ───────────── Daggers. perk.data holds the time of the last wound per target key.
  whisper: {
    dealt(s, _me, perk, hit, target) { if (first('whisper', hit)) perk.data[`t${target.id}`] = s.w.time; },
    swingDone(s, me, perk, act) {
      const d = perk.data, now = s.w.time;
      if (!act.data.targets) return;
      d.count = (d.count ?? 0) + 1;
      if (d.count < whisper.every) return;
      d.count = 0;
      for (const key of Object.keys(d)) if (key !== 'count' && now - d[key] > whisper.window) delete d[key];
      const all = foes(s, me, me.x, me.z, whisper.radius, voices).filter((a) => d[`t${a.id}`] !== undefined);
      if (all.length) cue(s, 'whisper', me, all.length);
      all.forEach((a, index) => s.combat.hit(a, voices, { source: me.id, team: me.team, x: me.x, z: me.z, swing: act.swing, index, mul: strength(act) * whisper.share }));
    },
  },
  wasp: {
    dodgePass(s, me, _perk, other) {
      if (!s.combat.canHit(me.team, other, venom)) return;
      const { grown, add } = s.combat.bake!(venom, me);
      s.combat.status(other, sting, me.id, wasp.damage * grown * (1 + add));
      cue(s, 'wasp', other);
    },
  },

  // ───────────── Spears
  needle: {
    swingDone(s, me, _perk, act) {
      if (!last(act)) return;
      const shot = s.ranged.fire({
        def: name('needle'), owner: me.id, team: me.team, x: me.x, z: me.z, face: act.face, speed: needle.speed, maxDist: needle.reach, r: 0.25, pierce: 99,
        blow: spear, mul: strength(act), data: { speed: needle.speed * 2 },
      });
      for (const e of s.events) if (e.type === 'hit' && e.tag === act.id && e.source === me.id && !e.secondary) shot.hits.push(e.target);
    },
  },
  hitch: {
    dealt(s, me, _perk, hit, target) {
      if (!first('hitch', hit) || !hit.blow.last || hit.index) return;
      const mul = (hit.amount + hit.absorbed) * hitch.share, { swing } = hit, { x, z } = target;
      if (target.hp > 0) {
        s.combat.status(target, pinned, me.id, 0);
        zone(s, me, 'hitch', hitch.pin, { x, z, follow: target.id, shape: { r: target.r } });
      }
      cue(s, 'hitch', target);
      for (const a of foes(s, me, x, z, hitch.radius, share)) if (a.id !== target.id) s.combat.hit(a, share, { source: me.id, team: me.team, x, z, swing, mul });
    },
  },

  // ───────────── Scythes
  harvest: {
    swingDone(s, me, _perk, act) {
      if (!last(act)) return;
      cue(s, 'harvest', me);
      for (const a of foes(s, me, me.x, me.z, harvest.radius, share)) {
        const dx = a.x - me.x, dz = a.z - me.z, d = hypot(dx, dz), stop = harvest.stop + a.r;
        if (big(a) || a.layer !== 'ground' || a.drive || d <= stop) continue;
        s.nav.pull(a, me.x + (dx / d) * stop, me.z + (dz / d) * stop, harvest.time);
      }
    },
  },
  'moon-sickle': {
    kill(_s, _me, perk, hit) { if (first('moon-sickle', hit)) perk.data.count = (perk.data.count ?? 0) + 1; },
    swingStart(s, me, perk, act) {
      const n = perk.data.count ?? 0;
      if (!n) return;
      perk.data.count = 0;
      const more = Math.min(moon.max, n * moon.speed);
      act.speed += more;
      cue(s, 'moon-sickle', me, more / moon.max);
    },
  },

  // ───────────── Axes
  // target: whose notch we track, count: how many hits in a row it got. While it keeps being hit, neighbors don't break the count.
  woodcutter: {
    dealing(_s, _me, perk, hit, target) {
      if (first('woodcutter', hit) && perk.data.target === target.id) hit.cond += Math.min(wood.max, perk.data.count * wood.damage);
    },
    dealt(_s, _me, perk, hit, target) {
      const d = perk.data;
      if (!first('woodcutter', hit)) return;
      if (target.id === d.target) d.again = 1;
      if (!hit.index) d.next = target.id;
    },
    swingDone(s, _me, perk, act) {
      const d = perk.data;
      if (!act.data.targets || !d.next) return;
      if (!d.again) { d.target = d.next; d.count = 0; }
      d.count = Math.min(wood.max / wood.damage, d.count + 1);
      const a = s.actor(d.target);
      if (a) cue(s, `woodcutter.${d.count}`, a, d.count);
      d.again = d.next = 0;
    },
  },
  'two-smokes': {
    swingDone(s, me, _perk, act) {
      if (last(act)) zone(s, me, 'two-smokes', smokes.delay + 0.1, {
        face: act.face, shape: { kind: 'sector', r: act.data.reach, arc: chop }, blow: echo, mul: strength(act) * smokes.share, hitAt: s.w.time + smokes.delay,
      });
    },
  },

  // ───────────── Censers
  'easter-smoke': {
    swingDone(s, me) { puddle(s, me, 'easter-smoke', easter.time, easter.radius); },
    taking(s, me, _perk, hit, source) {
      if (!source || source === me || hit.blow.kind === 'status' || hit.blow.kind === 'zone') return;
      if (mine(s, me, 'easter-smoke').some((z) => hypot(source.x - z.x, source.z - z.z) < z.shape.r + source.r)) hit.mul *= 1 - easter.weaken;
    },
  },
  constellation: {
    ...fades('constellation'),
    // A zone, but the censer's: melee damage charms apply to it too.
    dealing(_s, me, _perk, hit) { if (hit.blow.tag === orbit.tag) hit.add += me.mods.meleeDamage; },
    comboEnd(s, me) {
      cue(s, 'constellation', me);
      aura(s, me, 'constellation', stars.time + EVERY / 2, stars.radius, { blow: orbit, mul: middle * stars.share, hitAt: s.w.time + stars.every, data: { every: stars.every } });
    },
  },

  // ───────────── Gloves
  'ember-fists': {
    ...fades('ember-fists'),
    comboEnd(s, me) { aura(s, me, 'ember-fists', fists.time, me.r); cue(s, 'ember-fists', me); },
    dealt(s, me, _perk, hit, target) {
      if (first('ember-fists', hit) && on(s, me, 'ember-fists')) s.combat.status(target, fire, me.id, hit.amount + hit.absorbed);
    },
  },
  thunderclap: {
    swingDone(s, me, perk, act) {
      if (!last(act)) return;
      const all = foes(s, me, me.x, me.z, clap.radius, clapping);
      if (!all.length || !spend(s, perk, 'clap', clap.cooldown)) return;
      cue(s, 'thunderclap', me, clap.radius);
      for (const a of all) s.combat.status(a, stunned, me.id, 0);
    },
  },
};

export const content: Content = {
  perks: Object.fromEntries(Object.entries(perks).map(([id, b]) => [name(id), b])),
  shots: {
    [name('dawn')]: {},
    // Those hit on the way there aren't hit again. A spear reflected by a mirror is someone else's and doesn't return.
    [name('needle')]: { end(_s, shot, why) { if (why !== 'caught' && shot.team === 'hero') shot.returning = shot.ghost = true; } },
  },
  zones: {
    [name('forge')]: { hit: beat }, [name('constellation')]: { hit: beat }, [name('two-smokes')]: { hit(s, z) { burst(s, z); cue(s, 'two-smokes', { id: z.owner, x: z.x, z: z.z }); } },
    [name('deep-breath')]: {}, [name('debt')]: {}, [name('hitch')]: {}, [name('easter-smoke')]: {}, [name('ember-fists')]: {},
  },
};
