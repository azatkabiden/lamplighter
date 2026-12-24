// Герой на сцене: движения по миру, надетые вещи, свет фонаря, след клинка.
import * as THREE from 'three';
import type { Sim } from '../../core/api.ts';
import type { GameEvent } from '../../core/events.ts';
import type { Item } from '../../core/types.ts';
import type { Ribbon } from '../fx/index.ts';
import { createHero, Drive, HOLDS, type HeroView } from '../hero/index.ts';
import type { Model } from '../render/model.ts';
import type { Lamp } from '../render/index.ts';
import type { Bank } from './bank.ts';
import { find, need, warn } from './book.ts';
import type { ArmorLook, Frame, Kit, Place, V3, WeaponLook } from './types.ts';

const HAND = ['hero/head', 'hero/body', 'hero/lantern', 'hero/hook'] as const;
/** Модели для Bank.load, чтобы вещь появилась в руке сразу. */
export const HERO_MODELS: readonly string[] = [...HAND, 'hero/flask'];
/** След держится, с. Удар по герою подсвечивает его тёплым, с. */
const TRAIL = 0.16, FLASH = 0.13;
/** Полширины следа чаши, м. */
const BOWL = 0.14;

/** Легенда своя, иначе редкость, иначе семейство: 'winter', 'sword.rare', 'sword'. */
export function weaponOf(it: Item, place: Place): WeaponLook | undefined {
  return (it.legend ? find('weapons', it.legend, place) : undefined) ?? (it.rarity !== 'common' ? find('weapons', `${it.family}.rare`, place) : undefined) ?? find('weapons', it.family, place);
}
const armorOf = (it: Item | null, place: Place): ArmorLook => (it ? ((it.legend ? find('armor', it.legend, place) : undefined) ?? (it.rarity !== 'common' ? find('armor', `${it.family}.rare`, place) : undefined) ?? need('armor', it.family, place)) : undefined) ?? { model: 'hero/body' };
/** Что загрузить для надетого и того, чем герой пользуется рукой. */
export function gearModels(s: Sim, place: Place): string[] {
  const out: string[] = [...HERO_MODELS], armor = armorOf(s.hero.weapon('armor'), place);
  out.push(armor.model, armor.head ?? '');
  for (const slot of ['melee', 'ranged'] as const) { const it = s.hero.weapon(slot), l = it && weaponOf(it, place); if (l) out.push(l.model ?? '', l.offhand ?? ''); }
  for (const id of ['potion', ...s.w.profile.artifactSlots]) if (id) out.push(find('held', id, place) ?? '');
  return out;
}

export function makeWearer(kit: Kit, bank: Bank, lessFlashes: () => boolean) {
  const lost = HAND.filter((n) => !bank.has(n));
  if (lost.length) throw new Error(`Не загрузились модели героя: ${lost.join(', ')}`);
  const { view, fx, place } = kit, m = (n: string): Model => bank.get(n);
  const hero: HeroView = createHero(view, { head: m('hero/head'), body: m('hero/body'), lantern: m('hero/lantern'), hook: m('hero/hook'), weapon: null }), drive = new Drive(hero.hero);
  let worn = '', held = '\0', look: WeaponLook | null = null, flash = 0, ribbon: Ribbon | null = null, loading = '';
  const lamp: Lamp = { at: [0, 0, 0], color: '#fff', power: 0, range: 1 }, q = new THREE.Quaternion(), a = new THREE.Vector3(), b = new THREE.Vector3();
  const spot = (v: THREE.Vector3, p: V3): THREE.Vector3 => { const h = look!.model === null ? hero.hero.offhand : hero.hero.weapon; return v.fromArray(p).applyQuaternion(q.fromArray(h.turn)).add(V.fromArray(h.at)); };

  /** Края следа. У кадила чаша летит на цепи отдельно от рукояти: след идёт за ней, вдоль цепи. */
  const blade = (from: V3, to: V3): void => {
    const o = hero.bowl;
    if (!o) { spot(a, from); spot(b, to); return; }
    V.fromArray(o); a.fromArray(hero.hero.weapon.at).sub(V).setLength(BOWL); b.copy(V).sub(a); a.add(V);
  };

  function dress(s: Sim): void {
    const slot = drive.slot === 'ranged' && s.hero.weapon('ranged') ? 'ranged' : 'melee', it = s.hero.weapon(slot), armor = s.hero.weapon('armor'), key = `${slot}|${it?.uid}|${armor?.uid}`;
    if (key !== worn) {
      const l = it ? weaponOf(it, place) : undefined, a = armorOf(armor, place), names = [l?.model ?? '', l?.offhand ?? '', a.model, a.head ?? ''].filter((n) => n && !bank.has(n));
      // новая вещь ещё не загружена: прежняя в руке, пока файл едет
      if (names.length && loading !== key) { loading = key; void bank.load(names).then(() => { loading = `${key}!`; }); return; }
      if (loading === key) return;
      worn = key; look = l ?? null;
      if (it && !l) warn(`нет weapons.${it.family}`);
      const family = l?.family ?? it?.family ?? 'hammer', hold = HOLDS[family] ? family : 'hammer', part = (n: string | null | undefined): Model | null => (n && bank.has(n) ? m(n) : null);
      // семейство без вида держится как есть, просто с пустой рукой
      hero.arm(hold, part(l?.model), part(l?.offhand)); hero.dress(m(bank.has(a.model) ? a.model : 'hero/body'), m(a.head && bank.has(a.head) && bank.has(a.model) ? a.head : 'hero/head'));
      if (ribbon) { ribbon.on = false; ribbon = null; }
    }
    if (drive.item !== held) { held = drive.item; const n = held && find('held', held, place); hero.item(n && bank.has(n) ? m(n) : null); if (n && !bank.has(n)) void bank.load([n]); }
  }
  return {
    drive, hero, fire: hero.fire, lamp,
    hear(e: GameEvent, s: Sim): void { drive.hear(e, s); if (e.type === 'hit' && e.target === s.w.hero.id && e.kind !== 'status' && e.amount > 0) flash = 1; },
    /** x, z: место в кадре. */
    frame(s: Sim, x: number, z: number, y: number, { dt, real }: Frame): void {
      const me = s.hero.actor();
      dress(s);
      const input = drive.step(s, dt, x, z);
      input.y = y;
      hero.update(input, dt);
      hero.show(me.layer !== 'under' && !(me.hidden && me.layer === 'air'));
      flash = Math.max(0, flash - real / FLASH); hero.flash(flash * (lessFlashes() ? 0.35 : 1));
      // след за клинком: от касания с запасом на замах
      const act = me.action, t = look?.trail, cuts = !!act && !!t && act.t > act.windup - 0.09 && act.t < act.windup + 0.12;
      if (cuts) { ribbon ??= fx.ribbon(t.ink, TRAIL); if (ribbon && dt > 0) { blade(t.from, t.to); fx.push(ribbon, a.x, a.y, a.z, b.x, b.y, b.z); } } else if (ribbon) { ribbon.on = false; ribbon = null; }
      const l = look?.lamp;
      if (l) { spot(a, l.at ?? O); lamp.at[0] = a.x; lamp.at[1] = a.y; lamp.at[2] = a.z; lamp.color = l.color ?? '#ffa552'; lamp.power = l.power ?? 6; lamp.range = l.range ?? 4; } else lamp.power = 0;
    },
    dispose(): void { hero.free(); },
  };
}
const V = new THREE.Vector3(), O = [0, 0.6, 0] as const;
