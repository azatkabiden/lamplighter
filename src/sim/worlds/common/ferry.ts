import type { PlatformBehaviour, Sim } from '../../../core/api.ts';
import { cos, hypot, sin, TAU } from '../../../core/math.ts';
import type { Actor, Platform, Vec } from '../../../core/types.ts';
import { data } from '../../../data/index.ts';

/** Что везёт героя через весь кусок с боем: плот, вагончик, трамвай. */
export interface FerryPlan {
  /** Имя на карте и имя механики: под коротким именем живёт набросок перевозки. От id идут cue: .board, .go, .land. */
  map: string; id: string;
  /** Секунд на первый путь и во сколько раз он короче на повторе. */
  time: number; repeat: number;
  /** Кто лезет: по волне раз в EVERY с. */
  waves: string[][];
  /** cue за SPLASH до врага и в миг появления; он же таймер. */
  omen: string; climb: string;
  /** Можно ли сейчас ехать. Нет: стоит с героем и без него. */
  ready?(s: Sim, p: Platform): boolean;
}
export interface Ferry { behaviour: PlatformBehaviour; climb(s: Sim, t: { x: number; z: number; data: Record<string, number> }): void; /** Платформы с карты ждут у первой точки. */ moor(s: Sim): void; /** Каждый шаг: сошёл с причалившей. */ ashore(s: Sim): void }
/** Сколько стоять до отправления, с; ход пустого и повторного пути, м/с; враги на борту. */
const BOARD = 0.8, FAST = 4, GROUP = 200;
/** Первая волна, промежуток, тишина перед концом, знак до появления, с. */
const FIRST = 3, EVERY = 11, QUIET = 8, SPLASH = 0.9;
/** Пустой плот идёт к берегу, если герой стоит у воды не дальше этого. */
const CALL = 12;

/** Этот уровень уже пройден на этой сложности или это не кампания: плавание вдвое короче. */
export function repeated(s: Sim): boolean {
  const { run, profile } = s.w, def = data.levels[run.level];
  return run.kind !== 'campaign' || !def || profile.beacons[run.difficulty] > def.number;
}
export const lengthOf = (path: readonly Vec[]): number => path.reduce((sum, p, i) => sum + (i ? hypot(p.x - path[i - 1].x, p.z - path[i - 1].z) : 0), 0);
/** Герой на палубе. Унесло на привал: номер платформы у него ещё прежний, и борта втянули бы его назад, поэтому смотрим на место. */
export function riding(s: Sim, p: Platform): boolean {
  const me = s.hero.actor();
  if (me.platform !== p.id) return false;
  if (hypot(me.x - p.x, me.z - p.z) > hypot(p.hw, p.hd) + 1) { me.platform = 0; return false; }
  return me.hp > 0;
}
const far = (a: Vec, b: Vec): number => hypot(a.x - b.x, a.z - b.z);

/** Место у борта: из них берутся самые дальние от героя. */
function rim(p: Platform, i: number): Vec {
  const a = p.face + ((i + 0.5) / 8) * TAU, k = 0.95 / Math.max(Math.abs(cos(a - p.face)) / (p.hw - 0.3), Math.abs(sin(a - p.face)) / (p.hd - 0.3));
  return { x: p.x + cos(a) * k, z: p.z + sin(a) * k };
}

export function ferry(o: FerryPlan): Ferry {
  const ready = (s: Sim, p: Platform): boolean => o.ready?.(s, p) ?? true;
  /** Поплыть к другому концу. held: с героем и боем, на все положенные секунды. */
  function sail(s: Sim, p: Platform, held: boolean, closed: boolean): void {
    p.data.to = p.data.to ? 0 : 1;
    p.data.held = held ? 1 : 0;
    const time = o.time * (repeated(s) ? o.repeat : 1);
    p.speed = held ? lengthOf(p.path) / time : FAST;
    Object.assign(p.data, { from: s.w.time, end: s.w.time + time, next: s.w.time + FIRST, wave: 0, aboard: 0 });
    p.at += p.data.to ? 1 : -1;
    p.moving = true;
    p.closed = closed;
    s.emit('cue', { id: `${o.id}.go`, actor: 0, x: p.x, z: p.z, value: held ? time : 0 });
  }
  function wave(s: Sim, p: Platform): void {
    const me = s.hero.actor(), list = o.waves[p.data.wave++ % o.waves.length], sides = [0, 1, 2, 3, 4, 5, 6, 7].sort((a, b) => far(rim(p, b), me) - far(rim(p, a), me) || a - b);
    list.forEach((_, n) => {
      const at = rim(p, sides[n * 2]);
      s.after(SPLASH + n * 0.25, o.climb, { x: at.x - p.x, z: at.z - p.z, data: { raft: p.id, wave: p.data.wave - 1, n } });
      s.emit('cue', { id: o.omen, actor: 0, x: at.x, z: at.z, value: SPLASH });
    });
  }
  /** Враг перелез через борт. Место в таймере отмерено от середины плота: плот успел уплыть. */
  function climb(s: Sim, t: { x: number; z: number; data: Record<string, number> }): void {
    const p = s.platform(t.data.raft);
    if (!p?.moving || !p.closed) return;
    const a: Actor = s.ai.spawn(o.waves[t.data.wave % o.waves.length][t.data.n], p.x + t.x, p.z + t.z, { group: GROUP });
    a.ai.state = 'chase';
    a.platform = p.id;
    // Награда за каждую волну одна, сколько бы раз ни пришлось плыть заново.
    if (t.data.wave < (p.data.paid ?? 0)) a.reward = 0; else p.data.paid = t.data.wave + 1;
    s.emit('cue', { id: o.climb, actor: a.id, x: a.x, z: a.z, value: a.r });
  }

  /** Встал, и поехали. Борта закрыты до конца, всю дорогу лезут враги. */
  const behaviour: PlatformBehaviour = {
    step(s, p) {
      const me = s.hero.actor(), d = p.data, aboard = riding(s, p);
      if (p.moving) {
        if (!p.closed) return;
        // Героя унесло на привал: бой кончился, плот доплывёт пустым.
        if (!aboard) { p.closed = false; p.speed = FAST; d.held = 0; return; }
        if (d.held && s.w.time >= d.next && s.w.time < d.end - QUIET) { d.next = s.w.time + EVERY; wave(s, p); }
        return;
      }
      if (!aboard) {
        d.wait = 0;
        const here = p.path[p.at], there = p.path[d.to ? 0 : p.path.length - 1];
        if (me.hp > 0 && far(me, there) < CALL && far(me, there) < far(me, here) && ready(s, p)) sail(s, p, false, false);
        return;
      }
      // Приплыл: сначала сойти на берег, потом можно назад.
      if (d.aboard) return;
      if (!ready(s, p)) { d.wait = 0; return; }
      if (!d.wait) { d.wait = s.w.time + BOARD; s.emit('cue', { id: `${o.id}.board`, actor: 0, x: p.x, z: p.z, value: BOARD }); }
      if (s.w.time >= d.wait) { d.wait = 0; sail(s, p, !d.done, true); }
    },
    arrive(s, p) {
      const next = p.at + (p.data.to ? 1 : -1), me = s.hero.actor();
      if (next >= 0 && next < p.path.length) { p.at = next; p.moving = true; return; }
      if (p.closed && p.data.held) p.data.done = 1;
      p.data.aboard = p.closed && me.platform === p.id ? 1 : 0;
      p.closed = false;
      s.emit('cue', { id: `${o.id}.land`, actor: 0, x: p.x, z: p.z, value: 0 });
    },
  };
  /** Сошёл с причалившего плота. */
  function ashore(s: Sim): void {
    const me = s.hero.actor();
    for (const p of s.w.platforms) if (p.def === o.id && p.data.aboard && me.platform !== p.id) p.data.aboard = 0;
  }
  function moor(s: Sim): void {
    for (const p of s.w.platforms) if (p.def === o.map && p.path.length > 1) { p.def = o.id; p.moving = p.closed = false; p.at = 0; }
  }
  return { behaviour, climb, moor, ashore };
}
