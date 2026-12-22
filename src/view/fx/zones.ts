// Зоны на земле: заполнение по времени мира, удар, отмена. Состояние картинки своё, мир не меняется.
import { DT, type WorldView } from '../../core/types.ts';
import type { Engine } from './engine.ts';
import type { Ink } from './inks.ts';
import type { ZoneKind, ZoneLook } from './look.ts';

type Zone = WorldView['zones'][number];
export const PATTERN: Record<ZoneKind, number> = { warn: 0, fire: 1, poison: 2, cold: 3, light: 4, tar: 5, pull: 6, dark: 7, wind: 8, plain: 9 };
const INSIDE: Record<ZoneKind, Ink> = { warn: 'danger', fire: 'fire', poison: 'poison', cold: 'ice', light: 'warm', tar: 'tar', pull: 'teal', dark: 'shade', wind: 'mist', plain: 'warm' };
const TAU = Math.PI * 2;
/** Сколько горит миг удара и гаснет сорванная зона. */
const FLASH = 0.14, CANCEL = 0.12, APPEAR = 0.07;

type Track = {
  id: number; def: string; look: ZoneLook; edge: number; x: number; z: number; y: number; face: number; pface: number; nface: number; r: number; r0: number; arc: number; len: number; w: number; kind: 0 | 1 | 2 | 3;
  gaps: readonly number[]; from: number; hitAt: number; hits: boolean; fill: number; born: number; struckAt: number; goneAt: number; tick: number; seen: number; alpha: number; flew: boolean;
};

/** Заполнение: 0 в начале замаха, ровно 1 в миг удара. Ход зоны (tempo) мир уже вложил в from и hitAt. */
export const fillAt = (time: number, from: number, hitAt: number): number => (hitAt <= from ? 1 : Math.min(1, Math.max(0, (time - from) / (hitAt - from))));

export function makeZones(fx: Engine, looks: Record<string, ZoneLook>, play: (name: string, x: number, z: number, o: { face: number; r: number }) => void, height: (x: number, z: number) => number) {
  const live = new Map<number, Track>(), dying: Track[] = [], pool: Track[] = [], guessed: Record<string, ZoneLook> = {};
  let frame = 0;

  /** Нет записи в книге: рисунок по данным зоны. */
  function guess(z: Zone): ZoneLook {
    const key = z.def + z.team;
    if (guessed[key]) return guessed[key];
    const e = z.blow?.element, kind: ZoneKind = z.hitAt > 0 ? 'warn' : e === 'fire' ? 'fire' : e === 'poison' ? 'poison' : e === 'cold' ? 'cold' : z.pull ? 'pull' : z.windX || z.windZ ? 'wind' : z.light ? 'light' : 'plain';
    return (guessed[key] = { kind, edge: z.blow || z.hitAt > 0 ? 'danger' : 'soft', hide: z.cover, strike: kind === 'warn' ? 'zone.strike' : undefined });
  }
  function take(z: Zone): Track {
    const t = pool.pop() ?? ({} as Track), look = looks[z.def] ?? guess(z), edge = look.edge ?? (z.blow ? 'danger' : 'soft');
    t.id = z.id; t.def = z.def; t.look = look; t.edge = edge === 'soft' ? 2 : z.team === 'hero' ? 1 : edge === 'safe' ? 1 : 0;
    t.born = fx.now; t.struckAt = t.goneAt = -1; t.tick = -1; t.face = t.pface = t.nface = z.face; t.hits = false; t.hitAt = 0; t.from = z.from; t.fill = 1; t.alpha = look.alpha ?? 1; t.flew = false;
    live.set(z.id, t);
    return t;
  }
  const area = (t: Track): number => (t.kind === 3 ? t.len * t.w : (t.arc / 2) * (t.r * t.r - t.r0 * t.r0));

  function draw(t: Track, alpha: number, strike: number): void {
    const { look } = t, kind = PATTERN[look.kind], face = t.face, ink = t.edge === 1 && look.kind === 'plain' ? 'warm' : t.edge === 0 && look.kind === 'plain' ? 'danger' : INSIDE[look.kind], edgeInk: Ink = t.edge === 1 ? 'safe' : 'danger', pattern = look.kind === 'cold' && !t.hits ? 2.8 : kind;
    if (t.kind === 3) { fx.zone(t.x, t.y, t.z, face, 3, t.len, 0, t.w, t.fill, alpha, pattern, strike, ink, edgeInk, t.edge); return; }
    if (t.kind !== 2 || !t.gaps.length) { fx.zone(t.x, t.y, t.z, face, t.kind, t.r, t.r0, t.kind === 1 ? t.arc : TAU, t.fill, alpha, pattern, strike, ink, edgeInk, t.edge); return; }
    // Кольцо с проходами: дуги между ними. Проходы приходят по порядку, центр и ширина.
    const g = t.gaps, n = g.length >> 1;
    for (let i = 0; i < n; i++) {
      const a = g[i * 2] + g[i * 2 + 1] / 2, j = (i + 1) % n;
      let b = g[j * 2] - g[j * 2 + 1] / 2;
      while (b <= a) b += TAU;
      if (b - a > 0.02 && b - a < TAU) fx.zone(t.x, t.y, t.z, face + (a + b) / 2, 2, t.r, t.r0, b - a, t.fill, alpha, pattern, strike, ink, edgeInk, t.edge);
    }
  }
  function strike(t: Track): void { t.struckAt = fx.now; t.fill = 1; if (t.look.strike) burst(t, t.look.strike); }
  /** Удар поднимает пыль по всей фигуре, а не из одной точки. */
  function burst(t: Track, name: string): void {
    if (name !== 'zone.strike') { play(name, t.x, t.z, { face: t.face, r: t.kind === 3 ? t.len / 2 : t.r }); return; }
    const n = Math.min(26, Math.ceil(area(t) * 1.5));
    for (let i = 0; i < n; i++) { spot(t); play(name, at.x, at.z, { face: t.face, r: 1 }); }
  }
  const at = { x: 0, z: 0 };
  function spot(t: Track): void {
    let x: number, z: number;
    if (t.kind === 3) { x = fx.rnd() * t.len; z = (fx.rnd() - 0.5) * t.w; } else {
      const r = Math.sqrt(t.r0 * t.r0 + fx.rnd() * (t.r * t.r - t.r0 * t.r0)), a = (fx.rnd() - 0.5) * (t.kind === 1 ? t.arc : TAU);
      x = Math.cos(a) * r; z = Math.sin(a) * r;
    }
    const c = Math.cos(t.face), s = Math.sin(t.face);
    at.x = t.x + x * c - z * s; at.z = t.z + x * s + z * c;
  }

  return {
    frame(w: WorldView, alpha: number, dt: number): void {
      frame++;
      const back = DT * (1 - alpha), time = w.time - back, { now } = fx;
      for (const z of w.zones) {
        if (z.dead) continue;
        const t = live.get(z.id) ?? take(z), s = z.shape;
        t.seen = frame;
        if (t.look.hide && !t.look.every) continue;
        const jump = Math.abs(z.x - z.px) + Math.abs(z.z - z.pz) > 2, k = jump ? 1 : alpha;
        t.x = z.px + (z.x - z.px) * k; t.z = z.pz + (z.z - z.pz) * k; t.y = height(t.x, t.z);
        if (t.tick !== w.tick) { t.pface = t.tick < 0 ? z.face : t.nface; t.nface = z.face; t.tick = w.tick; }
        let turn = t.nface - t.pface;
        if (turn > Math.PI) turn -= TAU; else if (turn < -Math.PI) turn += TAU;
        t.face = t.pface + turn * alpha;
        t.kind = s.kind === 'line' ? 3 : s.kind === 'ring' ? 2 : s.kind === 'sector' ? 1 : 0;
        t.r = Math.max(0.05, s.r - z.grow * back); t.r0 = s.kind === 'ring' ? Math.max(0, s.r0 - z.grow * back) : s.r0; t.arc = t.kind === 1 ? s.arc : TAU; t.len = s.len; t.w = s.w; t.gaps = s.gaps;
        if (z.from > time) { if (z.data.x0 !== undefined) { toss(t, z, time); t.flew = true; } t.born = now; continue; }
        if (t.flew) { t.flew = false; play(`${z.def}.land`, t.x, t.z, { face: t.face, r: t.r }); }
        if (z.hitAt > 0) { t.hits = true; t.hitAt = z.hitAt; t.from = z.from; t.fill = fillAt(time, z.from, z.hitAt); } else if (t.hits && t.struckAt < 0) strike(t);
        // Сработавшее предупреждение мир держит ещё немного: на земле ему уже делать нечего.
        if (t.struckAt >= 0 && (t.look.kind === 'warn' || t.look.strike)) { const q = (now - t.struckAt) / FLASH; if (q < 1) draw(t, 1 - q * q, 1 - q); continue; }
        const age = Math.min(1, (now - t.born) / APPEAR), end = z.until - time, fade = t.hits && t.struckAt < 0 ? 1 : Math.min(1, end / 0.35);
        if (!t.look.hide) draw(t, t.alpha * age * Math.max(0, fade), t.struckAt >= 0 ? Math.max(0, 1 - (now - t.struckAt) / FLASH) : 0);
        if (t.look.every) for (const d of t.look.every) {
          const n = d.puff.wide || d.puff.dir === 'in' ? fx.some(d.rate * dt * fx.tuning.density) : fx.some(d.rate * (d.perArea ? area(t) : 1) * dt * fx.tuning.density);
          for (let i = 0; i < n; i++) {
            let p;
            if (d.puff.wide || d.puff.dir === 'in') { p = fx.at(t.x, t.z, t.y); p.r = t.r; } else { spot(t); p = fx.at(at.x, at.z, height(at.x, at.z)); }
            p.face = t.face; fx.puff(d.puff, p, 1 / fx.tuning.density);
          }
        }
      }
      for (const t of live.values()) {
        if (t.seen === frame) continue;
        live.delete(t.id);
        if (t.look.hide || t.kind === undefined) { pool.push(t); continue; }
        // Замах атаки гасит свою зону в самый миг удара; раньше срока: атаку сорвали.
        if (t.hits && t.struckAt < 0 && w.time >= t.hitAt - DT * 1.5) strike(t); else if (t.struckAt < 0) t.goneAt = now;
        dying.push(t);
      }
      for (let i = dying.length - 1; i >= 0; i--) {
        const t = dying[i], q = t.struckAt >= 0 ? (now - t.struckAt) / FLASH : (now - t.goneAt) / CANCEL;
        if (q >= 1) { dying[i] = dying[dying.length - 1]; dying.length--; pool.push(t); } else if (t.struckAt >= 0) draw(t, 1 - q * q, 1 - q); else draw(t, t.alpha * (1 - q), 0);
      }
    },
    /** Для проверок: заполнение нарисованной зоны. */
    fill(id: number): number { return live.get(id)?.fill ?? -1; },
    clear(): void { for (const t of live.values()) pool.push(t); live.clear(); pool.push(...dying); dying.length = 0; },
  };
  /** Брошенное летит дугой до места, где раскроется. */
  function toss(t: Track, z: Zone, time: number): void {
    const x0 = z.data.x0, z0 = z.data.z0, k = Math.min(1, Math.max(0, 1 - (z.from - time) / 0.35)), x = x0 + (z.x - x0) * k, zz = z0 + (z.z - z0) * k;
    fx.sprite('dab', z.def.includes('tar') ? 'wood' : 'gold', x, t.y + 0.7 * (1 - k) + 5.2 * k * (1 - k) + 0.15, zz, 0.2);
  }
}
