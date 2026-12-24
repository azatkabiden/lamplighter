import type { AttackBehaviour, Sim } from '../../core/api.ts';
import type { PerkBehaviour } from '../../core/hooks.ts';
import { atan2, hypot } from '../../core/math.ts';
import type { Action, Actor, Id, Vec, Zone } from '../../core/types.ts';
import { FOREVER } from '../../core/types.ts';
import { DIFFICULTY } from '../../data/rules.ts';
import { kitOf, mindOf, short } from './mind.ts';
import type { Echo, Mind } from './mind.ts';
import { inView } from './view.ts';

export const SEATS = { melee: 3, ranged: 2 };
type Seat = keyof typeof SEATS;
/** Сверх мест подходят ещё двое ближних: пока кто-то идёт сквозь толпу, место не пустует. Бить сверх мест они не начнут. */
const SPARE = { melee: 2, ranged: 0 };
/** Сколько живёт право на атаку. */
const TURN = 3;
const EPS = 1e-9;

// ───────────── Очередь

const isFoe = (s: Sim, a: Actor): boolean => a.team === 'foe' && !a.dead && a.id !== s.w.hero.id;

/** Сколько бьёт, а с walking ещё и сколько получили право, но идут. */
function taken(s: Sim, seat: Seat, except: Actor, walking: boolean): number {
  let n = 0;
  for (const a of s.w.actors) {
    if (a === except || !isFoe(s, a)) continue;
    const m = s.w.mod.ai.minds[a.id];
    if (a.action ? s.reg.attacks[a.action.id].seat === seat : walking && m && m.turn > s.w.time && m.seat === seat) n++;
  }
  return n;
}

/** Все места заняты бьющими: подошедший запасной ударить пока не может. */
export const full = (s: Sim, me: Actor, seat: Seat): boolean => taken(s, seat, me, false) >= SEATS[seat];

/** Встать в очередь. Каким ударом бить, решает сразу: подходить надо на его длину. */
export function queue(s: Sim, m: Mind, seat: Seat): void {
  m.since ||= m.struckAt || short(s.w.time);
  if (m.want < 0) m.want = m.since;
  m.seat = seat;
}
export function leaveQueue(m: Mind | undefined): void { if (m) { m.want = -1; m.turn = 0; } }

const line: { melee: Actor[]; ranged: Actor[] } = { melee: [], ranged: [] };
const used = { melee: 0, ranged: 0, free: 0 };

/** Кто сейчас идёт бить: ждущие уступают им дорогу. Собирается заново каждый шаг. */
export const going: Actor[] = [];
/** Кто-то не может пробиться к герою: когда бил самый голодный из них, FOREVER — таких нет. Недавно бившие отступают и освобождают проход. */
export const jam = { since: FOREVER };
/** Толпа расступается после стольких неудач подряд или стольких секунд без удара рядом с героем. Бивший меньше sated секунд назад ждёт. */
const PARDON = { missed: 2, wait: 6, near: 9, sated: 4 };

/** Раздать свободные места тем, кто ждёт дольше. */
export function giveTurns(s: Sim): void {
  const now = s.w.time, { minds } = s.w.mod.ai;
  going.length = line.melee.length = line.ranged.length = used.melee = used.ranged = 0;
  jam.since = FOREVER;
  for (const a of s.w.actors) {
    if (!isFoe(s, a)) continue;
    if (a.action) { used[s.reg.attacks[a.action.id].seat]++; continue; }
    const m = minds[a.id];
    if (!m) continue;
    if (a.ai.state === 'chase' && m.struckAt < jam.since && (m.missed >= PARDON.missed || now - m.struckAt > PARDON.wait) && kitOf(s, a.def).attacks[0]?.seat === 'melee') {
      const t = s.ai.target(a);
      if (t && hypot(t.x - a.x, t.z - a.z) < PARDON.near) jam.since = m.struckAt;
    }
    if (!m.seat) continue;
    if (m.turn > now) { used[m.seat]++; if (m.seat === 'melee') going.push(a); continue; }
    if (m.turn > 0) {
      // Не дошёл из-за толпы: место в очереди прежнее. Раз за разом не доходит: в конец.
      m.turn = 0; m.pick = -1;
      if (++m.missed > 3) m.since = short(now);
      m.want = m.since;
    }
    if (m.want >= 0) line[m.seat].push(a);
  }
  give(s, 'melee');
  give(s, 'ranged');
}
function give(s: Sim, seat: Seat): void {
  const list = line[seat], now = s.w.time, { minds } = s.w.mod.ai;
  let free = SEATS[seat] + SPARE[seat] - used[seat];
  if (free <= 0 || !list.length) return;
  // Проход занят: недавно бивший уступает, пока другие не пробились.
  if (seat === 'melee' && jam.since < FOREVER) for (let i = list.length - 1; i >= 0; i--) if (now - minds[list[i].id].struckAt < PARDON.sated) list.splice(i, 1);
  list.sort((a, b) => minds[a.id].want - minds[b.id].want || a.id - b.id);
  for (; free > 0 && list.length; free--) {
    let i = 0;
    // Тьма: охотнее бьют вместе разные виды, но никого не обходят дольше двух секунд.
    if (s.difficulty.rules() === 'dark' && now - minds[list[0].id].want < 2) {
      const other = list.findIndex((a) => !s.w.actors.some((o) => o.def === a.def && isFoe(s, o) && (o.action || minds[o.id]?.turn > now)));
      if (other > 0) i = other;
    }
    minds[list[i].id].turn = short(now + TURN);
    list.splice(i, 1);
  }
}

function seated(s: Sim, me: Actor, seat: Seat): boolean {
  const m = mindOf(s, me);
  if (m.turn > s.w.time && m.seat === seat) return taken(s, seat, me, false) < SEATS[seat];
  const ahead = s.w.actors.some((a) => {
    const o = s.w.mod.ai.minds[a.id];
    return o && a !== me && isFoe(s, a) && !a.action && o.seat === seat && o.want >= 0 && o.turn === 0;
  });
  if (!ahead && taken(s, seat, me, true) < SEATS[seat]) return true;
  queue(s, m, seat);
  return false;
}

// ───────────── Атака

/** Тьма: замах короче на 15%, но не ниже 0,35 с. */
function windupOf(s: Sim, me: Actor, a: AttackBehaviour): number {
  const { windup: k, minWindup } = DIFFICULTY[s.difficulty.rules()], own = me.team === 'foe' && me.rank !== 'boss';
  return (own ? Math.max(Math.min(a.windup, minWindup), a.windup * k) : a.windup) * (1 + me.mods.windup);
}

/** Начать атаку. Отказ: занят, отдыхает, за краем экрана, нет места в очереди. */
export function attack(s: Sim, me: Actor, id: string, at?: Vec): boolean {
  const a = s.reg.attacks[id], target = at ?? s.ai.target(me);
  if (!a) throw new Error(`Нет атаки ${id}`);
  if (me.action || me.dead || me.tempo === 0 || !target || me.ai.state === 'scatter') return false;
  if (a.seat !== 'free' && me.restUntil > s.w.time) return false;
  // Босс всегда на своей арене, и камера там отъезжает.
  if (me.team === 'foe' && me.rank !== 'boss') {
    if (!inView(s, me.x, me.z)) return false;
    if (a.seat === 'ranged' && hypot(target.x - me.x, target.z - me.z) > s.w.env.shootRange) return false;
    if (a.seat !== 'free' && !seated(s, me, a.seat)) return false;
  }
  const m = mindOf(s, me);
  leaveQueue(m);
  m.missed = m.since = m.hideAt = m.rolls = m.still = m.asideUntil = 0;
  m.pick = -1;
  m.struckAt = short(s.w.time);
  const windup = windupOf(s, me, a);
  begin(s, me, a, { id, step: 0, phase: 'windup', t: 0, windup, total: windup + a.tail, speed: 1, held: 0, area: 1, power: 1, swing: s.newId(), face: atan2(target.z - me.z, target.x - me.x), x: target.x, z: target.z, zone: 0, data: {} });
  return true;
}

function begin(s: Sim, me: Actor, a: AttackBehaviour, act: Action): void {
  me.action = act;
  me.face = act.face;
  me.move.mode = 'stay';
  if (me.hidden) me.revealUntil = Math.max(me.revealUntil, s.w.time + act.windup + 1);
  s.fire(me, 'swingStart', act);
  warn(s, me, a, act);
  a.start?.(s, me, act);
}

/** Предупреждение: зона на земле и событие со звуком. */
function warn(s: Sim, me: Actor, a: AttackBehaviour, act: Action): void {
  if (a.warn) {
    const p = a.atTarget ? act : me, hitAt = s.w.time + act.windup;
    act.zone = s.addZone({ def: 'warn', owner: me.id, team: me.team, x: p.x, z: p.z, face: act.face, shape: a.warn, hitAt, until: hitAt + 0.5, swing: act.swing }).id;
  }
  s.emit('windup', { actor: me.id, def: me.def, id: act.id, time: act.windup, x: me.x, z: me.z });
}

/** Не сработавшие зоны идут вместе с атакой, даже если время врага замедлили. Сработавшие живут обычным временем. */
function pace(s: Sim, act: Action, rate: number): void {
  for (const z of s.w.zones) if (z.swing === act.swing) z.tempo = z.hitAt > 0 ? rate : 1;
}
/** Зона замаха едет с врагом, а начался рывок: стоит. */
function followZone(s: Sim, me: Actor, act: Action, a: AttackBehaviour, rate: number): void {
  pace(s, act, rate);
  for (const z of s.w.zones) if (z.swing === act.swing && z.hitAt > 0) z.until = Math.max(z.until, s.w.time + 0.5);
  if (me.drive) act.data.fixed = 1;
  const zone = a.atTarget || act.data.fixed ? null : s.zone(act.zone);
  if (zone) { zone.x = me.x; zone.z = me.z; zone.face = act.face; }
}

/** Закрыт ли стеной от середины удара: не видно ни середины тела, ни боков. Низкая стена тоже держит. Так же бьёт герой (sim/melee). */
function walled(s: Sim, x: number, z: number, o: Actor): boolean {
  const dx = o.x - x, dz = o.z - z, d = hypot(dx, dz), k = d > 0 ? (0.8 * o.r) / d : 0;
  return ![0, k, -k].some((n) => s.nav.ray(x, z, o.x - dz * n, o.z + dx * n, true) === 1);
}
/** Кого зона накрыла, но стена закрыла: могла вырасти уже во время замаха. */
function covered(s: Sim, me: Actor, zone: Zone): Id[] {
  const list: Id[] = [];
  for (const o of s.near(zone.x, zone.z, Math.max(zone.shape.r, zone.shape.len) + zone.shape.w)) if (o.team !== me.team && walled(s, zone.x, zone.z, o)) list.push(o.id);
  return list;
}

/** Полоса рывка живёт вместе с ним, даже если его замедлили. */
function keepLane(s: Sim, me: Actor, act: Action): void {
  const zone = s.zone(act.zone);
  if (!zone?.data.run) return;
  if (me.drive) zone.until = Math.max(zone.until, s.w.time + 0.1); else zone.dead = true;
}

/** Удар: свой touch или blow по нарисованной зоне. */
function land(s: Sim, me: Actor, a: AttackBehaviour, act: Action): void {
  act.phase = 'tail';
  const zone = s.zone(act.zone);
  s.fire(me, 'swingTouch', act);
  let targets = 0;
  const { drive } = me;
  if (a.touch) a.touch(s, me, act);
  else if (a.blow && zone) targets = s.combat.strike(zone.shape, zone.x, zone.z, zone.face, a.blow, { source: me.id, team: me.team, x: me.x, z: me.z, swing: act.swing, mul: act.power, hits: a.ground ? null : covered(s, me, zone) });
  // Удар начал рывок: полоса лежит, пока он опасен.
  if (zone && me.drive?.mode === 'dash' && me.drive !== drive) zone.data.run = 1; else if (zone) zone.dead = true;
  act.data.targets = targets;
  s.fire(me, 'swingDone', act);
  s.emit('touch', { actor: me.id, id: act.id, step: act.step, targets });
}

export function progress(s: Sim, me: Actor, act: Action, dt: number): void {
  const a = s.reg.attacks[act.id], rate = me.tempo * act.speed;
  if (act.phase === 'windup') {
    followZone(s, me, act, a, rate);
    if (rate <= 0) return;
    act.t += dt * rate;
    a.windupStep?.(s, me, act, dt);
    if (me.action === act && !me.dead && act.t >= act.windup - EPS) land(s, me, a, act);
    return;
  }
  pace(s, act, rate);
  keepLane(s, me, act);
  if (rate <= 0) return;
  // «Быстрый» ускоряет хвост и передышку, замах не меняется.
  const haste = 1 + Math.max(0, Math.min(0.5, me.mods.attackSpeed));
  act.t += dt * rate * haste;
  a.tailStep?.(s, me, act, dt);
  if (me.action !== act || act.t < act.total - EPS) return;
  pace(s, act, 1);
  // Связка: end сразу начинает следующий удар на том же месте в очереди.
  if (a.seat !== 'free') { const m = mindOf(s, me); m.seat = a.seat; m.turn = short(s.w.time + 0.01); }
  me.action = null;
  a.end?.(s, me, act);
  s.fire(me, 'swingEnd', act);
  leaveQueue(s.w.mod.ai.minds[me.id]);
  if (!me.action) me.restUntil = Math.max(me.restUntil, s.w.time + (0.8 + 0.8 * s.rnd('ai')) / haste);
}

// ───────────── Срыв и повтор

/** Замах сорван: cancel атаки, гаснут её зоны, которые ещё не ударили, и её будущее эхо. */
export function drop(s: Sim, me: Actor, act: Action): void {
  if (act.phase !== 'tail') s.reg.attacks[act.id].cancel?.(s, me, act);
  for (const z of s.w.zones) if (z.id === act.zone || (z.swing === act.swing && z.hitAt > 0)) z.dead = true;
  pace(s, act, 1);
}
export function interrupt(s: Sim, me: Actor): void {
  const act = me.action;
  if (!act) return;
  me.action = null;
  if (act.phase !== 'tail') s.w.mod.ai.echoes = s.w.mod.ai.echoes.filter((e) => e.of !== act.swing || e.go);
  drop(s, me, act);
  s.emit('interrupted', { actor: me.id, id: act.id });
  leaveQueue(s.w.mod.ai.minds[me.id]);
  // Иначе сбитый мелкий начал бы новый замах в тот же миг.
  me.restUntil = Math.max(me.restUntil, s.w.time + 0.5);
}

export function repeat(s: Sim, me: Actor, act: Action, delay: number): void {
  const copy: Action = { ...act, phase: 'windup', t: 0, swing: s.newId(), zone: 0, data: {} };
  s.w.mod.ai.echoes.push({ owner: me.id, of: act.swing, at: s.w.time + delay, go: 0, act: copy });
}

/** Эхо занятого зовёт крючки атаки ради её зон, но тело занято: ни поворота, ни рывка. */
function aside(me: Actor, run: () => void): void {
  const { face, drive, action } = me;
  run();
  me.face = face; me.drive = drive; me.action = action;
}

/** Свободный враг повторяет атаку целиком. Занятый продолжает своё, а эхо идёт само: зона видна, удар настоящий. */
export function stepEchoes(s: Sim, dt: number): void {
  const list = s.w.mod.ai.echoes;
  if (!list.length) return;
  const over = new Set<Echo>();
  for (const e of [...list]) {
    const me = s.actor(e.owner), act = e.act, a = s.reg.attacks[act.id];
    if (!me || me.dead || (!e.go && me.ai.state === 'scatter')) { if (me && e.go) drop(s, me, act); over.add(e); continue; }
    if (!e.go) {
      if (e.at > s.w.time || me.tempo === 0) continue;
      if (!me.action && !me.drive) { begin(s, me, a, act); over.add(e); continue; }
      e.go = 1;
      aside(me, () => { me.face = act.face; warn(s, me, a, act); a.start?.(s, me, act); });
      continue;
    }
    if (act.phase === 'windup') {
      followZone(s, me, act, a, me.tempo * act.speed);
      act.t += dt * me.tempo * act.speed;
      if (me.tempo > 0) aside(me, () => a.windupStep?.(s, me, act, dt));
      if (act.t < act.windup - EPS) continue;
      // Удар в точку: касание считается оттуда, где нарисована зона.
      const { x, z, drive } = me;
      if (a.atTarget) { me.x = act.x; me.z = act.z; }
      land(s, me, a, act);
      if (a.atTarget && me.drive === drive) { me.x = x; me.z = z; }
    } else {
      pace(s, act, me.tempo * act.speed);
      keepLane(s, me, act);
      act.t += dt * me.tempo * act.speed;
      a.tailStep?.(s, me, act, dt);
      if (act.t >= act.total - EPS) { pace(s, act, 1); over.add(e); }
    }
  }
  s.w.mod.ai.echoes = s.w.mod.ai.echoes.filter((e) => !over.has(e));
}

/** Удар сбивает замах: мелкому любой в первые 60%, обычному с базой от 25 не чаще раза в 3 с. Остальных прерывает только оглушение. */
export const flinch: PerkBehaviour = {
  taken(s, me, _perk, hit) {
    const act = me.action, kind = hit.blow.kind;
    if (!act || act.phase !== 'windup' || me.rank !== 'plain' || me.weight === 'heavy' || kind === 'status' || kind === 'zone') return;
    if (me.data.guarded === s.w.tick) return;
    if (me.weight === 'small') { if (act.t <= act.windup * 0.6) interrupt(s, me); return; }
    const m = mindOf(s, me);
    if (hit.blow.base < 25 || m.steadyUntil > s.w.time) return;
    m.steadyUntil = short(s.w.time + 3);
    interrupt(s, me);
  },
};
