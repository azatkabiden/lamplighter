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

/** Knockback fades so its length in meters equals speed ÷ 8: that's what combat asks for. */
const FADE = 8;
/** Return after a fall no closer than this to water. */
const INLAND = 0.5, SLANT = 0.35;
/** For this many seconds after return to shore the hero won't fall again, whatever drives them, and as long again from outside force. */
const DRY = 1.2, SPARED = 0.8;
/** For this many seconds after return to shore a foe won't fall again: neither alone, nor from crowd, knockback or wind. */
const FOE_DRY = 0.8;
/** Roll: closer than 25° to head-on the hit dies on a wall, else it slides along no slower than this share. */
const HEAD_ON = -0.906, SKID = 0.65, STUCK = 0.1;
const MASS = { small: 1, normal: 2, heavy: 6 };

/** Swamp ones don't bog in shallow water. */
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
  /** Shares of this tick: knockback remainder and its length per unit speed. */
  let fade = 1, reach = 0;
  /** Allowed shift after shore. */
  const go = { x: 0, z: 0 };
  let g: Grid;

  const deck = (x: number, z: number): Platform | null => {
    for (const p of s.w.platforms) if (!p.dead && onPlatform(p, x, z)) return p;
    return null;
  };
  const deadlyAt = (x: number, z: number): boolean => g.risky(x, z) && isDeadly(g.groundAt(x, z)) && !deck(x, z);

  /** Foe just returned to shore. */
  const spared = (a: Actor): boolean => a.data.dry > s.w.time;

  /** On its own or in a crush an actor doesn't go into water: slides along the shore. */
  function shore(a: Actor, dx: number, dz: number): boolean {
    go.x = dx; go.z = dz;
    if (a.layer !== 'ground' || !(g.risky(a.x, a.z) || g.risky(a.x + dx, a.z + dz)) || !deadlyAt(a.x + dx, a.z + dz) || deadlyAt(a.x, a.z)) return false;
    go.x = go.z = 0;
    if (along(a, dx, dz, g.axis(a.x + dx, a.z + dz)) || along(a, dx, dz, g.axis(a.x, a.z))) return true;
    const p = deck(a.x, a.z);
    if (p) along(a, dx, dz, turned(p));
    return true;
  }

  /** Keep only the part of the shift along shore axes that doesn't lead into water. */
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
  /** Same, but a wall won't push into water one who wasn't going there. */
  function tread(a: Actor, dx: number, dz: number): void {
    const x = a.x, z = a.z;
    slide(a, dx, dz);
    if (a.layer !== 'ground' || !deadlyAt(a.x, a.z) || deadlyAt(x, z) || (!big(a) && deadlyAt(x + dx, z + dz))) return;
    a.x = x; a.z = z;
    // A wall grew right here: can't stay at the old spot.
    if (g.gapAt(x, z, a.r) < a.r - 0.01) { const at = s.nav.nearest(x, z, a.r); a.x = at.x; a.z = at.z; }
  }

  // ───────────── Forced movement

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
      // A rock or body pushed it sideways: it returns to its line, the strip is drawn along it.
      const len = hypot(dx, dz) || 1, off = ((a.x - d.x0) * dz - (a.z - d.z0) * dx) / len, max = hypot(x, z) / 2, back = Math.max(-max, Math.min(max, off)) / len;
      x -= dz * back; z += dx * back;
    }
    const x0 = a.x, z0 = a.z;
    (hero && !dry ? slide : tread)(a, x, z);
    // Glancing it slides along the wall, head-on it stops.
    if (P.jammed || (P.hit && P.nx * dx + P.nz * dz < (hero ? HEAD_ON : -0.64) * hypot(dx, dz))) { d.hitWall = true; d.t = d.time; return; }
    if (hero && P.hit && d.mode === 'dash') {
      skid(a, x, z, x0, z0, dry);
      // Two walls meet in a corner: from here the roll would just stand still.
      if (hypot(a.x - x0, a.z - z0) < STUCK * hypot(x, z)) { d.hitWall = true; d.t = d.time; }
    }
  }
  /** Wall ate almost all the shift: make it up along the wall, else an angled roll would stand still. */
  function skid(a: Actor, x: number, z: number, x0: number, z0: number, dry: boolean): void {
    const side = z * P.nx - x * P.nz < 0 ? -1 : 1, tx = -P.nz * side, tz = P.nx * side;
    const more = SKID * hypot(x, z) - ((a.x - x0) * tx + (a.z - z0) * tz);
    if (more > 0) (dry ? tread : slide)(a, tx * more, tz * more);
  }
  /** Jump ended, broken or taken: the actor mustn't stay airborne. */
  function land(a: Actor): void {
    if (!a.data.leap || (a.drive?.mode === 'leap' && a.drive.t < a.drive.time)) return;
    const flier = a.data.leap === 2;
    delete a.data.leap;
    if (flier || a.layer !== 'air') return;
    a.layer = 'ground';
    s.emit('layer', { actor: a.id, layer: 'ground' });
  }

  // ───────────── Own will

  /** Full speed now, without the hit progress share. */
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
      // The player drives the hero, underground there's nothing to go around.
      const to = m.mode === 'to', dx = to ? m.x - a.x : m.x, dz = to ? m.z - a.z : m.z, len = hypot(dx, dz);
      const v = len < (to ? m.stop + 0.04 : 0.001) ? 0 : (to ? Math.min(speed, (len - m.stop) * 6) : speed * Math.min(1, len)) / len;
      tx = dx * v; tz = dz * v;
    }
    const x = a.x, z = a.z;
    if (!a.tempo) a.vx = a.vz = 0;
    // Hero acceleration is already in their move.
    else if (hero) { a.vx = tx; a.vz = tz; } else {
      const dx = tx - a.vx, dz = tz - a.vz, d = hypot(dx, dz), most = ((a.speed * boost(a)) / s.w.env.accel) * dt, k = d <= most ? 1 : most / d;
      a.vx += dx * k; a.vz += dz * k;
    }

    // The hero may step into water, but not right after returning to shore.
    go.x = a.vx * dt; go.z = a.vz * dt;
    if (!hero || paths.state().dry > s.w.time) shore(a, go.x, go.z);
    if (s.w.platforms.length && !a.platform) { const p = deck(a.x + go.x, a.z + go.z); if (p?.closed && p.moving) go.x = go.z = 0; }
    let ox = a.fx * dt + a.kx * reach, oz = a.fz * dt + a.kz * reach;
    // Wind and knockback won't dump one returned from a pit into the same pit: else they'd fall again and again. Step and drift may each be dry, but not together.
    if ((ox || oz) && (big(a) || spared(a) || (hero && paths.state().dry > 0 && paths.state().dry + SPARED > s.w.time)) && !deadlyAt(x + go.x, z + go.z)) { shore(a, go.x + ox, go.z + oz); ox = oz = 0; }
    // Check the stationary too: a wall could grow on them, an object run over.
    if (go.x || go.z || ox || oz || g.busy() || g.clear[g.cellAt(x, z)] < a.r + 0.4) {
      (hero && paths.state().dry <= s.w.time ? slide : tread)(a, go.x + ox, go.z + oz);
      const into = P.hit ? a.vx * P.nx + a.vz * P.nz : 0;
      if (into < 0) { a.vx -= P.nx * into; a.vz -= P.nz * into; }
    }
    const want = hypot(tx, tz);
    // Stands at the end of a path that fell short: also blocked, ai must know.
    if (ag && speed && ag.rest === GOING && m.mode === 'to' && !ag.dx && !ag.dz) { m.stuck += dt; return; }
    if (ag ? !speed || ag.rest !== GOING || (!ag.dx && !ag.dz) : !want) { m.stuck = 0; return; }
    if (!ag) { m.stuck = ((a.x - x) * tx + (a.z - z) * tz) / want < 0.2 * want * dt ? m.stuck + dt : 0; return; }
    ag.gain = mm(ag.gain + (((a.x - x) * ag.dx + (a.z - z) * ag.dz) / dt - ag.gain) * dt * 4);
    const full = speed * (m.mode === 'dir' ? Math.min(1, hypot(m.x, m.z)) : 1);
    if (ag.gain < 0.2 * full) m.stuck += dt; else if (ag.gain > 0.35 * full) m.stuck = 0;
  }

  // ───────────── Platforms and falling

  /** Which platform the point stood on before its shift. */
  function under(platforms: readonly Platform[], x: number, z: number): Platform | null {
    for (const o of platforms) if (!o.dead && onPlatform(o, x, z, o.px, o.pz)) return o;
    return null;
  }
  /** Static zones and objects ride the platform they stand on. A shore it runs onto stays put, so remember the cargo. */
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
      // Things become cargo by appearing on a platform or driving in themselves, but not under one that ran onto them and moored.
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
      // Jumped onto a platform: landing spot rides with it.
      if (d && onPlatform(p, d.x, d.z, p.px, p.pz)) { d.x += dx; d.z += dz; }
    }
  }
  /** Sides: the center never leaves, and the body edge smoothly returns inside. */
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

  /** Return spot taken: move at to the nearest one free of bodies on this side of walls. None: leave as is, the crowd will spread. */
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
      // For a foe it's enough to remember the return spot within a couple of steps.
      if (a.id !== s.w.hero.id && (s.w.tick + a.id) % 4) return;
      const inland = !deadlyAt(a.x + INLAND, a.z) && !deadlyAt(a.x - INLAND, a.z) && !deadlyAt(a.x, a.z + INLAND) && !deadlyAt(a.x, a.z - INLAND)
        && !deadlyAt(a.x + SLANT, a.z + SLANT) && !deadlyAt(a.x - SLANT, a.z + SLANT) && !deadlyAt(a.x + SLANT, a.z - SLANT) && !deadlyAt(a.x - SLANT, a.z - SLANT);
      if (inland) { a.safeX = a.x; a.safeZ = a.z; }
      return;
    }
    const x = a.x, z = a.z, kind = g.groundAt(x, z), d = a.drive;
    const at = s.nav.free(a.safeX, a.safeZ, a.r * 0.9) ? { x: a.safeX, z: a.safeZ } : s.nav.nearest(a.safeX, a.safeZ, a.r);
    // Nowhere to stand at all: leave as is, without dropping every tick.
    if (deadlyAt(at.x, at.z)) return;
    elbow(a, at);
    s.place(a, at.x, at.z);
    a.vx = a.vz = 0;
    a.platform = deck(at.x, at.z)?.id ?? 0;
    // The charge owner must see its end.
    if (d) { d.t = d.time; a.drive = d; }
    if (ag) ag.path = [];
    if (a.id === s.w.hero.id) paths.state().dry = s.w.time + DRY;
    if (big(a) || spared(a)) return;
    if (a.id !== s.w.hero.id) a.data.dry = s.w.time + FOE_DRY;
    s.emit('fall', { actor: a.id, ground: kind, x, z });
    const share = a.id === s.w.hero.id ? HERO.fallDamage : a.rank === 'elite' ? COMBAT.fall.elite : COMBAT.fall[a.weight];
    if (share >= 1) { s.combat.kill(a, 0, 'fall'); return; }
    // Water doesn't kill: health at least 1 during this hit.
    const floor = a.hpFloor;
    a.hpFloor = Math.max(1, floor);
    s.combat.hit(a, fallBlows.get(share)!, { source: 0, team: 'none', x, z });
    a.hpFloor = floor;
  }

  // ───────────── Tick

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
      // A finished charge lives until the next tick so the owner sees hitWall.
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
        // A platform could bring the landing spot to a wall.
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
      // Pressed to a wall or water, nowhere to retreat: let the neighbor move instead.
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
          // A side pressed against a wall you're passing: find a deck spot with neither. None: the side wins.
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
/** Platform axes. */
function turned(p: Platform): { c: number; n: number } {
  facing.c = cos(p.face); facing.n = sin(p.face);
  return facing;
}
