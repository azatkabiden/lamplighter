// Water, weather and world mood. One function: sim world and settings in, picture out.
// const world = openWorld(canvas, { map, place, quality: 'high', calm: false });
// world.view.addStatic(…); world.setLamps([…]);          world filling and lamps
// world.frame(s.w, camera, rig.focus, dt);                every frame
import * as THREE from 'three';
import type { GameMap, WorldView } from '../../core/types.ts';
import { createView, type Lamp, type View } from '../render/index.ts';
import type { Mood } from '../render/mood.ts';
import { QUALITY, type Level, type Quality } from '../render/quality.ts';
import { makeSlots, type Slots } from './bright.ts';
import { flockSpots } from './flock.ts';
import { BOX, BRIGHTS, FLOCKS, FLOW_PERIOD, MIST_PACE, MIST_PERIOD, PACE, PITS, PRISMS, SPAN } from './glsl.ts';
import { DETAIL, CLOUDS, makeLayers, makeValues, RINGS, share, type Detail, type Layers } from './layers.ts';
import { lookOf } from './levels.ts';
import { LEVEL } from '../../data/rules.ts';
import type { Place } from './moods.ts';
import { levelY, makeShores, type Shores } from './shores.ts';
import { baseWarm, EDGE, makeAir, smooth, waveAt, waveRadius, weatherAt, windAt, type Air, type Wind } from './weather.ts';

export { lookOf } from './levels.ts';
export { PLACES, type Place } from './moods.ts';
export { levelY, makeShores, type Shores } from './shores.ts';

/** World lamp. cold and warm: strength share before and after the beacon; by default burns only in warm. */
export type WorldLamp = Lamp & { cold?: number; warm?: number; /** live fire flickers */ flicker?: number; /** crystal: casts a rainbow in warm light */ prism?: boolean };
export type WorldSettings = {
  map: Pick<GameMap, 'world' | 'grounds' | 'spots'> & { pieces?: GameMap['pieces'] };
  /** The Abyss is drawn as its own place, the rest by map.world. */
  place?: Place;
  /** Level, and in the Abyss the floor's former world: own mood from levels.ts. */
  key?: string;
  quality: Level;
  /** "Reduce motion": no sheet lightning or running wave, less precipitation, leaves and sway. */
  calm?: boolean;
  /** "Fewer bright flashes": no sheet lightning. */
  lessFlashes?: boolean;
  /** Ready water instead of computing from the map. */
  shores?: Shores;
};
/** What the picture needs from sim. s.w fits whole. */
export type WorldState = Pick<WorldView, 'time' | 'env' | 'zones' | 'props' | 'actors'> & { hero: { id: number } };

/** How much light flat ground gives: the wave layer turns a cold place warm by the ratio of two such numbers. */
function brightness(m: Mood): THREE.Vector3 {
  const c = (h: THREE.ColorRepresentation, k: number): THREE.Vector3 => { const q = new THREE.Color(h); return new THREE.Vector3(q.r, q.g, q.b).multiplyScalar(k); };
  const y = m.sun.from[1] / Math.hypot(...m.sun.from), sky = m.warm ? 1.25 : 0.4;
  return c(m.sun.color, (m.sun.power / Math.PI) * y * 0.62).add(c(m.sky, (m.hemi / Math.PI) * 0.9)).addScalar(m.env * sky * 0.55).multiplyScalar(m.exposure).multiply(new THREE.Vector3(...m.grade));
}
/** Drift accumulates without precision loss: wrapped at the pattern period, the eye can't see it. */
const turn = (v: number, period: number): number => v - Math.floor(v / period) * period;
const other = new THREE.Vector3(), way = new THREE.Vector2(), at = new THREE.Vector3();

/** What weather needs from the renderer. */
export type Sky = Pick<View, 'shared' | 'addLayer' | 'setWarm' | 'setFog' | 'setPanes' | 'setWind' | 'setLamps' | 'look'>;

/** How many seconds the wave takes to light windows in frame. */
const PANES = 1.5;
/** Sheet lightning every 14 s, spot in a circle from sim time: two flashes in a row. None with "Fewer flashes". */
export const flashAt = (time: number, soft: boolean): number => {
  const f = (((time % 14) + 14) % 14) - 9;
  return soft ? 0 : 0.75 * Math.max(Math.exp(-Math.abs(f) * 16), 0.7 * Math.exp(-Math.abs(f - 0.22) * 9));
};

export function openWorld(canvas: HTMLCanvasElement, o: WorldSettings) {
  const view: View = createView(canvas, { quality: o.quality, ...lookOf(o.place ?? o.map.world, o.key).mood }), world = attachWorld(view, o);
  return {
    ...world, view,
    frame(s: WorldState, camera: THREE.PerspectiveCamera, focus: { x: number; y: number; z: number }, dt: number): void { world.update(s, focus, dt); view.render(camera, at.set(focus.x, focus.y, focus.z), dt); },
    /** Renderer and weather quality together. own: own numbers instead of normal, e.g. no blur. After view.auto() call with what it picked. */
    setQuality(q: Level, own?: Quality): void { view.setQuality(own ?? q); world.setDetail(q, own?.lamps); },
    dispose(): void { world.dispose(); view.dispose(); },
  };
}

/** Water and weather on top of a finished view. */
export function attachWorld(view: Sky, o: WorldSettings) {
  const place = o.place ?? o.map.world, look = lookOf(place, o.key), { air: A, water: W, hall } = look;
  /** The firefly swarm thins with quality. */
  const detailOf = (q: Level): Detail => (look.swarm ? { ...DETAIL[q], motes: Math.round((look.swarm * DETAIL[q].motes) / DETAIL.high.motes) } : DETAIL[q]);
  const shores = o.shores ?? makeShores(o.map, place === 'forest'), values = makeValues();
  let calm = o.calm ?? false, soft = o.lessFlashes ?? false, detail = detailOf(o.quality);
  const hasWet = Math.max(...W.wet) > 0, hasGas = place === 'swamp' || place === 'abyss';
  const build = (): Layers => makeLayers(view.shared, values, detail, { sheet: shores.sheet, wet: hasWet, gas: hasGas, rainbow: A.rainbow[1] > 0, add: (mesh, order) => view.addLayer(mesh, order) });
  let layers = build();

  // ---------- frame state, all allocated in advance ----------
  const air: Air = makeAir(), wind: Wind = { x: 0, z: 0, gust: 0 };
  const ponds = W.pool ? (o.map.pieces ?? []).filter((p) => p.piece.includes(W.pool!)) : [];
  const beacon = o.map.spots.find((s) => s.kind === 'beacon'), centre = hall ? o.map.spots.find((s) => s.kind === 'boss') : undefined;
  const [coldLight, warmLight] = [brightness(look.mood.cold), brightness(look.mood.warm)], nowLight = new THREE.Vector3();
  let lamps: readonly WorldLamp[] = [];
  const lit: Lamp[] = [], shine: Lamp[] = [], glow: number[] = [];
  let mixed = -1, exposure = 1, ring = 0, soaked = levelY(0), gust = 0, ringsDirty = false, lastRing = -99, waveOn = false, gasCount = 0, amount = 0;
  const steps = new Map<number, { x: number; z: number; seen: number }>();
  let tick = 0, started = false;
  view.setLamps(shine);

  const two = (out: THREE.Vector3, c: readonly [readonly number[], readonly number[]], w: number): THREE.Vector3 => out.set(c[0][0] + (c[1][0] - c[0][0]) * w, c[0][1] + (c[1][1] - c[0][1]) * w, c[0][2] + (c[1][2] - c[0][2]) * w);

  /** Water ring at this spot. Step 0.3; item fall 0.6; foe fall 1. Nothing on land. */
  let level0 = 0;
  function ripple(x: number, z: number, power: number, water = -1e9): void {
    const level = water > -1e8 ? water : level0;
    if (shores.depth(x, z, level) <= 0.01) return;
    const i = ring, at = layers.ringAt.array as Float32Array;
    ring = (ring + 1) % RINGS;
    at[i * 4] = x;
    at[i * 4 + 1] = shores.surface(x, z, level);
    at[i * 4 + 2] = z;
    at[i * 4 + 3] = values.uT.value;
    layers.ringPower.array[i] = power;
    lastRing = values.uT.value;
    ringsDirty = true;
  }

  function walkers(s: WorldState): void {
    tick++;
    for (const a of s.actors) {
      const old = steps.get(a.id);
      if (!old) { if (!a.dead) steps.set(a.id, { x: a.x, z: a.z, seen: tick }); continue; }
      old.seen = tick;
      const dx = a.x - old.x, dz = a.z - old.z, d = dx * dx + dz * dz;
      if (d < 0.3) continue;
      if (d < 9 && a.layer === 'ground') ripple(a.x, a.z, 0.22 + Math.min(0.5, a.r * 0.45), s.env.water);
      old.x = a.x;
      old.z = a.z;
    }
    if (tick % 120 === 0) for (const [id, v] of steps) if (v.seen < tick - 60) steps.delete(id);
  }

  // The renderer draws 4 or 8 near lamps. It gets exactly that many, and they change by fading, not in one frame.
  // Darkness and rainbow have their own lists: same at any quality.
  let shown: Slots = makeSlots(QUALITY[o.quality].lamps), snap = true, eyeX = 0, eyeZ = 0;
  const flocks = look.flock ? flockSpots(o.map, shores) : [], flock = makeSlots(FLOCKS), byFlock = (i: number): number => Math.hypot(flocks[i].x - values.uCenter.value.x, flocks[i].z - values.uCenter.value.z);
  const bright = makeSlots(BRIGHTS), prism = makeSlots(PRISMS);
  const away = (i: number, x: number, z: number): number => Math.hypot(lamps[i].at[0] - x, lamps[i].at[2] - z) - lamps[i].range;
  const near = (i: number): number => (glow[i] > 0.01 ? away(i, eyeX, eyeZ) : Infinity), ahead = (i: number): number => (glow[i] > 0.01 ? away(i, eyeX, eyeZ - 5) : Infinity), gem = (i: number): number => (lamps[i].prism ? away(i, eyeX, eyeZ - 5) : Infinity);

  function lampsNow(warm: number, reach: number, t: number, x: number, z: number, dt: number, pool: number): void {
    snap ||= Math.hypot(x - eyeX, z - eyeZ) > 8;
    eyeX = x; eyeZ = z;
    const n = lamps.length;
    for (let i = 0; i < n; i++) {
      const l = lamps[i], w = waveOn && beacon ? waveAt(warm, reach, Math.hypot(l.at[0] - beacon.x, l.at[2] - beacon.z)) : warm;
      glow[i] = (l.cold ?? 0) + ((l.warm ?? 1) - (l.cold ?? 0)) * w;
    }
    shown.step(n, near, dt, snap);
    shine.length = 0;
    for (let s = 0; s < shown.id.length; s++) {
      const i = shown.id[s], l = lamps[i];
      if (i < 0) continue;
      let k = glow[i] * shown.k[s];
      if (k <= 0.001) continue;
      if (l.flicker && !calm) k *= 1 - l.flicker * (0.5 + 0.3 * Math.sin(t * 9.1 + i * 2.3) + 0.2 * Math.sin(t * 15.7 + i));
      lit[i].power = l.power * k;
      shine.push(lit[i]);
    }
    bright.step(n, ahead, dt, snap);
    let b = 0;
    for (let s = 0; s < BRIGHTS; s++) {
      const i = bright.id[s];
      if (i >= 0) values.uBright.value[b++].set(lamps[i].at[0], lamps[i].at[2], lamps[i].range * pool, bright.k[s] * Math.min(1, glow[i] * 4));
    }
    values.uBrights.value = b;
    if (A.rainbow[1]) {
      prism.step(n, gem, dt, snap);
      for (let s = 0; s < PRISMS; s++) { const i = prism.id[s], p = values.uPrism.value[s]; if (i < 0) p.set(0, 0, 0, 0); else p.set(lamps[i].at[0], lamps[i].at[2], lamps[i].range * 0.85, prism.k[s]); }
    }
    snap = false;
  }

  /** Wind drift of patterns and particles. Each wraps at its own period: after an hour of play all moves as smoothly as in the first minute. */
  const carry = (v: THREE.Vector3, box: readonly number[], x: number, y: number, z: number): void => { v.set(turn(v.x + x, box[0] * PACE), turn(v.y + y, box[1] * PACE), turn(v.z + z, box[2] * PACE)); };
  function drift(w: THREE.Vector3, dt: number): void {
    const x = w.x * dt, z = w.z * dt, C = values.uCloud.value, M = values.uSlide.value, [a, b] = MIST_PACE;
    carry(values.uDrift.value, BOX.fall, x, w.y * dt, z);
    carry(values.uBreeze.value, BOX.leaf, x * 0.8, -0.75 * dt, z * 0.8);
    carry(values.uDust.value, BOX.mote, x * 0.06, 0, z * 0.06);
    C.set(turn(C.x + x * 0.0035, 1), turn(C.y + z * 0.0035, 1), turn(C.z + x * 0.0006, 1), turn(C.w + z * 0.0006, 1));
    M.set(turn(M.x + x * a, MIST_PERIOD), turn(M.y + z * a, MIST_PERIOD), turn(M.z + x * b, MIST_PERIOD), turn(M.w + z * b, MIST_PERIOD));
  }

  function update(s: WorldState, focus: { x: number; z: number }, dt: number): void {
    const env = s.env, V = values, warm = env.warm;
    V.uT.value += dt;
    const t = V.uT.value;
    let hx = focus.x, hz = focus.z;
    for (const a of s.actors) if (a.id === s.hero.id) { hx = a.x; hz = a.z; break; }
    V.uHero.value.set(hx, 0.9, hz, place === 'swamp' ? 12 : 13);
    V.uCenter.value.set(focus.x, 0, focus.z - 11);

    // light
    const reach = beacon ? Math.hypot(beacon.x - focus.x, beacon.z - focus.z) + 34 : 60;
    waveOn = !calm && !!beacon && warm > 0 && warm < 1;
    const base = waveOn ? baseWarm(warm) : warm;
    if (base !== mixed) {
      mixed = base;
      view.setWarm(base);
      exposure = view.look.exposure;
      two(V.uDeep.value, W.deep, base); two(V.uShallow.value, W.shallow, base); two(V.uFoam.value, W.foam, base); two(V.uGlint.value, W.glint, base);
      two(V.uMistCol.value, A.mist, base);
      V.uMoteA.value.set(...A.motes[0][0]).lerp(other.set(...A.motes[1][0]), base);
      V.uMoteB.value.set(...A.motes[0][1]).lerp(other.set(...A.motes[1][1]), base);
      V.uLeafA.value.set(...A.leaves[0][0]).lerp(other.set(...A.leaves[1][0]), base);
      V.uLeafB.value.set(...A.leaves[0][1]).lerp(other.set(...A.leaves[1][1]), base);
      nowLight.lerpVectors(coldLight, warmLight, base);
      V.uOuter.value.copy(coldLight).divide(nowLight);
      V.uInner.value.copy(warmLight).divide(nowLight);
    }
    if (waveOn) { V.uWave.value.set(beacon!.x, beacon!.z, waveRadius(warm, reach), EDGE); V.uCrest.value = smooth(0, 0.08, warm) * smooth(1, 0.8, warm); } else V.uCrest.value = 0;
    // windows light first: the wave from the tower crosses the frame in a second and a half. Without extra motion they warm out of sync in place
    if (look.panes) { const k = Math.min(1, (warm * LEVEL.warmTime) / PANES), r = calm ? (warm < 1 ? -99 : 1e5) : k <= 0 ? -99 : k >= 1 ? 1e5 : k ** 1.2 * (reach + 12) - 2; view.setPanes(beacon?.x ?? 0, beacon?.z ?? 0, r, calm ? look.panes + (1 - look.panes) * base : look.panes); }
    // under the hall roof it's dark and dry; six-meter threshold
    const inside = centre ? 1 - smooth(hall!.r - 3, hall!.r + 3, Math.hypot(hx - centre.x, hz - centre.z)) : 0;
    lampsNow(warm, reach, t, focus.x, focus.z, dt, hall ? 1 - inside * (1 - hall.pool) : 1);

    if (flocks.length) {
      flock.step(flocks.length, byFlock, dt, !started);
      for (let i = 0; i < FLOCKS; i++) { const f = flocks[flock.id[i]], q = V.uFlock.value[i]; if (f) q.set(f.x, f.z, flock.k[i], f.r); else q.set(0, 0, 0, 1); }
      V.uFlocks.value = look.flock!;
    }

    // weather
    weatherAt(look.plan, s.time, base, env.weather, air);
    if (inside) { air.rain *= 1 - inside; air.leaves *= 1 - inside; air.storm *= 1 - 0.7 * inside; }
    windAt(s.zones, s.time, hx, hz, wind);
    const follow = started ? 1 - Math.exp(-dt * 6) : 1;
    gust += (wind.gust - gust) * follow;
    const breeze = 0.35 + air.breeze * 1.6, snow = air.snow > air.rain, speed = snow ? 1.5 + air.breeze : 12.5, push = snow ? 2.6 : 1.5;
    const W3 = V.uWind.value, tx = breeze * 0.9 + wind.x * push, tz = breeze * 0.35 + wind.z * push;
    W3.set(W3.x + (tx - W3.x) * follow, -speed, W3.z + (tz - W3.z) * follow);
    drift(W3, dt);
    const windy = Math.hypot(W3.x, W3.z) || 1, less = calm ? 0.55 : 1;
    if (windy > 1.2) V.uWay.value.lerp(way.set(W3.x / windy, W3.z / windy), follow).normalize();
    amount = Math.max(air.rain, air.snow + gust * 0.5 * Math.min(1, air.snow * 5)) * less;
    V.uKind.value.set(Math.min(1, amount) * ((snow ? detail.snow : detail.rain) / Math.max(detail.snow, detail.rain)), snow ? 1 : 0, snow ? 0.42 : 0, snow ? 0.9 : 0.46);
    V.uFall.value.set(...A.fall);
    V.uAmount.value.set(air.rain * less, 0.75);
    V.uLeaf.value.set(air.leaves * less, place === 'abyss' ? 0.6 : 1);
    V.uMotes.value = air.motes * less;
    const thick = Math.min(1.25, air.mist + gust * 0.45);
    V.uMist.value.set(thick, calm ? 0 : Math.min(1, gust * 1.2), gust * 0.35, 0);
    view.setFog(0.82 + 0.3 * thick);
    view.setWind(V.uWay.value.x, V.uWay.value.y, (0.35 + Math.min(1.7, air.breeze) * 1.3 + gust * 2.6) * less);

    // darkness, clouds, aurora
    const sight = env.sight < 60 ? env.sight : 0, gloom = inside * (hall?.dark ?? 0) * (1 - base), dark = sight ? 1 - base * 0.75 : Math.max(env.dark ? 0.8 : 0, gloom);
    V.uDarkness.value.set(sight || (gloom ? hall!.sight : 7), dark, 0, 0);
    V.uDark.value.set(...A.dark);
    if (env.dark && !sight && !gloom) V.uDark.value.multiplyScalar(3);
    const of = (k: readonly [number, number]): number => k[0] + (k[1] - k[0]) * base;
    V.uTint.value.set(detail.clouds ? of(A.clouds) : 0, of(A.aurora), of(A.rainbow), waveOn ? 1 : 0);
    V.uFlash.value = calm ? 0 : air.storm * flashAt(s.time, soft);
    view.look.exposure = exposure;

    // water
    level0 = env.water;
    V.uLevel.value = levelY(env.water);
    soaked = started ? Math.max(V.uLevel.value, soaked - dt * 0.035) : V.uLevel.value;
    V.uSoaked.value = soaked;
    V.uFlow.value.set(shores.flow[0], shores.flow[1], W.flow, turn(V.uFlow.value.w + W.flow * dt, FLOW_PERIOD));
    V.uWeed.value = W.weed;
    V.uMirror.value = W.mirror;
    // mid-square water gathers into a big puddle
    let px = 1e5, pz = 1e5, near = Infinity;
    for (const p of ponds) { const d = (p.x - hx) ** 2 + (p.z - hz) ** 2; if (d < near) { near = d; px = p.x; pz = p.z; } }
    V.uWet.value.set(of(W.wet) * (0.75 + 0.25 * air.rain), air.rain, px, pz);
    if (shores.sheet && dt > 0) walkers(s);

    if (hasGas) {
      const at = layers.gasAt.array as Float32Array;
      gasCount = 0;
      for (const p of s.props) {
        // swamp.gas and toad.gas: one fog
        if (!p.def.endsWith('gas') || p.dead || gasCount >= CLOUDS) continue;
        const i = gasCount++ * 4;
        at[i] = p.x; at[i + 1] = shores.depth(p.x, p.z, env.water) > 0.01 ? Math.max(0, shores.surface(p.x, p.z, env.water)) : 0; at[i + 2] = p.z; at[i + 3] = p.id % 97;
      }
      layers.gasAt.needsUpdate = gasCount > 0;
    }
    started = true;
    apply();
  }

  const pits = o.map.grounds.filter((g) => g.kind === 'pit' || g.kind === 'lava');
  /** Nearby chasms: no rain splashes over them. */
  function dry(): void {
    const V = values, c = V.uCenter.value;
    let n = 0;
    for (const g of pits) {
      if (n === PITS || Math.abs(g.x - c.x) > SPAN + g.hw + g.hd || Math.abs(g.z - c.z) > SPAN + g.hw + g.hd) continue;
      V.uPits.value[n].set(g.x, g.z, g.hw, g.hd);
      V.uPitTurn.value[n++].set(Math.cos(g.face), Math.sin(g.face));
    }
    V.uPitCount.value = n;
  }

  function apply(): void {
    if (!started) return;
    const V = values, L = layers;
    if (L.water) { L.look(V.uCenter.value.x, V.uCenter.value.z + 11); L.water.visible = true; }
    if (L.wet) L.wet.visible = V.uWet.value.x > 0.01;
    L.rings.visible = V.uT.value - lastRing < 2;
    if (ringsDirty) { L.ringAt.needsUpdate = L.ringPower.needsUpdate = true; ringsDirty = false; }
    L.fall.visible = amount > 0.01;
    share(L.fall, V.uKind.value.x);
    share(L.leaves, V.uLeaf.value.x);
    L.splash.visible = V.uAmount.value.x > 0.01;
    if (L.splash.visible) dry();
    L.leaves.visible = V.uLeaf.value.x > 0.01;
    L.motes.visible = V.uMotes.value > 0.01 || V.uCrest.value > 0;
    L.mist.visible = V.uMist.value.x > 0.02;
    const T = V.uTint.value;
    L.tint.visible = T.x + T.y + T.z + T.w + V.uDarkness.value.y > 0.01 || V.uFlash.value > 0.01;
    if (L.gas) { L.gas.visible = gasCount > 0; (L.gas.geometry as THREE.InstancedBufferGeometry).instanceCount = gasCount; }
  }

  return {
    shores, values,
    /** World lamps burning this frame: to add own ones and give to the renderer together. */
    shine: shine as readonly Lamp[],
    /** World lamps: the renderer takes near ones, the wave lights them in turn. */
    setLamps(list: readonly WorldLamp[]): void { lamps = list; snap = true; shown.id.fill(-1); bright.id.fill(-1); prism.id.fill(-1); lit.length = glow.length = 0; for (const l of list) lit.push({ at: l.at, color: l.color, power: l.power, range: l.range, under: l.under }); },
    ripple,
    /** All layers and lamps from the sim world. Picture time goes through dt: 0 on pause. */
    update,
    /** Weather detail. New layers are built before old ones are removed: shaders don't recompile. */
    setDetail(q: Level, lampCount: number = QUALITY[q].lamps): void { const old = layers; if (lampCount !== shown.id.length) { shown = makeSlots(lampCount); snap = true; } detail = detailOf(q); layers = build(); lastRing = -99; ring = 0; old.dispose(); apply(); },
    /** Comfort settings on the fly. */
    setComfort(c: { calm: boolean; lessFlashes: boolean }): void { calm = c.calm; soft = c.lessFlashes; },
    /** Own calls this frame and triangles. */
    cost(): { calls: number; triangles: number; names: string[] } {
      let calls = 0, triangles = 0;
      const names: string[] = [];
      for (const m of layers.all) if (m.visible) { const g = m.geometry as THREE.InstancedBufferGeometry, n = Math.min(g.drawRange.count, g.index?.count ?? 3); calls++; triangles += (n / 3) * (g.isInstancedBufferGeometry ? g.instanceCount : 1); names.push(m.name); }
      return { calls, triangles, names };
    },
    air, wind,
    /** Own meshes: for measurements and tests. */
    meshes: (): readonly THREE.Mesh[] => layers.all,
    dispose(): void { layers.dispose(); },
  };
}
export type World = ReturnType<typeof openWorld>;
