// Hero on stage: motions by world, worn items, lantern light, blade trail.
import * as THREE from 'three';
import type { Sim } from '../../core/api.ts';
import type { GameEvent } from '../../core/events.ts';
import type { Item } from '../../core/types.ts';
import type { Ribbon } from '../fx/index.ts';
import { createHero, Drive, HOLDS, type HeroView } from '../hero/index.ts';
import type { Model } from '../render/model.ts';
import type { Lamp } from '../render/index.ts';
import type { Bank } from './bank.ts';
import { artifactModels, find, need, warn } from './book.ts';
import { Cover, covered, type Bulk } from './cover.ts';
import type { Pack } from './mobs.ts';
import type { ArmorLook, Frame, Kit, Place, V3, WeaponLook } from './types.ts';

const HAND = ['hero/head', 'hero/body', 'hero/lantern', 'hero/hook'] as const;
/** Models for Bank.load so the item shows in hand at once. */
export const HERO_MODELS: readonly string[] = [...HAND, 'hero/flask'];
/** Trail lasts, s. A hit on the hero tints them warm, s. */
const TRAIL = 0.16, FLASH = 0.13;
/** Half width of the bowl trail, m. */
const BOWL = 0.14;

/** Legendary's own, else rarity, else family: 'winter', 'sword.rare', 'sword'. */
export function weaponOf(it: Item, place: Place): WeaponLook | undefined {
  return (it.legend ? find('weapons', it.legend, place) : undefined) ?? (it.rarity !== 'common' ? find('weapons', `${it.family}.rare`, place) : undefined) ?? find('weapons', it.family, place);
}
const armorOf = (it: Item | null, place: Place): ArmorLook => (it ? ((it.legend ? find('armor', it.legend, place) : undefined) ?? (it.rarity !== 'common' ? find('armor', `${it.family}.rare`, place) : undefined) ?? need('armor', it.family, place)) : undefined) ?? { model: 'hero/body' };
/** What to load for worn items and what the hero uses by hand. */
export function gearModels(s: Sim, place: Place): string[] {
  const out: string[] = [...HERO_MODELS], armor = armorOf(s.hero.weapon('armor'), place);
  out.push(armor.model, armor.head ?? '');
  for (const slot of ['melee', 'ranged'] as const) { const it = s.hero.weapon(slot), l = it && weaponOf(it, place); if (l) out.push(l.model ?? '', l.offhand ?? ''); }
  for (const id of ['potion', ...s.w.profile.artifactSlots]) if (id) out.push(find('held', id, place) ?? '');
  return out;
}

/** Item itself flew off as a projectile. */
function flies(s: Sim, def: string): boolean {
  for (const o of s.w.shots) if (o.def === def && o.owner === s.w.hero.id && !o.dead) return true;
  return false;
}

export function makeWearer(kit: Kit, bank: Bank, lessFlashes: () => boolean) {
  const lost = HAND.filter((n) => !bank.has(n));
  if (lost.length) throw new Error(`Hero models failed to load: ${lost.join(', ')}`);
  const { view, fx, place } = kit, m = (n: string): Model => bank.get(n);
  const hero: HeroView = createHero(view, { head: m('hero/head'), body: m('hero/body'), lantern: m('hero/lantern'), hook: m('hero/hook'), weapon: null }), drive = new Drive(hero.hero);
  let worn = '', held = '\0', look: WeaponLook | null = null, flash = 0, ribbon: Ribbon | null = null, loading = '', gem: readonly number[] | null = null;
  /** Artifacts in slots: a new one loads as soon as equipped, not at first gesture. */
  const slots = ['', '', ''], tip = [0, 0, 0];
  /** Who nearby may cover the hero from the camera. */
  const cover = new Cover(), bulks: Bulk[] = [], spotAt = { x: 0, y: 0, z: 0 };
  const lamp: Lamp = { at: [0, 0, 0], color: '#fff', power: 0, range: 1 }, q = new THREE.Quaternion(), a = new THREE.Vector3(), b = new THREE.Vector3();
  const spot = (v: THREE.Vector3, p: V3): THREE.Vector3 => { const h = look!.model === null ? hero.hero.offhand : hero.hero.weapon; return v.fromArray(p).applyQuaternion(q.fromArray(h.turn)).add(V.fromArray(h.at)); };

  /** Trail edges. The censer bowl flies on a chain apart from the handle: the trail follows it, along the chain. */
  const blade = (from: V3, to: V3): void => {
    const o = hero.bowl;
    if (!o) { spot(a, from); spot(b, to); return; }
    V.fromArray(o); a.fromArray(hero.hero.weapon.at).sub(V).setLength(BOWL); b.copy(V).sub(a); a.add(V);
  };

  async function fetch(id: string): Promise<void> {
    const held = find('held', id, place), names = artifactModels(id, place).filter((n) => !bank.has(n));
    await bank.load(names);
    for (const n of names) if (n !== held && bank.has(n)) bank.warm(n, 'prop');
  }
  function dress(s: Sim): void {
    const now = s.w.profile.artifactSlots;
    for (let i = 0; i < slots.length; i++) if (now[i] !== slots[i]) { slots[i] = now[i]; if (now[i]) void fetch(now[i]); }
    const slot = drive.pick(s), rush = worn !== '' && !worn.startsWith(slot), it = s.hero.weapon(slot), armor = s.hero.weapon('armor'), key = `${slot}|${it?.uid}|${armor?.uid}`;
    if (key !== worn) {
      const l = it ? weaponOf(it, place) : undefined, a = armorOf(armor, place), names = [l?.model ?? '', l?.offhand ?? '', a.model, a.head ?? ''].filter((n) => n && !bank.has(n));
      // new item not loaded yet: the old one stays in hand while the file arrives
      if (names.length && loading !== key) { loading = key; void bank.load(names).then(() => { loading = `${key}!`; }); return; }
      if (loading === key) return;
      worn = key; look = l ?? null; gem = null;
      if (it && !l) warn(`no weapons.${it.family}`);
      const family = l?.family ?? it?.family ?? 'hammer', hold = HOLDS[family] ? family : 'hammer', part = (n: string | null | undefined): Model | null => (n && bank.has(n) ? m(n) : null);
      // a family without a look holds as is, just with an empty hand
      hero.arm(hold, part(l?.model), part(l?.offhand), l?.away ? true : undefined); hero.hero.rush = rush; if (family === 'wand') gem = part(l?.model)?.points?.hit ?? null; hero.dress(m(bank.has(a.model) ? a.model : 'hero/body'), m(a.head && bank.has(a.head) && bank.has(a.model) ? a.head : 'hero/head'));
      if (ribbon) { ribbon.on = false; ribbon = null; }
    }
    if (drive.item !== held) { held = drive.item; const n = held && find('held', held, place); hero.item(n && bank.has(n) ? m(n) : null); if (n && !bank.has(n)) void bank.load([n]); }
  }
  return {
    drive, hero, fire: hero.fire, lamp,
    /** Hold both items under the loading screen: the first weapon swap in combat would compute the grip for 10 ms. */
    warm(s: Sim): void {
      for (const slot of ['ranged', 'melee'] as const) {
        const it = s.hero.weapon(slot), l = it && weaponOf(it, place), family = l?.family ?? it?.family ?? '';
        if (l && HOLDS[family]) hero.arm(family, l.model && bank.has(l.model) ? m(l.model) : null, l.offhand && bank.has(l.offhand) ? m(l.offhand) : null);
      }
    },
    /** Where a projectile leaves. Only for a ranged weapon in hand. */
    get muzzle(): ArrayLike<number> | null { return drive.slot === 'ranged' ? hero.muzzle : null; },
    /** Wand stone in world, if holding a wand. */
    get tip(): readonly number[] | null { return gem && tip; },
    hear(e: GameEvent, s: Sim): void { drive.hear(e, s); if (e.type === 'hit' && e.target === s.w.hero.id && e.kind !== 'status' && e.amount > 0) flash = 1; },
    /** x, z: place in frame. */
    frame(s: Sim, x: number, z: number, y: number, { dt, real }: Frame, eye: THREE.Vector3, mobs: Pick<Pack, 'before' | 'crowds'>): void {
      const me = s.hero.actor();
      dress(s);
      const input = drive.step(s, dt, x, z);
      input.y = y;
      const gone = !!look?.away && flies(s, look.away);
      if (gone) hero.hero.loaded = false;
      hero.update(input, dt);
      const seen = me.layer !== 'under' && !(me.hidden && me.layer === 'air');
      hero.show(seen);
      spotAt.x = x; spotAt.y = y; spotAt.z = z;
      const n = seen ? mobs.before(x, y, z, bulks) : 0; hero.through(seen ? cover.step(covered(spotAt, eye, bulks, n), real) : 0, spotAt, mobs.crowds);
      flash = Math.max(0, flash - real / FLASH); hero.flash(flash * (lessFlashes() ? 0.35 : 1));
      // blade trail: from contact with margin for the windup
      const act = me.action, t = look?.trail, cuts = !!act && !!t && act.t > act.windup - 0.09 && act.t < act.windup + 0.12;
      if (cuts) { ribbon ??= fx.ribbon(t.ink, TRAIL); if (ribbon && dt > 0) { blade(t.from, t.to); fx.push(ribbon, a.x, a.y, a.z, b.x, b.y, b.z); } } else if (ribbon) { ribbon.on = false; ribbon = null; }
      if (gem) { V2.fromArray(gem).applyQuaternion(q.fromArray(hero.hero.weapon.turn)); for (let i = 0; i < 3; i++) tip[i] = hero.hero.weapon.at[i] + V2.getComponent(i); }
      const l = look?.lamp;
      if (l && !gone) { spot(a, l.at ?? O); lamp.at[0] = a.x; lamp.at[1] = a.y; lamp.at[2] = a.z; lamp.color = l.color ?? '#ffa552'; lamp.power = l.power ?? 6; lamp.range = l.range ?? 4; } else lamp.power = 0;
    },
    dispose(): void { hero.free(); },
  };
}
const V = new THREE.Vector3(), V2 = new THREE.Vector3(), O = [0, 0.6, 0] as const;
