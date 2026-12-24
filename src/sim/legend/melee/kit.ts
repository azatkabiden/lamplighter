import type { Sim, ZoneSpec } from '../../../core/api.ts';
import type { PerkBehaviour } from '../../../core/hooks.ts';
import { blow } from '../../../core/make.ts';
import { hypot } from '../../../core/math.ts';
import type { Action, Actor, Blow, Hit, Id, Perk, Vec, Zone } from '../../../core/types.ts';
import { data } from '../../../data/index.ts';

/**
 * Общие приёмы легендарных вещей, и ближних, и остальных.
 * Имя одно на все слои: `legend.<id>` это черта, метка урона, зона, снаряд и сигнал. По нему картинка и звук находят своё.
 * Урон свойства всегда вторичный: чары-прибавки на него действуют, а новых свойств и чар он не запускает.
 */
export const name = (id: string): string => `legend.${id}`;
export const numbers = (id: string): Record<string, number> => data.legends[id].numbers;

/** Удар свойства. Растёт от того же оружия и получает те же прибавки, что и обычный. */
export const second = (id: string, o: Partial<Blow> = {}): Blow =>
  blow({ tag: name(id), kind: 'melee', scale: 'melee', base: 1, secondary: true, area: true, ...o });

/** Свойство откликается только на удар самой вещи. */
export const first = (id: string, hit: Hit): boolean => hit.blow.tag === data.legends[id].family && !hit.secondary;
/** Урон удара по таблице вместе с тем, что с ним сделали крючки. */
export const strength = (act: Action): number => data.melee[act.id].hits[act.step].damage * act.power;
export const last = (act: Action): boolean => act.step === data.melee[act.id].hits.length - 1;

export const cue = (s: Sim, id: string, at: Vec & { id?: Id }, value = 0): void => s.emit('cue', { id: name(id), actor: at.id ?? 0, x: at.x, z: at.z, value });

/** Чужие в круге, которых не закрывает стена. Свой список: удар внутри обхода его не испортит. */
export const foes = (s: Sim, me: Actor, x: number, z: number, r: number, hit: Blow): Actor[] =>
  s.near(x, z, r, []).filter((a) => s.combat.canHit(me.team, a, hit) && s.nav.ray(x, z, a.x, a.z, true) === 1);

/** Удар по фигуре зоны, как у оружия: стена закрывает. */
export function burst(s: Sim, z: Zone): void {
  if (!z.blow) return;
  const wide = z.shape.r, hits: Id[] = [];
  for (const a of s.near(z.x, z.z, wide)) if (s.nav.ray(z.x, z.z, a.x, a.z, true) < 1) hits.push(a.id);
  s.combat.strike(z.shape, z.x, z.z, z.face, z.blow, { source: z.owner, team: z.team, x: z.x, z: z.z, via: z.id, swing: z.swing, mul: z.mul, hits, grown: z.grown, add: z.add });
}
/** Зона бьёт раз в data.every, первый раз в hitAt, последний вместе с концом. */
export function beat(s: Sim, z: Zone): void {
  burst(s, z);
  const next = s.w.time + z.data.every;
  if (z.data.every > 0 && next <= z.until + 1e-6) z.hitAt = next;
}

export const mine = (s: Sim, me: Actor, id: string): Zone[] => s.w.zones.filter((z) => z.def === name(id) && z.owner === me.id && !z.dead);
export const zone = (s: Sim, me: Actor, id: string, time: number, o: Partial<ZoneSpec> & { shape: ZoneSpec['shape'] }): Zone =>
  s.addZone({ def: name(id), owner: me.id, team: me.team, x: me.x, z: me.z, until: s.w.time + time, swing: s.newId(), ...o });
/** Пятно на земле и его сигнал. Новое рядом заменяет старое: в двух сразу никто не горит. */
export function puddle(s: Sim, me: Actor, id: string, time: number, r: number, o: Partial<ZoneSpec> = {}): Zone {
  for (const z of mine(s, me, id)) if (hypot(z.x - me.x, z.z - me.z) < r) z.dead = true;
  cue(s, id, me);
  return zone(s, me, id, time, { shape: { r }, ...o });
}

/**
 * Состояние на герое: живёт зоной, которая едет за ним. Так его видно на экране и оно само переживает сохранение.
 * Новое заменяет старое, со снятой вещью кончается: для этого в черту добавляют `...fades(id)`.
 */
export function aura(s: Sim, me: Actor, id: string, time: number, r: number, o: Partial<ZoneSpec> = {}): Zone {
  end(s, me, id);
  return zone(s, me, id, time, { follow: me.id, shape: { r }, ...o });
}
export const on = (s: Sim, me: Actor, id: string): boolean => mine(s, me, id).length > 0;
export function end(s: Sim, me: Actor, id: string): void { for (const z of mine(s, me, id)) z.dead = true; }
export const fades = (id: string): PerkBehaviour => ({ unequip: (s, me) => end(s, me, id) });

/** Своя перезарядка вещи: переживает снятие. */
export function spend(s: Sim, perk: Perk, what: string, seconds: number): boolean {
  const key = `${perk.from}:${what}`;
  if (!s.ready(key)) return false;
  s.cooldown(key, seconds);
  return true;
}
