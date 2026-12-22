// Враги страницы просмотра и проверок: движения и числа из данных игры. Новый враг это новая строка.
import { foeAttacks, foes } from '../../src/data/foes.ts';
import type { MobKind } from '../../src/view/anim/clips.ts';
import { shorohKind } from '../../src/view/anim/shoroh.ts';
import type { Bone } from '../../src/view/render/model.ts';

export type MobShow = { kind: (bones: readonly Bone[]) => MobKind; /** Скорость бега, м/с, и прыжок в ударе, м. */ speed: number; leap: number; /** Когда касание и сколько всего, с. */ times: Record<string, { touch: number; total: number }> };
/** Время гибели: общее для мелких врагов. */
export const DEATH = { touch: 0.3, total: 0.9 };
const show = (id: string, kind: MobShow['kind']): MobShow => {
  const foe = foes[id], attacks = foeAttacks.filter((a) => a.id.startsWith(id + '.'));
  if (!foe) throw new Error(`врага «${id}» нет в данных`);
  return { kind, speed: foe.speed, leap: attacks[0]?.numbers?.leap ?? 0, times: { death: DEATH, ...Object.fromEntries(attacks.map((a) => [a.id, { touch: a.windup, total: a.windup + a.tail }])) } };
};
/** Имя модели → враг. */
export const MOBS: Readonly<Record<string, MobShow>> = { 'mobs/common/shoroh': show('shoroh', shorohKind) };
