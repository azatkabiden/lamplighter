import type { Apis, Module, Phase, Registry, Sim, ZoneSpec } from '../core/api.ts';
import { PHASES } from '../core/api.ts';
import type { Command, Input } from '../core/commands.ts';
import type { GameEvent } from '../core/events.ts';
import type { PerkBehaviour } from '../core/hooks.ts';
import { blankActor, blankShot, blankZone, buttons, resetActor, resetShot, resetZone, shape } from '../core/make.ts';
import { hashText, makeRng, next } from '../core/rng.ts';
import type { RngState } from '../core/rng.ts';
import type { Actor, GameMap, Id, Profile, RunSpec, Shot, Stream, Timer, World, Zone } from '../core/types.ts';
import { DT, FOREVER, STREAMS } from '../core/types.ts';
import { content } from './content.ts';
import { makeGrid } from './grid.ts';
import { modules as allModules } from './modules.ts';

export const SAVE_VERSION = 1;
const AFTER_SHOT: ReadonlySet<string> = new Set(['shotMeet', 'shotHit', 'shotEnd', 'shotReturn']);
export type Listener = (e: GameEvent) => void;
export interface SimOptions { listeners?: Listener[]; modules?: Module[]; extra?: Module['content'][]; /** Только loadSim: продолжить вылазку. Без него мир восстанавливается точь-в-точь (повтор, сверка). */ resume?: boolean }

const REGISTRIES: readonly (keyof Registry)[] = [
  'perks', 'mobs', 'attacks', 'bosses', 'shots', 'zones', 'props', 'platforms', 'timers', 'artifacts', 'lenses', 'potions', 'conditions', 'levels',
];

function register(parts: (Module['content'] | undefined)[]): Registry {
  const reg = Object.fromEntries(REGISTRIES.map((k) => [k, {}])) as unknown as Registry;
  for (const part of parts) for (const kind of REGISTRIES) for (const [id, value] of Object.entries(part?.[kind] ?? {})) {
    const table = reg[kind] as Record<string, unknown>;
    if (id in table) throw new Error(`Повтор ${kind}.${id}`);
    table[id] = value;
  }
  return reg;
}

function blankWorld(spec: RunSpec, profile: Profile): World {
  return {
    tick: 0, time: 0, nextId: 1, chain: 0,
    rng: Object.fromEntries(STREAMS.map((k) => [k, makeRng(spec.seed, k)])) as Record<Stream, RngState>,
    run: { ...spec, startedAt: 0, tries: 3, rest: '', done: false, over: '', opened: [], kills: 0, secrets: 0, xp: 0, embers: 0, found: [] },
    env: { water: 0, waterTarget: 0, waterSpeed: 0, sight: FOREVER, shootRange: FOREVER, dark: false, warm: 0, warmTarget: 0, weather: '', foeTempo: 1, bossTempo: 1, accel: 0.1 },
    hero: {
      id: 0, aimX: 0, aimZ: 0, buffered: buttons(-1), held: buttons(false), dodge: { charges: 2, refillAt: 0 }, flash: 0,
      ammo: 0, ammoMax: 0, ammoRefillAt: 0, combo: 0, comboUntil: 0, combatUntil: 0, downUntil: 0, downAgainAt: 0, reviveAt: 0, useProp: 0, useLeft: 0, useTime: 0,
    },
    profile, cooldowns: {},
    actors: [], shots: [], zones: [], props: [], platforms: [], walls: [], drops: [], timers: [],
    navVersion: 0, mod: {} as World['mod'],
  };
}

function build(w: World, o: SimOptions): { s: Sim; start: () => void; resume: () => void } {
  const modules = o.modules ?? allModules;
  const reg = register([...modules.map((m) => m.content), ...content, ...(o.extra ?? [])]);
  const listeners = o.listeners ?? [];
  const byId = new Map<Id, Actor>();
  const grid = makeGrid();
  const events: GameEvent[] = [];
  const spare: { actors: Actor[]; shots: Shot[]; zones: Zone[] } = { actors: [], shots: [], zones: [] };
  let delivered = 0, delivering = false;
  const queued: Command[] = [];
  let map: GameMap;
  let started = 0, stepping = false; // первый id этого шага

  const steps = Object.fromEntries(PHASES.map((p) => [p, modules.filter((m) => m.steps?.[p]).map((m) => m.steps![p]!)])) as Record<Phase, NonNullable<NonNullable<Module['steps']>[Phase]>[]>;

  /** Убрать мёртвых, сохранив порядок. Объекты уходят в запас. */
  function sweep<T extends { dead: boolean }>(list: T[], pool: T[] | null, gone?: (t: T) => void): void {
    let n = 0;
    for (const item of list) {
      if (!item.dead) list[n++] = item;
      else {
        gone?.(item);
        pool?.push(item);
      }
    }
    list.length = n;
  }

  function deliver(): void {
    if (delivering) return;
    delivering = true;
    try {
      while (delivered < events.length) {
        if (delivered > 20000) throw new Error(`События порождают друг друга: ${events[delivered].type}`);
        // Сдвиг до раздачи: упавший слушатель не получит то же событие снова.
        const e = events[delivered++];
        for (const m of modules) (m.on?.[e.type] as ((s: Sim, e: GameEvent) => void) | undefined)?.(s, e);
        for (const l of listeners) l(e);
      }
    } finally { delivering = false; }
  }

  function command(c: Command): void {
    const m = modules.find((it) => it.commands?.[c.type]);
    if (m) (m.commands![c.type] as (s: Sim, c: Command) => void)(s, c);
    else s.emit('denied', { what: c.type });
  }

  function runQueued(): void {
    if (stepping || delivering) return;
    for (let c = queued.shift(); c; c = queued.shift()) { command(c); deliver(); }
  }

  /** Призванные из крючков в этом шаге: всё, что они заводят себе при рождении, их собственная атака, а не ответ на удар. */
  const newborn = new Set<Id>();
  const chainOf = (owner: Id): number => (newborn.has(owner) ? 0 : w.chain);
  /** Рождённое в крючке удара вторично, а из крючков вторичного нового урона уже не выходит. */
  function born(o: Shot | Zone): void {
    o.chain = chainOf(o.owner);
    if (!o.chain || !o.blow) return;
    if (o.chain > 1) o.dead = true;
    else if (!o.blow.secondary) o.blow = { ...o.blow, secondary: true };
  }

  function runTimers(): void {
    // Таймер, заведённый в этом шаге, ждёт следующего даже с нулевой задержкой: иначе два таймера зациклят шаг.
    const last = started;
    for (const t of w.timers) {
      if (t.id >= last) break;
      if (t.dead || t.at > w.time) continue;
      t.dead = true;
      w.chain = t.chain;
      try {
        if (reg.timers[t.def]) {
          reg.timers[t.def](s, t);
          continue;
        }
        const owner = byId.get(t.owner);
        const perk = owner?.perks.find((p) => p.id === t.def);
        if (owner && perk) reg.perks[t.def].timer?.(s, owner, perk, t);
      } finally { w.chain = 0; }
    }
  }

  function advance(input: Input): void {
    newborn.clear();
    w.tick++;
    w.time = w.tick / 60;
    for (const a of w.actors) { a.px = a.x; a.pz = a.z; a.pface = a.face; a.fx = 0; a.fz = 0; }
    for (const list of [w.shots, w.zones, w.props, w.platforms]) for (const it of list) { it.px = it.x; it.pz = it.z; }
    grid.dirty = true;
    for (const c of input.commands) command(c);
    for (const phase of PHASES) {
      for (const fn of steps[phase]) fn(s, DT, input);
      if (phase === 'move') grid.dirty = true;
      if (phase === 'settle') runTimers();
    }
    deliver();
    sweep(w.actors, spare.actors, (a) => byId.delete(a.id));
    sweep(w.shots, spare.shots);
    sweep(w.zones, spare.zones);
    sweep(w.props, null);
    sweep(w.platforms, null);
    sweep(w.walls, null);
    sweep(w.drops, null);
    sweep(w.timers, null);
    grid.dirty = true;
  }

  const s = {
    get w() { return w; },
    get map() { return map; },
    reg, events,

    step(input: Input) {
      // Что случилось между шагами (s.emit из app, замена вещи на паузе), сначала раздать.
      deliver();
      events.length = 0;
      delivered = 0;
      started = w.nextId;
      stepping = true;
      try { advance(input); } finally { stepping = false; }
      runQueued();
    },
    // Из слушателя посреди шага команда ждёт его конца.
    command(c: Command) { queued.push(c); runQueued(); },
    save() {
      if (!stepping) deliver();
      return JSON.stringify({ v: SAVE_VERSION, map: hashText(JSON.stringify(map)), w }, (key, value) => {
        if (typeof value === 'number' && !Number.isFinite(value)) throw new Error(`В мире ${value} в поле ${key}`);
        return key === 'mods' ? Object.fromEntries(Object.entries(value as object).filter(([, v]) => v !== 0)) : value;
      });
    },

    emit(type, data) { events.push({ type, ...data } as GameEvent); },
    fire(a, hook, ...args) {
      if (!a.perks.length) return;
      // Рождённое из попадания и конца снаряда вторично, а вторичный снаряд нового урона не рождает.
      const was = w.chain;
      const shot = AFTER_SHOT.has(hook) ? (args[0] as Shot) : null;
      if (shot) w.chain = Math.max(was, shot.chain || shot.blow.secondary || shot.data.second === 1 ? 2 : 1);
      try { for (const p of a.perks) (reg.perks[p.id][hook] as ((...all: unknown[]) => void) | undefined)?.(s, a, p, ...args); } finally { w.chain = was; }
    },
    rnd: (stream) => next(w.rng[stream]),

    actor: (id) => byId.get(id) ?? null,
    prop: (id) => w.props.find((p) => p.id === id) ?? null,
    platform: (id) => w.platforms.find((p) => p.id === id) ?? null,
    zone: (id) => w.zones.find((z) => z.id === id) ?? null,
    newId: () => w.nextId++,

    near: (x, z, r, out) => grid.near(w.actors, x, z, r, out),
    place(a, x, z) {
      a.x = a.px = a.safeX = x;
      a.z = a.pz = a.safeZ = z;
      a.drive = null;
      a.kx = a.kz = 0;
      grid.dirty = true;
    },
    addActor(def, x, z) {
      const old = spare.actors.pop(), a = old ? resetActor(old) : blankActor();
      a.id = w.nextId++;
      if (w.chain) newborn.add(a.id);
      a.def = def;
      a.bornAt = w.time;
      a.x = a.px = a.safeX = a.ai.homeX = x;
      a.z = a.pz = a.safeZ = a.ai.homeZ = z;
      w.actors.push(a);
      byId.set(a.id, a);
      grid.dirty = true;
      return a;
    },
    addShot(o) {
      const old = spare.shots.pop(), shot = Object.assign(old ? resetShot(old) : blankShot(), o);
      shot.id = w.nextId++;
      shot.px = shot.x;
      shot.pz = shot.z;
      born(shot);
      w.shots.push(shot);
      return shot;
    },
    addZone(spec: ZoneSpec) {
      const old = spare.zones.pop();
      const z = Object.assign(old ? resetZone(old) : blankZone(), { from: w.time, until: FOREVER }, spec, { shape: shape(spec.shape), px: spec.x, pz: spec.z, data: { ...spec.data } });
      z.id = w.nextId++;
      born(z);
      w.zones.push(z);
      s.emit('zone', { zone: z.id, def: z.def, x: z.x, z: z.z });
      const owner = byId.get(z.owner);
      const baked = z.blow && owner && z.owner === w.hero.id && !spec.grown ? s.combat?.bake?.(z.blow, owner) : null;
      z.grown = baked?.grown ?? spec.grown ?? 0;
      z.add = baked?.add ?? spec.add ?? 0;
      if (owner) s.fire(owner, 'zoneMade', z);
      return z;
    },
    addPerk(a, id, level = 1, from = '') {
      const behaviour: PerkBehaviour | undefined = reg.perks[id];
      if (!behaviour) throw new Error(`Нет черты ${id}`);
      const perk = { id, level, from, data: {} };
      // Новый массив, а не push: крючок может менять черты прямо во время обхода.
      a.perks = [...a.perks, perk];
      behaviour.equip?.(s, a, perk);
    },
    dropPerk(a, id, from) {
      const gone = a.perks.filter((p) => p.id === id && (from === undefined || p.from === from));
      a.perks = a.perks.filter((p) => !gone.includes(p));
      for (const p of gone) reg.perks[id].unequip?.(s, a, p);
    },
    after(seconds, def, t = {}) {
      const timer: Timer = { id: w.nextId++, def, at: w.time + seconds, owner: 0, target: 0, x: 0, z: 0, data: {}, dead: false, ...t, chain: chainOf(t.owner ?? 0) };
      w.timers.push(timer);
      return timer;
    },

    ready: (key) => !(w.cooldowns[key]?.ready > w.time),
    cooldown(key, seconds) { w.cooldowns[key] = { from: w.time, ready: w.time + seconds }; },
  } as Sim & { [K in keyof Apis]: Apis[K] };

  const apis = s as unknown as Record<string, unknown>;
  for (const m of modules) apis[m.name] = m.api(s);
  for (const a of w.actors) byId.set(a.id, a);
  // Отдельный объект: генератор не должен зависеть от хода вылазки.
  const { kind, level, difficulty, power, seed, conditions } = w.run;
  map = s.level.build({ kind, level, difficulty, power, seed, conditions });
  return {
    s,
    start: () => { for (const m of modules) m.start?.(s); deliver(); runQueued(); },
    resume: () => { for (const m of modules) m.resume?.(s); deliver(); runQueued(); },
  };
}

export function createSim(spec: RunSpec, profile: Profile, o: SimOptions = {}): Sim {
  const { s, start } = build(blankWorld(spec, profile), o);
  start();
  return s;
}

/** Карта строится заново по зерну. Генератор изменился — ошибка 'map', app/save завершает вылазку. */
export function loadSim(text: string, o: SimOptions = {}): Sim {
  const saved = JSON.parse(text) as { v: number; map: number; w: World };
  if (saved.v !== SAVE_VERSION) throw new Error('version');
  const w = saved.w;
  w.chain = 0;
  w.actors = w.actors.map((a) => { const b = blankActor(); return Object.assign(b, a, { mods: Object.assign(b.mods, a.mods) }); });
  w.shots = w.shots.map((o) => Object.assign(blankShot(), o));
  w.zones = w.zones.map((o) => Object.assign(blankZone(), o));
  const { s, resume } = build(w, o);
  if (hashText(JSON.stringify(s.map)) !== saved.map) throw new Error('map');
  if (o.resume) resume();
  return s;
}

export const fingerprint = (s: Sim): number => hashText(s.save());

export function newProfile(): Profile {
  return {
    version: 1, createdAt: 0, playSeconds: 0, level: 1, xp: 0, embers: 0, nextUid: 1,
    bag: [], chest: [], wagon: [], worn: { melee: '', ranged: '', armor: '' },
    artifacts: [], artifactSlots: ['', '', ''], lenses: ['plain'], lens: 'plain', potions: ['resin'], potion: 'resin',
    beacons: { dusk: 0, night: 0, dark: 0 }, unlocked: [], notes: [], seenItems: [], seenFoes: {}, seenPieces: [],
    achievements: [], decor: [], counters: {}, parts: {},
  };
}
