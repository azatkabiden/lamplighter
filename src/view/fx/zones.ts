// Ground zones: fill by world time, hit, cancel. The picture keeps its own state, the world isn't changed.
import { DT, type WorldView } from '../../core/types.ts';
import type { Engine } from './engine.ts';
import type { Ink } from './inks.ts';
import type { ZoneKind, ZoneLook } from './look.ts';
import { makeShade, shades, type Segment } from './shade.ts';

type Zone = WorldView['zones'][number];
export const PATTERN: Record<ZoneKind, number> = { warn: 0, fire: 1, poison: 2, cold: 3, light: 4, tar: 5, pull: 6, dark: 7, wind: 8, plain: 9 };
const INSIDE: Record<ZoneKind, Ink> = { warn: 'danger', fire: 'fire', poison: 'poison', cold: 'ice', light: 'warm', tar: 'tar', pull: 'teal', dark: 'shade', wind: 'mist', plain: 'warm' };
const TAU = Math.PI * 2;
/** How long the hit moment burns and a cancelled zone fades. */
const FLASH = 0.14, CANCEL = 0.12, APPEAR = 0.07;

type Track = {
  id: number; owner: number; look: ZoneLook; edge: number; priority: number; x: number; z: number; y: number; face: number; pface: number; nface: number; r: number; r0: number; arc: number; len: number; w: number; kind: 0 | 1 | 2 | 3;
  gaps: readonly number[]; from: number; hitAt: number; hits: boolean; fill: number; born: number; struckAt: number; goneAt: number; tick: number; seen: number; flew: boolean;
  /** How long there was to wait at birth, and whether still waiting. */
  wait: number; waits: boolean; /** Strip of an ongoing dash: burns until it ends. */ runs: boolean; def: string;
  /** Whether walls hold it, shadow row (−1: no walls near) and which place it was computed for. */
  shady: boolean; row: number; fitX: number; fitZ: number; fitFace: number; fitSize: number; fitWalls: number;
};
const blank = (): Track => ({ id: 0, owner: 0, look: { kind: 'plain' }, edge: 0, priority: 0, x: 0.5, z: 0.5, y: 0.5, face: 0.5, pface: 0.5, nface: 0.5, r: 0.5, r0: 0.5, arc: 0.5, len: 0.5, w: 0.5, kind: 0, gaps: [], from: 0.5, hitAt: 0.5, hits: false, fill: 0.5, born: 0.5, struckAt: 0.5, goneAt: 0.5, tick: 0, seen: 0, flew: false, wait: 0.5, waits: false, runs: false, def: '', shady: false, row: -1, fitX: 0.5, fitZ: 0.5, fitFace: 0.5, fitSize: 0.5, fitWalls: 0 });

/** Fill: 0 at windup start, exactly 1 at the hit. The world already applied the zone's pace (tempo) to from and hitAt. */
export const fillAt = (time: number, from: number, hitAt: number): number => (hitAt <= from ? 1 : Math.min(1, Math.max(0, (time - from) / (hitAt - from))));

const cuts: { a: number; b: number }[] = [];
/** Ring arcs between gaps, as start/end pairs. Gaps come in any order and overlapping, as inside() understands them. */
export function arcsOf(gaps: readonly number[], out: number[]): number {
  const n = gaps.length >> 1;
  let used = 0, count = 0;
  for (let i = 0; i < n; i++) {
    const w = gaps[i * 2 + 1];
    if (w <= 0) continue;
    if (w >= TAU) return 0;
    const from = gaps[i * 2] - w / 2, a = from - Math.floor(from / TAU) * TAU, it = (cuts[used] ??= { a: 0.5, b: 0.5 });
    let k = used++;
    for (; k > 0 && cuts[k - 1].a > a; k--) cuts[k] = cuts[k - 1];
    cuts[k] = it; it.a = a; it.b = a + w;
  }
  if (!used) { out[0] = 0; out[1] = TAU; return 1; }
  // A gap starting before the full circle may also cover the start of the next.
  let end = 0;
  for (let i = 0; i < used; i++) end = Math.max(end, cuts[i].b - TAU);
  const first = Math.max(end, 0);
  end = first;
  for (let i = 0; i < used; i++) {
    if (cuts[i].a - end > 0.02) { out[count * 2] = end; out[count * 2 + 1] = cuts[i].a; count++; }
    end = Math.max(end, cuts[i].b);
  }
  if (TAU - end > 0.02) {
    // Arc through zero: the circle's tail and start are one.
    if (!first && count && out[0] === 0) { out[0] = end - TAU; } else { out[count * 2] = end; out[count * 2 + 1] = TAU; count++; }
  }
  return count;
}

export function makeZones(fx: Engine, looks: Record<string, ZoneLook>, play: (name: string, x: number, z: number, face: number, r: number) => void, height: (x: number, z: number) => number, walls: readonly Segment[] = []) {
  const shade = makeShade(walls, fx.shadeMap.image.data as Float32Array);
  /** Changes when a temporary wall appears or vanishes. */
  let grown = 0;
  const live = new Map<number, Track>(), list: Track[] = [], dying: Track[] = [], pool: Track[] = [], guessed: Record<string, ZoneLook> = {}, arcs: number[] = [], landed: number[] = [], broken: number[] = [], { pen } = fx;
  let frame = 0;
  /** "Silence" condition: no ground warnings, only the hit itself and what remains are visible. */
  let quiet = false;

  /** No book entry: drawing from the zone data. */
  function guess(z: Zone): ZoneLook {
    const key = z.def + z.team;
    if (guessed[key]) return guessed[key];
    const e = z.blow?.element, kind: ZoneKind = z.hitAt > 0 ? 'warn' : e === 'fire' ? 'fire' : e === 'poison' ? 'poison' : e === 'cold' ? 'cold' : z.pull ? 'pull' : z.windX || z.windZ ? 'wind' : z.light ? 'light' : 'plain';
    return (guessed[key] = { kind, edge: z.blow || z.hitAt > 0 ? 'danger' : 'soft', hide: z.cover, strike: kind === 'warn' ? 'zone.strike' : undefined });
  }
  function dress(t: Track, z: Zone, time: number): void {
    const look = looks[z.def] ?? guess(z), edge = look.edge ?? (z.blow ? 'danger' : 'soft');
    t.def = z.def; t.look = look; t.edge = edge === 'soft' ? 2 : z.team === 'hero' || edge === 'safe' ? 1 : 0;
    t.priority = look.priority ?? (t.edge === 2 ? 0 : t.edge === 1 ? 1 : z.hitAt > 0 || z.from > time ? 3 : 2);
  }
  function take(z: Zone, time: number): Track {
    const t = pool.pop() ?? blank();
    t.id = z.id; t.owner = z.owner; dress(t, z, time);
    t.born = fx.now; t.struckAt = t.goneAt = -1; t.tick = -1; t.face = t.pface = t.nface = z.face; t.hits = false; t.hitAt = 0; t.from = z.from; t.fill = 1; t.flew = false; t.waits = t.runs = false; t.wait = z.from - time; t.shady = false; t.row = -1; t.fitWalls = -1;
    live.set(z.id, t); list.push(t);
    return t;
  }
  const area = (t: Track): number => (t.kind === 3 ? t.len * t.w : (t.arc / 2) * (t.r * t.r - t.r0 * t.r0));

  function drop(t: Track): void { shade.free(t.row); t.row = -1; pool.push(t); }
  /** Wall shadow: redone only when the zone moved, turned, resized or a wall may have grown nearby. A wave is computed for its whole path at once. */
  function fit(t: Track, z: Zone, w: WorldView): void {
    t.shady ||= shades(z);
    if (!t.shady) return;
    const line = t.kind === 3, size = line ? t.len + t.w : z.grow > 0 ? 0 : t.r;
    if (t.fitWalls === grown && Math.abs(t.x - t.fitX) + Math.abs(t.z - t.fitZ) < 0.03 && Math.abs(size - t.fitSize) < 0.01 && (!line || Math.abs(t.face - t.fitFace) < 0.005)) return;
    t.fitX = t.x; t.fitZ = t.z; t.fitFace = t.face; t.fitSize = size; t.fitWalls = grown;
    t.row = shade.fit(w, z, t.x, t.z, t.face, t.row);
  }
  /** Density and flash already at the pen. */
  function draw(t: Track): void { pen.shade = t.row + 1; paint(t); pen.shade = 0; }
  function paint(t: Track): void {
    if (quiet && t.edge === 0 && (t.waits || (t.hits && t.struckAt < 0))) return;
    const { look, edge } = t, plain = look.kind === 'plain', ink = edge === 1 && plain ? 'warm' : edge === 0 && plain ? 'danger' : INSIDE[look.kind], edgeInk: Ink = edge === 1 ? 'safe' : 'danger';
    pen.x = t.x; pen.y = t.y; pen.z = t.z; pen.face = t.face; pen.fill = t.fill;
    pen.priority = t.struckAt >= 0 && t.priority > 2 ? 2 : t.priority;
    // Not started yet: a foreign one like any warning, own as a quiet circle.
    pen.pattern = t.waits ? (edge === 0 ? PATTERN.warn : PATTERN.plain) : look.kind === 'cold' && !t.hits ? 2.8 : PATTERN[look.kind];
    if (t.kind === 3) {
      pen.r = t.len; pen.r0 = 0; pen.w = t.w;
      if (look.join) { fx.zone(4, ink, edgeInk, 3); fx.zone(4, ink, edgeInk, 4); } else fx.zone(3, ink, edgeInk, edge);
      return;
    }
    pen.r = t.r; pen.r0 = t.r0; pen.w = t.kind === 1 ? t.arc : TAU;
    if (t.kind !== 2 || !t.gaps.length) { fx.zone(t.kind, ink, edgeInk, edge); return; }
    const n = arcsOf(t.gaps, arcs);
    for (let i = 0; i < n; i++) { const a = arcs[i * 2], b = arcs[i * 2 + 1]; pen.face = t.face + (a + b) / 2; pen.w = b - a; fx.zone(2, ink, edgeInk, edge); }
  }
  function strike(t: Track): void { t.struckAt = fx.now; t.fill = 1; if (t.look.strike) burst(t, t.look.strike); }
  /** The hit raises dust over the whole shape, not from one point. */
  function burst(t: Track, name: string): void {
    if (name !== 'zone.strike') { play(name, t.x, t.z, t.face, t.kind === 3 ? t.len / 2 : t.r); return; }
    const n = Math.min(26, Math.ceil(area(t) * 1.5));
    for (let i = 0; i < n; i++) if (spot(t)) play(name, at.x, at.z, t.face, 1);
  }
  const at = { x: 0.5, z: 0.5 };
  /** Random point of the zone into at. false: it's behind a wall. */
  function spot(t: Track): boolean {
    let x: number, z: number;
    if (t.kind === 3) { x = fx.rnd() * t.len; z = (fx.rnd() - 0.5) * t.w; } else {
      const r = Math.sqrt(t.r0 * t.r0 + fx.rnd() * (t.r * t.r - t.r0 * t.r0)), a = (fx.rnd() - 0.5) * (t.kind === 1 ? t.arc : TAU);
      x = Math.cos(a) * r; z = Math.sin(a) * r;
    }
    const c = Math.cos(t.face), s = Math.sin(t.face);
    at.x = t.x + x * c - z * s; at.z = t.z + x * s + z * c;
    return t.kind === 3 ? shade.lit(t.row, true, t.w, x, z) : shade.lit(t.row, false, 0, at.x - t.x, at.z - t.z);
  }
  function drips(t: Track): void {
    const every = t.look.every!, { density } = fx.tuning;
    for (let i = 0; i < every.length; i++) {
      const d = every[i], whole = !!d.puff.wide || d.puff.dir === 'in', n = Math.floor(d.rate * (d.perArea && !whole ? area(t) : 1) * fx.tick * density + fx.rnd());
      for (let k = 0; k < n; k++) {
        let p;
        if (whole) { p = fx.at(t.x, t.z, t.y); p.r = t.r; } else if (!spot(t)) continue; else { p = fx.at(at.x, at.z, height(at.x, at.z)); }
        p.face = t.face; fx.puff(d.puff, p, 1, 1);
      }
    }
  }

  return {
    frame(w: WorldView, alpha: number): void {
      frame++; quiet = w.run.conditions.includes('silence');
      const back = DT * (1 - alpha), time = w.time - back, { now } = fx;
      grown = 0;
      for (let i = 0; i < w.walls.length; i++) if (!w.walls[i].dead) grown = (grown * 31 + w.walls[i].id) % 1e9;
      for (let i = 0; i < w.zones.length; i++) {
        const z = w.zones[i];
        if (z.dead) continue;
        const t = live.get(z.id) ?? take(z, time), s = z.shape;
        t.seen = frame;
        // the zone changed midway: tar was set alight
        if (t.def !== z.def) dress(t, z, time);
        if (t.look.hide && !t.look.every) continue;
        const jump = Math.abs(z.x - z.px) + Math.abs(z.z - z.pz) > 2, k = jump ? 1 : alpha;
        t.x = z.px + (z.x - z.px) * k; t.z = z.pz + (z.z - z.pz) * k;
        t.waits = z.from > time + 1e-6;
        // The world moves a zone with its owner only from its start, but the warning must be where it is now.
        if (t.waits && z.follow) for (let q = 0; q < w.actors.length; q++) { const a = w.actors[q]; if (a.id === z.follow) { t.x = a.px + (a.x - a.px) * alpha; t.z = a.pz + (a.z - a.pz) * alpha; break; } }
        t.y = height(t.x, t.z);
        if (t.tick !== w.tick) { t.pface = t.tick < 0 ? z.face : t.nface; t.nface = z.face; t.tick = w.tick; }
        let turn = t.nface - t.pface;
        if (turn > Math.PI) turn -= TAU; else if (turn < -Math.PI) turn += TAU;
        t.face = t.pface + turn * alpha;
        t.kind = s.kind === 'line' ? 3 : s.kind === 'ring' ? 2 : s.kind === 'sector' ? 1 : 0;
        t.r = Math.max(0.05, s.r - z.grow * back); t.r0 = s.kind === 'ring' ? Math.max(0, s.r0 - z.grow * back) : s.r0; t.arc = t.kind === 1 ? s.arc : TAU; t.len = s.len; t.w = s.w; t.gaps = s.gaps;
        fit(t, z, w);
        if (z.hitAt > 0) { t.hits = true; t.hitAt = z.hitAt; t.from = z.from; }
        if (t.waits) {
          // the thrown thing is still flying: its model draws it (src/view/artifacts)
          if (z.data.x0 !== undefined) { t.flew = true; t.born = now; continue; }
          t.fill = z.hitAt > 0 || t.wait <= 0 ? 0 : Math.min(1, Math.max(0, 1 - (z.from - time) / t.wait));
          if (!t.look.hide) { pen.alpha = Math.min(1, (now - t.born) / APPEAR) * (t.edge === 0 ? 1 : 0.7); pen.strike = 0; draw(t); }
          continue;
        }
        if (t.flew) { t.flew = false; play(`${z.def}.land`, t.x, t.z, t.face, t.r); }
        if (z.hitAt > 0) t.fill = z.hitAt <= z.from ? 1 : Math.min(1, Math.max(0, (time - z.from) / (z.hitAt - z.from))); else if (t.hits && t.struckAt < 0) strike(t); else t.fill = 1;
        if (!t.hits && t.priority === 3 && t.look.priority === undefined) t.priority = 2;
        t.runs = z.data.run === 1;
        // The world keeps a triggered warning a bit longer: it has nothing left to do on the ground.
        if (t.struckAt >= 0 && !t.runs && (t.look.kind === 'warn' || t.look.strike)) { const q = (now - t.struckAt) / FLASH; if (q < 1) { pen.alpha = 1 - q * q; pen.strike = 1 - q; draw(t); } continue; }
        const age = Math.min(1, (now - t.born) / APPEAR), end = z.until - time, fade = Math.max(0, t.runs || (t.hits && t.struckAt < 0) ? 1 : Math.min(1, end / 0.35));
        if (!t.look.hide) { pen.alpha = (t.look.alpha ?? 1) * age * fade; pen.strike = t.struckAt >= 0 ? Math.max(0, 1 - (now - t.struckAt) / FLASH) : 0; draw(t); }
        if (t.look.lamp) { pen.x = t.x; pen.y = t.y; pen.z = t.z; pen.k = Math.min(1, (now - t.born) / 0.3) * fade; fx.hold(t.look.lamp); }
        if (t.look.every) drips(t);
      }
      for (let i = list.length - 1; i >= 0; i--) {
        const t = list[i];
        if (t.seen === frame) continue;
        list[i] = list[list.length - 1]; list.length--;
        live.delete(t.id);
        // A windup ends its zone at the very moment of the hit, the owner's touch tells that. Owner knocked or killed, time not up: cancelled.
        if (t.hits && t.struckAt < 0 && ((w.time >= t.hitAt - 1e-6 && !broken.includes(t.owner)) || (landed.includes(t.owner) && w.time >= t.hitAt - DT * 1.5))) strike(t);
        else if (t.struckAt < 0) { t.goneAt = now; if (t.look.end) play(t.look.end, t.x, t.z, t.face, t.kind === 3 ? t.len / 2 : t.r); }
        // Dash ended: the strip fades instead of flashing again.
        if (t.runs) { t.struckAt = -1; t.goneAt = now; }
        if (t.look.hide || t.flew || (t.goneAt < 0 && !(t.look.kind === 'warn' || t.look.strike))) { drop(t); continue; }
        dying.push(t);
      }
      if (landed.length) landed.length = 0;
      if (broken.length) broken.length = 0;
      for (let i = dying.length - 1; i >= 0; i--) {
        const t = dying[i], q = t.struckAt >= 0 ? (now - t.struckAt) / FLASH : (now - t.goneAt) / CANCEL;
        if (q >= 1) { dying[i] = dying[dying.length - 1]; dying.length--; drop(t); } else if (t.struckAt >= 0) { pen.alpha = 1 - q * q; pen.strike = 1 - q; draw(t); } else { pen.alpha = (t.look.alpha ?? 1) * (1 - q); pen.strike = 0; draw(t); }
      }
      if (shade.changed()) fx.shadeMap.needsUpdate = true;
    },
    /** The foe finished the hit: a zone that vanished this frame triggered rather than was cancelled. */
    touched(owner: number): void { landed.push(owner); },
    /** Windup knocked or owner died. */
    stopped(owner: number): void { broken.push(owner); },
    /** For tests: fill of a drawn zone. */
    fill(id: number): number { return live.get(id)?.fill ?? -1; },
    clear(): void { shade.clear(); pool.push(...list, ...dying); live.clear(); list.length = dying.length = landed.length = broken.length = 0; },
  };
}
