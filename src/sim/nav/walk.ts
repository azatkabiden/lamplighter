import type { Sim } from '../../core/api.ts';
import { blow } from '../../core/make.ts';
import { cos, exp, hypot, sin, TAU } from '../../core/math.ts';
import type { Actor, Platform, Vec } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { COMBAT, HERO } from '../../data/rules.ts';
import { inside, makeCrowd, part, push } from './crowd.ts';
import { isDeadly, onPlatform } from './grid.ts';
import type { Grid, Point } from './grid.ts';
import { EVERY, makeMind } from './mind.ts';
import { cm, GOING, mm } from './paths.ts';
import type { Agent, Paths } from './paths.ts';

/** Толчок гаснет так, что его длина в метрах равна скорости ÷ 8: столько и просит combat. */
const FADE = 8;
/** Возврат после падения не ближе этого к воде. */
const INLAND = 0.5, SLANT = 0.35;
/** Столько секунд после возврата на берег герой не упадёт снова, что бы его ни вело, и ещё столько не упадёт от чужой силы. */
const DRY = 1.2, SPARED = 0.8;
/** Столько секунд после возврата на берег враг не упадёт снова: ни сам, ни от толпы, толчка и ветра. */
const FOE_DRY = 0.8;
/** Перекат: ближе 25° к прямому удару гаснет о стену, иначе едет вдоль неё не медленнее этой доли. */
const HEAD_ON = -0.906, SKID = 0.65, STUCK = 0.1;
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
  const list: Actor[] = [], minds: (Agent | null)[] = [];
  const mind = makeMind(s, paths, c, list, minds);
  /** Доли этого шага: остаток толчка и его длина на единицу скорости. */
  let fade = 1, reach = 0;
  /** Разрешённый сдвиг после берега. */
  const go = { x: 0, z: 0 };
  let g: Grid;

  const deck = (x: number, z: number): Platform | null => {
    for (const p of s.w.platforms) if (!p.dead && onPlatform(p, x, z)) return p;
    return null;
  };
  const deadlyAt = (x: number, z: number): boolean => g.risky(x, z) && isDeadly(g.groundAt(x, z)) && !deck(x, z);

  /** Враг, которого только что вернули на берег. */
  const spared = (a: Actor): boolean => a.data.dry > s.w.time;

  /** Сам или в толкотне существо в воду не идёт: скользит вдоль берега. */
  function shore(a: Actor, dx: number, dz: number): boolean {
    go.x = dx; go.z = dz;
    if (a.layer !== 'ground' || !(g.risky(a.x, a.z) || g.risky(a.x + dx, a.z + dz)) || !deadlyAt(a.x + dx, a.z + dz) || deadlyAt(a.x, a.z)) return false;
    go.x = go.z = 0;
    if (along(a, dx, dz, g.axis(a.x + dx, a.z + dz)) || along(a, dx, dz, g.axis(a.x, a.z))) return true;
    const p = deck(a.x, a.z);
    if (p) along(a, dx, dz, turned(p));
    return true;
  }

  /** Оставить от сдвига ту часть вдоль осей берега, что не ведёт в воду. */
  function along(a: Actor, dx: number, dz: number, axis: { c: number; n: number } | null): boolean {
    if (!axis) return false;
    const u = dx * axis.c + dz * axis.n, v = dz * axis.c - dx * axis.n;
    for (let side = Math.abs(u) >= Math.abs(v) ? 0 : 1, k = 0; k < 2; k++, side = 1 - side) {
      const x = side ? -axis.n * v : axis.c * u, z = side ? axis.c * v : axis.n * u;
      if (deadlyAt(a.x + x, a.z + z)) continue;
      go.x = x; go.z = z;
      return true;
    }
    return false;
  }

  function slide(a: Actor, dx: number, dz: number): void {
    P.x = a.x; P.z = a.z;
    g.slide(P, a.r, dx, dz);
    if (P.jammed) {
      const at = s.nav.nearest(a.x, a.z, a.r);
      P.x = at.x; P.z = at.z;
    }
    a.x = P.x; a.z = P.z;
  }
  /** То же, но стена не вытолкнет в воду того, кто туда не шёл. */
  function tread(a: Actor, dx: number, dz: number): void {
    const x = a.x, z = a.z;
    slide(a, dx, dz);
    if (a.layer !== 'ground' || !deadlyAt(a.x, a.z) || deadlyAt(x, z) || (!big(a) && deadlyAt(x + dx, z + dz))) return;
    a.x = x; a.z = z;
    // Стена выросла прямо здесь: на прежнем месте не остаться.
    if (g.gapAt(x, z, a.r) < a.r - 0.01) { const at = s.nav.nearest(x, z, a.r); a.x = at.x; a.z = at.z; }
  }

  // ───────────── Навязанное движение

  function drive(a: Actor, dt: number): void {
    const d = a.drive!, before = d.time > 0 ? d.t / d.time : 0;
    d.t += dt * a.tempo;
    if (d.t > d.time - 1e-6) d.t = d.time;
    const k = d.time > 0 ? d.t / d.time : 1, dx = d.x - d.x0, dz = d.z - d.z0;
    if (d.mode === 'leap') { a.x = d.x0 + dx * k; a.z = d.z0 + dz * k; return; }
    let x = dx * (k - before), z = dz * (k - before);
    const hero = a.id === s.w.hero.id, dry = hero && paths.state().dry > s.w.time;
    if (dry && d.mode === 'dash') { shore(a, x, z); x = go.x; z = go.z; }
    if (d.mode === 'dash' && !hero) {
      if (shore(a, x, z)) { d.t = d.time; return; }
      // Камень или тело сдвинули вбок: возвращается на свою прямую, по ней нарисована полоса.
      const len = hypot(dx, dz) || 1, off = ((a.x - d.x0) * dz - (a.z - d.z0) * dx) / len, max = hypot(x, z) / 2, back = Math.max(-max, Math.min(max, off)) / len;
      x -= dz * back; z += dx * back;
    }
    const x0 = a.x, z0 = a.z;
    (hero && !dry ? slide : tread)(a, x, z);
    // Вскользь едет вдоль стены, в лоб останавливается.
    if (P.jammed || (P.hit && P.nx * dx + P.nz * dz < (hero ? HEAD_ON : -0.64) * hypot(dx, dz))) { d.hitWall = true; d.t = d.time; return; }
    if (hero && P.hit && d.mode === 'dash') {
      skid(a, x, z, x0, z0, dry);
      // Две стены сошлись углом: дальше перекат только стоял бы на месте.
      if (hypot(a.x - x0, a.z - z0) < STUCK * hypot(x, z)) { d.hitWall = true; d.t = d.time; }
    }
  }
  /** Стена съела почти весь сдвиг: добрать вдоль неё, иначе перекат под углом стоял бы на месте. */
  function skid(a: Actor, x: number, z: number, x0: number, z0: number, dry: boolean): void {
    const side = z * P.nx - x * P.nz < 0 ? -1 : 1, tx = -P.nz * side, tz = P.nx * side;
    const more = SKID * hypot(x, z) - ((a.x - x0) * tx + (a.z - z0) * tz);
    if (more > 0) (dry ? tread : slide)(a, tx * more, tz * more);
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

  function walk(i: number, a: Actor, ag: Agent | null, dt: number): void {
    const m = a.move, speed = pace(a), hero = a.id === s.w.hero.id;
    let tx = 0, tz = 0;
    if (ag) {
      const turned = ag.mode !== m.mode || hypot(m.x - ag.mx, m.z - ag.mz) > (m.mode === 'dir' ? 0.35 : 1);
      if (ag.mode !== m.mode || !ag.gain) ag.gain = speed * 0.6;
      if (!speed) ag.tx = ag.tz = 0; else if (turned || (s.w.tick + a.id) % EVERY === 0) mind.think(i, a, ag, speed);
      tx = ag.tx; tz = ag.tz;
    } else if (speed) {
      // Героя ведёт игрок, под землёй обходить некого.
      const to = m.mode === 'to', dx = to ? m.x - a.x : m.x, dz = to ? m.z - a.z : m.z, len = hypot(dx, dz);
      const v = len < (to ? m.stop + 0.04 : 0.001) ? 0 : (to ? Math.min(speed, (len - m.stop) * 6) : speed * Math.min(1, len)) / len;
      tx = dx * v; tz = dz * v;
    }
    const x = a.x, z = a.z;
    if (!a.tempo) a.vx = a.vz = 0;
    // Разгон героя уже в его move.
    else if (hero) { a.vx = tx; a.vz = tz; } else {
      const dx = tx - a.vx, dz = tz - a.vz, d = hypot(dx, dz), most = ((a.speed * boost(a)) / s.w.env.accel) * dt, k = d <= most ? 1 : most / d;
      a.vx += dx * k; a.vz += dz * k;
    }

    // Герой волен шагнуть в воду, но не сразу после возврата на берег.
    go.x = a.vx * dt; go.z = a.vz * dt;
    if (!hero || paths.state().dry > s.w.time) shore(a, go.x, go.z);
    if (s.w.platforms.length && !a.platform) { const p = deck(a.x + go.x, a.z + go.z); if (p?.closed && p.moving) go.x = go.z = 0; }
    let ox = a.fx * dt + a.kx * reach, oz = a.fz * dt + a.kz * reach;
    // Вернувшегося из ямы ветер и толчок не сбросят в ту же яму: иначе он падал бы снова и снова. Шаг и снос по отдельности могут быть сухими, а вместе нет.
    if ((ox || oz) && (big(a) || spared(a) || (hero && paths.state().dry > 0 && paths.state().dry + SPARED > s.w.time)) && !deadlyAt(x + go.x, z + go.z)) { shore(a, go.x + ox, go.z + oz); ox = oz = 0; }
    // Стоящего тоже проверить: стена могла вырасти на нём, предмет наехать.
    if (go.x || go.z || ox || oz || g.busy() || g.clear[g.cellAt(x, z)] < a.r + 0.4) {
      (hero && paths.state().dry <= s.w.time ? slide : tread)(a, go.x + ox, go.z + oz);
      const into = P.hit ? a.vx * P.nx + a.vz * P.nz : 0;
      if (into < 0) { a.vx -= P.nx * into; a.vz -= P.nz * into; }
    }
    const want = hypot(tx, tz);
    // Стоит у конца пути, что не довёл до цели: тоже упёрся, ai должен узнать.
    if (ag && speed && ag.rest === GOING && m.mode === 'to' && !ag.dx && !ag.dz) { m.stuck += dt; return; }
    if (ag ? !speed || ag.rest !== GOING || (!ag.dx && !ag.dz) : !want) { m.stuck = 0; return; }
    if (!ag) { m.stuck = ((a.x - x) * tx + (a.z - z) * tz) / want < 0.2 * want * dt ? m.stuck + dt : 0; return; }
    ag.gain = mm(ag.gain + (((a.x - x) * ag.dx + (a.z - z) * ag.dz) / dt - ag.gain) * dt * 4);
    const full = speed * (m.mode === 'dir' ? Math.min(1, hypot(m.x, m.z)) : 1);
    if (ag.gain < 0.2 * full) m.stuck += dt; else if (ag.gain > 0.35 * full) m.stuck = 0;
  }

  // ───────────── Платформы и падение

  /** На какой платформе стояла точка до её сдвига. */
  function under(platforms: readonly Platform[], x: number, z: number): Platform | null {
    for (const o of platforms) if (!o.dead && onPlatform(o, x, z, o.px, o.pz)) return o;
    return null;
  }
  /** Неподвижные зоны и предметы едут с платформой, на которой стоят. Берег, на который она наехала, остаётся на месте, поэтому груз помним. */
  function haul(): void {
    const st = paths.state(), { zones, props, platforms } = s.w;
    if (!platforms.length) { st.cargo.length = 0; st.next = s.w.nextId; return; }
    const was = new Set(st.cargo);
    st.cargo.length = 0;
    for (const list of [zones, props]) for (const it of list) {
      if (it.dead || 'raft' in it.data || ('follow' in it && it.follow)) continue;
      const p = under(platforms, it.x, it.z);
      if (!p) continue;
      const dx = p.x - p.px, dz = p.z - p.pz, free = it.vx || it.vz || it.x !== it.px || it.z !== it.pz;
      // Грузом становятся, появившись на платформе или въехав самому, но не под наехавшей и причалившей.
      if (!was.has(it.id) && !free && it.id < st.next && p.id < st.next) continue;
      if (!free) { it.x += dx; it.z += dz; }
      st.cargo.push(it.id);
    }
    st.next = s.w.nextId;
  }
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

  /** Место возврата занято: сдвинуть at на ближайшее свободное от тел по эту сторону стен. Нет такого: останется как есть, толпа разведёт. */
  function elbow(a: Actor, at: Vec): void {
    const { x, z } = at;
    const taken = (px: number, pz: number): boolean => list.some((o) => o !== a && !o.dead && o.layer === 'ground' && hypot(o.x - px, o.z - pz) < o.r + a.r);
    if (!taken(x, z)) return;
    for (let d = 0.5; d <= 3; d += 0.5) for (let i = 0, n = Math.floor(d * 6) + 5; i < n; i++) {
      const px = x + cos((i / n) * TAU) * d, pz = z + sin((i / n) * TAU) * d;
      if (taken(px, pz) || !s.nav.free(px, pz, a.r) || s.nav.ray(x, z, px, pz, true) < 1) continue;
      at.x = px; at.z = pz;
      return;
    }
  }

  function fall(a: Actor, ag: Agent | null): void {
    if (a.layer !== 'ground' || (a.drive && a.drive.mode !== 'dash' && a.drive.t < a.drive.time)) return;
    if (!g.risky(a.x, a.z)) { a.safeX = a.x; a.safeZ = a.z; return; }
    if (!deadlyAt(a.x, a.z)) {
      // Врагу место возврата довольно помнить с точностью до пары шагов.
      if (a.id !== s.w.hero.id && (s.w.tick + a.id) % 4) return;
      const inland = !deadlyAt(a.x + INLAND, a.z) && !deadlyAt(a.x - INLAND, a.z) && !deadlyAt(a.x, a.z + INLAND) && !deadlyAt(a.x, a.z - INLAND)
        && !deadlyAt(a.x + SLANT, a.z + SLANT) && !deadlyAt(a.x - SLANT, a.z + SLANT) && !deadlyAt(a.x + SLANT, a.z - SLANT) && !deadlyAt(a.x - SLANT, a.z - SLANT);
      if (inland) { a.safeX = a.x; a.safeZ = a.z; }
      return;
    }
    const x = a.x, z = a.z, kind = g.groundAt(x, z), d = a.drive;
    const at = s.nav.free(a.safeX, a.safeZ, a.r * 0.9) ? { x: a.safeX, z: a.safeZ } : s.nav.nearest(a.safeX, a.safeZ, a.r);
    // Совсем негде стоять: оставить как есть, не роняя каждый шаг.
    if (deadlyAt(at.x, at.z)) return;
    elbow(a, at);
    s.place(a, at.x, at.z);
    a.vx = a.vz = 0;
    a.platform = deck(at.x, at.z)?.id ?? 0;
    // Хозяин рывка должен увидеть его конец.
    if (d) { d.t = d.time; a.drive = d; }
    if (ag) ag.path = [];
    if (a.id === s.w.hero.id) paths.state().dry = s.w.time + DRY;
    if (big(a) || spared(a)) return;
    if (a.id !== s.w.hero.id) a.data.dry = s.w.time + FOE_DRY;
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
  function enter(i: number, a: Actor, ag: Agent | null): void {
    list[i] = a;
    minds[i] = ag;
    c.x[i] = a.x; c.z[i] = a.z; c.r[i] = a.r; c.vx[i] = a.vx; c.vz[i] = a.vz;
    c.w[i] = weigh(a);
    c.layer[i] = a.drive?.ghost || a.layer === 'under' ? 0 : a.layer === 'air' ? 2 : 1;
    c.going[i] = a.move.mode === 'stay' ? 0 : 1;
    const to = a.move.mode === 'to';
    c.gx[i] = to ? a.move.x : 1e6; c.gz[i] = to ? a.move.z : 1e6;
    c.dx[i] = ag ? ag.dx : 0; c.dz[i] = ag ? ag.dz : 0;
    c.settled[i] = ag ? ag.rest : 0;
    c.soft[i] = ag?.trouble && ag.trouble.soft > s.w.time ? 1 : 0;
  }

  function soften(i: number): void {
    const t = minds[i]?.trouble;
    if (t) t.soft = Math.max(t.soft, cm(s.w.time + 0.2));
  }

  return function step(dt: number): void {
    haul();
    paths.step();
    g = paths.grid();
    mind.use(g);
    const { actors, platforms, tick } = s.w, agents = paths.state().agents, hero = s.w.hero.id;
    fade = exp(-FADE * dt);
    reach = (1 - fade) / FADE;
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
      const minded = a.move.mode !== 'stay' && a.id !== hero && a.layer !== 'under';
      if (!minded && agents[a.id]) delete agents[a.id];
      enter(n++, a, minded ? paths.agent(a.id) : null);
    }
    for (let i = 0; i < n; i++) {
      const a = list[i];
      if (a.drive) {
        const flew = a.drive.mode === 'leap';
        drive(a, dt);
        land(a);
        // Платформа могла привезти место приземления к стене.
        if (flew && a.layer === 'ground' && g.clear[g.cellAt(a.x, a.z)] < a.r + 0.4) slide(a, 0, 0);
        a.vx = a.vz = 0;
      } else walk(i, a, minds[i], dt);
      a.kx *= fade; a.kz *= fade;
      if (Math.abs(a.kx) + Math.abs(a.kz) < 0.01) a.kx = a.kz = 0;
      c.x[i] = a.x; c.z[i] = a.z; c.vx[i] = a.vx; c.vz[i] = a.vz;
      if (a.layer === 'ground' && c.layer[i] === 2) c.layer[i] = 1;
    }
    part(c);
    inside(c, soften);
    for (let pass = 0; pass < 10 && push(c); pass++) for (let i = 0; i < n; i++) {
      const a = list[i], dx = c.x[i] - a.x, dz = c.z[i] - a.z;
      if (!dx && !dz) continue;
      shore(a, dx, dz);
      tread(a, go.x, go.z);
      // Прижатому к стене или воде отступать некуда: дальше пусть подвинется сосед.
      if (hypot(c.x[i] - a.x, c.z[i] - a.z) > 0.3 * hypot(dx, dz)) c.w[i] *= 0.1;
      c.x[i] = a.x; c.z[i] = a.z;
    }
    for (let i = 0; i < n; i++) {
      const a = list[i];
      if (!a.drive) { a.vx = c.vx[i]; a.vz = c.vz[i]; }
      if (platforms.length) {
        const p = a.platform ? s.platform(a.platform) : null, flying = a.drive?.mode === 'leap' && a.drive.t < a.drive.time;
        if (p?.closed && p.moving && !p.dead && !flying) {
          aboard(p, a);
          // Борт прижал к стене, мимо которой едут: искать место на палубе, где нет ни того, ни другого. Нет такого: борт главнее.
          for (let k = 0; k < 4 && !a.drive?.ghost && g.gapAt(a.x, a.z, a.r) < a.r - 0.01; k++) { slide(a, 0, 0); aboard(p, a); }
        }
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
