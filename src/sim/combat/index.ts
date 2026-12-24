import type { CombatApi, HitFrom, Module, Sim } from '../../core/api.ts';
import { blow as makeBlow, emptyMods, inside } from '../../core/make.ts';
import { hypot } from '../../core/math.ts';
import type { Actor, Blow, Hit, Id, Shape, Shot } from '../../core/types.ts';
import { COMBAT, HERO } from '../../data/rules.ts';
import { walled } from './cover.ts';
import { addCrit, addOf, measure, out, scaleOf } from './damage.ts';
import { forget, ghostOf, haunt } from './ghosts.ts';
import { healActor, stepHeal } from './heal.ts';
import { blankState, EPS, isBig } from './state.ts';
import { applyStatus, cleanse, findStatus, stepMods, stepStatuses } from './statuses.ts';
import { reach, stepZones } from './zones.ts';

/** Начальная скорость толчка на метр пути: nav гасит её как exp(−8t), весь путь это скорость / 8. */
const PUSH = 8;
const PUSH_MAX = 5;
const none = makeBlow({ tag: '' });

const blankHit = (): Hit => ({
  blow: none, source: 0, target: 0, via: 0, swing: 0, x: 0, z: 0, dirX: 0, dirZ: 0, index: 0,
  add: 0, cond: 0, mul: 1, critChance: 0, critMul: 1.5, crit: false, amount: 0, absorbed: 0, cancelled: false, secondary: false,
});

function setHit(h: Hit, blow: Blow, from: HitFrom, target: Id, x: number, z: number, index: number, secondary: boolean): void {
  const dx = x - from.x, dz = z - from.z, d = hypot(dx, dz);
  h.blow = blow; h.source = from.source; h.target = target; h.via = from.via ?? 0; h.swing = from.swing ?? 0;
  h.x = from.x; h.z = from.z; h.dirX = d > 0 ? dx / d : 0; h.dirZ = d > 0 ? dz / d : 0; h.index = index;
  h.add = h.cond = h.critChance = h.amount = h.absorbed = 0;
  h.mul = from.mul ?? 1; h.critMul = 1.5; h.crit = h.cancelled = false; h.secondary = secondary;
}

/** Рождённое в крючках удара (снаряд, зону, таймер) помечает sim, а своё поведение снаряда бьёт с его пометкой: здесь. */
function markShots(s: Sim): void {
  for (const [id, b] of Object.entries(s.reg.shots)) {
    const own = { ...b } as Record<string, unknown>;
    for (const [name, act] of Object.entries(b)) if (typeof act === 'function') own[name] = (it: Sim, shot: Shot, ...rest: unknown[]): void => {
      const was = it.w.chain;
      it.w.chain = Math.max(was, shot.chain || (shot.blow.secondary || shot.data.second === 1 ? 1 : 0));
      try { act.call(b, it, shot, ...rest); } finally { it.w.chain = was; }
    };
    s.reg.shots[id] = own as typeof b;
  }
}

// Ближайшие раньше, равные по id. Точка общая на модуль: сортировка мгновенная, вложенной не бывает.
const eye = { x: 0, z: 0 };
const away = (a: Actor): number => (a.x - eye.x) * (a.x - eye.x) + (a.z - eye.z) * (a.z - eye.z);
const byAway = (a: Actor, b: Actor): number => away(a) - away(b) || a.id - b.id;

function api(s: Sim): CombatApi {
  // Загрузка: сохранение выбрасывает нулевые прибавки. В новом мире состояния ещё нет.
  for (const g of s.w.mod.combat?.ghosts ?? []) g.mods = Object.assign(emptyMods(), g.mods);
  // Удар внутри крючка удара (шипы, эхо) берёт следующий объект.
  const hits: Hit[] = [], lists: Actor[][] = [];
  let hitDepth = 0, listDepth = 0;
  /**
   * w.chain: чьи крючки сейчас идут. Всё, что бьёт из крючков первичного удара, становится вторичным, а из крючков вторичного урона уже не выходит.
   * Тик не вешает и состояний: иначе огонь поджигал бы сам себя вечно. Таймеры, зоны и снаряды помнят chain рождения и бьют под ним же.
   */
  const { w } = s;
  const stopped = (blow: Blow): boolean => w.chain > 2 || (w.chain === 2 && blow.base !== 0);
  markShots(s);

  const bodyOf = (a: Actor): Actor => {
    const b = a.body ? s.actor(a.body) : null;
    return b && !b.dead ? b : a;
  };

  /** Замах погибшего не ударит, а то, что уже сработало, остаётся. */
  function quench(a: Actor): void {
    const act = a.action;
    if (!act) return;
    for (const z of s.w.zones) if (z.hitAt > 0 && (z.id === act.zone || (z.owner === a.id && z.swing !== 0 && z.swing === act.swing))) z.dead = true;
  }

  function die(target: Actor, h: Hit, source: Actor | null, paid: boolean): void {
    const hero = target.id === s.w.hero.id, was = w.chain;
    target.hp = 0;
    target.dead = !hero;
    // Предсмертный взрыв это своя атака погибшего, а не вторичный удар. Каждый гибнет один раз, цепочка конечна.
    if (!hero) quench(target);
    w.chain = 0;
    try {
      s.fire(target, 'died', h);
      if (hero) return;
      s.reg.mobs[target.def]?.died?.(s, target, h);
      if (source && source !== target && paid) {
        w.chain = h.secondary ? 2 : 1;
        s.fire(source, 'kill', h, target);
      }
    } finally { w.chain = was; }
    haunt(s, target);
    s.emit('kill', {
      source: h.source, target: target.id, def: target.def, rank: target.rank, weight: target.weight, kind: h.blow.kind, tag: h.blow.tag,
      reward: paid ? target.reward : 0, charge: paid ? target.charge : 0, power: target.power, x: target.x, z: target.z,
      elite: target.perks.filter((p) => p.id.startsWith('elite.')).map((p) => p.id),
    });
    // Общее здоровье: остальные гибнут вместе с ним, награда одна.
    for (const a of s.w.actors) if (a.body === target.id && a !== target && !a.dead) die(a, h, source, false);
  }

  function push(target: Actor, h: Hit): void {
    let far = h.blow.push;
    // Притянуть не дальше, чем вплотную к точке.
    if (far < 0) far = -Math.min(-far, Math.max(0, hypot(target.x - h.x, target.z - h.z) - target.r - 0.4));
    target.kx += h.dirX * far * PUSH;
    target.kz += h.dirZ * far * PUSH;
    const v = hypot(target.kx, target.kz), max = PUSH_MAX * PUSH;
    if (v > max) { target.kx *= max / v; target.kz *= max / v; }
  }

  function resolve(h: Hit, target: Actor, level: number, from: HitFrom): number {
    const { blow } = h, now = s.w.time, hero = target.id === s.w.hero.id, body = bodyOf(target);
    const direct = blow.kind !== 'status' && blow.kind !== 'zone';
    const warded = target.wardUntil > now || body.wardUntil > now;
    // Пропасть не увернёшь: передышка и перекат от падения не спасают, полная защита спасает.
    const fall = blow.tag === 'fall';
    if (warded || (direct && !fall && (target.safeUntil > now || body.safeUntil > now))) {
      h.cancelled = true;
      if (!direct) return 0;
      // Конец переката уже уязвим: спасла передышка после удара, а не уворот.
      const d = target.drive, rolling = !fall && d !== null && d.mode === 'dash' && d.ghost && d.t < HERO.dodge.safe;
      if (rolling) {
        s.fire(target, 'dodgeThrough', h);
        s.emit('dodgedThrough', { actor: target.id, source: h.source });
      }
      s.emit('blocked', { source: h.source, target: target.id, why: rolling ? 'dodge' : 'invulnerable', x: target.x, z: target.z });
      return 0;
    }
    const rare = blow.scale === 'percent' && isBig(body);
    if (rare && (body.data.percentAt ?? 0) > now + EPS) { h.cancelled = true; return 0; }
    const source = s.actor(from.source), striker = source ?? ghostOf(s, from.source), own = striker?.team === 'hero' && target.team === 'hero';
    w.chain = level;
    // Готовое число и доля здоровья прибавок не получают: они уже посчитаны.
    if (!own && blow.scale !== 'raw' && blow.scale !== 'percent') {
      // У снаряда прибавки запечены при пуске, крит и крючок остаются за живым хозяином.
      h.add = from.grown ? (from.add ?? 0) : striker ? addOf(striker.mods, blow) : 0;
      if (striker && !(from.grown && striker.dead)) {
        addCrit(h, striker.mods, striker.id === s.w.hero.id);
        s.fire(striker, 'dealing', h, target);
      }
    }
    const mulBefore = h.mul;
    s.fire(target, 'taking', h, source);
    if (h.cancelled) return 0;
    if (rare) body.data.percentAt = now + COMBAT.percentCaps.bigEvery;
    measure(s, h, from, striker, target, body, own, mulBefore);
    const { amount, status } = out;

    const holder = target.shield > 0 ? target : body;
    if (holder.shield > 0) {
      // Вспышка гасит щит врага целиком и бьёт в полную силу.
      const flash = blow.kind === 'flash' && target.team !== 'hero', gone = flash ? holder.shield : Math.min(holder.shield, amount);
      if (!flash) h.absorbed = gone;
      holder.shield -= gone;
      if (gone > 0) s.emit('shield', { target: holder.id, amount: gone, broken: holder.shield <= 0 });
    }
    // Ровно на порог: вычитание с округлением могло бы остановиться чуть выше, и фаза не сменилась бы.
    const left = Math.min(body.hp, Math.max(body.hpFloor, body.hp - (amount - h.absorbed)));
    h.amount = body.hp - left;
    body.hp = Math.max(0, left);
    // Дальше здоровье может упасть только во вложенном ударе, и гибель разберёт он сам.
    const fell = body.hp <= 0;
    if (direct && hero && amount > 0) target.safeUntil = Math.max(target.safeUntil, now + HERO.safeAfterHit);
    if (blow.push && !fell && !isBig(target)) push(target, h);
    s.emit('hit', {
      source: h.source, target: target.id, targetDef: target.def, tag: blow.tag, kind: blow.kind, element: blow.element, amount: h.amount, absorbed: h.absorbed,
      crit: h.crit, heavy: blow.heavy, secondary: h.secondary!, last: blow.last, x: target.x, z: target.z, dirX: h.dirX, dirZ: h.dirZ,
    });
    if (!fell) for (const spec of blow.statuses) applyStatus(s, target, spec, h.source, status);
    if (source && !own) s.fire(source, 'dealt', h, target);
    s.fire(target, 'taken', h, source);
    if (fell && body.hp <= 0) s.fire(body, 'lethal', h);
    if (fell && body.hp <= 0 && !body.dead) die(body, h, own ? null : source, true);
    return h.amount;
  }

  /** Последний land дошёл до цели: не увёрнут, не отражён, не упёрся в неуязвимость. */
  let landed = false;
  function land(target: Actor, blow: Blow, from: HitFrom, index: number): number {
    landed = false;
    if (stopped(blow) || !it.canHit(from.team, target, blow)) return 0;
    const was = w.chain, level = was >= 2 || blow.kind === 'status' ? 3 : was === 1 || blow.secondary || from.secondary ? 2 : 1;
    const h = (hits[hitDepth] ??= blankHit());
    setHit(h, blow, from, target.id, target.x, target.z, index, level > 1);
    hitDepth++;
    try {
      const amount = resolve(h, target, level, from);
      landed = !h.cancelled;
      return amount;
    } finally { hitDepth--; w.chain = was; }
  }

  /** Чей hit сейчас идёт: круг из него сам предмет снова не задевает, соседей задевает. */
  const busy: Id[] = [];
  function strikeProps(shape: Shape, x: number, z: number, face: number, blow: Blow, from: HitFrom): void {
    const { props } = s.w;
    for (let i = 0, n = props.length; i < n; i++) {
      const p = props[i], react = s.reg.props[p.def]?.hit;
      if (!react || p.dead || busy.includes(p.id) || from.hits?.includes(p.id) || !inside(shape, x, z, face, p.x, p.z, p.r)) continue;
      from.hits?.push(p.id);
      const h = (hits[hitDepth] ??= blankHit());
      setHit(h, blow, from, p.id, p.x, p.z, 0, w.chain > 0 || blow.secondary || from.secondary === true);
      if (blow.scale !== 'percent') h.amount = blow.base * (from.grown || scaleOf(s, blow, s.actor(from.source) ?? ghostOf(s, from.source), false)) * h.mul;
      hitDepth++;
      busy.push(p.id);
      try { react(s, p, h); } finally { hitDepth--; busy.pop(); }
    }
  }

  const it: CombatApi = {
    canHit: (team, target, blow) =>
      !target.dead && target.hp > 0 && target.layer !== 'under' && (target.layer !== 'air' || blow.hitsAir) && target.team !== 'none' && target.team !== team,
    bake: (blow, source) => ({ grown: scaleOf(s, blow, source, false), add: addOf(source.mods, blow) }),
    hit: (target, blow, from) => land(target, blow, from, from.index ?? 0),
    strike(shape, x, z, face, blow, from) {
      if (stopped(blow)) return 0;
      const list = (lists[listDepth] ??= []);
      listDepth++;
      try {
        s.near(x, z, reach(shape), list);
        let n = 0;
        // Удары героя проверяет его оружие. Подземному удару (ground) стена не помеха.
        const act = s.actor(from.source)?.action, through = from.team === 'hero' || (!!act && !!s.reg.attacks[act.id]?.ground);
        for (const a of list) if (it.canHit(from.team, a, blow) && !from.hits?.includes(a.id) && inside(shape, x, z, face, a.x, a.z, a.r) && (through || !walled(s, shape, x, z, face, a))) list[n++] = a;
        list.length = n;
        eye.x = from.x;
        eye.z = from.z;
        if (n > 1) list.sort(byAway);
        let count = 0;
        for (const a of list) {
          // Соседа мог убить вторичный удар по предыдущей цели.
          if (!it.canHit(from.team, a, blow)) continue;
          from.hits?.push(a.id);
          land(a, blow, from, (from.index ?? 0) + count);
          if (landed) count++;
        }
        strikeProps(shape, x, z, face, blow, from);
        return count;
      } finally { listDepth--; }
    },
    heal(target, amount, why) {
      // Вторичные удары не лечат, а зона лечит сама, кто бы её ни оставил.
      if (w.chain >= 2 && why !== 'potion' && why !== 'rest' && why !== 'zone') return 0;
      const body = bodyOf(target);
      if (body.dead || body.hp <= 0) return 0;
      const ctx = { amount, why };
      s.fire(target, 'healing', ctx);
      return healActor(s, body, ctx.amount, why);
    },
    status(target, spec, source, damage) { if (w.chain < 3) applyStatus(s, target, spec, source, damage); },
    cleanse: (target) => cleanse(s, target),
    has: (target, id) => findStatus(target, id) !== null,
    shield(target, amount, time) {
      // Слабый щит не сбивает сильный.
      if (amount < target.shield) return;
      target.shield = amount;
      target.shieldUntil = s.w.time + time;
    },
    kill(target, source, tag) {
      const body = bodyOf(target);
      if (body.dead || body.hp <= 0) return;
      const h = blankHit();
      setHit(h, makeBlow({ tag, kind: 'hazard', scale: 'raw', secondary: true, hitsAir: true }), { source, team: 'none', x: body.x, z: body.z }, body.id, body.x, body.z, 0, true);
      die(body, h, s.actor(source), true);
    },
  };
  return it;
}

/** Урон, состояния, лечение, зоны. */
export const combat: Module<'combat'> = {
  name: 'combat', api,
  start(s) { s.w.mod.combat = blankState(); },
  steps: { mods: stepMods, zones: stepZones, settle(s) { stepStatuses(s); stepHeal(s); forget(s); } },
};
