import type { HitFrom, Sim } from '../../core/api.ts';
import type { PerkBehaviour } from '../../core/hooks.ts';
import { blow, shape } from '../../core/make.ts';
import { atan2, hypot } from '../../core/math.ts';
import type { Actor, Blow, Hit, Id, Perk, Shot, Timer } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { AMMO } from '../../data/rules.ts';

/** Рикошет и Пробой для всех пяти семейств: стрела летит, бомба падает, луч бьёт сразу. */

/** Как у отскока дисков: дальше сосед не считается соседом. */
const NEAR = data.ranged.disc.numbers.radius;
const { flight } = data.ranged.sling.numbers;

/** Свой первичный выстрел. Отбитый чужой снаряд и осколки сюда не входят. */
const own = (b: Blow, secondary: boolean): boolean => !secondary && b.kind === 'ranged' && b.scale === 'ranged';
const shotOf = (s: Sim, id: Id): Shot | null => s.w.shots.find((o) => o.id === id) ?? null;

/** Ближайший враг от точки, кроме уже задетых и тех, кого накрыл взрыв радиуса inner. */
function neighbour(s: Sim, team: Actor['team'], x: number, z: number, b: Blow, skip: readonly Id[], inner = 0): Actor | null {
  let best: Actor | null = null, dist = 1e9;
  for (const a of s.near(x, z, inner + NEAR)) {
    const d = hypot(a.x - x, a.z - z);
    if (d >= dist || (inner && d <= inner + a.r) || skip.includes(a.id) || !s.combat.canHit(team, a, b) || s.nav.ray(x, z, a.x, a.z, false) < 1) continue;
    best = a;
    dist = d;
  }
  return best;
}
const areaOf = (shot: Shot): number => shot.data.area || data.ranged.sling.area;
/** Осколок бьёт с тем же ростом и прибавками, что запечены в самом выстреле. */
const from = (shot: Shot, x: number, z: number, share: number): HitFrom =>
  ({ source: shot.owner, team: shot.team, x, z, swing: shot.swing, mul: shot.mul * share, secondary: true, ...(shot.grown ? { grown: shot.grown, add: shot.add } : {}) });
const beamFrom = (me: Actor, a: Actor, hit: Hit, share: number): HitFrom => ({ source: me.id, team: me.team, x: a.x, z: a.z, swing: hit.swing, mul: share, secondary: true });

export const ricochet = (chance: (p: Perk) => number, share: number): PerkBehaviour => ({
  shotHit(s, me, p, shot, target) {
    if (shot.total > 0 || shot.data.leapt || !own(shot.blow, shot.blow.secondary) || s.rnd('combat') >= chance(p)) return;
    const to = neighbour(s, me.team, target.x, target.z, shot.blow, [target.id, ...shot.hits]);
    if (!to) return;
    // Один отскок на выстрел, даже если он пробивает многих.
    shot.data.leapt = 1;
    const speed = Math.max(hypot(shot.vx, shot.vz), 1);
    // Свой вид снаряда: повадки семейства (возврат диска, прилипший болт) осколку не нужны.
    const it = s.ranged.fire({
      def: 'ricochet', owner: me.id, team: me.team, x: target.x, z: target.z, face: atan2(to.z - target.z, to.x - target.x), speed, maxDist: NEAR + 2,
      blow: { ...shot.blow, secondary: true }, mul: shot.mul * share, swing: shot.swing,
    });
    it.hits.push(target.id);
    if (shot.grown) { it.grown = shot.grown; it.add = shot.add; }
  },
  // Бомба подпрыгивает к тому, кого не достал взрыв.
  shotEnd(s, me, p, shot) {
    if (!(shot.total > 0) || shot.t < shot.total || !own(shot.blow, shot.blow.secondary) || s.rnd('combat') >= chance(p)) return;
    const to = neighbour(s, me.team, shot.x, shot.z, shot.blow, [], areaOf(shot));
    if (!to) return;
    s.after(flight / 2, 'charm.rebound', { owner: me.id, x: to.x, z: to.z, data: { base: shot.blow.base, area: areaOf(shot), mul: shot.mul * share, swing: shot.swing, grown: shot.grown, add: shot.add } });
    s.emit('cue', { id: 'charm.rebound', actor: me.id, x: to.x, z: to.z, value: flight / 2 });
  },
  // Луч: снаряда нет.
  dealt(s, me, p, hit, target) {
    if (!own(hit.blow, hit.secondary === true) || shotOf(s, hit.via) || s.rnd('combat') >= chance(p)) return;
    const to = neighbour(s, me.team, target.x, target.z, hit.blow, [target.id]);
    if (to) s.combat.hit(to, hit.blow, beamFrom(me, target, hit, share));
  },
});

/** Вторая жизнь бомбы. */
export function rebound(s: Sim, t: Timer): void {
  const { base, area, mul, swing, grown, add } = t.data;
  const b = blow({ tag: 'charm.ricochet', kind: 'ranged', scale: 'ranged', base, secondary: true, area: true });
  s.combat.strike(shape({ r: area }), t.x, t.z, 0, b, { source: t.owner, team: 'hero', x: t.x, z: t.z, swing, mul, ...(grown ? { grown, add } : {}) });
}

/** Ещё одна цель. Стрела и болт летят дальше, у луча, бомбы и диска осколок достаёт соседа. */
export const extra = (share: (p: Perk) => number, targets: number): PerkBehaviour => ({
  shotFire(s, _me, _p, shot) {
    if (shot.total > 0 || !own(shot.blow, shot.blow.secondary)) return;
    const mode = data.ranged[s.hero.weapon('ranged')?.family ?? '']?.mode;
    if (mode === 'disc') { shot.data.shard = 1; return; }
    shot.data.whole = shot.pierce + 1;
    shot.pierce += targets;
  },
  shotHit(s, me, p, shot, target) {
    if (shot.data.shard) {
      shot.data.shard = 0;
      const to = neighbour(s, me.team, target.x, target.z, shot.blow, [target.id, ...shot.hits]);
      if (to) s.combat.hit(to, shot.blow, from(shot, target.x, target.z, share(p)));
    } else if (shot.data.whole > 0 && --shot.data.whole === 0) shot.mul *= share(p);
  },
  shotEnd(s, me, p, shot) {
    if (!(shot.total > 0) || shot.t < shot.total || !own(shot.blow, shot.blow.secondary)) return;
    const to = neighbour(s, me.team, shot.x, shot.z, shot.blow, [], areaOf(shot));
    if (to) s.combat.hit(to, shot.blow, from(shot, shot.x, shot.z, share(p)));
  },
  dealt(s, me, p, hit, target) {
    if (!own(hit.blow, hit.secondary === true) || shotOf(s, hit.via)) return;
    const to = neighbour(s, me.team, target.x, target.z, hit.blow, [target.id]);
    if (to) s.combat.hit(to, hit.blow, beamFrom(me, target, hit, share(p)));
  },
});
