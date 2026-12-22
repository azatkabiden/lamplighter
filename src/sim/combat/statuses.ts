import type { Sim } from '../../core/api.ts';
import { blow, status } from '../../core/make.ts';
import { clamp } from '../../core/math.ts';
import type { Actor, Id, Mods, Status, StatusId, StatusSpec } from '../../core/types.ts';
import { DT } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { FOES } from '../../data/rules.ts';
import { BIG_SLOW } from '../../data/statuses.ts';
import { capMods } from './damage.ts';
import { EPS, isBig } from './state.ts';

const T = data.statuses, POISON_MAX = T.poison.max, COLD_MAX = T.cold.max;
const TICK = 0.5;

const dot = (id: StatusId, element: 'fire' | 'poison') => blow({ tag: `status.${id}`, kind: 'status', element, scale: 'raw', base: 1, secondary: true, hitsAir: true });
const ticks: Partial<Record<StatusId, ReturnType<typeof dot>>> = { fire: dot('fire', 'fire'), poison: dot('poison', 'poison'), smolder: dot('smolder', 'fire') };
const freeze = status({ id: 'frozen' });

export function findStatus(a: Actor, id: StatusId): Status | null {
  for (const st of a.statuses) if (st.id === id) return st;
  return null;
}
const say = (s: Sim, a: Actor, id: StatusId, stacks: number): void => s.emit('status', { target: a.id, status: id, stacks, on: stacks > 0 });

function drop(s: Sim, a: Actor, st: Status): void {
  a.statuses.splice(a.statuses.indexOf(st), 1);
  // Замедлений и тлений бывает несколько: конец один, с последним.
  if (!findStatus(a, st.id)) say(s, a, st.id, 0);
}

/** Замедления живут рядом, действует сильнейшее: слабое, но долгое своё ещё отработает. Лишнее, что и слабее и короче другого, не хранится. */
function putSlow(s: Sim, a: Actor, until: number, power: number, source: Id, scripted: boolean): void {
  const known = findStatus(a, 'slow') !== null;
  for (let i = a.statuses.length - 1; i >= 0; i--) {
    const old = a.statuses[i];
    if (old.id !== 'slow') continue;
    if (old.power >= power && old.until >= until) return;
    if (old.power <= power && old.until <= until) a.statuses.splice(i, 1);
  }
  a.statuses.push({ id: 'slow', stacks: 1, until, power, source, nextTick: 0, scripted });
  if (!known) say(s, a, 'slow', 1);
}

/** Одно состояние каждого вида, кроме тления и замедления. */
function put(s: Sim, a: Actor, id: StatusId, time: number, power: number, stacks: number, source: Id, scripted: boolean): void {
  const until = s.w.time + time;
  if (id === 'slow') { putSlow(s, a, until, power, source, scripted); return; }
  const old = id === 'smolder' ? null : findStatus(a, id);
  if (!old) {
    a.statuses.push({ id, stacks, until, power, source, nextTick: s.w.time + TICK - earlyOf(a), scripted });
    say(s, a, id, stacks);
    return;
  }
  const had = old.stacks;
  if (id === 'fire') {
    // Остаётся сильнейшее: слабое не продлевает сильное.
    if (power < old.power) return;
    old.until = power > old.power ? until : Math.max(old.until, until);
    old.power = power;
    old.source = source;
  } else if (id === 'poison') {
    // Сила заряда средняя: один тяжёлый удар и три слабых не равны четырём тяжёлым.
    const kept = Math.min(old.stacks, POISON_MAX - Math.min(stacks, POISON_MAX - 1)), total = Math.min(POISON_MAX, old.stacks + stacks);
    const fresh = old.stacks + stacks <= POISON_MAX ? (old.power * old.stacks + power * stacks) / total : Math.max(old.power, (old.power * kept + power * (total - kept)) / total);
    old.power = fresh;
    old.stacks = total;
    old.until = Math.max(old.until, until);
    old.source = source;
  } else {
    old.until = Math.max(old.until, until);
    if (id === 'cold') old.stacks = Math.min(COLD_MAX, old.stacks + stacks);
    old.source = source;
    old.scripted ||= scripted;
  }
  // Продление без перемены не событие: лужа продлевает яд дважды в секунду.
  if (old.stacks !== had) say(s, a, id, old.stacks);
}

function picky(s: Sim, a: Actor): boolean {
  for (const p of a.perks) if (s.reg.perks[p.id].statusOn) return true;
  return false;
}

export function applyStatus(s: Sim, a: Actor, given: StatusSpec, source: Id, damage: number): void {
  if (a.dead || a.hp <= 0) return;
  // Крючки меняют описание, а given общее у всех ударов.
  const spec = picky(s, a) ? { ...given } : given;
  if (spec !== given) s.fire(a, 'statusOn', spec);
  if (spec.chance <= 0 || (spec.chance < 1 && s.rnd('combat') >= spec.chance)) return;
  const { id, scripted } = spec, hero = a.id === s.w.hero.id, big = isBig(a);
  // На герое не действует совсем, сколько бы ни просили.
  if (hero && T[id].heroTime === 0) return;
  let time = spec.time || (hero ? T[id].heroTime : T[id].time);
  const short = id === 'chill-immune' || id === 'light' ? 1 : 1 - Math.min(0.9, a.mods.statusTime);
  if (id === 'fire') put(s, a, id, time * short, spec.power ? (spec.power * damage) / time : (T.fire.power / T.fire.time) * damage, 1, source, scripted);
  else if (id === 'smolder') put(s, a, id, time * short, ((spec.power || T.smolder.power) * damage) / time, 1, source, scripted);
  else if (id === 'poison') put(s, a, id, time * short, (spec.power || T.poison.power) * damage, clamp(spec.stacks, 1, POISON_MAX), source, scripted);
  else if (id === 'slow') put(s, a, id, time * short, spec.power || T.slow.power, 1, source, scripted);
  else if (id === 'cold') {
    if (findStatus(a, 'chill-immune')) return;
    put(s, a, id, time * short, 0, clamp(spec.stacks, 1, COLD_MAX), source, scripted);
    const now = findStatus(a, 'cold')!;
    if (now.stacks < COLD_MAX) return;
    drop(s, a, now);
    applyStatus(s, a, freeze, source, 0);
  } else if (id === 'frozen') {
    if (!scripted && findStatus(a, 'chill-immune')) return;
    time *= short;
    if (big && !scripted) put(s, a, 'slow', time, BIG_SLOW, 1, source, false);
    else put(s, a, id, time, 0, 1, source, scripted);
    put(s, a, 'chill-immune', time + T['chill-immune'].time, 0, 1, source, false);
    // Сразу, а не по событию: иначе замах, которому пора бить в этом шаге, успеет.
    if (!hero && (!big || scripted)) s.ai.interrupt(a);
  } else if (id === 'stun') {
    if (!scripted && big) { put(s, a, 'slow', time * short, BIG_SLOW, 1, source, false); return; }
    if (!scripted) {
      const d = a.data;
      d.stuns = d.stunAt !== undefined && s.w.time - d.stunAt < T.stun.numbers.window ? d.stuns + 1 : 0;
      d.stunAt = s.w.time;
      time *= a.rank === 'elite' ? FOES.elite.stun : 1;
      for (let i = 0; i < d.stuns; i++) time *= T.stun.numbers.half;
    }
    put(s, a, id, time * short, 0, 1, source, scripted);
    s.ai.interrupt(a);
  } else put(s, a, id, time, spec.power, 1, source, scripted);
}

/** Снимает вредное. Невосприимчивость к холоду остаётся. */
export function cleanse(s: Sim, a: Actor): void {
  for (let i = a.statuses.length - 1; i >= 0; i--) if (a.statuses[i].id !== 'chill-immune') drop(s, a, a.statuses[i]);
}

/** По именам, а не циклом по STATS: на сотне врагов это втрое быстрее. Полноту сверяет тест. */
function clear(m: Mods): Mods {
  m.damage = m.meleeDamage = m.rangedDamage = m.areaDamage = m.flashDamage = m.artifactDamage = m.attackSpeed =
  m.shotSpeed = m.critChance = m.critMul = m.area = m.reach = m.health = m.taken =
  m.move = m.attackMove = m.light = m.dodgeRate = m.dodgeFlat = m.potionFlat = m.artifactRate =
  m.flashGain = m.flashFlat = m.ammo = m.statusTime = m.potionFull = m.regen = m.sparkHeal =
  m.embers = m.windup = m.steady = 0;
  return m;
}

export function stepMods(s: Sim): void {
  const { env } = s.w, potion = data.potions[s.w.profile.potion]?.numbers.cooldown ?? 0;
  for (const a of s.w.actors) {
    if (a.dead) continue;
    const m = clear(a.mods);
    a.tempo = a.team !== 'foe' ? 1 : isBig(a) ? env.bossTempo : env.foeTempo;
    let slow = 0;
    for (const st of a.statuses) {
      if (st.id === 'stun' || st.id === 'frozen') a.tempo = 0;
      else if (st.id === 'slow') slow = Math.max(slow, st.power);
      else if (st.id === 'cold') slow = Math.max(slow, T.cold.power * st.stacks);
    }
    if (a.perks.length) s.fire(a, 'mods', m);
    capMods(m, potion);
    // После потолка: иначе избыток бега съедал бы замедление.
    m.move -= slow;
    if (a.perks.length) s.fire(a, 'step', DT);
  }
}

const from = { source: 0, team: 'foe' as 'foe' | 'hero', x: 0, z: 0, mul: 0 };
function burn(s: Sim, a: Actor, id: StatusId, source: Id, amount: number): void {
  if (amount <= 0 || a.dead) return;
  from.source = source;
  from.team = a.team === 'hero' ? 'foe' : 'hero';
  from.x = a.x;
  from.z = a.z;
  from.mul = amount;
  s.combat.hit(a, ticks[id]!, from);
}

/**
 * Сколько секунд урона пора заплатить. Срок не кратен тику: остаток платится в конце, итог точный.
 * Тик платит вперёд на early: у каждого существа свой сдвиг, и сотня подожжённых одним взмахом не бьётся в один шаг.
 */
function due(st: Status, early: number, now: number): number {
  let time = 0;
  if (st.nextTick <= now) {
    time = Math.min(TICK, st.until - st.nextTick - early + TICK);
    st.nextTick += TICK;
  }
  if (st.until <= now) time += Math.max(0, st.until - (st.nextTick + early - TICK));
  return Math.max(0, time);
}
const earlyOf = (a: Actor): number => (a.id % 6) / 30;

export function stepStatuses(s: Sim): void {
  const now = s.w.time + EPS;
  for (const a of s.w.actors) {
    if (a.dead) continue;
    if (a.shield > 0 && a.shieldUntil <= now) a.shield = 0;
    // Тления одного хозяина, совпавшие по времени, бьют одним ударом: число на экране одно, итог тот же.
    let smolder = 0, by = 0, over = false;
    // Тик может добавить или снять состояние, поэтому длина читается заново.
    for (let i = 0; i < a.statuses.length && !a.dead; i++) {
      const st = a.statuses[i];
      if (st.until <= now) over = true;
      else if (st.nextTick > now) continue;
      if (!ticks[st.id]) continue;
      const amount = st.power * st.stacks * due(st, earlyOf(a), now);
      if (st.id !== 'smolder') { burn(s, a, st.id, st.source, amount); continue; }
      if (by !== st.source) { burn(s, a, 'smolder', by, smolder); smolder = 0; by = st.source; }
      smolder += amount;
    }
    burn(s, a, 'smolder', by, smolder);
    if (!over) continue;
    let n = 0, smoldered = false, slowed = false;
    for (const st of a.statuses) {
      if (st.until > now) a.statuses[n++] = st;
      else if (st.id === 'smolder') smoldered = true;
      else if (st.id === 'slow') slowed = true;
      else say(s, a, st.id, 0);
    }
    a.statuses.length = n;
    if (smoldered && !findStatus(a, 'smolder')) say(s, a, 'smolder', 0);
    if (slowed && !findStatus(a, 'slow')) say(s, a, 'slow', 0);
  }
}
