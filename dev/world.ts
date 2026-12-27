// T29 effects over the weather: &fx=1 (zones and damage numbers).
// T23 viewer page. URL: ?place=forest&warm=0&q=high&still=1&w=1280&h=720&weather=rain&calm=1
import * as THREE from 'three';
import { makeRig } from '../src/view/camera/index.ts';
import { blankZone, blow, shape } from '../src/core/make.ts';
import type { WorldView } from '../src/core/types.ts';
import { createFx, type Fx } from '../src/view/fx/index.ts';
import type { Level } from '../src/view/render/quality.ts';
import type { Place } from '../src/view/world/index.ts';
import type { ProbeData } from '../tools/perf/probe.ts';
import { gustZone, openScene, type Scene } from './world-scene.ts';

const Q = new URLSearchParams(location.search), canvas = document.querySelector('canvas')!, panel = document.querySelector<HTMLElement>('#panel')!;
const still = Q.has('still');
const answer = await fetch('../.cache/T02/probe-0.json');
if (!answer.ok) throw new Error('no reference props: run node tools/perf/prepare.ts first');
const data = await answer.json() as ProbeData;
const rig = makeRig(), camera = new THREE.PerspectiveCamera(36.5, 16 / 9, 1, 120);
let fx: Fx | null = null;
let scene: Scene, place = (Q.get('place') ?? 'forest') as Place, quality = (Q.get('q') ?? 'high') as Level, calm = Q.has('calm');

function open(p: Place, q: Level = quality, c = calm): void {
  scene?.world.dispose();
  place = p; quality = q; calm = c;
  scene = openScene(canvas, data, place, quality, calm, +(Q.get('crowd') ?? 0));
  scene.world.view.look.focus = [21, 6.5, 0.336, 3.7];
  scene.state.env.warm = +(Q.get('warm') ?? 0);
  scene.state.env.weather = Q.get('weather') ?? '';
  rig.cut();
  fit();
  if (Q.has('fx')) effects();
}
/** All zone shapes on different ground and numbers above foes. */
function effects(): void {
  const s = scene.state, x = scene.hero.position.x, z = scene.hero.position.z, view = scene.world.view, S = scene.world.shores;
  fx = createFx(view, { quality, height: (x, z) => (place === 'forest' || place === 'camp' ? 0 : S.depth(x, z, 0) > 0 ? S.surface(x, z, 0) : S.stand(x, z)) });
  const zone = (o: object, dx: number, dz: number, face: number, i: number): object => Object.assign(blankZone(), { id: 700 + i, owner: 2, def: 'warn', team: 'foe', blow: blow({ tag: 'foe', base: 1 }), shape: shape(o), x: x + dx, z: z + dz, face, from: s.time, hitAt: s.time + 0.5, until: s.time + 1 });
  Object.assign(s, { shots: [], drops: [], tick: 1 });
  s.zones = [zone({ kind: 'circle', r: 1.7 }, 4.2, 2.4, 0, 0), zone({ kind: 'sector', r: 3.4, arc: 1.7 }, -3, 1.6, 2.6, 1), zone({ kind: 'line', len: 7, w: 1.4 }, 1, -2.5, -0.5, 2), zone({ kind: 'circle', r: 1.6 }, -5.4, -3.4, 0, 3)] as never;
}
function fit(): void {
  const w = +(Q.get('w') ?? 0) || Math.round(innerWidth * devicePixelRatio), h = +(Q.get('h') ?? 0) || Math.round(innerHeight * devicePixelRatio);
  rig.resize(w, h);
  scene.world.view.resize(w, h);
}
let shown = 0;
function frame(dt: number): void {
  rig.update({ x: scene.hero.position.x, z: scene.hero.position.z, mouse: null, arena: false }, dt);
  rig.apply(camera);
  scene.focus.set(rig.focus.x, rig.focus.y, rig.focus.z);
  if (fx) { fx.frame(scene.state as unknown as WorldView, 1, dt, camera.position); if (shown++ === 1) scene.state.actors.slice(1, 6).forEach((a, i) => fx!.numbers.add(a.id, 12 + i * 37, i % 2 ? 'crit' : 'number')); }
  scene.frame(camera, dt);
}
open(place);
addEventListener('resize', fit);
type Global = { __ready?: boolean; __world?: unknown };
Object.assign(window as unknown as Global, { __world: { get scene() { return scene; }, open, frame, gustZone, camera, THREE }, __ready: true });

if (still) { panel.hidden = true; frame(0.016); } else {
  const row = (title: string, items: [string, () => void][]): void => { const d = document.createElement('div'); d.append(title + ' '); for (const [t, f] of items) { const b = document.createElement('button'); b.textContent = t; b.onclick = f; d.append(b); } panel.append(d); };
  const places: [string, Place][] = [['Forest', 'forest'], ['Marshes', 'swamp'], ['Mines', 'mines'], ['Pass', 'pass'], ['City', 'city'], ['Camp', 'camp'], ['The Abyss', 'abyss']];
  let target = scene!.state.env.warm;
  row('World', places.map(([t, p]) => [t, () => { open(p); target = 0; }]));
  row('Beacon', [['Light', () => { target = 1; }], ['Extinguish', () => { target = 0; scene.state.env.warm = 0; }]]);
  row('Weather', [['Gust', () => { scene.state.zones = [gustZone(scene.state.time + 1.5)] as never; }], ['Following', () => { scene.state.time += 25; }], ['Water higher', () => { scene.state.env.waterTarget += 1; }], ['Water lower', () => { scene.state.env.waterTarget -= 1; }]]);
  row('Quality', (['high', 'medium', 'low'] as Level[]).map((q, i) => [['High', 'Medium', 'Low'][i], () => { quality = q; scene.world.setQuality(q); }]));
  row('Motion', [['Ordinary', () => scene.world.setComfort({ calm: false, lessFlashes: false })], ['Less', () => scene.world.setComfort({ calm: true, lessFlashes: false })], ['Fewer flashes', () => scene.world.setComfort({ calm: false, lessFlashes: true })]]);
  const out = document.createElement('pre'), keys = new Set<string>();
  panel.append(out);
  addEventListener('keydown', (e) => keys.add(e.code));
  addEventListener('keyup', (e) => keys.delete(e.code));
  let last = performance.now(), n = 0, since = last, script = 0;
  const loop = (now: number): void => {
    const dt = Math.min(0.05, (now - last) / 1000), env = scene.state.env, x = +keys.has('KeyD') - +keys.has('KeyA'), z = +keys.has('KeyS') - +keys.has('KeyW');
    last = now;
    env.warm = Math.min(target, env.warm + dt / 4);
    env.water += Math.max(-dt * 0.5, Math.min(dt * 0.5, env.waterTarget - env.water));
    if (x || z) scene.place(scene.hero.position.x + x * dt * 5, scene.hero.position.z + z * dt * 5);
    frame(dt);
    script += scene.world.view.stats().cpu;
    if (++n && now - since > 700) { const s = scene.world.view.stats(), c = scene.world.cost(); out.textContent = `${Math.round((n * 1000) / (now - since))} fps · render script ${(script / n).toFixed(2)} ms\ncalls ${s.calls}, of them weather and water ${c.calls}: ${c.names.join(', ')}\nWASD: walk`; n = 0; since = now; script = 0; }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
