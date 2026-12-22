// A2 «Гранёный, подробный»: ?view=hero|mob|... стол для лепки, ?shots=0,hero,1,ruins кадры сцены.
import * as THREE from 'three';
import { Model } from './A2/core.js';
import { studio } from './A2/studio.js';
import { hero, POSE } from './A2/hero.js';
import * as AR from './A2/arch.js';
import * as NA from './A2/nature.js';
import { brute, small } from './A2/mobs.js';
const Q = new URLSearchParams(location.search), W = +(Q.get('w') || 1280), H = +(Q.get('h') || 720), DPR = +(Q.get('dpr') || 1);
const log = (s) => fetch('/log', { method: 'POST', body: String(s) });
addEventListener('error', (e) => log('ОШИБКА ' + e.message + ' ' + (e.error?.stack || ''))); addEventListener('unhandledrejection', (e) => log('ОШИБКА ' + (e.reason?.stack || e.reason)));
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(DPR); renderer.setSize(W, H); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; document.body.appendChild(renderer.domElement);
const send = async (name, msg) => { const b = await new Promise((r) => renderer.domElement.toBlob(r, 'image/png')); await fetch('/shot/' + name, { method: 'POST', body: b }); if (msg) await log(msg); };
const H2 = (pose) => { const m = hero({ pose }); m.put(m.lamp); return m; };
const one = (fn) => { const m = new Model(); fn(m); return m; };
const VIEWS = {
  hero: () => [H2(POSE.fight), [[[1.6, 2.2, 4.4], [-0.1, 0.95, 0.1], 30], [[0.5, 1.55, 1.75], [0.03, 1.38, 0.1], 26], [[-3.6, 1.6, 2.6], [0, 0.9, 0], 30], [[-1.5, 2.2, -4.3], [0, 0.9, 0], 30]]],
  face: () => [hero({ pose: POSE.calm }), [[[0, 1.62, 1.75], [0, 1.4, 0.1], 21], [[0.95, 1.75, 1.45], [0, 1.4, 0.1], 21]]],
  mob: () => [small(0), [[[1.2, 1.5, 2.6], [0, 0.55, 0], 30], [[0, 0.7, 2.6], [0, 0.55, 0], 30], [[-2.4, 1.6, -1.4], [0, 0.55, 0], 30], [[2.6, 0.9, 0.3], [0, 0.55, 0], 30]]],
  leap: () => [small(1), [[[1.2, 1.5, 2.6], [0, 0.55, 0], 30]]],
  brute: () => [brute(), [[[1.6, 3.4, 6.4], [0, 1.35, 0], 30], [[0, 2.1, 4.2], [0, 1.75, 0.4], 26], [[-5.2, 3.2, -3.8], [0, 1.3, 0], 30], [[5.6, 1.8, 2.2], [0, 1.35, 0], 30]]],
  tower: () => [one((m) => AR.tower(m, Q.get('l') === '1')), [[[3.2, 7.5, 13], [0, 3.1, 0], 30], [[1.0, 2.2, 6.5], [0, 1.0, 0], 30], [[2.6, 7.4, 6.2], [0, 4.9, 0], 28], [[-3, 4.4, 6], [0, 2.7, 0], 30]]],
  ruins: () => [one((m) => AR.ruins(m)), [[[0, 4.4, 10], [1, 1.6, 0], 32], [[-1.2, 3.2, 5], [0.0, 2.6, 0], 32], [[4.5, 3.4, 6], [2.3, 1.2, 0], 32], [[1, 4.5, -7], [1, 1.6, 0], 34]]],
  props: () => [one((m) => { m.at([-2.6, 0, 0], () => AR.chest(m)); m.at([0, 0, 0], () => AR.lamp(m, true)); m.at([2, 0, 0], () => AR.fence(m, 1)); }), [[[-2.0, 2.2, 3.2], [-2.6, 0.4, 0], 30], [[0.6, 2.4, 4.6], [0.2, 1.2, 0], 34], [[2.4, 1.6, 3.4], [2, 0.4, 0], 34], [[-4.6, 1.4, -1.6], [-2.6, 0.4, 0], 30]]],
  bridge: () => [one((m) => AR.bridge(m)), [[[2.4, 4.4, 6.4], [0, 0.1, 0], 34], [[-4, 1.4, 2.5], [0, 0.1, 0], 34]]],
  nature: () => [one((m) => { m.put(NA.pine(0)); m.put(NA.pine(1), [3, 0, 0]); m.put(NA.pine(3, true), [6, 0, 0]); m.put(NA.fern(0), [-2, 0, 1.5]); m.put(NA.mushroom(true), [-2.8, 0, 1.5]); m.put(NA.mushroom(false), [-3.4, 0, 1.6]); m.put(NA.flower(0), [-1.2, 0, 2]); m.put(NA.tuft(0), [-0.8, 0, 2]); m.put(NA.reed(0), [-4, 0, 1.4]); m.at([-3, 0, 3], () => NA.log(m)); m.at([-1.2, 0.1, 3.3], () => NA.rock(m, 0.5, true)); m.at([0.2, 0.1, 3.3], () => NA.rock(m, 0.3, false)); m.at([1.5, 0, 3], () => NA.stump(m)); }), [[[3, 5, 13], [3, 2, 0], 32], [[-2.4, 1.3, 5], [-2.6, 0.2, 1.7], 34], [[0, 1.4, 3.6], [0, 0.5, 0], 34], [[-0.5, 2.2, 6.6], [-0.7, 0.2, 3], 34]]],
  calm: () => [H2(POSE.calm), [[[0.6, 2.0, 4.6], [0, 0.9, 0], 30], [[0, 1.5, 1.7], [0, 1.4, 0.1], 26], [[3.8, 1.6, 2.2], [0, 0.9, 0], 30], [[-0.9, 1.3, 1.4], [-0.3, 0.98, 0.2], 34]]],
};
(async () => {
  const t0 = performance.now();
  if (Q.get('view')) for (const v of Q.get('view').split(',')) { const [m, views] = VIEWS[v](); await studio(renderer, m, Q.get('i') ? [views[+Q.get('i')]] : views, W, H, send, v); }
  else { const { shoot } = await import('./A2/scene.js'); await shoot({ renderer, W, H, DPR, Q, send, log }); }
  await log(`готово за ${((performance.now() - t0) / 1000).toFixed(1)} с`); fetch('/done', { method: 'POST' });
})();
