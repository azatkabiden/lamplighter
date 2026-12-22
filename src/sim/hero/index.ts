import type { HeroApi, Module, Sim } from '../../core/api.ts';
import type { Input } from '../../core/commands.ts';
import { atan2, hypot, turn } from '../../core/math.ts';
import { takePress } from '../../core/make.ts';
import { BUTTONS } from '../../core/types.ts';
import type { Actor } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { growth, RARITY } from '../../data/formulas.ts';

const RUN = 5.2, REFILL = 2.5;

function dodge(s: Sim, me: Actor, input: Input): void {
  const h = s.w.hero;
  const max = 2 + me.mods.dodgeFlat;
  if (h.dodge.charges < max && h.dodge.refillAt <= s.w.time) { h.dodge.charges++; h.dodge.refillAt = s.w.time + REFILL / (1 + me.mods.dodgeRate); }
  if ((me.drive && me.drive.mode !== 'pull') || h.dodge.charges < 1 || !takePress(h, 'dodge', s.w.time)) return;
  let dx = input.moveX, dz = input.moveZ, len = hypot(dx, dz);
  if (len < 0.1) { dx = h.aimX - me.x; dz = h.aimZ - me.z; len = hypot(dx, dz) || 1; }
  if (h.dodge.charges >= max) h.dodge.refillAt = s.w.time + REFILL / (1 + me.mods.dodgeRate);
  h.dodge.charges--;
  s.melee.cancel('dodge');
  s.ranged.cancel();
  s.nav.dash(me, me.x + (dx / len) * 4, me.z + (dz / len) * 4, 0.38, true);
  me.safeUntil = Math.max(me.safeUntil, s.w.time + 0.25);
  s.emit('dodge', { actor: me.id, dirX: dx / len, dirZ: dz / len });
  s.fire(me, 'dodgeStart');
}

/** Кого задел перекат и когда кончился. */
function rolled(s: Sim): void {
  const me = s.hero.actor(), d = me.drive;
  if (!d?.ghost || d.mode !== 'dash') return;
  for (const a of [...s.near(me.x, me.z, me.r)]) {
    if (a.team !== 'foe' || a.layer !== 'ground' || d.passed.includes(a.id)) continue;
    d.passed.push(a.id);
    s.fire(me, 'dodgePass', a);
  }
  if (d.t >= d.time) s.fire(me, 'dodgeEnd');
}

function use(s: Sim, me: Actor, dt: number): void {
  const h = s.w.hero;
  let best = 0, dist = 1.2;
  for (const p of s.w.props) {
    const b = s.reg.props[p.def];
    if (!b?.use || p.dead || (b.usable && !b.usable(s, p))) continue;
    const d = hypot(p.x - me.x, p.z - me.z) - p.r - me.r;
    if (d < dist) { dist = d; best = p.id; }
  }
  const p = s.prop(best);
  const hold = p ? (s.reg.props[p.def].hold ?? 0) : 0;
  if (best !== h.useProp || !p) { h.useProp = best; h.useLeft = h.useTime = hold; }
  if (!p) return;
  if (hold) {
    h.useLeft = h.held.use ? h.useLeft - dt : hold;
    if (h.useLeft > 0) return;
    h.useLeft = hold;
  } else if (!takePress(h, 'use', s.w.time)) return;
  s.reg.props[p.def].use!(s, p, me);
}

/** Здоровье по броне. Доля сохраняется при любой смене. */
function health(s: Sim, me: Actor): void {
  const item = s.hero.weapon('armor');
  const max = 100 * (item ? data.armor[item.family].health * growth(item.power) * RARITY[item.rarity] : 1) * (1 + me.mods.health);
  if (max !== me.maxHp) { me.hp = (me.hp / me.maxHp) * max; me.maxHp = max; }
}

function input(s: Sim, dt: number, i: Input): void {
  const h = s.w.hero, me = s.hero.actor(), now = s.w.time;
  h.aimX = i.aimX;
  h.aimZ = i.aimZ;
  for (const b of BUTTONS) h.held[b] = i.held[b];
  for (const b of i.pressed) h.buffered[b] = now;
  if (me.hp <= 0) {
    me.move.mode = 'stay';
    if (!h.reviveAt) {
      s.w.run.tries--;
      h.reviveAt = now + 2;
      s.melee.cancel('down');
      s.ranged.cancel();
      s.emit('heroDown', { triesLeft: s.w.run.tries });
    } else if (now >= h.reviveAt && s.w.run.tries > 0) {
      h.reviveAt = 0;
      const at = s.level.spot(s.w.run.rest || 'start')[0] ?? { x: 0, z: 0 };
      s.place(me, at.x, at.z);
      me.hp = me.maxHp;
      me.statuses.length = 0;
      me.safeUntil = now + 2;
      s.emit('revive', { x: at.x, z: at.z });
    } else if (now >= h.reviveAt && !s.w.run.over) s.campaign.over('lost');
    return;
  }
  const down = h.downUntil > now;
  me.move.mode = down ? 'stay' : 'dir';
  me.move.x = i.moveX;
  me.move.z = i.moveZ;
  me.move.speed = me.action ? 0.4 + me.mods.attackMove : 1;
  if (down) return;
  dodge(s, me, i);
  if (!me.action && !me.drive) {
    const moving = hypot(i.moveX, i.moveZ) > 0.1;
    const want = s.hero.inCombat() || !moving ? atan2(h.aimZ - me.z, h.aimX - me.x) : atan2(i.moveZ, i.moveX);
    const d = turn(me.face, want), max = 18 * dt;
    me.face += Math.max(-max, Math.min(max, d));
  }
  if (!me.drive && takePress(h, 'flash', now)) s.enchants.flash();
  if (takePress(h, 'potion', now)) s.enchants.drink();
  if (takePress(h, 'art1', now)) s.artifacts.use(0);
  if (takePress(h, 'art2', now)) s.artifacts.use(1);
  if (takePress(h, 'art3', now)) s.artifacts.use(2);
  use(s, me, dt);
}

function api(s: Sim): HeroApi {
  const it: HeroApi = {
    actor: () => s.actor(s.w.hero.id)!,
    weapon(slot) { const uid = s.w.profile.worn[slot]; return uid ? s.loot.find(uid) : null; },
    power() {
      let sum = 0;
      for (const slot of ['melee', 'ranged', 'armor'] as const) sum += it.weapon(slot)?.power ?? 1;
      return sum / 3;
    },
    inCombat: () => s.w.hero.combatUntil > s.w.time,
    addFlash(amount) { const h = s.w.hero; h.flash = Math.min(100 * (1 + it.actor().mods.flashFlat), h.flash + amount * (1 + it.actor().mods.flashGain)); },
    rest(prop) {
      const me = it.actor();
      s.w.run.rest = prop.spot;
      s.combat.heal(me, me.maxHp, 'rest');
      s.fire(me, 'rest');
      s.emit('rest', { prop: prop.id });
    },
    refresh() {
      const me = it.actor(), old = me.perks;
      for (const p of [...old]) if (p.from) s.dropPerk(me, p.id, p.from);
      for (const slot of ['melee', 'ranged', 'armor'] as const) {
        const item = it.weapon(slot);
        if (!item) continue;
        for (const p of s.enchants.perksOf(item)) {
          s.addPerk(me, p.id, p.level, item.uid);
          const before = old.find((o) => o.id === p.id && o.from === item.uid);
          if (before) me.perks[me.perks.length - 1].data = before.data;
        }
      }
      const bow = it.weapon('ranged'), h = s.w.hero;
      const max = bow ? data.ranged[bow.family].ammo : 0;
      h.ammo = h.ammoMax ? (h.ammo / h.ammoMax) * max : max;
      h.ammoMax = max;
    },
  };
  return it;
}

/** Заглушка T10. */
export const hero: Module<'hero'> = {
  name: 'hero', api,
  start(s) {
    const at = s.level.spot('start')[0] ?? { x: 0, z: 0 };
    const me = s.addActor('hero', at.x, at.z);
    s.w.hero.id = me.id;
    Object.assign(me, { team: 'hero', r: 0.4, speed: RUN, hp: 100, maxHp: 100 });
    s.hero.refresh();
  },
  steps: { mods: (s) => health(s, s.hero.actor()), act: input, settle: rolled },
  on: {
    hit(s, e) {
      const h = s.w.hero;
      if (e.target === h.id || e.source === h.id) h.combatUntil = s.w.time + 3;
      if (e.target === h.id && e.heavy && h.downAgainAt <= s.w.time && !s.hero.actor().mods.steady) { h.downUntil = s.w.time + 0.6; h.downAgainAt = s.w.time + 3; s.melee.cancel('down'); }
    },
    noticed(s) { s.w.hero.combatUntil = s.w.time + 3; },
  },
  commands: {
    equip(s, c) {
      const item = s.loot.find(c.uid);
      if (!item || (item.slot === 'armor' && s.hero.inCombat())) return s.emit('denied', { what: 'equip' });
      s.w.profile.worn[item.slot] = item.uid;
      s.melee.cancel('swap');
      s.hero.refresh();
      s.emit('equipped', { slot: item.slot, uid: item.uid });
    },
  },
};
