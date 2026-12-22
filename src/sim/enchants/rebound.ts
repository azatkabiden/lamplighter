import type { HitFrom, Sim } from '../../core/api.ts';
import type { PerkBehaviour } from '../../core/hooks.ts';
import { atan2, hypot } from '../../core/math.ts';
import type { Actor, Id, Perk, Shot } from '../../core/types.ts';
import { data } from '../../data/index.ts';

/** Рикошет и Пробой для всех пяти семейств: стрела и диск летят, бомба падает, луч бьёт сразу. */

/** Как далеко отскок и осколок ищут соседа, м. */
const NEAR = data.charms.ricochet.levels.radius[0];
const { flight } = data.ranged.sling.numbers, wand = data.ranged.wand.numbers;

/** Свой первичный выстрел. Отражённый чужой снаряд и осколки сюда не входят. */
const own = (shot: Shot): boolean => !shot.blow.secondary && shot.data.second !== 1 && shot.blow.kind === 'ranged' && shot.blow.scale === 'ranged';
const lobbed = (shot: Shot): boolean => shot.total > 0;
export const modeOf = (shot: Shot): string => data.ranged[shot.def]?.mode ?? '';

/** Сколько снаряд пролетел, м, вместе с путём до отскока. Бомба свой dist не ведёт. Диск на обратном пути уже не дальний: для него null. */
export function flown(shot: Shot): number | null {
  if (shot.returning) return null;
  return (shot.data.before ?? 0) + (lobbed(shot) ? hypot(shot.vx, shot.vz) * Math.min(shot.t, shot.total) : shot.dist);
}

/** Ближайший к точке враг, которого этот выстрел ещё не задел. inner: радиус взрыва, внутри него уже досталось всем. */
function neighbour(s: Sim, shot: Shot, x: number, z: number, skip: Id, inner = 0): Actor | null {
  let best: Actor | null = null, dist = 1e9;
  for (const a of s.near(x, z, inner + NEAR)) {
    const d = hypot(a.x - x, a.z - z);
    if (a.id === skip || shot.hits.includes(a.id) || !s.combat.canHit(shot.team, a, shot.blow) || d > dist || (d === dist && best && a.id > best.id) || s.nav.ray(x, z, a.x, a.z, false) < 1) continue;
    best = a;
    dist = d;
  }
  return best;
}

/** Множитель выстрела для этой цели. Пробой уже ослабил его для следующих, но отскок от неё считается от полного: порядок чар не важен. */
const mulAt = (shot: Shot, target: Actor): number => (shot.data.cut === target.id ? shot.data.was : shot.mul);

/** Осколок бьёт сразу, с тем ростом и прибавками, что запечены в самом выстреле. */
function shard(s: Sim, shot: Shot, to: Actor | null, x: number, z: number, mul: number): void {
  if (!to) return;
  const from: HitFrom = { source: shot.owner, team: shot.team, x, z, via: shot.id, swing: shot.swing, mul, secondary: true };
  if (shot.grown) { from.grown = shot.grown; from.add = shot.add; }
  s.combat.hit(to, shot.blow, from);
}

/** Отскок это новый вторичный снаряд. Вид у него свой, data исходного не копируется: с part и paid диска он вернул бы лишний заряд. */
function leap(s: Sim, shot: Shot, x: number, z: number, to: Actor, mul: number, bomb: boolean): void {
  const before = flown(shot) ?? 0;
  const it = s.ranged.fire({
    def: bomb ? 'ricochet-bomb' : 'ricochet', owner: shot.owner, team: shot.team, x, z, face: atan2(to.z - z, to.x - x), speed: hypot(shot.vx, shot.vz), maxDist: NEAR + 2,
    blow: { ...shot.blow, secondary: true }, mul, swing: shot.swing, grown: shot.grown, add: shot.add,
    ...(bomb ? { total: flight / 2, tx: to.x, tz: to.z, data: { area: shot.data.area, before } } : { data: { before } }),
  });
  if (!bomb) it.hits.push(...shot.hits);
}

export const ricochet = (chance: (p: Perk) => number, share: number): PerkBehaviour => ({
  shotHit(s, _me, p, shot, target) {
    // Один отскок на выстрел, даже если он пробивает многих.
    if (lobbed(shot) || shot.data.leapt || !own(shot) || s.rnd('combat') >= chance(p)) return;
    const to = neighbour(s, shot, target.x, target.z, target.id);
    if (!to) return;
    shot.data.leapt = 1;
    const mul = mulAt(shot, target) * share;
    if (modeOf(shot) === 'beam') shard(s, shot, to, target.x, target.z, mul);
    else leap(s, shot, target.x, target.z, to, mul, false);
  },
  // Бомба подпрыгивает к тому, кого не достал взрыв.
  shotEnd(s, _me, p, shot) {
    if (!lobbed(shot) || !own(shot) || s.rnd('combat') >= chance(p)) return;
    const to = neighbour(s, shot, shot.x, shot.z, 0, shot.data.area);
    if (to) leap(s, shot, shot.x, shot.z, to, shot.mul * share, true);
  },
});

/** Ещё одна цель. Стрела, болт и луч идут дальше, от бомбы и диска осколок достаёт соседа. */
export const extra = (share: (p: Perk) => number, targets: number): PerkBehaviour => ({
  shotFire(_s, _me, _p, shot) {
    if (lobbed(shot) || !own(shot)) return;
    if (modeOf(shot) === 'disc') { shot.data.shard = 1; return; }
    /** Сколько целей ещё получат полный урон. */
    shot.data.whole = shot.pierce + 1;
    shot.pierce += targets;
  },
  shotHit(s, _me, p, shot, target) {
    if (shot.data.shard) {
      shot.data.shard = 0;
      shard(s, shot, neighbour(s, shot, target.x, target.z, target.id), target.x, target.z, shot.mul * share(p));
    } else if (shot.data.whole > 0 && --shot.data.whole === 0) {
      shot.data.was = shot.mul;
      shot.data.cut = target.id;
      shot.mul *= share(p);
    }
  },
  // Пробитый рядом с главной целью был бы соседом луча: ему большая из двух долей.
  dealing(s, _me, p, hit, target) {
    if (hit.secondary || !hit.via) return;
    const shot = s.w.shots.find((it) => it.id === hit.via), first = shot?.data.cut ? s.actor(shot.data.cut) : null;
    if (shot && first && modeOf(shot) === 'beam' && hypot(target.x - first.x, target.z - first.z) <= wand.radius) hit.mul *= Math.max(1, wand.share / share(p));
  },
  shotEnd(s, _me, p, shot) {
    // Соседи главной цели луча получают свою долю от полного урона.
    if (modeOf(shot) === 'beam' && shot.data.was) shot.mul = shot.data.was;
    if (lobbed(shot) && own(shot)) shard(s, shot, neighbour(s, shot, shot.x, shot.z, 0, shot.data.area), shot.x, shot.z, shot.mul * share(p));
  },
});
