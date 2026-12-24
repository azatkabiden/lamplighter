import type { Sim } from '../../core/api.ts';
import type { EventMap } from '../../core/events.ts';
import { inside, shape } from '../../core/make.ts';
import { clamp, hypot } from '../../core/math.ts';
import type { Actor, Prop, Shot } from '../../core/types.ts';
import { data } from '../../data/index.ts';

type Why = EventMap['shotEnd']['why'];

/**
 * Необязательные поля shot.data, которые понимает полёт:
 * back: долетев, возвращается к хозяину; wait: столько секунд висит перед возвратом; speed: скорость возврата (ставит fire);
 * part: доля полного запаса, которую вернёт ловля, paid: сколько это зарядов, осколкам их не передавать; full: полный урон выстрела в долях base, если это не 1 (диск туда и обратно: 2);
 * area: радиус взрыва при падении; radius: на сколько отскакивает к соседу;
 * seek: на сколько метров свернёт на обратном пути к последнему раненому, prey: кто он;
 * share: доля урона после отскока, такой отскок вторичный; clean: сколько первых отскоков идут без потери.
 */
const RADIUS = data.ranged.disc.numbers.radius;
const EPS = 1e-6;

// ───────────── Встречи на отрезке

/**
 * Доля шага, на которой круги радиусов в сумме R сойдутся, −1: мимо. (x, z) место снаряда относительно цели, (dx, dz) их сближение за шаг.
 * Начал внутри круга и улетает: мимо, если не из самого тела (body).
 */
export function meet(x: number, z: number, dx: number, dz: number, R: number, body: number): number {
  const dd = x * x + z * z, c = dd - R * R, b = x * dx + z * dz;
  if (c <= 0) return b < 0 || dd < body * body ? 0 : -1;
  if (b >= 0) return -1;
  const a = dx * dx + dz * dz, disc = b * b - a * c;
  if (disc < 0) return -1;
  const t = (-b - Math.sqrt(disc)) / a;
  return t <= 1 ? t : -1;
}

interface Contact { t: number; a: Actor | null; p: Prop | null }
// Черновики одного вызова, между шагами в них ничего нет.
const contacts: Contact[] = [], around: Actor[] = [], alive: Actor[] = [], solid: Prop[] = [], within: Actor[] = [];
/** Прямоугольники путей за шаг, по четыре числа на каждого из alive и solid. */
const aliveBox: number[] = [], solidBox: number[] = [];

/** Раньше встреченный идёт раньше. Их почти всегда не больше двух. */
function note(t: number, a: Actor | null, p: Prop | null): void {
  let i = contacts.length;
  for (; i > 0 && contacts[i - 1].t > t; i--) contacts[i] = contacts[i - 1];
  contacts[i] = { t, a, p };
}

/** Все, кого может задеть снаряд. Один раз на шаг: перебрать полсотни подряд быстрее, чем искать каждому снаряду по сетке. */
function gather(s: Sim): void {
  alive.length = solid.length = 0;
  for (const a of s.w.actors) if (!a.dead && a.team !== 'none') alive.push(a);
  for (const p of s.w.props) if (!p.dead && (p.solid || s.reg.props[p.def]?.hit)) solid.push(p);
  // Слева направо: снаряд бросает перебор на первом, кто правее него.
  alive.sort(byLeft);
  solid.sort(byLeft);
  frame(alive, aliveBox);
  frame(solid, solidBox);
}
const left = (o: Actor | Prop): number => Math.min(o.x, o.px) - o.r;
const byLeft = (a: Actor | Prop, b: Actor | Prop): number => left(a) - left(b) || a.id - b.id;
/** Последним числом после прямоугольников: самая большая ширина. */
function frame(list: (Actor | Prop)[], box: number[]): void {
  let j = 0, wide = 0;
  for (const { x, z, px, pz, r } of list) {
    wide = Math.max(wide, Math.abs(x - px) + 2 * r);
    box[j++] = Math.min(x, px) - r;
    box[j++] = Math.max(x, px) + r;
    box[j++] = Math.min(z, pz) - r;
    box[j++] = Math.max(z, pz) + r;
  }
  box[j] = wide;
}
/** Первый из n, чей правый край мог достать до x: левее никого нужного нет. */
function first(box: number[], n: number, x: number): number {
  const from = x - box[n * 4] - EPS;
  let a = 0, b = n;
  while (a < b) { const m = (a + b) >> 1; if (box[m * 4] < from) a = m + 1; else b = m; }
  return a;
}

/** Доля пути снаряда до встречи с телом, −1: мимо. Тело за это время прошло часть part своего шага; 0: луч, тело там, где стоит. */
function reach(shot: Shot, dx: number, dz: number, o: Actor | Prop, part: number): number {
  const ax = (o.x - o.px) * part, az = (o.z - o.pz) * part, R = o.r + shot.r, x = shot.x - (part ? o.px : o.x), z = shot.z - (part ? o.pz : o.z), mx = dx - ax, mz = dz - az;
  return meet(x, z, mx, mz, R, o.r);
}

/** Кого снаряд встретит на пути (dx, dz), не дальше доли limit. */
function scan(s: Sim, shot: Shot, dx: number, dz: number, limit: number, part: number): void {
  if (contacts.length) contacts.length = 0;
  const { x, z, r, team } = shot, n = alive.length, m = solid.length;
  const x0 = Math.min(x, x + dx) - r, x1 = Math.max(x, x + dx) + r, z0 = Math.min(z, z + dz) - r, z1 = Math.max(z, z + dz) + r;
  // Почти все далеко: сначала прямоугольники из плоского списка, поля живых читаются только у близких.
  for (let i = first(aliveBox, n, x0), j = i * 4; i < n && aliveBox[j] <= x1; i++, j += 4) {
    if (aliveBox[j + 1] < x0 || aliveBox[j + 2] > z1 || aliveBox[j + 3] < z0) continue;
    const a = alive[i];
    if (a.team === team) continue;
    const t = reach(shot, dx, dz, a, part);
    if (t >= 0 && t <= limit && !shot.hits.includes(a.id) && s.combat.canHit(team, a, shot.blow)) note(t, a, null);
  }
  for (let i = first(solidBox, m, x0), j = i * 4; i < m && solidBox[j] <= x1; i++, j += 4) {
    if (solidBox[j + 1] < x0 || solidBox[j + 2] > z1 || solidBox[j + 3] < z0) continue;
    const p = solid[i];
    if (p.dead) continue;
    const t = reach(shot, dx, dz, p, part);
    if (t >= 0 && t <= limit && !shot.hits.includes(p.id)) note(t, null, p);
  }
}

// ───────────── Попадание

const safe = (a: Actor, now: number): boolean => a.safeUntil > now || a.wardUntil > now;
/** Перекат, передышка, смена фазы: снаряд летит дальше. */
function immune(s: Sim, a: Actor): boolean {
  const body = a.body ? s.actor(a.body) : null;
  return safe(a, s.w.time) || (body !== null && safe(body, s.w.time));
}

const from = (shot: Shot) => ({
  // Откуда прилетел: по этой точке щит решает, спереди ли удар.
  source: shot.owner, team: shot.team, x: shot.x - shot.vx, z: shot.z - shot.vz, via: shot.id, swing: shot.swing, mul: shot.mul, secondary: shot.data.second === 1,
  ...(shot.grown ? { grown: shot.grown, add: shot.add } : null),
});

function hitActor(s: Sim, shot: Shot, a: Actor): void {
  shot.hits.push(a.id);
  // Удар отменит combat: ему ещё сказать об увороте.
  if (immune(s, a)) { s.combat.hit(a, shot.blow, from(shot)); return; }
  const { team } = shot;
  s.fire(a, 'shotMeet', shot);
  if (shot.team !== team || shot.dead) return;
  s.combat.hit(a, shot.blow, from(shot));
  s.reg.shots[shot.def]?.hit?.(s, shot, a);
  const owner = s.actor(shot.owner);
  if (owner) s.fire(owner, 'shotHit', shot, a);
  if (shot.returning && shot.data.prey === a.id) shot.data.prey = 0;
  if (shot.dead || shot.returning || shot.team !== team) return;
  if (shot.data.seek) shot.data.prey = a.id;
  if (shot.pierce > 0) { shot.pierce--; return; }
  // Тот, кто вернётся, летит сквозь цель до конца и ранит её ещё раз на обратном пути.
  if ((shot.bounce > 0 && toNeighbour(s, shot)) || shot.data.back) return;
  end(s, shot, 'hit');
}

const POINT = shape({ r: 0.01 });
/** Предмет получает удар, а существа рядом с ним нет. */
function hitProp(s: Sim, shot: Shot, p: Prop): void {
  shot.hits.push(p.id);
  if (s.reg.props[p.def]?.hit) {
    const skip = s.near(p.x, p.z, 0.02, within).map((a) => a.id);
    s.combat.strike(POINT, p.x, p.z, 0, shot.blow, { ...from(shot), hits: skip });
  }
  if (!p.solid || shot.ghost || shot.dead) return;
  const dx = shot.x - p.x, dz = shot.z - p.z, d = hypot(dx, dz) || 1;
  hitWall(s, shot, dx / d, dz / d);
}

// ───────────── Отскок, возврат, конец

function weaken(shot: Shot): void {
  const d = shot.data;
  shot.bounce--;
  if (d.clean > 0) d.clean--;
  else if (d.share) { shot.mul *= d.share; d.second = 1; }
}

function toNeighbour(s: Sim, shot: Shot): boolean {
  const radius = shot.data.radius ?? RADIUS;
  let best: Actor | null = null, dist = 0;
  for (const a of s.near(shot.x, shot.z, radius, around)) {
    if (shot.hits.includes(a.id) || !s.combat.canHit(shot.team, a, shot.blow)) continue;
    const d = hypot(a.x - shot.x, a.z - shot.z);
    if ((best && (d > dist || (d === dist && a.id > best.id))) || (!shot.ghost && s.nav.ray(shot.x, shot.z, a.x, a.z, false) < 1)) continue;
    best = a;
    dist = d;
  }
  const v = hypot(shot.vx, shot.vz);
  if (!best || !v) return false;
  // С упреждением: иначе бегущего соседа не догнать.
  const dx = best.x + (best.vx * dist) / v - shot.x, dz = best.z + (best.vz * dist) / v - shot.z, d = hypot(dx, dz) || 1;
  shot.vx = (dx / d) * v;
  shot.vz = (dz / d) * v;
  shot.maxDist = shot.dist + d + 1;
  weaken(shot);
  return true;
}

function hitWall(s: Sim, shot: Shot, nx: number, nz: number): void {
  s.reg.shots[shot.def]?.wall?.(s, shot);
  if (shot.dead) return;
  const k = 2 * (shot.vx * nx + shot.vz * nz);
  if (shot.data.back || shot.bounce <= 0 || k >= 0) { end(s, shot, 'wall'); return; }
  shot.vx -= k * nx;
  shot.vz -= k * nz;
  // На волос от стены: у края карты толщины нет, и точка ровно на нём снова считалась бы ударом.
  shot.x += nx * 1e-3;
  shot.z += nz * 1e-3;
  weaken(shot);
}

/** Обратно летит сквозь стены: потерять диск нельзя. Задетых по пути туда ранит ещё раз. */
function turnBack(shot: Shot): void {
  shot.returning = shot.ghost = true;
  shot.hits.length = 0;
  shot.data.hover = 0;
}

export function end(s: Sim, shot: Shot, why: Why): void {
  if (shot.dead) return;
  const out = !shot.returning, owner = s.actor(shot.owner), caught = why === 'caught';
  if (caught) {
    shot.dead = true;
    if (shot.data.part && shot.owner === s.w.hero.id) {
      const back = shot.data.part * s.w.hero.ammoMax;
      // В бою смена оружия хранит число зарядов, а не долю: диск, пойманный с луком в руках, это одна стрела, а не треть колчана.
      s.ranged.addAmmo(s.hero.inCombat() ? Math.min(back, shot.data.paid ?? back) : back);
    }
  }
  s.reg.shots[shot.def]?.end?.(s, shot, why);
  if (owner) s.fire(owner, caught ? 'shotReturn' : 'shotEnd', shot);
  if (out && !caught && !shot.dead && owner) {
    // Поведение или крючок мог развернуть снаряд сам.
    if (!shot.returning && shot.data.back) {
      if (shot.data.wait > 0) { shot.data.hover = 1; shot.vx = shot.vz = 0; } else turnBack(shot);
      return;
    }
    if (shot.returning) return;
  }
  shot.dead = true;
  s.emit('shotEnd', { shot: shot.id, def: shot.def, why, x: shot.x, z: shot.z });
}

// ───────────── Полёт

function land(s: Sim, shot: Shot): void {
  shot.x = shot.tx;
  shot.z = shot.tz;
  const { x, z, team } = shot, zone = shape({ r: Math.max(shot.r, shot.data.area ?? 0) }), can = (a: Actor): boolean => s.combat.canHit(team, a, shot.blow);
  // Кого заденет на самом деле: неуязвимые о снаряде не узнают, а любой другой может его отразить.
  const met = s.near(x, z, zone.r, []).filter((a) => can(a) && !shot.hits.includes(a.id) && inside(zone, x, z, 0, a.x, a.z, a.r) && !immune(s, a));
  met.sort((a, b) => hypot(a.x - x, a.z - z) - hypot(b.x - x, b.z - z) || a.id - b.id);
  for (const a of met) {
    if (can(a)) s.fire(a, 'shotMeet', shot);
    if (shot.team !== team || shot.dead) return;
  }
  s.combat.strike(zone, x, z, 0, shot.blow, { ...from(shot), x, z, hits: shot.hits });
  const owner = s.actor(shot.owner);
  for (const id of [...shot.hits]) {
    const a = s.actor(id);
    if (!a || !met.includes(a)) continue;
    s.reg.shots[shot.def]?.hit?.(s, shot, a);
    if (owner) s.fire(owner, 'shotHit', shot, a);
  }
  end(s, shot, 'landed');
}

/** Раненый, к которому диск ещё свернёт по дороге назад: стоит не дальше seek от прямой к хозяину. */
function prey(s: Sim, shot: Shot, o: Actor): Actor | null {
  const { prey: id, seek } = shot.data, a = id ? s.actor(id) : null;
  if (!a || !seek) return null;
  const dx = o.x - shot.x, dz = o.z - shot.z, len = hypot(dx, dz) || 1, t = clamp(((a.x - shot.x) * dx + (a.z - shot.z) * dz) / (len * len), 0, 1);
  if (s.combat.canHit(shot.team, a, shot.blow) && hypot(shot.x + dx * t - a.x, shot.z + dz * t - a.z) <= seek + a.r) return a;
  shot.data.prey = 0;
  return null;
}

/** Прямой путь одного шага. Всё встреченное разбирается по порядку, поэтому скорость не важна. */
function advance(s: Sim, shot: Shot, dt: number): void {
  const { x, z, dist, returning } = shot;
  let why: Why | '' = '', part = 1;
  if (returning) {
    const o = s.actor(shot.owner);
    if (!o) { end(s, shot, 'range'); return; }
    const to = prey(s, shot, o) ?? o, dx = to.x - x, dz = to.z - z, d = hypot(dx, dz), v = shot.data.speed || hypot(shot.vx, shot.vz);
    if (d > 0) { shot.vx = (dx / d) * v; shot.vz = (dz / d) * v; }
    if (to === o && d - o.r <= v * dt) { why = 'caught'; part = v > 0 && dt > 0 ? Math.max(0, d - o.r) / (v * dt) : 1; }
  }
  const { vx, vz } = shot, step = hypot(vx, vz) * dt;
  if (!returning && dist + step >= shot.maxDist - EPS) { why = 'range'; part = step > 0 ? Math.max(0, shot.maxDist - dist) / step : 1; }
  const dx = vx * dt * part, dz = vz * dt * part, len = step * part;
  const wall = shot.ghost || !len ? 1 : s.nav.ray(x, z, x + dx, z + dz, false);
  let nx = 0, nz = 0;
  if (wall < 1) { const n = s.nav.normal(); nx = n.x; nz = n.z; }
  if (len) scan(s, shot, dx, dz, wall, part); else contacts.length = 0;
  for (let i = 0; i < contacts.length; i++) {
    const { t, a, p } = contacts[i];
    shot.x = x + dx * t;
    shot.z = z + dz * t;
    shot.dist = dist + len * t;
    if (a) { if (s.combat.canHit(shot.team, a, shot.blow)) hitActor(s, shot, a); } else if (!p!.dead) hitProp(s, shot, p!);
    // Кончился, отражён, отскочил или повернул: остаток шага не нужен.
    if (shot.dead || shot.vx !== vx || shot.vz !== vz || shot.returning !== returning) return;
  }
  shot.x = x + dx * wall;
  shot.z = z + dz * wall;
  shot.dist = dist + len * wall;
  if (wall < 1) hitWall(s, shot, nx, nz);
  else if (why) end(s, shot, why);
}

export function fly(s: Sim, step: number): void {
  const { shots, env } = s.w;
  if (!shots.length) return;
  gather(s);
  // Осколки, рождённые в полёте, ждут следующего шага.
  for (let i = 0, n = shots.length; i < n; i++) {
    const shot = shots[i];
    if (shot.dead) continue;
    const dt = step * shot.tempo * (shot.team === 'foe' ? env.foeTempo : 1);
    shot.t += dt;
    s.reg.shots[shot.def]?.step?.(s, shot, dt);
    if (shot.dead) continue;
    if (shot.total > 0) {
      if (shot.t >= shot.total - EPS) { land(s, shot); continue; }
      shot.x += shot.vx * dt;
      shot.z += shot.vz * dt;
    } else if (shot.data.hover) {
      shot.data.wait -= dt;
      if (shot.data.wait <= EPS) turnBack(shot);
    } else advance(s, shot, dt);
  }
}

/** Луч: вся дальность за один миг. Возвращает первую задетую цель, снаряд стоит там, где луч кончился. */
export function beam(s: Sim, shot: Shot): Actor | null {
  gather(s);
  const { x, z, vx, vz, maxDist } = shot, v = hypot(vx, vz), dx = (vx / v) * maxDist, dz = (vz / v) * maxDist;
  const wall = s.nav.ray(x, z, x + dx, z + dz, false);
  // Луч мгновенный: цели стоят там, где есть.
  scan(s, shot, dx, dz, wall, 0);
  let first: Actor | null = null;
  const at = (t: number): void => { shot.x = x + dx * t; shot.z = z + dz * t; shot.dist = maxDist * t; };
  for (let i = 0; i < contacts.length && !shot.dead && shot.team === 'hero'; i++) {
    const { t, a, p } = contacts[i];
    at(t);
    if (!a) hitProp(s, shot, p!);
    else if (s.combat.canHit(shot.team, a, shot.blow)) {
      // Отскок лучу не нужен: у него свои соседи.
      shot.bounce = 0;
      hitActor(s, shot, a);
      if (!immune(s, a)) first ??= a;
    }
  }
  // Отражённый луч гаснет там, где встретил зеркало.
  if (shot.team !== 'hero') { end(s, shot, 'hit'); return null; }
  if (!shot.dead) { at(wall); end(s, shot, wall < 1 ? 'wall' : 'range'); }
  return first;
}

/** Соседи главной цели луча: ближайшие, кого не закрывает стена. */
export function chain(s: Sim, shot: Shot, main: Actor, n: number, share: number, radius: number): number[] {
  const list = s.near(main.x, main.z, radius, []).filter((a) => a !== main && !shot.hits.includes(a.id) && s.combat.canHit(shot.team, a, shot.blow));
  const dist = (a: Actor): number => (a.x - main.x) * (a.x - main.x) + (a.z - main.z) * (a.z - main.z);
  list.sort((a, b) => dist(a) - dist(b) || a.id - b.id);
  const ids: number[] = [];
  for (const a of list) {
    if (ids.length >= n) break;
    if (s.nav.ray(main.x, main.z, a.x, a.z, false) < 1 || !s.combat.canHit(shot.team, a, shot.blow)) continue;
    ids.push(a.id);
    s.combat.hit(a, shot.blow, { ...from(shot), x: main.x, z: main.z, mul: shot.mul * share, secondary: true });
  }
  return ids;
}
