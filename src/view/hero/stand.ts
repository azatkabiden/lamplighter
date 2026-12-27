// Living hero in the inventory: own small view in a screen block, stands in current items, breathes and looks around. The mouse turns the hero, so cloak and lantern live.
import * as THREE from 'three';
import type { Sim } from '../../core/api.ts';
import { loadModel } from '../anim/load.ts';
import { createView, type View } from '../render/index.ts';
import { UNIT, type Group, type Model } from '../render/model.ts';
import { FOREST } from '../render/mood.ts';
import { QUALITY, type Level } from '../render/quality.ts';
import { createHero, type HeroView } from './index.ts';
import { HOLDS } from './holds.ts';

/** Fits ItemsHost.hero. */
export type HeroStand = { refresh: () => void; dispose: () => void };
/** Frame: height and width of the clearing around the hero, m; middle by height. */
const FRAME = { high: 2.25, wide: 1.85, mid: 0.98, fov: 22 } as const;

/** Warm forest light, with panel-colored darkness behind, so the frame edge doesn't show. */
const WARM = { ...FOREST.warm, haze: '#1a0b0a', fog: 0, soil: FOREST.warm.soil.map((c) => c.map((v) => v * 0.45) as [number, number, number]) }, MOOD = { cold: WARM, warm: WARM };
/** Ground circle underfoot, darkening toward the edge. */
function floor(): Group {
  const N = 24, R = 1.15, g: Group = { position: new Int16Array((N + 1) ** 2 * 4), normal: new Int8Array((N + 1) ** 2 * 4), color: new Uint8Array((N + 1) ** 2 * 4), bake: new Uint8Array((N + 1) ** 2 * 4), paint: new Int16Array((N + 1) ** 2 * 4), index: new Uint16Array(N * N * 6) };
  let v = 0, i = 0;
  for (let z = 0; z <= N; z++) for (let x = 0; x <= N; x++, v += 4) { const u = x / (N / 2) - 1, w = z / (N / 2) - 1, X = u * Math.sqrt(1 - (w * w) / 2) * R, Z = w * Math.sqrt(1 - (u * u) / 2) * R, c = 255 * Math.max(0, 1 - ((X * X + Z * Z) / R / R) ** 0.8); g.position.set([X / UNIT, 0, Z / UNIT, 0], v); g.normal.set([0, 127, 0, 0], v); g.color.set([c, c, c, 0], v); g.bake.set([c, 0, 0, 0], v); g.paint.set([Math.min(7.9, Math.abs(X) * 0.9) / UNIT, 7.9 / UNIT, 7.9 / UNIT, 0], v); }
  for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) { const a = z * (N + 1) + x, b = a + N + 1; g.index.set([a, b, a + 1, a + 1, b, b + 1], i); i += 6; }
  return g;
}
/** Legendary armor: the hat is in the model itself, the head under it is shared, without hood. */
const LEGENDS = 'legend/armor/';
/** Ready item models: 'melee/' + family or legendary. Weapon and armor tickets add here, no extra server requests. */
export const MODELS = new Set(['hero/body', ...['sword', 'daggers', 'hammer', 'spear', 'scythe', 'axe', 'censer', 'gloves'].flatMap((f) => [`melee/${f}`, `melee/${f}-rare`]), ...['bow', 'crossbow', 'sling', 'wand', 'disc'].flatMap((f) => [`ranged/${f}`, `ranged/${f}-rare`]), ...['cloak', 'jacket', 'shell', 'chain', 'hunter', 'herbalist', 'miner', 'mantle'].flatMap((f) => [...(f === 'cloak' ? [] : [`armor/${f}`]), `armor/${f}-rare`]), ...['first-fire', 'ignat-cloak', 'draft', 'blank-letter', 'stone-word', 'beacon-door', 'evening-bell', 'third-blow', 'wolf-shadow', 'good-hunt', 'mint-wind', 'tea-for-two', 'last-lamp', 'bedrock', 'short-circuit', 'fox-stars'].map((id) => `${LEGENDS}${id}`),
  ...['axe-two-smokes', 'axe-woodcutter', 'censer-constellation', 'censer-easter-smoke', 'daggers-scream', 'daggers-wasp', 'daggers-whisper', 'gloves-ember-fists', 'gloves-thunderclap', 'hammer-deep-breath', 'hammer-forge', 'scythe-harvest', 'scythe-moon-sickle', 'spear-hitch', 'spear-needle', 'sword-dawn', 'sword-debt'].map((id) => `legend/melee/${id}`),
  ...['bow-fan', 'bow-thread', 'crossbow-clockmaker', 'crossbow-nail-puller', 'disc-galka-boomerang', 'disc-moon-pair', 'sling-firefly', 'sling-pumpkin', 'wand-north-wire', 'wand-wick'].map((id) => `legend/ranged/${id}`)]);
/** First ready one: legendary's own, else family look, else fallback. */
const first = (names: readonly string[], root: string): Promise<Model | null> => { const n = names.find((x) => MODELS.has(x)); return n ? loadModel(n, root) : Promise.resolve(null); };

type Scene = { canvas: HTMLCanvasElement; view: View; camera: THREE.PerspectiveCamera; hero: HeroView | null; root: string; quality: Level };
/** A view on its own canvas takes 170 ms to compile shaders, so there is one for the whole game: a closed screen hides it until next time. */
let spare: Scene | null = null;
function makeScene(root: string, quality: Level): Scene {
  const canvas = document.createElement('canvas');
  // edges dissolve into the panel: the block has no own background
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;cursor:grab;touch-action:none;opacity:0;transition:opacity .25s;-webkit-mask-image:radial-gradient(ellipse 50% 50% at 50% 50%,#000 62%,transparent 100%);mask-image:radial-gradient(ellipse 50% 50% at 50% 50%,#000 62%,transparent 100%)';
  const view = createView(canvas, { quality, paint: 256, ...MOOD });
  view.addGround(floor()); view.setWarm(1);
  view.setLamps([{ at: [-2.6, 2.6, 2.4], color: '#ffb870', power: 16, range: 9 }]);
  return { canvas, view, camera: new THREE.PerspectiveCamera(FRAME.fov, 1, 0.5, 60), hero: null, root, quality };
}
/** Hide until next time. Shadow maps are big, don't keep them idle. */
function rest(x: Scene): void {
  x.canvas.remove(); x.canvas.style.opacity = '0';
  if (spare || x.view.lost) { x.hero?.free(); x.view.dispose(); x.view.renderer.forceContextLoss(); return; }
  x.view.setQuality({ ...QUALITY[x.quality], sunSize: 64 }); x.canvas.width = x.canvas.height = 1; x.view.resize(1, 1);
  spare = x;
}
/** Build view and hero ahead under the loading screen: the first inventory opens without a hitch. */
export async function warmStand(quality: Level, root = './models/'): Promise<void> {
  if (spare) return;
  const [head, body, lantern, hook] = await Promise.all(['hero/head', 'hero/body', 'hero/lantern', 'hero/hook'].map((m) => loadModel(m, root))), x = makeScene(root, quality);
  x.hero = createHero(x.view, { head, body, lantern, hook, weapon: null });
  x.hero.update({ x: 0, z: 0, face: START, vx: 0, vz: 0, act: null }, 1 / 60);
  x.camera.position.set(0, 1, 6); x.view.setLantern(new THREE.Vector3(0.5, 1, 0.5), '#ffa65c', 9, 8); x.view.resize(8, 8); x.view.render(x.camera, new THREE.Vector3(0, 1, 0)); x.view.sync();
  rest(x);
}
function takeScene(root: string, quality: Level): Scene {
  const x = spare;
  if (!x || x.root !== root || x.view.lost) return makeScene(root, quality);
  spare = null; x.quality = quality; x.view.setQuality(quality);
  return x;
}

export function createStand(place: HTMLElement, s: Sim, o: { /** where the models folder is */ root?: string; quality?: Level } = {}): HeroStand {
  const root = o.root ?? './models/', scene = takeScene(root, o.quality ?? 'medium'), { canvas, view, camera } = scene, focus = new THREE.Vector3(0, 1, 0), lamp = new THREE.Vector3();
  place.append(canvas);
  const input = { x: 0, z: 0, face: START, vx: 0, vz: 0, act: null };
  let { hero } = scene, gone = false, turn = 0, held = -1, at = 0, frame = 0, last = 0, asked = 0;

  const size = (): void => {
    const w = place.clientWidth, h = place.clientHeight, d = Math.min(2, devicePixelRatio); if (!w || !h) return;
    canvas.width = Math.round(w * d); canvas.height = Math.round(h * d); view.resize(canvas.width, canvas.height);
    camera.aspect = w / h; const far = Math.max(FRAME.high, FRAME.wide / camera.aspect) / 2 / Math.tan((FRAME.fov * Math.PI) / 360);
    camera.position.set(0, FRAME.mid + far * 0.16, far); camera.lookAt(0, FRAME.mid, 0); camera.updateProjectionMatrix(); camera.updateMatrixWorld(); view.look.focus = [far, 60, 0, 0.01];
  };
  const watch = new ResizeObserver(size); watch.observe(place);
  async function dress(): Promise<void> {
    const n = ++asked, melee = s.hero.weapon('melee'), armor = s.hero.weapon('armor'), family = melee && HOLDS[melee.family] ? melee.family : 'hammer', own = `${LEGENDS}${armor?.legend}`;
    const [head, lantern, hook, body, weapon, second] = await Promise.all([...[MODELS.has(own) ? `${LEGENDS}head` : 'hero/head', 'hero/lantern', 'hero/hook'].map((m) => loadModel(m, root)), first(armor ? [own, ...(armor.rarity === 'common' ? [] : [`armor/${armor.family}-rare`]), `armor/${armor.family}`, 'hero/body'] : ['hero/body'], root), first(melee ? [`legend/melee/${family}-${melee.legend}`, ...(melee.rarity === 'common' ? [] : [`melee/${family}-rare`]), `melee/${family}`] : [], root),
      // Whisper has Shout in the other hand
      melee?.legend === 'whisper' ? loadModel('legend/melee/daggers-scream', root) : null]);
    // while loading, the item was changed again or the screen closed
    if (gone || n !== asked) return;
    hero ??= scene.hero = createHero(view, { head: head!, body: body!, lantern: lantern!, hook: hook!, weapon: null }); canvas.style.opacity = '1';
    hero.dress(body!, head!); const hold = HOLDS[family]; hero.arm(family, hold.right === 'string' ? null : weapon, hold.offhand ? second ?? weapon : null);
  }
  const loop = (now: number): void => {
    frame = requestAnimationFrame(loop);
    // stands and breathes: 30 frames is enough, full rate only while being turned
    if (held < 0 && Math.abs(turn) < 0.02 && now - last < 29) return;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60; last = now;
    if (!hero || !canvas.width) return;
    if (held < 0) turn *= Math.exp(-4 * dt); // released mid-move: keeps spinning
    input.face += turn * dt; if (held >= 0) turn *= Math.exp(-20 * dt);
    hero.update(input, dt); view.setLantern(lamp.fromArray(hero.fire), '#ffa65c', 9, 8); view.render(camera, focus, dt);
  };
  canvas.onpointerdown = (e) => { held = e.pointerId; at = e.clientX; turn = 0; canvas.setPointerCapture(held); canvas.style.cursor = 'grabbing'; };
  canvas.onpointermove = (e) => { if (e.pointerId !== held) return; const d = e.clientX - at; at = e.clientX; turn = Math.max(-14, Math.min(14, turn + d * SPIN * 20)); };
  canvas.onpointerup = canvas.onpointercancel = () => { held = -1; canvas.style.cursor = 'grab'; };
  size(); void dress().catch((e: unknown) => { if (!gone) console.error('inventory hero:', e); }); frame = requestAnimationFrame(loop);
  return {
    refresh() { void dress().catch((e: unknown) => { if (!gone) console.error('inventory hero:', e); }); },
    dispose() { if (gone) return; gone = true; cancelAnimationFrame(frame); watch.disconnect(); rest(scene); },
  };
}
/** Slightly sideways: both face and lantern visible. Turn per pixel, rad. */
const START = 0.35, SPIN = 0.011;
