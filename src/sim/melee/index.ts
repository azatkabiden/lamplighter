import type { MeleeApi, Module, Sim } from '../../core/api.ts';
import type { Input } from '../../core/commands.ts';
import { blow, inside, shape, status, takePress } from '../../core/make.ts';
import { atan2, clamp, hypot } from '../../core/math.ts';
import type { Action, Actor, Blow, Shape } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { COMBAT, HERO } from '../../data/rules.ts';
import type { MeleeFamily } from '../../data/types.ts';
import { families } from './families.ts';

declare module '../../core/types.ts' {
  interface ModuleState {
    /** drawn: ближнее оружие уже в руке. hits: сколько врагов задела текущая серия. */
    melee: { drawn: boolean; hits: number };
  }
}

/** Время складывается из дробей: 30 шагов по 1/60 чуть меньше половины секунды. */
const EPS = 1e-9;

// Из данных собирается один раз: это не состояние мира.
const blows = new Map<string, Blow[]>();
function blowsOf(f: MeleeFamily): Blow[] {
  let list = blows.get(f.id);
  if (!list) {
    const { now, smolder, time } = f.numbers;
    list = f.hits.map((h, step) => {
      const last = step === f.hits.length - 1;
      return blow({
        tag: f.id, scale: 'melee', base: h.damage, area: true, step, last, heavy: f.id === 'hammer' && last,
        // Состояние считает от того, что дошло сразу, а в таблице доля от полного урона.
        statuses: smolder ? [status({ id: 'smolder', power: smolder / now, time })] : [],
      });
    });
    blows.set(f.id, list);
  }
  return list;
}

/** Площадь растёт как квадрат длины. */
function shapeOf(me: Actor, f: MeleeFamily, step: number, area: number): Shape {
  const h = f.hits[step], r = h.reach * Math.sqrt((1 + me.mods.area) * area) * (1 + me.mods.reach);
  return shape({ kind: h.shape, r, arc: h.arc });
}

const familyOf = (act: Action | null): MeleeFamily | null => (act && data.melee[act.id]) || null;

// ───────────── Доводка

/** Ближайший видимый враг в узком секторе вокруг прицела. */
function mark(s: Sim, me: Actor, reach: number, aim: number): Actor | null {
  const cone = shape({ kind: 'sector', r: reach * HERO.aimReach, arc: HERO.aimArc });
  let best: Actor | null = null, dist = 0;
  for (const a of s.near(me.x, me.z, cone.r)) {
    if (a.team !== 'foe' || a.layer !== 'ground' || (a.hidden && a.revealUntil <= s.w.time) || !inside(cone, me.x, me.z, aim, a.x, a.z, a.r)) continue;
    const d = hypot(a.x - me.x, a.z - me.z) - a.r;
    if (!best || d < dist || (d === dist && a.id < best.id)) { best = a; dist = d; }
  }
  return best;
}

/** Весь замах удар идёт за выбранным врагом, но не дальше сектора доводки от прицела. */
function follow(s: Sim, me: Actor, act: Action): void {
  const a = act.data.mark ? s.actor(act.data.mark) : null;
  if (!a || a.dead || !inside(shape({ kind: 'sector', r: HERO.aimReach * act.data.reach, arc: HERO.aimArc }), me.x, me.z, act.data.aim, a.x, a.z, a.r)) return;
  act.x = a.x;
  act.z = a.z;
  if (hypot(a.x - me.x, a.z - me.z) > 0.01) me.face = act.face = atan2(a.z - me.z, a.x - me.x);
}

// ───────────── Удар

/** over: секунды, на которые прошлый удар кончился раньше этого шага. Без них темп зависел бы от того, как удар ложится на шаги. */
function begin(s: Sim, me: Actor, f: MeleeFamily, over: number, assist: boolean): void {
  const h = s.w.hero, st = s.w.mod.melee;
  if (h.comboUntil < s.w.time) h.combo = 0;
  const step = h.combo % f.hits.length, { time, reach } = f.hits[step], dx = h.aimX - me.x, dz = h.aimZ - me.z;
  if (step === 0) st.hits = 0;
  const aim = hypot(dx, dz) > 0.1 ? atan2(dz, dx) : me.face;
  const act: Action = {
    id: f.id, step, phase: 'windup', t: 0, windup: time * f.touch, total: time, speed: 1 + me.mods.attackSpeed, held: 0, area: 1, power: 1, swing: s.newId(),
    face: aim, x: h.aimX, z: h.aimZ, zone: 0, data: { aim, reach: shapeOf(me, f, step, 1).r },
  };
  me.action = act;
  me.face = aim;
  if (assist) {
    act.data.mark = mark(s, me, act.data.reach, aim)?.id ?? 0;
    follow(s, me, act);
  }
  s.fire(me, 'swingStart', act);
  // Потолок общий: ускорить удар могла и черта.
  act.speed = clamp(act.speed, 0.1, 1 + COMBAT.caps.attackSpeed);
  if (st.drawn) act.t = over * act.speed;
  else {
    const late = Math.max(0, HERO.swapTouch * act.speed - act.windup);
    act.windup += late;
    act.total += late;
    st.drawn = true;
  }
  s.emit('swing', { actor: me.id, id: act.id, step, windup: act.windup / act.speed, total: act.total / act.speed, face: act.face });
}

function parry(s: Sim, me: Actor, wide: Shape, face: number): void {
  // Копия: поведение снаряда может породить новые.
  for (const shot of [...s.w.shots]) {
    if (shot.dead || !shot.parry || shot.team === me.team || !inside(wide, me.x, me.z, face, shot.x, shot.z, shot.r)) continue;
    shot.dead = true;
    s.reg.shots[shot.def]?.end?.(s, shot, 'parried');
    const owner = s.actor(shot.owner);
    if (owner) s.fire(owner, 'shotEnd', shot);
    s.emit('shotEnd', { shot: shot.id, def: shot.def, why: 'parried', x: shot.x, z: shot.z });
  }
}

/** Касание: swingTouch → удар (dealing, taking, dealt, taken, kill на каждую цель) → запас → событие → swingDone. */
function touch(s: Sim, me: Actor, act: Action, f: MeleeFamily): void {
  act.phase = 'tail';
  s.fire(me, 'swingTouch', act);
  const wide = shapeOf(me, f, act.step, act.area);
  act.data.reach = wide.r;
  parry(s, me, wide, act.face);
  const targets = s.combat.strike(wide, me.x, me.z, act.face, blowsOf(f)[act.step], { source: me.id, team: me.team, x: me.x, z: me.z, swing: act.swing, mul: act.power * (f.numbers.now ?? 1) });
  act.data.targets = targets;
  s.w.mod.melee.hits += targets;
  const ammo = data.ranged[s.hero.weapon('ranged')?.family ?? '']?.ammoPerSwing ?? 0;
  if (targets > 0 && ammo > 0) s.ranged.addAmmo(ammo);
  s.emit('touch', { actor: me.id, id: act.id, step: act.step, targets });
  s.fire(me, 'swingDone', act);
}

/** Удар состоялся: сам дошёл до конца или хвост прерван. Серия ждёт продолжения. */
function finish(s: Sim, me: Actor, act: Action, f: MeleeFamily): void {
  const h = s.w.hero, steps = act.step + 1;
  me.action = null;
  h.combo = steps % f.hits.length;
  h.comboUntil = s.w.time + HERO.comboReset;
  s.fire(me, 'swingEnd', act);
  if (steps === f.hits.length) s.fire(me, 'comboEnd', { id: f.id, steps, hits: s.w.mod.melee.hits });
}

function step(s: Sim, dt: number, input: Input): void {
  const h = s.w.hero, me = s.hero.actor(), act = me.action, f = familyOf(act), now = s.w.time;
  if (me.hp <= 0 || me.tempo === 0 || h.downUntil > now) return;
  if (act && data.ranged[act.id]) s.w.mod.melee.drawn = false;
  let over = 0;
  if (act && f) {
    act.t += dt * act.speed * me.tempo;
    if (act.phase !== 'tail') {
      follow(s, me, act);
      if (h.held.melee) { act.held += dt * me.tempo; s.fire(me, 'swingHold', act); }
      if (act.t >= act.windup - EPS) touch(s, me, act, f);
    }
    // Крючок мог убить героя или снять удар.
    if (me.action !== act || act.phase !== 'tail' || act.t < act.total - EPS || me.hp <= 0) return;
    over = Math.max(0, act.t - act.total) / act.speed;
    finish(s, me, act, f);
  }
  const item = s.hero.weapon('melee'), rolling = me.drive !== null && me.drive.t < me.drive.time;
  if (item && !me.action && !rolling && me.restUntil <= now && (takePress(h, 'melee', now) || h.held.melee)) begin(s, me, data.melee[item.family], over, input.assist);
}

const api = (s: Sim): MeleeApi => ({
  busy: () => familyOf(s.hero.actor().action) !== null,
  cancel(why) {
    const h = s.w.hero, me = s.hero.actor(), act = me.action, f = familyOf(act), tail = act?.phase === 'tail';
    // Вспышка мгновенна и начатому замаху не мешает.
    if (act && f && (tail || why !== 'flash')) {
      // Хвост прерывают только перекат и вспышка, поэтому новое оружие дожидается его конца.
      if (tail && why === 'swap') me.restUntil = s.w.time + (act.total - act.t) / act.speed;
      if (tail && me.hp > 0) finish(s, me, act, f);
      else me.action = null;
    }
    if (why === 'swap') s.w.mod.melee.drawn = false;
    if (why !== 'flash') h.combo = h.comboUntil = 0;
  },
});

/** Ближний бой героя: серии, замах, касание, хвост. */
export const melee: Module<'melee'> = {
  name: 'melee', api,
  start(s) { s.w.mod.melee = { drawn: true, hits: 0 }; },
  steps: { act: step },
  on: {
    shot(s, e) { if (e.owner === s.w.hero.id && data.ranged[e.def]) s.w.mod.melee.drawn = false; },
  },
  content: families,
};
