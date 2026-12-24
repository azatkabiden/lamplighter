// Враги страницы просмотра и проверок: движения и числа из данных игры. Новый враг это новая строка.
import { foeAttacks, foes, guardAttacks, guards } from '../../src/data/foes.ts';
import type { Clip, MobKind } from '../../src/view/anim/clips.ts';
import { plevunKind } from '../../src/view/mobs/common/plevun.ts';
import { schitnikKind } from '../../src/view/mobs/common/schitnik.ts';
import { shorohKind } from '../../src/view/mobs/common/shoroh.ts';
import { svechkoduvKind } from '../../src/view/mobs/common/svechkoduv.ts';
import { kosolapKind } from '../../src/view/mobs/forest/kosolap.ts';
import { kustarKind } from '../../src/view/mobs/forest/kustar.ts';
import { matkaKind } from '../../src/view/mobs/forest/matka.ts';
import { rogachKind } from '../../src/view/mobs/forest/rogach.ts';
import { sporovikKind } from '../../src/view/mobs/forest/sporovik.ts';
import type { Bone } from '../../src/view/render/model.ts';

export type MobShow = { kind: (bones: readonly Bone[]) => MobKind; /** Скорость бега, м/с, и прыжок в ударе, м. */ speed: number; leap: number; /** Когда касание и сколько всего, с. */ times: Record<string, { touch: number; total: number }> };
/** Страница сама крутит по кругу только idle и run. Сон, оглушение и прочие круги видны как sleep.show: один круг от начала до конца. */
const shown = (kind: MobShow['kind']): MobShow['kind'] => (bones) => { const k = kind(bones), extra: Record<string, Clip> = {}; for (const [id, c] of Object.entries(k.clips)) if (c.loop && id !== 'idle' && id !== 'run') extra[id + '.show'] = { ...c, loop: false }; return { ...k, clips: { ...k.clips, ...extra } }; };
const ROUND = { 'sleep.show': { touch: 0.001, total: 2.4 }, 'stun.show': { touch: 0.001, total: 1.4 }, spawn: { touch: 0.3, total: 0.6 } };
/** Время гибели: общее для мелких врагов. */
export const DEATH = { touch: 0.3, total: 0.9 };
const show = (id: string, kind: MobShow['kind']): MobShow => {
  const foe = foes[id], attacks = foeAttacks.filter((a) => a.id.startsWith(id + '.'));
  if (!foe) throw new Error(`врага «${id}» нет в данных`);
  return { kind: shown(kind), speed: foe.speed, leap: attacks[0]?.numbers?.leap ?? 0, times: { ...ROUND, death: DEATH, ...Object.fromEntries(attacks.map((a) => [a.id, { touch: a.windup, total: a.windup + a.tail }])) } };
};
/** Страж: атаки основы и свои, гибель дольше. */
const guard = (id: string, kind: MobShow['kind'], speed: number): MobShow => {
  const all = [...foeAttacks, ...guardAttacks], g = guards[id];
  return { kind: shown(kind), speed, leap: 0, times: { ...ROUND, death: { touch: 0.8, total: 2.4 }, ...Object.fromEntries(g.attacks.map((a) => { const x = all.find((q) => q.id === a)!; return [a, { touch: x.windup, total: x.windup + x.tail }]; })) } };
};
/** Вид, его облик в мирах и элитный с узором: движения общие. */
const kin = (name: string, show: MobShow, worlds: readonly string[] = ['']): Record<string, MobShow> => Object.fromEntries(worlds.flatMap((w) => [[name + w, show], [`${name + w}-elite`, show]]));
const WORLDS = ['', '-swamp', '-mines', '-pass', '-city'];
/** Имя модели → враг. */
export const MOBS: Readonly<Record<string, MobShow>> = {
  ...kin('mobs/common/shoroh', show('shoroh', shorohKind), WORLDS), ...kin('mobs/common/plevun', show('plevun', plevunKind), WORLDS), ...kin('mobs/common/schitnik', show('schitnik', schitnikKind), WORLDS), ...kin('mobs/common/svechkoduv', show('svechkoduv', svechkoduvKind), WORLDS),
  ...kin('mobs/forest/kustar', show('kustar', kustarKind)), ...kin('mobs/forest/rogach', show('rogach', rogachKind)), ...kin('mobs/forest/sporovik', show('sporovik', sporovikKind)),
  'mobs/forest/kosolap': guard('kosolap', kosolapKind, foes.rogach.speed), 'mobs/forest/matka': guard('matka', matkaKind, foes.sporovik.speed * 0.6),
};
