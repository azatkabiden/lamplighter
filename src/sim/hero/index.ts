import type { HeroApi, Module, Sim } from '../../core/api.ts';
import type { Input } from '../../core/commands.ts';
import { takePress } from '../../core/make.ts';
import type { Actor, Button } from '../../core/types.ts';
import { BUTTONS } from '../../core/types.ts';
import { HERO } from '../../data/rules.ts';
import { equip, flashMax, health, refresh, SLOTS } from './gear.ts';
import { kits } from './kits.ts';
import { dead, onHit, resume, watch } from './life.ts';
import { dodge, dodgeMax, dropUse, halt, refill, rolled, use, walk } from './move.ts';

declare module '../../core/types.ts' {
  interface ModuleState {
    /** wait, at: последнее нажатие, которому пока нельзя: какая кнопка и когда нажата. aim: до какой секунды лицо держится прицела. */
    hero: { wait: Button | null; at: number; aim?: number };
  }
}

const ARTIFACTS = ['art1', 'art2', 'art3'] as const;

/** Удар, выстрел, вспышка и перекат, нажатые посреди переката или удара, ждут его конца, сколько бы он ни длился: одно последнее нажатие. Перекату и вспышке удар не помеха. */
const WAITS: readonly Button[] = ['melee', 'ranged', 'flash', 'dodge'];
function hold(s: Sim, me: Actor, pressed: readonly Button[]): void {
  const h = s.w.hero, st = (s.w.mod.hero ??= { wait: null, at: 0 }), now = s.w.time;
  for (const b of pressed) if (WAITS.includes(b)) {
    // Прежнее доживает свой обычный срок от самого нажатия.
    if (st.wait && st.wait !== b && h.buffered[st.wait] >= 0) h.buffered[st.wait] = st.at;
    st.wait = b;
    st.at = now;
  }
  if (!st.wait) return;
  if (h.buffered[st.wait] < 0) { st.wait = null; return; }
  const rolling = me.drive !== null && me.drive.t < me.drive.time, swings = st.wait === 'melee' || st.wait === 'ranged';
  if (rolling || (swings && s.melee.busy())) h.buffered[st.wait] = now;
}

function act(s: Sim, dt: number, i: Input): void {
  const h = s.w.hero, me = s.hero.actor(), now = s.w.time;
  h.aimX = i.aimX;
  h.aimZ = i.aimZ;
  for (const b of BUTTONS) h.held[b] = i.held[b];
  for (const b of i.pressed) h.buffered[b] = now;
  refill(s, me);
  if (dead(s, me)) return;
  // Сбит с ног или заморожен: нажатия ждут в памяти.
  if (h.downUntil > now || me.tempo === 0) { halt(me); dropUse(s); return; }
  hold(s, me, i.pressed);
  dodge(s, me, i);
  walk(s, me, i, dt);
  if (!me.data.roll && takePress(h, 'flash', now)) s.enchants.flash();
  if (takePress(h, 'potion', now)) s.enchants.drink();
  for (const slot of [0, 1, 2] as const) if (takePress(h, ARTIFACTS[slot], now)) s.artifacts.use(slot);
  use(s, me, dt);
}

const api = (s: Sim): HeroApi => ({
  actor: () => s.actor(s.w.hero.id)!,
  weapon(slot) { const uid = s.w.profile.worn[slot]; return uid ? s.loot.find(uid) : null; },
  power: () => SLOTS.reduce((sum, slot) => sum + (s.hero.weapon(slot)?.power ?? 1), 0) / SLOTS.length,
  // В лагере манекен боем не считается. На итогах мир стоит, и бой сам не истёк бы: вещи нельзя было бы ни надеть, ни разобрать.
  inCombat: () => s.w.run.kind !== 'camp' && !s.w.run.over && s.w.hero.combatUntil > s.w.time,
  addFlash(amount) {
    const h = s.w.hero, m = s.hero.actor().mods;
    h.flash = Math.min(flashMax(m), h.flash + amount * (1 + m.flashGain));
  },
  rest(prop) {
    const me = s.hero.actor();
    s.w.run.rest = prop.spot;
    s.combat.heal(me, me.maxHp, 'rest');
    s.cooldown('potion', 0);
    s.fire(me, 'rest');
    s.emit('rest', { prop: prop.id });
  },
  refresh: () => refresh(s),
});

export const hero: Module<'hero'> = {
  name: 'hero', api,
  start(s) {
    const at = s.level.spot('start')[0] ?? { x: 0, z: 0 };
    const me = s.addActor('hero', at.x, at.z);
    s.w.hero.id = me.id;
    Object.assign(me, { team: 'hero', r: HERO.radius, speed: HERO.run, hp: HERO.health, maxHp: HERO.health });
    s.hero.refresh();
    s.fire(me, 'mods', me.mods);
    s.w.hero.dodge.charges = dodgeMax(me);
  },
  resume,
  steps: {
    mods(s) { const me = s.hero.actor(); health(s, me, me.mods); },
    act,
    settle(s) { rolled(s, s.hero.actor()); watch(s); },
  },
  on: { hit: onHit },
  commands: { equip },
  content: kits,
};
