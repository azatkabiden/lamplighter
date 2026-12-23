// Страница просмотра T23. Адрес: ?place=forest&warm=0&q=high&still=1&w=1280&h=720&weather=дождь&calm=1
import * as THREE from 'three';
import { makeRig } from '../src/view/camera/index.ts';
import type { Level } from '../src/view/render/quality.ts';
import type { Place } from '../src/view/world/index.ts';
import type { ProbeData } from '../tools/perf/probe.ts';
import { gustZone, openScene, type Scene } from './world-scene.ts';

const Q = new URLSearchParams(location.search), canvas = document.querySelector('canvas')!, panel = document.querySelector<HTMLElement>('#panel')!;
const still = Q.has('still');
const answer = await fetch('../.cache/T02/probe-0.json');
if (!answer.ok) throw new Error('нет предметов эталона: сначала node tools/perf/prepare.ts');
const data = await answer.json() as ProbeData;
const rig = makeRig(), camera = new THREE.PerspectiveCamera(36.5, 16 / 9, 1, 120);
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
}
function fit(): void {
  const w = +(Q.get('w') ?? 0) || Math.round(innerWidth * devicePixelRatio), h = +(Q.get('h') ?? 0) || Math.round(innerHeight * devicePixelRatio);
  rig.resize(w, h);
  scene.world.view.resize(w, h);
}
function frame(dt: number): void {
  rig.update({ x: scene.hero.position.x, z: scene.hero.position.z, mouse: null, arena: false }, dt);
  rig.apply(camera);
  scene.focus.set(rig.focus.x, rig.focus.y, rig.focus.z);
  scene.frame(camera, dt);
}
open(place);
addEventListener('resize', fit);
type Global = { __ready?: boolean; __world?: unknown };
Object.assign(window as unknown as Global, { __world: { get scene() { return scene; }, open, frame, gustZone, camera, THREE }, __ready: true });

if (still) { panel.hidden = true; frame(0.016); } else {
  const row = (title: string, items: [string, () => void][]): void => { const d = document.createElement('div'); d.append(title + ' '); for (const [t, f] of items) { const b = document.createElement('button'); b.textContent = t; b.onclick = f; d.append(b); } panel.append(d); };
  const places: [string, Place][] = [['Лес', 'forest'], ['Топи', 'swamp'], ['Штольни', 'mines'], ['Перевал', 'pass'], ['Город', 'city'], ['Лагерь', 'camp'], ['Бездна', 'abyss']];
  let target = scene!.state.env.warm;
  row('Мир', places.map(([t, p]) => [t, () => { open(p); target = 0; }]));
  row('Маяк', [['Зажечь', () => { target = 1; }], ['Погасить', () => { target = 0; scene.state.env.warm = 0; }]]);
  row('Погода', [['Порыв', () => { scene.state.zones = [gustZone(scene.state.time + 1.5)] as never; }], ['Следующая', () => { scene.state.time += 25; }], ['Вода выше', () => { scene.state.env.waterTarget += 1; }], ['Вода ниже', () => { scene.state.env.waterTarget -= 1; }]]);
  row('Качество', (['high', 'medium', 'low'] as Level[]).map((q, i) => [['Высокое', 'Среднее', 'Низкое'][i], () => { quality = q; scene.world.setQuality(q); }]));
  row('Движение', [['Обычное', () => scene.world.setComfort({ calm: false, lessFlashes: false })], ['Меньше', () => scene.world.setComfort({ calm: true, lessFlashes: false })], ['Меньше вспышек', () => scene.world.setComfort({ calm: false, lessFlashes: true })]]);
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
    if (++n && now - since > 700) { const s = scene.world.view.stats(), c = scene.world.cost(); out.textContent = `${Math.round((n * 1000) / (now - since))} к/с · скрипт рендера ${(script / n).toFixed(2)} мс\nвызовы ${s.calls}, из них погода и вода ${c.calls}: ${c.names.join(', ')}\nWASD: ходить`; n = 0; since = now; script = 0; }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
