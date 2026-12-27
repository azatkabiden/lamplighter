// Stage: map and sim world in, frame out.
// const stage = await openStage(canvas, sim, { quality: 'high' }, (part) => loading bar);
// world listeners: (e) => stage.on(e)
// stage.frame({ alpha, dt, still: pause, mouse });                   every frame
// stage.dispose();                                                    before the next level
import * as THREE from 'three';
import type { Sim } from '../../core/api.ts';
import type { GameEvent } from '../../core/events.ts';
import type { Actor, WorldView, Zone } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import type { MobKind } from '../anim/clips.ts';
import { keepModels } from '../anim/load.ts';
import { dangerTargets, makeFader, sightTargets, type Blocker, type Rig, type Target } from '../camera/index.ts';
import { book as feelBook, makeFeel } from '../feel/index.ts';
import { createFx, type Scheme } from '../fx/index.ts';
import type { Lamp } from '../render/index.ts';
import { QUALITY, type Level } from '../render/quality.ts';
import { levelY, lookOf, openWorld } from '../world/index.ts';
import { makeBank } from './bank.ts';
import { aim, books, levelModels, placeOf, sounds } from './book.ts';
import { fillMap, placeModels } from './fill.ts';
import { makeMobs } from './mobs.ts';
import { makeMuzzle } from './muzzle.ts';
import { makeShots } from './shots.ts';
import { makeThings } from './things.ts';
import type { Frame, Kit, Place } from './types.ts';
import { gearModels, makeWearer } from './wear.ts';

export type { Place, ViewContent } from './types.ts';
export { sounds };
export interface StageSettings {
  quality: Level;
  /** "Reduce motion", "fewer flashes", danger color scheme, damage numbers. */
  calm?: boolean; lessFlashes?: boolean; scheme?: Scheme; numbers?: boolean;
  /** Distance blur. Outline of foes and danger zones. */
  blur?: boolean; outline?: boolean;
}
export interface FrameInput { /** fraction between ticks */ alpha: number; /** frame seconds */ dt: number; /** world is stopped: pause or a screen */ still: boolean; mouse: { x: number; y: number } | null; /** look not at the hero but here: menu */ look?: { x: number; z: number } | null }
export const placeOfRun = (s: Sim): Place => (s.w.run.kind === 'abyss' ? 'abyss' : s.map.world);
/** Look key within a place: level, and in the Abyss the world the floor came from. */
export const keyOfRun = (s: Sim): string => (s.w.run.kind === 'abyss' ? s.map.world : s.w.run.level);

/** Raft planks above water, m. Obstacle list cell, m. */
const DECK = 0.16, CELL = 8;
/** Hero lantern light: strength and range. */
const LANTERN = { color: '#ffa65c', power: 30, range: 16 };
/** Foe outline: brighter than night, darker than snow, per danger color scheme. */
const OUTLINE: Record<Scheme, readonly [number, number, number]> = { plain: [1, 0.1, 0.05], 'red-green': [1, 0.42, 0.01], 'blue-yellow': [1, 0.04, 0.28] };
const FAR = 16, SPARKS = 0.35;

export async function openStage(canvas: HTMLCanvasElement, s: Sim, rig: Rig, settings: StageSettings, progress: (part: number) => void = () => {}) {
  const o = { ...settings }, place = placeOfRun(s), own = keyOfRun(s), { map, w } = s, look = placeOf(place, own), def = data.levels[w.run.level];
  aim(own);
  const breathe = (): Promise<void> => new Promise((ok) => setTimeout(ok));
  const world = openWorld(canvas, { map, place, key: own, quality: o.quality, calm: o.calm, lessFlashes: o.lessFlashes }), { view, shores } = world, bank = makeBank(view);
  const camera = new THREE.PerspectiveCamera(36.5, 1, 1, 90);
  try {
    const names = [...placeModels(look), ...gearModels(s, place), ...levelModels(s, place)];
    progress(0.05);
    // forget the old before loading: otherwise two places' models sit side by side
    keepModels(names);
    await bank.load(names);
    progress(0.4); await breathe();
    const { plan, land, blockers: fixed, lamps: glows } = fillMap(view, bank, map, look, shores, w.run.seed);
    progress(0.75); await breathe();

    /** What is stepped on: ground, ice, raft deck. */
    const float = (x: number, z: number): number => (plan.at(plan.water, x, z) < 0 ? Math.max(land.height(x, z), levelY(w.env.water)) : land.height(x, z)) + 0.04;
    const walk = (x: number, z: number, platform = 0): number => (platform ? float(x, z) + DECK : land.walk(x, z));
    // effects lie on water if it's above ground
    const height = (x: number, z: number): number => (plan.at(plan.water, x, z) < 0 && shores.depth(x, z, w.env.water) > 0 ? shores.surface(x, z, w.env.water) : land.walk(x, z));
    const fx = createFx(view, { quality: o.quality, height, lessFlashes: o.lessFlashes, lessMotion: o.calm, scheme: o.scheme, numbers: o.numbers, walls: map.walls });
    for (const b of books) fx.add(b);
    fx.add(feelBook);
    if (map.world !== 'camp') fx.world(map.world);
    const kit: Kit = { view, fx, place, model: (n) => bank.get(n), copy: (n, k) => bank.copy(n, k), height: land.height }, kinds = new Map<string, MobKind>();
    const things = makeThings(kit, bank, { spots: map.spots, float, kinds, rescue: def?.rescue ?? '', arena: def?.boss || def?.guard || '' }), mobs = makeMobs(kit, bank, { kinds, walk, comfort: () => ({ calm: !!o.calm, lessFlashes: !!o.lessFlashes }) }), muzzle = makeMuzzle(land.height), shots = makeShots(kit, bank, muzzle.leads), wearer = makeWearer(kit, bank, () => !!o.lessFlashes);
    /** Hero's shot flash waits for the arm to settle: it's at the item's end, not the chest. */
    const fired: GameEvent[] = [];
    fx.lead(muzzle.leads);
    /** The picture looks at the world through feel.world: on a hit it briefly lags sim. */
    const feel = makeFeel(w, { shake: rig.shake, moves: () => rig.shaking && !o.calm, play: (e) => { if (e.type === 'beacon' && e.wait && !o.calm) rig.watch(e.x, e.z, e.wait); if (e.type === 'lit' && !o.calm) { const b = map.spots.find((p) => p.kind === 'beacon'); if (b) rig.show(b.x, b.z); } if (muzzle.hear(e, heroNow(), s.hero.weapon('ranged')?.family)) fired.push(e); else fx.on(e); mobs.on(e); things.on(e); wearer.hear(e, past); } }), shown = feel.world;
    const heroNow = (): Actor => { for (const a of shown.actors) if (a.id === shown.hero.id) return a as Actor; return s.hero.actor(); };
    const past: Sim = Object.create(s, { w: { value: shown }, hero: { value: Object.create(s.hero, { actor: { value: heroNow } }) } });
    let owned = w.profile.decor.length;
    things.settle(w.mod.campaign.stage, w.profile);

    // ───── obstacles near the hero
    const grid = new Map<number, Blocker[]>(), close: Blocker[] = [], fader = makeFader(), targets: Target[] = [];
    let cell = NaN;
    const key = (i: number, j: number): number => i * 4096 + j;
    for (const b of fixed) {
      const x = (b.x + (b.x2 ?? b.x)) / 2, z = (b.z + (b.z2 ?? b.z)) / 2, k = key(Math.floor(x / CELL), Math.floor(z / CELL)), l = grid.get(k);
      if (l) l.push(b); else grid.set(k, [b]);
    }
    function closeBy(x: number, z: number): void {
      const i = Math.floor(x / CELL), j = Math.floor(z / CELL), k = key(i, j);
      if (k === cell && !things.blockersChanged) return;
      cell = k; close.length = 0;
      // camera looks from the south: what's further south covers; nearby foes up to 8 m
      for (let a = -2; a <= 2; a++) for (let c = -1; c <= 2; c++) { const l = grid.get(key(i + a, j + c)); if (l) for (const b of l) close.push(b); }
      for (const b of things.blockers) if (Math.abs(b.x - x) < 20 && Math.abs(b.z - z) < 24) close.push(b);
    }

    // ───── lamps: the world picks its own, plus effect lights and the item in hand
    const lamps: Lamp[] = [], all = [] as (typeof things.lamps)[number][];
    function relamp(): void {
      if (!things.lampsChanged && !mobs.lampsChanged) return;
      all.length = 0; all.push(...glows, ...things.lamps, ...mobs.lamps);
      world.setLamps(all);
    }
    const f: Frame & { hero: { x: number; z: number } } = { time: 0, clock: 0, dt: 0, real: 0, warm: 0, wind: 0, hero: { x: 0, z: 0 } }, mut = f as { -readonly [K in keyof Frame]: Frame[K] };
    const fire = new THREE.Vector3(), eye = new THREE.Vector3(), at = new THREE.Vector3(), push = new THREE.Vector3();
    let wide = 20;
    const near = (x: number, z: number): boolean => Math.abs(x - rig.focus.x) < wide && z > rig.focus.z - 24 && z < rig.focus.z + 11;
    const lantern = lookOf(place, own).lantern;
    let draws = 0;

    const stage = {
      world, view, fx, feel, camera, bank, plan, land, mobs, things, place, wearer,
      /** Every world event, inside a tick. */
      on: feel.on,
      /** World tick finished. Call after every sim.step: without it the frame won't freeze on a hit. */
      step: feel.step,
      frame(i: FrameInput): void {
        const { k, dt } = feel.frame(i.still ? 0 : i.dt, i.alpha), me = heroNow(), jump = Math.abs(me.x - me.px) + Math.abs(me.z - me.pz) > 2.5, x = jump ? me.x : me.px + (me.x - me.px) * k, z = jump ? me.z : me.pz + (me.z - me.pz) * k;
        rig.update({ x: i.look?.x ?? x, z: i.look?.z ?? z, mouse: i.mouse, arena: arenaOn(shown), close: closeOn(shown) }, i.dt); rig.apply(camera);
        camera.position.x += feel.push.x; camera.position.z += feel.push.z;
        eye.copy(camera.position); at.set(rig.focus.x, rig.focus.y, rig.focus.z);
        mut.time = shown.time - (1 - k) / 60; mut.clock += dt; mut.dt = dt; mut.real = i.still ? 0 : i.dt; mut.warm = shown.env.warm; mut.wind = world.wind.gust; f.hero.x = x; f.hero.z = z;
        const y = walk(x, z, me.platform);
        things.frame(shown, f, k, near); mobs.frame(shown, f, k, near); wearer.frame(past, x, z, y, f, eye, mobs);
        muzzle.frame(shown, k, mut.time, wearer.muzzle); shots.frame(shown, f, k);
        for (const e of fired) fx.on(e); fired.length = 0;
        // decoration bought: place at once
        if (w.profile.decor.length !== owned) { owned = w.profile.decor.length; things.settle(w.mod.campaign.stage, w.profile); }
        relamp(); closeBy(x, z); things.seen(); mobs.seen();
        world.update(shown, rig.focus, dt);
        // sparks crawl during freeze: the hit star opens at once, not after it
        fx.tip(wearer.tip);
        fx.frame(shown, k, i.still ? 0 : Math.max(dt, i.dt * SPARKS), eye);
        lamps.length = 0;
        for (const l of world.shine) lamps.push(l);
        for (const l of fx.lamps) lamps.push(l);
        if (wearer.lamp.power > 0) lamps.push(wearer.lamp);
        view.setLamps(lamps);
        // in a warm world the lantern is barely needed
        view.setLantern(fire.fromArray(wearer.fire), LANTERN.color, (LANTERN.power - 22 * shown.env.warm) * lantern, LANTERN.range);
        view.setPush(push.set(x, y, z), 0.75);
        // the beacon is viewed whole, even if it covered the hero
        const pale = fader.update(rig.away ? [] : close, dangerTargets(shown.zones as Zone[], f.hero, sightTargets(shown.actors as Actor[], shown.hero.id, k, targets)), eye, i.dt);
        view.setFade(pale); things.fade(pale);
        view.look.focus[0] = eye.distanceTo(at);
        view.render(camera, at, dt);
        draws++;
      },
      resize(width: number, high: number, scale: number): void { rig.resize(width, high); view.resize(Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(high * scale))); wide = Math.max(FAR, 11.5 * (width / high) + 2); },
      setQuality(q: Level): void { o.quality = q; world.setQuality(q, o.blur === false ? { ...QUALITY[q], dof: false } : undefined); fx.set({ quality: q }); },
      set(n: Partial<StageSettings>): void {
        const was = { ...o };
        Object.assign(o, n);
        if (o.quality !== was.quality || (o.blur ?? true) !== (was.blur ?? true)) stage.setQuality(o.quality);
        view.setOutline(o.outline ? OUTLINE[o.scheme ?? 'plain'] : null);
        world.setComfort({ calm: !!o.calm, lessFlashes: !!o.lessFlashes });
        fx.set({ lessFlashes: o.lessFlashes, lessMotion: o.calm, scheme: o.scheme, numbers: o.numbers, bold: !!o.outline });
      },
      get frames(): number { return draws; },
      dispose(): void { shots.dispose(); mobs.dispose(); things.dispose(); wearer.dispose(); fx.dispose(); bank.dispose(); world.dispose(); },
    };
    stage.set({});
    if (o.blur === false) stage.setQuality(o.quality);
    rig.cut();
    // first show compiles materials and meshes: under the loading screen
    // the previous place's canvas is already the right size: new render targets aren't needed
    stage.resize(canvas.clientWidth || 1280, canvas.clientHeight || 720, view.sized && canvas.clientWidth ? canvas.width / canvas.clientWidth : 1);
    rig.update({ x: s.hero.actor().x, z: s.hero.actor().z, mouse: null, arena: false }, 0); rig.apply(camera);
    wearer.warm(s);
    view.prepare(camera);
    progress(0.95); await breathe();
    stage.frame({ alpha: 1, dt: 0, still: true, mouse: null });
    view.sync();
    progress(1);
    return stage;
  } catch (e) { world.dispose(); throw e; }
}
export type Stage = Awaited<ReturnType<typeof openStage>>;
/** The hero held out the lantern to the Snuffer: watch the finale up close. */
const closeOn = (w: WorldView): boolean => w.actors.some((a) => a.def === 'snuffer' && a.data.freeAt > 0);
const arenaOn = (w: WorldView): boolean => { for (const a of w.actors) if ((a.rank === 'boss' || a.rank === 'guard') && !a.dead && a.ai.state !== 'sleep' && a.ai.state !== 'idle') return true; return false; };
