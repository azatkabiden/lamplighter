// Эффекты. Снаружи:
//   const fx = createFx(view, { quality: 'high' });
//   listeners: [fx.on]                      события sim
//   fx.frame(s.w, alpha, dt, camera.position); view.setLamps([...мои, ...fx.lamps]); view.render(…);
//   fx.add(book); fx.play('имя', x, z, { face, r });   свои эффекты, язык в look.ts
import type * as THREE from 'three';
import type { GameEvent } from '../../core/events.ts';
import type { WorldView } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import type { View } from '../render/index.ts';
import type { Level } from '../render/quality.ts';
import { artifacts } from './book/artifacts.ts';
import { combat, WORLD_MATTER } from './book/combat.ts';
import { elite } from './book/elite.ts';
import { RARITY, world } from './book/world.ts';
import { createEngine, type Place } from './engine.ts';
import type { Ink, Scheme } from './inks.ts';
import type { AuraLook, Book, Drip, Effect, Matter, PropLook, ShotLook, ZoneLook } from './look.ts';
import { makeNumbers } from './numbers.ts';
import { makeZones } from './zones.ts';

export type * from './look.ts';
export type { Scheme } from './inks.ts';
export type { Ribbon } from './engine.ts';
export const BOOKS: readonly Book[] = [combat, elite, artifacts, world];
/** Плотность частиц по качеству. Важное для чтения боя (key) не редеет никогда. */
export const DENSITY: Record<Level, number> = { low: 0.45, medium: 0.75, high: 1 };

export interface FxOptions {
  quality?: Level;
  /** «Меньше вспышек», «Меньше движения», схема цветов зон, числа урона. */
  lessFlashes?: boolean; lessMotion?: boolean; scheme?: Scheme; numbers?: boolean;
  /** Высота земли и высота огня маяка над его основанием. */
  height?: (x: number, z: number) => number; lamp?: number;
}
type Actor = WorldView['actors'][number];
type How = Partial<Pick<Place, 'y' | 'face' | 'r' | 'arc' | 'tx' | 'ty' | 'tz' | 'anchor' | 'dir' | 'scale' | 'wait'>>;
const TAU = Math.PI * 2, CHEST = 0.85;
/** Ведут свою линию от точки к точке: общий розыгрыш по имени им не подходит. */
const OWN = new Set(['artifact.hook', 'artifact.thunder-jar']);

export function createFx(view: View, o: FxOptions = {}) {
  const fx = createEngine(view), { tuning } = fx, height = o.height ?? (() => 0), flameAt = o.lamp ?? 5.6;
  const effects: Record<string, Effect> = {}, looks: Record<string, ZoneLook> = {}, shots: Record<string, ShotLook> = {}, auras: Record<string, AuraLook> = {}, props: Record<string, PropLook> = {}, matter: Record<string, Matter> = {};
  const numbers = makeNumbers(fx);
  let w: WorldView | null = null, prized = -9, bolt = { x: 0, z: 0, at: -9 }, hook = { from: 0, to: 0, at: -9 }, lit = -1, litAt = { x: 0, z: 0 }, wake = -1;

  function add(b: Book): void {
    Object.assign(effects, b.effects); Object.assign(looks, b.zones); Object.assign(shots, b.shots); Object.assign(auras, b.auras); Object.assign(props, b.props); Object.assign(matter, b.matter);
  }
  for (const b of BOOKS) add(b);

  const set = (s: FxOptions): void => {
    if (s.quality) tuning.density = DENSITY[s.quality];
    tuning.calm = s.lessFlashes ?? tuning.calm; tuning.still = s.lessMotion ?? tuning.still; numbers.on = s.numbers ?? numbers.on;
    if (s.scheme && s.scheme !== tuning.scheme) { tuning.scheme = s.scheme; fx.recolor(); }
  };
  set({ quality: 'high', ...o });

  const place = (x: number, z: number, how?: How): Place => {
    const p = fx.at(x, z, height(x, z));
    if (how) { const { y, ...rest } = how; Object.assign(p, rest); if (y !== undefined) p.y += y; if (how.tx !== undefined) p.ty = p.floor; }
    return p;
  };
  /** Сыграть по имени. Нет такого: false. y от земли. */
  function play(name: string, x: number, z: number, how?: How, times = 1): boolean {
    const e = effects[name];
    if (!e) return false;
    fx.play(e, place(x, z, how), times);
    return true;
  }
  const zones = makeZones(fx, looks, play, height);

  // ───────────── События

  const actor = (id: number): Actor | undefined => w?.actors.find((a) => a.id === id);
  const hero = (): Actor | undefined => (w ? actor(w.hero.id) : undefined);
  const size = (a: Actor): number => Math.min(3.2, Math.max(0.75, a.r / 0.42));
  /** На теле: летит вместе с ним. */
  const onBody = (name: string, a: Actor | undefined, how: How = {}): boolean => !!a && play(name, a.x, a.z, { anchor: a.id === w!.hero.id ? 0 : fx.anchor(a.id), scale: size(a), face: a.face, ...how });
  let where: keyof typeof WORLD_MATTER = 'forest';
  const matterOf = (def: string): Matter => matter[def] ?? WORLD_MATTER[where];

  type On = { [K in GameEvent['type']]?: (e: Extract<GameEvent, { type: K }>) => void };
  const handlers: On = {
    hit(e) {
      const a = actor(e.target), mine = e.target === w!.hero.id, r = a?.r ?? 0.4, k = a ? size(a) : 1, still = e.kind === 'status';
      const from = actor(e.source), face = e.dirX || e.dirZ ? Math.atan2(e.dirZ, e.dirX) : from ? Math.atan2(e.z - from.z, e.x - from.x) : 0;
      const got = e.amount, ink: Ink = mine ? 'wound' : got <= 0 ? 'guard' : e.crit ? 'crit' : still ? 'tick' : 'number';
      numbers.add(e.target, got > 0 ? got : e.absorbed, e.x, height(e.x, e.z) + 1.25 * k + 0.35, e.z, ink, e.crit);
      if (still) return;
      const how: How = { face, y: CHEST * Math.min(k, 1.5) };
      const x = e.x - Math.cos(face) * r * 0.7, z = e.z - Math.sin(face) * r * 0.7;
      if (mine) { if (!play(`hit.${e.tag}`, e.x, e.z, how)) onBody(e.heavy ? 'hero.hit.heavy' : 'hero.hit', a, { ...how, scale: 1 }); return; }
      const own = play(`hit.${e.tag}`, x, z, how);
      if (!own) play(e.secondary ? 'hit.small' : 'hit', x, z, how);
      play(`matter.${matterOf(e.targetDef)}`, x, z, how, e.secondary ? 0.4 : e.heavy ? 1.6 : 1);
      if (e.heavy && !e.secondary) play('hit.heavy', x, z, how);
      if (e.crit) play('hit.crit', x, z, how);
      if (e.element !== 'none' && !own) play(`hit.${e.element}`, x, z, how, e.secondary ? 0.5 : 1);
    },
    blocked(e) {
      const a = actor(e.target), from = actor(e.source), face = from ? Math.atan2(from.z - e.z, from.x - e.x) : 0, r = (a?.r ?? 0.4) + 0.15;
      play(`blocked.${e.why}`, e.x + Math.cos(face) * r, e.z + Math.sin(face) * r, { face, y: CHEST });
    },
    kill(e) {
      const a = actor(e.target), k = a ? size(a) : 1;
      if (e.rank === 'guard' || e.rank === 'boss') prized = fx.now;
      if (play(`kill.${e.def}`, e.x, e.z, { scale: k, r: a?.r ?? 0.4 })) return;
      play(e.rank === 'boss' ? 'kill.boss' : e.rank === 'guard' || e.elite.length ? 'kill.elite' : `kill.${e.weight}`, e.x, e.z, { scale: Math.min(k, 2) });
    },
    heal(e) {
      const a = actor(e.target);
      if (!a) return;
      if (e.target === w!.hero.id) { onBody('heal', a, {}); numbers.add(-2, e.amount, a.x, height(a.x, a.z) + 1.9, a.z, 'cure', false, '+'); } else onBody('heal', a, {});
    },
    shield(e) {
      const a = actor(e.target);
      if (!a) return;
      if (e.broken) onBody('shield.break', a); else if (Math.abs(a.shield - e.amount) < 1e-6) onBody(e.target === w!.hero.id ? 'shield.up.hero' : 'shield.up', a);
    },
    status(e) { const a = actor(e.target), start = auras[e.status]?.start; if (a && start && (e.on ? e.stacks === 1 : e.status === 'frozen')) onBody(start, a, { y: 0.4 }); },
    interrupted(e) { if (e.actor === w!.hero.id) fx.cancelSlashes(0); },
    swing(e) {
      const a = actor(e.actor), name = effects[`swing.${e.id}.${e.step}`] ? `swing.${e.id}.${e.step}` : `swing.${e.id}`, s = effects[name]?.slashes?.[0], mine = e.actor === w!.hero.id, hit = data.melee[e.id]?.hits[e.step];
      if (!a || !s) return;
      // Мазок начинается чуть раньше касания: остриё доходит до середины ровно в миг удара.
      const lead = Math.min(s.sweep * 0.6, e.windup * 0.4);
      play(name, a.x, a.z, { anchor: mine ? 0 : fx.anchor(a.id), face: e.face, r: a.action?.data.reach ?? hit?.reach ?? 2, arc: hit?.arc ?? 2, dir: e.step % 2 ? -1 : 1, wait: e.windup - lead });
    },
    touch(e) {
      const a = actor(e.actor);
      if (!a) return;
      const how: How = { face: a.action?.face ?? a.face, r: a.action?.data.reach ?? 1.5 }, x = a.x + Math.cos(how.face!) * 1.3, z = a.z + Math.sin(how.face!) * 1.3, name = `touch.${e.id}`;
      const round = (data.melee[e.id]?.hits[e.step]?.arc ?? 0) > 6;
      if (!play(`${name}.${e.step}`, round ? a.x : x, round ? a.z : z, how)) play(name, e.actor === w!.hero.id ? x : a.x, e.actor === w!.hero.id ? z : a.z, how);
    },
    windup(e) { play(`windup.${e.id}`, e.x, e.z, { face: actor(e.actor)?.action?.face ?? 0 }); },
    shot(e) { const s = w!.shots.find((it) => it.id === e.shot), face = s ? Math.atan2(s.total ? s.tz - s.z : s.vz, s.total ? s.tx - s.x : s.vx) : 0; play(`shot.${e.def}`, e.x + Math.cos(face) * 0.4, e.z + Math.sin(face) * 0.4, { face, y: CHEST }); },
    shotEnd(e) {
      const s = w!.shots.find((it) => it.id === e.shot), how: How = { r: s?.data.area ?? 1, face: s ? Math.atan2(s.vz, s.vx) : 0 };
      if (!play(`end.${e.def}.${e.why}`, e.x, e.z, how)) play(`end.${e.why}`, e.x, e.z, how);
    },
    dodge(e) { fx.cancelSlashes(0); onBody('dodge', actor(e.actor), { face: Math.atan2(e.dirZ, e.dirX), anchor: -1 }); },
    dodgedThrough(e) { onBody('dodgedThrough', actor(e.actor)); },
    flash(e) { fx.cancelSlashes(0); if (!play(`flash.${e.lens}`, e.x, e.z, { r: e.r })) play('flash.plain', e.x, e.z, { r: e.r }); },
    potion(e) { onBody(`potion.${e.id}`, hero()); },
    artifact(e) { const name = `artifact.${e.id}`; if (!OWN.has(name)) play(name, e.x, e.z, { anchor: 0, face: hero()?.face ?? 0 }); },
    spawn(e) { const a = actor(e.actor); if (a && a.team === 'foe' && w!.time > 1) onBody('spawn', a); },
    noticed(e) { const a = actor(e.actor); if (a) numbers.add(-a.id, 1, a.x, height(a.x, a.z) + 1.5 * size(a), a.z, 'alert', false, '!'); },
    phase(e) { onBody('phase', actor(e.actor), { scale: 1 }); },
    prop(e) { const name = `prop.${e.def}.${e.state}`; play(name, e.x, e.z); if (e.def === 'chest' && e.state === 'open') prized = fx.now; },
    wall(e) {
      const it = w!.walls.find((q) => q.id === e.wall), name = `wall.${e.def}${e.on ? '' : '.off'}`;
      if (!it || !effects[name]) return;
      const len = Math.hypot(it.x2 - it.x, it.z2 - it.z), n = Math.max(1, Math.round(len / 1.4)), face = Math.atan2(it.z2 - it.z, it.x2 - it.x);
      for (let i = 0; i < n; i++) { const k = (i + 0.5) / n; play(name, it.x + (it.x2 - it.x) * k, it.z + (it.z2 - it.z) * k, { face }, e.def === 'artifact.seed' ? 0.6 : 1); }
    },
    fall(e) { if (!play(`fall.${e.ground}`, e.x, e.z)) play('fall', e.x, e.z); },
    secret() { const a = hero(); if (a) play('secret', a.x, a.z); },
    heroDown() { fx.cancelSlashes(0); const a = hero(); if (a) play('heroDown', a.x, a.z); },
    revive(e) { play('revive', e.x, e.z); },
    rest(e) { const p = w!.props.find((q) => q.id === e.prop); if (p) play('rest', p.x, p.z); onBody('rest.hero', hero()); },
    beacon() {
      const p = w!.props.find((q) => q.def === 'beacon'), a = hero(), at = p ?? a;
      if (!at) return;
      litAt = { x: at.x, z: at.z }; lit = fx.now; wake = 0;
      play('beacon', at.x, at.z);
      play('beacon.lit', at.x, at.z, { y: flameAt, wait: SPIRAL });
    },
    levelUp() { onBody('levelUp', hero()); },
    drop(e) {
      const d = w!.drops.find((q) => q.id === e.drop), rarity = d?.item?.rarity ?? 'legendary', gem = e.kind === 'item' ? rarity : e.kind === 'artifact' || e.kind === 'lens' ? 'legendary' : e.kind;
      // Награда стража, босса или тайника: небо открывается ещё до падения вещи.
      if (gem === 'legendary' && fx.now - prized < 4) play('drop.promised', e.x, e.z);
      play(`drop.${gem}`, e.x, e.z);
    },
    pickup(e) {
      // У события нет места: вещь ещё лежит в списке, берём ближайшую такого рода.
      const a = hero();
      let x = a?.x ?? 0, z = a?.z ?? 0, best = 9;
      if (a) for (const d of w!.drops) { const q = (d.x - a.x) ** 2 + (d.z - a.z) ** 2; if (d.kind === e.kind && q < best) { best = q; x = d.x; z = d.z; } }
      const name = effects[`pickup.${e.kind}`] ? `pickup.${e.kind}` : 'pickup.artifact';
      play(name, x, z, undefined, e.kind === 'embers' ? Math.min(2.5, 0.6 + e.amount / 40) : 1);
    },
    cue(e) {
      const a = actor(e.actor);
      if (e.id === 'artifact.thunder-jar') {
        const x = e.x, z = e.z;
        if (!e.value || fx.now - bolt.at > 0.5) { const me = hero(); play('artifact.thunder-jar.sky', x, z); bolt.x = me?.x ?? x; bolt.z = me?.z ?? z; }
        play(e.id, bolt.x, bolt.z, { tx: x, tz: z }); play(e.id + '.hit', x, z);
        bolt = { x, z, at: fx.now };
      } else if (e.id === 'artifact.hook') { hook = { from: w!.hero.id, to: e.actor, at: fx.now }; play(e.id, e.x, e.z, { face: Math.atan2(e.z - (hero()?.z ?? e.z), e.x - (hero()?.x ?? e.x)) }); }
      else if (e.id === 'elite.blink') play(e.value ? 'elite.blink.in' : 'elite.blink.out', e.x, e.z);
      else if (e.id === 'elite.twin') { const b = actor(e.value); play(e.id, e.x, e.z, b && { tx: b.x, tz: b.z }); if (b) play(e.id, b.x, b.z, undefined, 0.6); }
      else if (e.id === 'artifact.tar.fire') play(e.id, e.x, e.z, { r: w!.zones.find((q) => q.id === e.value)?.shape.r ?? 4 });
      else if (e.id === 'kit.chain') play(e.id, e.x, e.z, { r: e.value || 3 });
      else if (!e.actor && !e.x && !e.z) return;
      else play(e.id, e.x, e.z, { face: a?.face ?? 0, r: a?.r ?? 1 });
    },
  };

  // ───────────── Каждый кадр

  /** Угольки поднимаются к фонарю, потом вспыхивает стекло. */
  const SPIRAL = 0.95;
  function drips(list: readonly Drip[] | undefined, x: number, y: number, z: number, dt: number, scale = 1, r = 1, face = 0): void {
    if (!list) return;
    for (const d of list) { const p = fx.at(x, z, y); p.scale = scale; p.r = r; p.face = face; p.floor = 0; fx.puff(d.puff, p, d.rate * dt); }
  }
  function aura(look: AuraLook, x: number, y: number, z: number, k: number, dt: number): void {
    drips(look.every, x, y, z, dt, k);
    const { orbit: b, mark: m } = look;
    if (m) fx.decal(m.shape, m.ink, x, y, z, m.size * k, m.alpha ?? 0.85, 0, m.spin ?? 0);
    if (b) for (let i = 0; i < b.n; i++) { const a = (i / b.n) * TAU + (tuning.still ? 0 : fx.now * b.speed); fx.sprite(b.shape, b.ink, x + Math.cos(a) * b.r * k, y + b.y * k + (b.speed ? Math.sin(a * 2) * 0.04 : (i % 2) * 0.3), z + Math.sin(a) * b.r * k, b.size * Math.min(k, 1.6), b.upright ? 0 : i * 1.9); }
  }
  function bodies(s: WorldView, alpha: number, dt: number): void {
    for (const a of s.actors) {
      if (a.dead || a.layer === 'under' || (a.hidden && a.revealUntil < s.time && a.team === 'foe')) continue;
      const x = a.px + (a.x - a.px) * alpha, z = a.pz + (a.z - a.pz) * alpha, y = height(x, z), k = size(a), mine = a.id === s.hero.id, own = mine ? 0 : fx.anchorOf(a.id);
      if (own >= 0) fx.setAnchor(own, x, y, z);
      if (mine) { heroAt.x = x; heroAt.z = z; if (a.action?.phase === 'windup') fx.aimSlashes(0, a.action.face); if (a.action?.id === 'wand' && a.action.phase === 'hold') wand(a, x, y, z, dt, s); }
      for (const t of a.statuses) { const l = auras[t.id]; if (l && t.until > s.time) aura(l, x, y, z, k, dt); }
      for (const p of a.perks) { const l = auras[p.id]; if (l && !(p.data.until !== undefined && p.data.until <= s.time)) { if (p.id === 'elite.mirror' && !(p.data.until > s.time)) continue; if (p.id === 'elite.last-breath' && !(p.data.until > s.time)) continue; aura(l, x, y, z, k, dt); } }
      if (a.rank === 'elite') aura(auras.elite, x, y, z, k, dt);
      if (a.data.open > s.time && auras[`${a.def}.open`]) aura(auras[`${a.def}.open`], x, y, z, k, dt);
      if (a.shield > 0 && a.shieldUntil > s.time) fx.sprite('bubble', mine ? 'warm' : 'ward', x, y + 0.7 * k, z, 0.92 * k);
      if (s.env.foeTempo < 1 && a.team === 'foe') aura(auras.sand, x, y, z, k, dt);
      if (a.def === 'artifact.top') { fx.decal('swirl', 'gold', x, y, z, 0.8, 0.8, 0, 9); }
    }
  }
  const heroAt = { x: 0, z: 0 };
  /** Луч жезла: к цели и ветки к двум соседям. */
  function wand(a: Actor, x: number, y: number, z: number, dt: number, s: WorldView): void {
    const act = a.action!, c = Math.cos(act.face), n = Math.sin(act.face), y0 = y + 0.95;
    fx.beam('beam', 'shock', x + c * 0.5, y0, z + n * 0.5, act.x, y + CHEST, act.z, 0.26, 0.3);
    fx.beam('bolt', 'gold', x + c * 0.5, y0, z + n * 0.5, act.x, y + CHEST, act.z, 0.09, 0.7);
    for (const id of [act.data.near1, act.data.near2]) { const b = id ? s.actors.find((q) => q.id === id) : undefined; if (b) { fx.beam('bolt', 'shock', act.x, y + CHEST, act.z, b.x, y + 0.7, b.z, 0.13, id * 0.13); ends(b.x, b.z, dt * 0.5); } }
    ends(act.x, act.z, dt);
  }
  const ends = (x: number, z: number, dt: number): void => { fx.play(effects['beam.end'], fx.at(x, z, height(x, z)), dt * 30); };

  function flights(s: WorldView, alpha: number, dt: number): void {
    for (const q of s.shots) {
      if (q.dead) continue;
      const l = (q.def === 'bow' && q.pierce > 0 ? shots['bow.drawn'] : shots[q.def]) ?? shots[q.team === 'hero' ? 'hero' : 'foe'], x = q.px + (q.x - q.px) * alpha, z = q.pz + (q.z - q.pz) * alpha, floor = height(x, z);
      const k = q.total ? Math.min(1, Math.max(0, (q.t - (1 - alpha) / 60) / q.total)) : 0, y = floor + (q.total ? 0.8 * (1 - k) + 0.12 + (l.arc ?? 2) * 4 * k * (1 - k) : l.y ?? 0.9), face = q.total ? Math.atan2(q.tz - z, q.tx - x) : Math.atan2(q.vz, q.vx);
      if (l.tail) { const t = Math.min(l.tail, q.dist + 0.2), c = Math.cos(face), n = Math.sin(face); fx.beam('tail', l.ink, x - c * t, y, z - n * t, x + c * 0.12, y, z + n * 0.12, l.width ?? 0.12, (q.id % 7) / 7); }
      if (l.head) fx.sprite(l.head, l.ink, x, y, z, l.size ?? 0.15, l.spin && !tuning.still ? fx.now * l.spin : 0);
      drips(l.every, x, y, z, dt, 1, 1, face);
      if (q.total) {
        const area = q.data.area ?? 0, mine = q.team === 'hero';
        fx.decal('dab', 'soot', x, floor, z, 0.22, 0.6);
        // Куда упадёт бомба: своя мягким кругом помощи, чужая опасным.
        if (area > 0) fx.zone(q.tx, height(q.tx, q.tz), q.tz, 0, 0, area, 0, TAU, k, mine ? 0.6 : 1, mine ? 9 : 0, 0, mine ? 'warm' : 'danger', mine ? 'safe' : 'danger', mine ? 1 : 0);
      }
    }
    for (const q of s.zones) {
      if (q.dead) continue;
      if (q.def === 'thread') { const b = s.actors.find((it) => it.id === q.data.to), k = q.hitAt > 0 ? Math.min(1, Math.max(0, (s.time - q.from) / (q.hitAt - q.from))) : 1; if (b) { const y = height(q.x, q.z); fx.beam('thread', q.data.heal ? 'heal' : 'teal', q.x, y + 1.1, q.z, b.x, y + 0.9, b.z, 0.12 + 0.2 * k); } }
      else if (q.def === 'prism-ray') { const y = height(q.x, q.z) + 0.8, c = Math.cos(q.face) * q.shape.len, n = Math.sin(q.face) * q.shape.len, i = Math.abs(Math.round(q.face * 3)) % 3; fx.beam('beam', (['ice', 'gold', 'petal'] as const)[i], q.x, y, q.z, q.x + c, y, q.z + n, q.shape.w * 1.1, i * 0.31); }
      else if (q.def === 'artifact.firefly') { const x = q.px + (q.x - q.px) * alpha, z = q.pz + (q.z - q.pz) * alpha, y = height(x, z) + 0.95 + Math.sin(fx.now * 5 + q.id) * 0.1; fx.sprite('glow', 'gold', x, y, z, 0.42); fx.sprite('mote', 'light', x, y, z, 0.16); }
    }
    const age = fx.now - hook.at;
    if (age < 0.3) { const a = s.actors.find((q) => q.id === hook.from), b = s.actors.find((q) => q.id === hook.to); if (a && b) fx.beam('rope', 'metal', a.x, height(a.x, a.z) + 0.9, a.z, b.x, height(b.x, b.z) + 0.8, b.z, 0.13); }
  }

  /** Подпрыгивание упавшей вещи, м. Им же двигает модель вещи тот, кто её рисует. */
  function bounce(age: number): number {
    if (tuning.still || age <= 0 || age > 1.5) return 0;
    let t = age, h = 1.15, up = 0.62;
    for (let i = 0; i < 3; i++) { if (t < up) { const k = t / up; return 4 * h * k * (1 - k); } t -= up; h *= 0.3; up *= 0.55; }
    return 0;
  }
  function loot(s: WorldView, dt: number): void {
    for (const d of s.drops) {
      if (d.dead) continue;
      const age = s.time - d.bornAt, y = height(d.x, d.z), up = bounce(age), in1 = Math.min(1, Math.max(0, (age - 0.35) * 2.2)), { now } = fx;
      if (d.kind === 'embers' || d.kind === 'spark') {
        const ink: Ink = d.kind === 'spark' ? 'heal' : 'ember';
        for (let i = 0; i < 3; i++) { const a = i * 2.1 + d.id; fx.sprite('mote', ink, d.x + Math.cos(a) * 0.17, y + 0.16 + up + Math.sin(now * 3 + i * 2) * 0.03, d.z + Math.sin(a) * 0.17, i ? 0.17 : 0.27); }
        continue;
      }
      const gem = RARITY[d.kind === 'item' ? (d.item?.rarity ?? 'common') : d.kind === 'note' ? 'common' : 'legendary'], ink: Ink = d.kind === 'artifact' || d.kind === 'lens' ? 'light' : gem.ink;
      fx.decal(gem.up > 4 ? 'medal' : 'pool', gem.ink, d.x, y, d.z, gem.size * (0.6 + 0.4 * in1), 0.75, d.id, gem.up > 4 ? 0.35 : 0);
      if (gem.up) { fx.beam('pillar', ink, d.x, y, d.z, d.x, y + gem.up * (0.3 + 0.7 * in1), d.z, gem.width, d.id * 0.17); }
      const p = fx.at(d.x, d.z, y); p.scale = 1;
      fx.puff(SPARK[ink === 'light' ? 'gold' : (ink as 'gold' | 'ice' | 'steel')], p, gem.rate * dt);
      if (d.kind !== 'item') fx.sprite(d.kind === 'note' ? 'leaf' : d.kind === 'lens' ? 'bubble' : 'star', d.kind === 'note' ? 'sand' : 'gold', d.x, y + 0.45 + up + Math.sin(now * 2.2 + d.id) * 0.05, d.z, d.kind === 'note' ? 0.22 : 0.32, d.kind === 'artifact' ? now * 0.8 : 0.3);
    }
  }
  const spark = (ink: Ink) => ({ shape: 'star', ink, n: 1, size: [0.13, 0.03], life: [0.5, 1], speed: [0.2, 0.7], lift: 1, fall: -0.5, from: 0.4, y: [0.1, 0.6] }) as const;
  const SPARK = { gold: spark('gold'), ice: spark('ice'), steel: spark('steel') };

  function things(s: WorldView, dt: number): void {
    for (const p of s.props) {
      const l = props[`${p.def}.${p.state}`] ?? props[p.def];
      if (!l || p.dead || (p.def === 'beacon' && p.state === 'lit')) continue;
      const y = height(p.x, p.z);
      drips(l.every, p.x, y, p.z, dt);
      if (l.mark) fx.decal(l.mark.shape, l.mark.ink, p.x, y, p.z, l.mark.size, l.mark.alpha ?? 0.8, 0, l.mark.spin ?? 0);
      if (l.ray) fx.beam(l.ray.style, l.ray.ink, p.x, y, p.z, p.x, y + l.ray.up, p.z, l.ray.width);
    }
  }

  const RISE = { shape: 'mote', ink: 'ember', n: 1, size: [0.24, 0.08], life: [0.35, 0.6], speed: [0.1, 0.5], key: true } as const;
  const FLY = { shape: 'mote', ink: 'gold', n: 1, size: [0.15, 0.05], life: [2, 4], speed: [0.2, 0.7], lift: 0.6, fall: -0.12, from: 7, y: [0.4, 4] } as const;
  /** Маяк: спираль угольков, волна по земле, потом лучи и светлячки, пока горит. */
  function beacon(s: WorldView, dt: number): void {
    const lamp = s.props.find((p) => p.def === 'beacon');
    if (lamp?.state === 'lit' && lit < 0) { lit = fx.now - 30; litAt.x = lamp.x; litAt.z = lamp.z; }
    if (lit < 0) return;
    const t = fx.now - lit, { x, z } = litAt, y = height(x, z);
    if (t < SPIRAL) {
      const n = fx.some(130 * dt);
      for (let i = 0; i < n; i++) { const k = Math.min(1, (t + fx.rnd() * dt) / SPIRAL), a = k * 11 + (fx.rnd() < 0.5 ? 0 : Math.PI), r = 1.9 * (1 - k * 0.72), p = fx.at(x + Math.cos(a) * r, z + Math.sin(a) * r, y + k * k * flameAt); p.floor = y; fx.puff(RISE, p); }
      return;
    }
    const age = t - SPIRAL, rise = Math.min(1, age / 1.1), turn = tuning.still ? 0.4 : fx.now * 0.11, top = y + flameAt;
    // Лучи: сразу после вспышки длинные и яркие, потом спокойные.
    const burst = 1 + 0.7 * Math.exp(-age * 0.8), far = 10.5 * rise * burst;
    for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + turn + Math.sin(i * 2.3) * 0.2, k = 0.72 + 0.28 * Math.sin(i * 4.1 + fx.now * 0.4), dy = -0.13 - 0.1 * (i % 3); fx.beam('god', i % 3 ? 'warm' : 'gold', x + Math.cos(a) * 0.35, top, z + Math.sin(a) * 0.35, x + Math.cos(a) * far * k, top + dy * far * k, z + Math.sin(a) * far * k, 1.7 * burst, i * 0.13); }
    fx.sprite('glow', 'gold', x, top, z, 1.7 + 0.12 * Math.sin(fx.now * 1.7));
    const p = fx.at(x, z, y); fx.puff(FLY, p, 5 * dt);
    if (wake >= 0 && wake < 24) {
      wake = Math.max(wake, Math.min(24, age * 7.4));
      const n = fx.some(wake * 1.5 * dt * 7);
      for (let i = 0; i < n; i++) { const a = fx.rnd() * TAU, r = wake + (fx.rnd() - 0.5) * 1.5, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; if (Math.abs(px - heroAt.x) < 14 && Math.abs(pz - heroAt.z) < 11) play('beacon.wake', px, pz); }
    }
  }

  return {
    /** Слушатель событий sim: зовётся внутри шага. До первого кадра молчит. */
    on: (e: GameEvent): void => { if (w) (handlers[e.type] as ((e: GameEvent) => void) | undefined)?.(e); },
    /** Каждый кадр перед view.render. alpha: доля между шагами, dt: секунды кадра (0 при остановке кадра). */
    frame(s: WorldView, alpha: number, dt: number, eye: THREE.Vector3): void {
      if (w !== s) { fx.clear(); prized = bolt.at = hook.at = -9; zones.clear(); numbers.clear(); lit = wake = -1; }
      w = s;
      fx.begin(dt, s.env.warm, eye);
      bodies(s, alpha, dt); zones.frame(s, alpha, dt); flights(s, alpha, dt); things(s, dt); loot(s, dt); beacon(s, dt); numbers.frame();
      fx.finish();
    },
    add, play, set, bounce,
    /** Мир карты: из чего общие враги. */
    world(id: keyof typeof WORLD_MATTER): void { where = id; },
    /** Лампы вспышек этого кадра: до шести, добавить к лампам мира. */
    lamps: fx.lamps,
    /** Лента за настоящим клинком: взять, каждый кадр push, в конце on = false. */
    ribbon: fx.ribbon, push: fx.push,
    stats: fx.stats, engine: fx, zones, numbers,
    names: () => ({ effects: Object.keys(effects), zones: Object.keys(looks), shots: Object.keys(shots), auras: Object.keys(auras), props: Object.keys(props) }),
    dispose: fx.dispose,
  };
}
export type Fx = ReturnType<typeof createFx>;
