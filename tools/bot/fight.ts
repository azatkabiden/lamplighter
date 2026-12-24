import type { Sim } from '../../src/core/api.ts';
import type { GameEvent } from '../../src/core/events.ts';
import { cos, hypot, sin } from '../../src/core/math.ts';
import { next } from '../../src/core/rng.ts';
import type { RngState } from '../../src/core/rng.ts';
import type { Actor, Button, Id, Vec } from '../../src/core/types.ts';
import { data } from '../../src/data/index.ts';
import { FLASH, HERO } from '../../src/data/rules.ts';
import type { Eyes } from './eyes.ts';
import type { Skill } from './skill.ts';
import { DIRS, STAY } from './words.ts';

/** Решение на несколько шагов вперёд. */
export interface Act { dir: number; aim: Vec; held: Button[]; pressed: Button[] }
const ARTIFACTS: Button[] = ['art1', 'art2', 'art3'];
/** Дальше этого враг ещё не бой, если сам не занят героем, м. */
const NEAR = 11;

/** Поле, что ходит за врагом: столько секунд ждёт за краем, пока погаснет. Не погасло: столько бьёт внутри. */
const AURA = { wait: 6, brave: 4, /** Отступ от края, м. */ rim: 0.4 };

/** Бой по общим признакам: где враг, куда смотрит, что нарисовано на земле. Имён врагов здесь нет. */
export function makeFight(s: Sim, eyes: Eyes, skill: Skill, rng: RngState) {
  /** До какого времени: щит держит удар в лоб; возвращает снаряды; удары не проходят совсем; до врага не дойти. */
  const shielded = new Map<Id, number>(), mirrors = new Map<Id, number>(), immune = new Map<Id, number>(), lost = new Map<Id, number>();
  /** Тянут к своим нити и ставят поля без удара: лечат и прикрывают, их бьют первыми. */
  const helpers = new Set<Id>();
  let target: Id = 0, fleeUntil = 0, fleeAgain = 0, side = 1, best = 0, bestAt = 0, chaseFrom = 0, close = 1e9, way: Vec[] = [], wayAt = -9, auraFrom = 0, auraAt = -9, brave: Id = 0;

  const live = (list: Map<Id, number>, id: Id): boolean => (list.get(id) ?? 0) > s.w.time;
  const near = (a: Actor): number => { const me = s.hero.actor(); return hypot(a.x - me.x, a.z - me.z) - a.r; };

  /** Можно ли достать дальним оружием. */
  function shot(a: Actor): boolean {
    const me = s.hero.actor(), gun = data.ranged[s.hero.weapon('ranged')?.family ?? ''];
    return !!gun && s.w.hero.ammo >= 1 && !live(mirrors, a.id) && near(a) < gun.range * 0.85 && eyes.road.clear(me.x, me.z, a.x, a.z, true);
  }

  /** Уже под рукой: стена, из-за которой его бросили, могла пропасть. */
  function atHand(a: Actor): boolean {
    const me = s.hero.actor(), blade = data.melee[s.hero.weapon('melee')?.family ?? ''];
    return !!blade && near(a) < blade.hits[0].reach && eyes.road.clear(me.x, me.z, a.x, a.z, true);
  }

  function choose(foes: readonly Actor[]): Actor | null {
    const me = s.hero.actor();
    let out: Actor | null = null, low = 1e9;
    for (const a of foes) {
      let v = near(a) + (a.hp / a.maxHp) * 2 + (a.id === target ? -1.5 : 0);
      if (!eyes.road.clear(me.x, me.z, a.x, a.z, true)) v += 6;
      if (live(shielded, a.id)) v += 2;
      if (helpers.has(a.id)) v -= 9;
      if (live(immune, a.id)) v += 15;
      if (live(lost, a.id)) v += 40;
      if (v < low) { low = v; out = a; }
    }
    return out;
  }

  /** Сторона, где меньше всего ударов, из равных ближе к желанной. roll — нужен перекат. */
  function dodge(want: number): { dir: number; roll: boolean } {
    const me = s.hero.actor(), act = me.action, walk = me.speed * (1 + me.mods.move) * (act ? (data.melee[act.id]?.walk ?? HERO.attackWalk) : 1);
    const at = (dir: number, roll: boolean): number => {
      const d = DIRS[dir], far = roll ? HERO.dodge.distance : 0.8;
      if (dir !== STAY && !eyes.road.open(me.x, me.z, me.x + d.x * far, me.z + d.z * far)) return 1e9;
      const like = want === STAY ? (dir === STAY ? 0 : 0.03) : 0.05 * (1 - d.x * DIRS[want].x - d.z * DIRS[want].z);
      return eyes.pain({ x: d.x, z: d.z, roll, speed: dir === STAY ? 0 : walk }, brave) + like;
    };
    let dir = want, low = at(want, false);
    if (low < 0.12) return { dir, roll: false };
    for (let k = 0; k < 9; k++) { const v = at(k, false); if (v < low) { low = v; dir = k; } }
    if (low < 0.7 || !skill.roll || s.w.hero.dodge.charges < 1 || me.drive) return { dir, roll: false };
    let roll = false;
    for (let k = 0; k < 9; k++) { const v = k === STAY ? 1e9 : at(k, true) + 0.2; if (v < low) { low = v; dir = k; roll = true; } }
    return { dir, roll };
  }

  /** К точке: прямо или по дороге. foe — нужно место, откуда врага достать: рядом, но за стеной, не считается. */
  function toward(x: number, z: number, foe = false): number {
    const me = s.hero.actor(), { road } = eyes;
    if (road.open(me.x, me.z, x, z)) return road.steer(me.x, me.z, x - me.x, z - me.z);
    if (s.w.time - wayAt > 0.7) {
      wayAt = s.w.time;
      let c = road.flood(me, 30) ? road.cell(x, z, 2.5) : -1;
      if (foe && c >= 0) { const at = road.at(c); if (!road.clear(at.x, at.z, x, z, true)) c = -1; }
      way = c < 0 ? [] : road.path(c, me);
      if (c < 0) lost.set(target, s.w.time + 8);
    }
    while (way.length && hypot(way[0].x - me.x, way[0].z - me.z) < 0.35) way.shift();
    return way.length ? road.steer(me.x, me.z, way[0].x - me.x, way[0].z - me.z, 0.35) : road.steer(me.x, me.z, x - me.x, z - me.z);
  }

  return {
    hear(events: readonly GameEvent[]): void {
      const now = s.w.time;
      for (const e of events) {
        if (e.type === 'blocked' && e.source === s.w.hero.id) { if (e.why === 'shield') shielded.set(e.target, now + 4); else if (e.why === 'invulnerable') immune.set(e.target, now + 2); }
      }
    },
    dodge, toward,
    /** Кого сейчас стоит бить: кто близко или уже занят героем. */
    foes: (): Actor[] => eyes.live.filter((a) => (near(a) < NEAR || !!a.action) && (!live(lost, a.id) || shot(a) || atHand(a))),
    /** Здоровье главного врага не убывает: бить бесполезно, пора искать другой способ. */
    stalled(): boolean {
      const big = eyes.live.find((a) => a.rank === 'boss' || a.rank === 'guard');
      if (!big) { best = 0; return false; }
      if (!best || big.hp < best - big.maxHp * 0.002 || big.hp > best * 1.1) { best = big.hp; bestAt = s.w.time; }
      return s.w.time - bestAt > 8;
    },
    act(foes: readonly Actor[]): Act | null {
      const me = s.hero.actor(), h = s.w.hero, now = s.w.time, a = choose(foes);
      if (!a) return null;
      for (const z of s.w.zones) if (!z.dead && z.team === 'foe' && z.def !== 'warn' && !z.blow && foes.some((f) => f.id === z.owner && f.rank === 'plain') && eyes.visible(z.x, z.z)) helpers.add(z.owner);
      if (a.id !== target) { target = a.id; chaseFrom = now; close = 1e9; side = next(rng) < 0.5 ? 1 : -1; }
      // Свой же снаряд летит обратно: пока хватит стрелять в того, кто его вернул.
      for (const o of s.w.shots) if (o.team === 'foe' && o.def in data.ranged && eyes.visible(o.x, o.z)) mirrors.set(o.owner, now + 4);
      const d = hypot(a.x - me.x, a.z - me.z), edge = d - a.r, melee = data.melee[s.hero.weapon('melee')?.family ?? ''], gun = data.ranged[s.hero.weapon('ranged')?.family ?? ''];
      const reach = melee.hits[Math.min(h.combo, melee.hits.length - 1)].reach * (1 + me.mods.reach), clear = eyes.road.clear(me.x, me.z, a.x, a.z, true);
      if (edge < close - 0.5) { close = edge; chaseFrom = now; }
      if (edge < reach) chaseFrom = now;
      if (now - chaseFrom > 12) { lost.set(a.id, now + 15); chaseFrom = now; }

      // Поле вокруг врага: ждёт за краем и стреляет, погасло — входит и бьёт. Держится слишком долго: входит всё равно.
      const aura = s.w.zones.find((z) => !z.dead && !!z.blow && z.team === 'foe' && z.follow === a.id && z.shape.kind === 'circle' && z.hitAt <= now && z.def !== 'warn');
      if (!aura) brave = 0;
      else {
        if (now - auraAt > 1) auraFrom = now;
        auraAt = now;
        if (now - auraFrom > AURA.wait + AURA.brave) auraFrom = now;
        brave = now - auraFrom > AURA.wait ? aura.id : 0;
      }
      const outside = aura && !brave ? aura.shape.r + me.r + AURA.rim : 0;
      if (outside) chaseFrom = now;

      const held: Button[] = [], pressed: Button[] = [], crowd = foes.filter((f) => near(f) < FLASH.radius).length, big = a.rank !== 'plain' && edge < FLASH.radius;
      const hp = me.hp / me.maxHp;
      if (hp < skill.potion && s.ready('potion')) pressed.push('potion');
      if (h.flash >= FLASH.cost && s.ready('flash') && (crowd >= skill.flash || big || (hp < 0.35 && crowd > 0))) pressed.push('flash');
      s.w.profile.artifactSlots.forEach((id, i) => { if (id && s.ready(`artifact:${id}`) && edge < 6 && (crowd >= 2 || a.rank !== 'plain') && next(rng) < 0.3) pressed.push(ARTIFACTS[i]); });

      // Отход: здоровья мало, зелья нет. Недолго, иначе бой не кончится.
      if (skill.space && hp < 0.3 && !s.ready('potion') && now > fleeAgain) { fleeUntil = now + 5; fleeAgain = now + 14; }
      let want = STAY;
      const flee = now < fleeUntil && edge < 9;
      if (flee) {
        let x = 0, z = 0;
        for (const f of foes) { const k = 1 / Math.max(0.5, near(f)) / Math.max(0.5, hypot(f.x - me.x, f.z - me.z)); x += (me.x - f.x) * k; z += (me.z - f.z) * k; }
        want = eyes.road.steer(me.x, me.z, x + side * z * 0.5, z - side * x * 0.5, 1);
        if (want === STAY) side = -side;
      } else if (outside) {
        if (d < outside) { want = eyes.road.steer(me.x, me.z, me.x - a.x + side * (me.z - a.z) * 0.4, me.z - a.z - side * (me.x - a.x) * 0.4, 1); if (want === STAY) side = -side; } else if (d > outside + 1 || !clear) want = toward(a.x, a.z, true);
      } else if (live(shielded, a.id)) {
        // Щит держат лицом: заходим сбоку и за спину.
        const bx = cos(a.face), bz = sin(a.face), behind = bx * (me.x - a.x) + bz * (me.z - a.z) < -0.2 * d, far = a.r + reach * 0.6;
        want = behind && edge < reach * 0.8 ? STAY : behind ? toward(a.x, a.z, true) : eyes.road.steer(me.x, me.z, a.x - bx * far - me.x - side * bz * far * 0.9, a.z - bz * far - me.z + side * bx * far * 0.9);
        if (want === STAY && !behind) side = -side;
      } else if (edge > reach * 0.75 || !clear) want = toward(a.x, a.z, true);

      const step = dodge(want);
      // Пока бьёт лук или бомба, враг должен быть на линии; удар по таким же правилам.
      const shoot = (edge > reach + 0.5 || (!!outside && edge > reach * 0.92)) && shot(a);
      if (shoot) chaseFrom = now;
      if (edge < reach * 0.92 && clear) held.push('melee');
      else if (shoot) held.push('ranged');
      if (step.roll) pressed.push('dodge');
      const t = shoot && gun.speed ? d / gun.speed : shoot && gun.mode === 'lob' ? gun.numbers.flight : 0.05, e = skill.aim * Math.min(1, d / 6);
      return { dir: step.dir, aim: { x: a.x + a.vx * t + (next(rng) - 0.5) * 2 * e, z: a.z + a.vz * t + (next(rng) - 0.5) * 2 * e }, held, pressed };
    },
  };
}
export type Fight = ReturnType<typeof makeFight>;
