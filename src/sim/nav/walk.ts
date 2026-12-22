import type { Sim } from '../../core/api.ts';
import { blow } from '../../core/make.ts';
import { cos, exp, hypot, sin } from '../../core/math.ts';
import type { Actor, Platform } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { COMBAT, HERO } from '../../data/rules.ts';
import { makeCrowd, mustQueue, part, steer } from './crowd.ts';
import { isDeadly, onPlatform } from './grid.ts';
import type { Grid, Point } from './grid.ts';
import type { Agent, Paths } from './paths.ts';
import { bumps } from './search.ts';

/** Толчок гаснет так, что его длина в метрах равна скорости ÷ 8: столько и просит combat. */
const FADE = 8;
/** Думает раз в столько шагов, каждый в свой черёд. */
const EVERY = 4;
/** Столько секунд без хода значит пробка: искать путь вокруг. */
const JAM = 0.7;
/** Возврат после падения не ближе этого к воде. */
const INLAND = 0.5;
const MASS = { small: 1, normal: 2, heavy: 6 };

/** Болотные в мелкой воде не вязнут. */
const swampy = new Set([
  ...Object.values(data.foes).filter((f) => f.world === 'swamp'),
  ...Object.values(data.guards).filter((g) => data.levels[g.level]?.world === 'swamp'),
  ...Object.values(data.bosses).filter((b) => b.world === 'swamp'),
].map((it) => it.id));

const big = (a: Actor): boolean => a.rank === 'guard' || a.rank === 'boss';
const fallen = blow({ tag: 'fall', kind: 'hazard', scale: 'percent', secondary: true, hitsAir: true });
const SHARES = [HERO.fallDamage, COMBAT.fall.elite, COMBAT.fall.normal, COMBAT.fall.heavy];
const fallBlows = new Map(SHARES.map((base) => [base, { ...fallen, base }]));

export function makeWalk(s: Sim, paths: Paths) {
  const c = makeCrowd(), P: Point = { x: 0, z: 0, nx: 0, nz: 0, hit: false, jammed: false };
  const list: Actor[] = [], minds: Agent[] = [];
  /** Разрешённый сдвиг после берега. */
  const go = { x: 0, z: 0 };
  let g: Grid;

  const deck = (x: number, z: number): Platform | null => {
    for (const p of s.w.platforms) if (!p.dead && onPlatform(p, x, z)) return p;
    return null;
  };
  const deadlyAt = (x: number, z: number): boolean => g.risky(x, z) && isDeadly(g.groundAt(x, z)) && !deck(x, z);

  /** Сам или в толкотне существо в воду не идёт: скользит вдоль берега. */
  function shore(a: Actor, dx: number, dz: number): boolean {
    go.x = dx; go.z = dz;
    if (a.layer !== 'ground' || !(g.risky(a.x, a.z) || g.risky(a.x + dx, a.z + dz)) || !deadlyAt(a.x + dx, a.z + dz) || deadlyAt(a.x, a.z)) return false;
    let best = 0;
    go.x = go.z = 0;
    for (const axis of [g.axis(a.x + dx, a.z + dz), g.axis(a.x, a.z), deck(a.x, a.z)]) {
      if (!axis) continue;
      const along = 'c' in axis ? axis : turned(axis);
      for (let side = 0; side < 2; side++) {
        const ux = side ? -along.n : along.c, uz = side ? along.c : along.n, d = dx * ux + dz * uz;
        if (Math.abs(d) <= best || deadlyAt(a.x + ux * d, a.z + uz * d)) continue;
        best = Math.abs(d);
        go.x = ux * d; go.z = uz * d;
      }
    }
    return true;
  }

  function slide(a: Actor, dx: number, dz: number): void {
    P.x = a.x; P.z = a.z;
    g.slide(P, a.r, dx, dz);
    if (P.jammed) {
      const at = s.nav.nearest(P.x, P.z, a.r);
      P.x = at.x; P.z = at.z;
    }
    a.x = P.x; a.z = P.z;
  }

  // ───────────── Навязанное движение

  function drive(a: Actor, dt: number): void {
    const d = a.drive!, before = d.time > 0 ? d.t / d.time : 0;
    d.t = Math.min(d.time, d.t + dt * a.tempo);
    const k = d.time > 0 ? d.t / d.time : 1, dx = d.x - d.x0, dz = d.z - d.z0;
    if (d.mode === 'leap') { a.x = d.x0 + dx * k; a.z = d.z0 + dz * k; return; }
    if (d.mode === 'dash' && a.id !== s.w.hero.id && shore(a, dx * (k - before), dz * (k - before))) { d.t = d.time; return; }
    slide(a, dx * (k - before), dz * (k - before));
    // Вскользь едет вдоль стены, в лоб останавливается.
    if (P.jammed || (P.hit && P.nx * dx + P.nz * dz < -0.64 * hypot(dx, dz))) { d.hitWall = true; d.t = d.time; }
  }
  /** Прыжок кончился, сорван или отнят: существо не должно остаться в воздухе. */
  function land(a: Actor): void {
    if (!a.data.leap || (a.drive?.mode === 'leap' && a.drive.t < a.drive.time)) return;
    const flier = a.data.leap === 2;
    delete a.data.leap;
    if (flier || a.layer !== 'air') return;
    a.layer = 'ground';
    s.emit('layer', { actor: a.id, layer: 'ground' });
  }

  // ───────────── Своя воля

  /** Полная скорость сейчас, без доли от хода удара. */
  const boost = (a: Actor): number => Math.max(0.1, 1 + Math.min(COMBAT.caps.move, a.mods.move));
  function pace(a: Actor): number {
    const m = a.move;
    if (m.mode === 'stay' || !a.speed || !a.tempo) return 0;
    const wet = a.layer === 'ground' && !g.plain(a.x, a.z) && g.groundAt(a.x, a.z) === 'shallow' && !swampy.has(a.def) && !deck(a.x, a.z);
    return a.speed * Math.max(0, m.speed) * boost(a) * a.tempo * (wet ? 1 - data.worlds.swamp.numbers.shallowSlow : 1);
  }

  /** Куда повернуть, чтобы дойти до цели: прямо или к точке обхода. Пишет ag.dx, ag.dz. */
  function route(i: number, a: Actor, ag: Agent, dist: number): void {
    const m = a.move, now = s.w.time, fly = a.layer === 'air';
    let x = m.x, z = m.z;
    const p = a.platform ? s.platform(a.platform) : null;
    if (p?.moving) ag.path = [];
    else {
      // Проверять до самой цели нельзя: большой не поместится там, где у стены стоит малый.
      const k = dist > 0 ? Math.max(0, dist - Math.max(m.stop, a.r)) / dist : 0;
      const direct = ag.detour <= now && g.open(a.x, a.z, a.x + (x - a.x) * k, a.z + (z - a.z) * k, a.r, fly) && s.nav.ray(a.x, a.z, x, z, true) === 1;
      if (m.stuck > JAM && now >= ag.again) {
        ag.detour = now + 3;
        ag.again = now + 1.5;
        ag.avoid = standing(i);
        paths.ask(a.id, ag);
      }
      if (direct) { ag.path = []; ag.avoid = []; }
      else if (!ag.path.length) { if (now >= ag.again) paths.ask(a.id, ag); } else {
        follow(a, ag, fly);
        x = ag.path[ag.at];
        z = ag.path[ag.at + 1];
      }
    }
    const dx = x - a.x, dz = z - a.z, len = hypot(dx, dz);
    ag.dx = len > 0.05 ? dx / len : 0;
    ag.dz = len > 0.05 ? dz / len : 0;
    ag.left = len;
    for (let k = ag.at + 2; k < ag.path.length; k += 2) ag.left += hypot(ag.path[k] - ag.path[k - 2], ag.path[k + 1] - ag.path[k - 1]);
  }
  /** Кто рядом стоит или сам застрял: путь ляжет вокруг них. */
  function standing(i: number): number[] {
    const out: number[] = [];
    for (let j = 0; j < c.n; j++) {
      if (j === i || c.layer[j] !== c.layer[i] || (c.going[j] && !c.settled[j] && list[j].move.stuck < JAM / 2)) continue;
      // Попутчик к той же цели не пробка, а очередь.
      if (hypot(c.gx[j] - c.gx[i], c.gz[j] - c.gz[i]) < 1.5) continue;
      const tx = c.gx[i] - c.x[j], tz = c.gz[i] - c.z[j];
      if (hypot(c.x[j] - c.x[i], c.z[j] - c.z[i]) < 6 && hypot(tx, tz) > c.r[j] + c.stop[i]) out.push(c.x[j], c.z[j], c.r[j]);
    }
    return out;
  }
  function follow(a: Actor, ag: Agent, fly: boolean): void {
    const m = a.move, path = ag.path, n = path.length;
    if (hypot(m.x - ag.gx, m.z - ag.gz) > 0.3) {
      // Цель сдвинулась: подвинуть хвост пути, а не искать заново.
      const px = n > 2 ? path[n - 4] : a.x, pz = n > 2 ? path[n - 3] : a.z;
      const reach = g.open(px, pz, m.x, m.z, a.r, fly), add = !reach && n < 60 && g.open(path[n - 2], path[n - 1], m.x, m.z, a.r, fly);
      if (reach) { path[n - 2] = m.x; path[n - 1] = m.z; } else if (add) path.push(m.x, m.z);
      if (reach || add) { ag.gx = m.x; ag.gz = m.z; } else paths.ask(a.id, ag);
    }
    for (let i = 0; i < 4 && ag.at + 2 < path.length; i++) {
      const close = hypot(path[ag.at] - a.x, path[ag.at + 1] - a.z) < 0.3;
      if (!close && (!g.open(a.x, a.z, path[ag.at + 2], path[ag.at + 3], a.r, fly) || bumps(ag.avoid, a.x, a.z, path[ag.at + 2], path[ag.at + 3], a.r))) break;
      ag.at += 2;
    }
    const old = s.w.time - ag.made;
    if (old > 1 && (!g.open(a.x, a.z, path[ag.at], path[ag.at + 1], a.r, fly) || hypot(m.x - ag.fromX, m.z - ag.fromZ) > 2 + old)) paths.ask(a.id, ag);
  }

  function think(i: number, a: Actor, ag: Agent, speed: number): void {
    const m = a.move, now = s.w.time;
    let left = 1e9;
    ag.mode = m.mode; ag.mx = m.x; ag.mz = m.z;
    if (m.mode === 'dir') {
      const len = hypot(m.x, m.z);
      ag.dx = len > 0.01 ? m.x / len : 0;
      ag.dz = len > 0.01 ? m.z / len : 0;
      speed *= Math.min(1, len);
      ag.here = ag.queued = false;
      ag.path = [];
    } else {
      const dist = hypot(m.x - a.x, m.z - a.z);
      left = Math.max(0, dist - m.stop);
      // Дошедший не срывается с места из-за каждого шага цели. Через стену «дошёл» не считается.
      ag.here = left <= (ag.here ? 0.05 + Math.min(0.3, m.stop * 0.3) : 0.04) && s.nav.ray(a.x, a.z, m.x, m.z, m.stop < 3) === 1;
      if (ag.here) { ag.path = []; ag.left = dist; ag.queued = false; ag.tx = ag.tz = ag.dx = ag.dz = 0; return; }
      route(i, a, ag, dist);
      ag.queued = (ag.queued || ag.gain < 0.25 * speed) && mustQueue(c, i, ag.dx, ag.dz, ag.left);
      if (ag.queued) { ag.tx = ag.tz = 0; return; }
      if (ag.path.length) left = 1e9;
      else if (left < 1) speed = Math.min(speed, Math.max(0.3, left * 6));
    }
    if (!speed || (!ag.dx && !ag.dz)) { ag.tx = ag.tz = 0; return; }
    if (m.stuck > 1.2 || ag.soft > now) for (let j = 0; j < c.n; j++) {
      if (j === i || c.layer[j] !== c.layer[i]) continue;
      const dx = c.x[j] - c.x[i], dz = c.z[j] - c.z[i], R = c.r[i] + c.r[j], dd = dx * dx + dz * dz;
      // Двоим в узком проходе не разойтись: протискиваются, пока не выйдут друг из друга.
      const facing = m.stuck > 1.2 && list[j].move.stuck > 1.2 && dd < (R + 0.4) * (R + 0.4)
        && (c.dx[j] * ag.dx + c.dz[j] * ag.dz < -0.5 || (m.stuck > 2.5 && hypot(c.gx[j] - c.gx[i], c.gz[j] - c.gz[i]) > 1.5));
      if (facing || (c.soft[j] && dd < R * R)) ag.soft = now + 1;
    }
    steer(c, g, i, ag, ag.dx, ag.dz, speed, left, 1 / (1 + Math.max(0, m.stuck - 0.5)), a.layer === 'air');
  }

  function walk(i: number, a: Actor, ag: Agent, dt: number): void {
    const m = a.move, speed = pace(a), hero = a.id === s.w.hero.id;
    if (hero || a.layer === 'under') {
      // Героя ведёт игрок, под землёй обходить некого.
      const to = m.mode === 'to', dx = to ? m.x - a.x : m.x, dz = to ? m.z - a.z : m.z, len = hypot(dx, dz);
      const v = m.mode === 'stay' || len < (to ? m.stop + 0.04 : 0.001) ? 0 : speed * Math.min(1, to ? 1 : len);
      ag.dx = v ? dx / len : 0; ag.dz = v ? dz / len : 0;
      ag.tx = ag.dx * v; ag.tz = ag.dz * v;
    } else if (!speed) {
      if (m.mode === 'stay') { ag.path = []; ag.gain = 0; ag.here = ag.queued = false; ag.mode = ''; }
      ag.dx = ag.dz = ag.tx = ag.tz = 0;
    } else {
      const turned = ag.mode !== m.mode || hypot(m.x - ag.mx, m.z - ag.mz) > (m.mode === 'dir' ? 0.35 : 1);
      if (ag.mode !== m.mode) ag.gain = speed * 0.6;
      if (turned || (s.w.tick + a.id) % EVERY === 0) think(i, a, ag, speed);
    }
    const x = a.x, z = a.z, dx = ag.tx - a.vx, dz = ag.tz - a.vz, d = hypot(dx, dz);
    const most = ((a.speed * boost(a)) / s.w.env.accel) * dt;
    // Разгон героя уже в его move.
    if (!a.tempo) a.vx = a.vz = 0;
    else if (hero || d <= most) { a.vx = ag.tx; a.vz = ag.tz; } else { a.vx += (dx / d) * most; a.vz += (dz / d) * most; }

    // Герой волен шагнуть в воду, но не сразу после возврата на берег.
    if (!hero || ag.dry > s.w.time) shore(a, a.vx * dt, a.vz * dt); else { go.x = a.vx * dt; go.z = a.vz * dt; }
    if (s.w.platforms.length && !a.platform && deck(a.x + go.x, a.z + go.z)?.closed && deck(a.x + go.x, a.z + go.z)?.moving) go.x = go.z = 0;
    const ex = a.fx * dt + (a.kx * (1 - exp(-FADE * dt))) / FADE, ez = a.fz * dt + (a.kz * (1 - exp(-FADE * dt))) / FADE;
    let ox = ex, oz = ez;
    if ((ex || ez) && big(a)) { const px = go.x, pz = go.z; shore(a, ex, ez); ox = go.x; oz = go.z; go.x = px; go.z = pz; }
    if (go.x || go.z || ox || oz || g.clear[g.cellAt(a.x, a.z)] < a.r + 0.4) slide(a, go.x + ox, go.z + oz); else P.hit = false;
    if (P.hit) {
      const into = a.vx * P.nx + a.vz * P.nz;
      if (into < 0) { a.vx -= P.nx * into; a.vz -= P.nz * into; }
    }
    const wants = (ag.dx || ag.dz) && speed && !ag.queued;
    if (!wants) { m.stuck = 0; return; }
    ag.gain += (((a.x - x) * ag.dx + (a.z - z) * ag.dz) / dt - ag.gain) * dt * 4;
    const full = speed * (m.mode === 'dir' ? Math.min(1, hypot(m.x, m.z)) : 1);
    if (ag.gain < 0.2 * full) m.stuck += dt; else if (ag.gain > 0.35 * full) m.stuck = 0;
  }

  // ───────────── Платформы и падение

  function carry(a: Actor): void {
    for (const p of s.w.platforms) {
      const dx = p.x - p.px, dz = p.z - p.pz, d = a.drive;
      if ((!dx && !dz) || p.dead) continue;
      if (a.platform === p.id) {
        if (d) { d.x0 += dx; d.z0 += dz; }
        if (onPlatform(p, a.safeX, a.safeZ, p.px, p.pz)) { a.safeX += dx; a.safeZ += dz; }
        a.x += dx; a.z += dz;
      }
      // Прыгал на платформу: место приземления едет с ней.
      if (d && onPlatform(p, d.x, d.z, p.px, p.pz)) { d.x += dx; d.z += dz; }
    }
  }
  /** Борта: центр не выйдет никогда, а край тела плавно вернётся внутрь. */
  function aboard(p: Platform, a: Actor): void {
    const { c: co, n } = turned(p), dx = a.x - p.x, dz = a.z - p.z, u = dx * co + dz * n, v = dz * co - dx * n;
    const pull = (q: number, half: number): number => {
      const hard = half - 0.02, soft = Math.max(0, half - a.r), k = Math.abs(q), to = k <= soft ? k : Math.min(hard, Math.max(soft, k - 0.1));
      return q < 0 ? -to : to;
    };
    const nu = pull(u, p.hw), nv = pull(v, p.hd);
    if (nu === u && nv === v) return;
    a.x = p.x + nu * co - nv * n;
    a.z = p.z + nu * n + nv * co;
  }

  function fall(a: Actor, ag: Agent): void {
    if (a.layer !== 'ground' || (a.drive && a.drive.mode !== 'dash' && a.drive.t < a.drive.time)) return;
    if (!g.risky(a.x, a.z)) { a.safeX = a.x; a.safeZ = a.z; return; }
    if (!deadlyAt(a.x, a.z)) {
      const inland = !deadlyAt(a.x + INLAND, a.z) && !deadlyAt(a.x - INLAND, a.z) && !deadlyAt(a.x, a.z + INLAND) && !deadlyAt(a.x, a.z - INLAND);
      if (inland) { a.safeX = a.x; a.safeZ = a.z; }
      return;
    }
    const x = a.x, z = a.z, kind = g.groundAt(x, z), d = a.drive;
    const at = s.nav.free(a.safeX, a.safeZ, a.r * 0.9) ? { x: a.safeX, z: a.safeZ } : s.nav.nearest(a.safeX, a.safeZ, a.r);
    // Совсем негде стоять: оставить как есть, не роняя каждый шаг.
    if (deadlyAt(at.x, at.z)) return;
    s.place(a, at.x, at.z);
    a.vx = a.vz = 0;
    a.platform = deck(at.x, at.z)?.id ?? 0;
    // Хозяин рывка должен увидеть его конец.
    if (d) { d.t = d.time; a.drive = d; }
    ag.path = [];
    ag.dry = s.w.time + 0.6;
    if (big(a)) return;
    s.emit('fall', { actor: a.id, ground: kind, x, z });
    const share = a.id === s.w.hero.id ? HERO.fallDamage : a.rank === 'elite' ? COMBAT.fall.elite : COMBAT.fall[a.weight];
    if (share >= 1) { s.combat.kill(a, 0, 'fall'); return; }
    // Вода не убивает: на время этого удара здоровье не ниже 1.
    const floor = a.hpFloor;
    a.hpFloor = Math.max(1, floor);
    s.combat.hit(a, fallBlows.get(share)!, { source: 0, team: 'none', x, z });
    a.hpFloor = floor;
  }

  // ───────────── Шаг

  function weigh(a: Actor): number {
    if (!a.speed) return 0;
    const m = a.id === s.w.hero.id ? 8 : big(a) ? 60 : MASS[a.weight];
    return 1 / (m * (a.drive ? 10 : a.action ? 3 : 1));
  }
  function enter(i: number, a: Actor, ag: Agent): void {
    list[i] = a;
    minds[i] = ag;
    c.x[i] = a.x; c.z[i] = a.z; c.r[i] = a.r; c.vx[i] = a.vx; c.vz[i] = a.vz;
    c.w[i] = weigh(a);
    c.layer[i] = a.drive?.ghost || a.layer === 'under' ? 0 : a.layer === 'air' ? 2 : 1;
    c.going[i] = a.move.mode === 'stay' ? 0 : 1;
    c.dx[i] = ag.dx; c.dz[i] = ag.dz;
    const to = a.move.mode === 'to';
    c.gx[i] = to ? a.move.x : 1e6; c.gz[i] = to ? a.move.z : 1e6;
    c.stop[i] = a.move.stop; c.left[i] = ag.left;
    c.settled[i] = ag.here || ag.queued ? 1 : 0;
    c.soft[i] = ag.soft > s.w.time ? 1 : 0;
  }

  return function step(dt: number): void {
    paths.step();
    g = paths.grid();
    const { actors, platforms, tick } = s.w, agents = paths.state().agents, fade = exp(-FADE * dt);
    let n = 0;
    for (const a of actors) if (!a.dead) n++;
    c.reset(n);
    n = 0;
    for (const a of actors) {
      if (a.dead) continue;
      // Законченный рывок живёт до следующего шага, чтобы хозяин увидел hitWall.
      if (a.drive && a.drive.t >= a.drive.time) a.drive = null;
      land(a);
      if (platforms.length) carry(a);
      enter(n++, a, paths.agent(a.id));
    }
    for (let i = 0; i < n; i++) {
      const a = list[i];
      if (a.drive) {
        drive(a, dt);
        land(a);
        a.vx = a.vz = 0;
      } else walk(i, a, minds[i], dt);
      a.kx *= fade; a.kz *= fade;
      if (Math.abs(a.kx) + Math.abs(a.kz) < 0.01) a.kx = a.kz = 0;
      c.x[i] = a.x; c.z[i] = a.z; c.vx[i] = a.vx; c.vz[i] = a.vz;
      if (a.layer === 'ground' && c.layer[i] === 2) c.layer[i] = 1;
    }
    for (let pass = 0; pass < 3 && part(c); pass++) for (let i = 0; i < n; i++) {
      const a = list[i], dx = c.x[i] - a.x, dz = c.z[i] - a.z;
      if (!dx && !dz) continue;
      shore(a, dx, dz);
      slide(a, go.x, go.z);
      c.x[i] = a.x; c.z[i] = a.z;
    }
    for (let i = 0; i < n; i++) {
      const a = list[i];
      if (!a.drive) { a.vx = c.vx[i]; a.vz = c.vz[i]; }
      if (platforms.length) {
        const p = a.platform ? s.platform(a.platform) : null, flying = a.drive?.mode === 'leap' && a.drive.t < a.drive.time;
        if (p?.closed && p.moving && !p.dead && !flying) aboard(p, a);
        a.platform = deck(a.x, a.z)?.id ?? 0;
      }
      fall(a, minds[i]);
    }
    list.length = minds.length = n;
    if (tick % 60 === 0) for (const id of Object.keys(agents)) if (!s.actor(Number(id))) delete agents[Number(id)];
  };
}

const facing = { c: 1, n: 0 };
/** Оси платформы. */
function turned(p: Platform): { c: number; n: number } {
  facing.c = cos(p.face); facing.n = sin(p.face);
  return facing;
}
