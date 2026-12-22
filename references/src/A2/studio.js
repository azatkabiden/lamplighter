// Стол для лепки: одна модель с нескольких сторон при ровном свете.
import * as THREE from 'three';
import { materials } from './render.js';
export async function studio(renderer, md, views, W, H, send, name) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#39415c'); scene.add(new THREE.HemisphereLight('#aebbe8', '#4a3c50', 1.5));
  const k = new THREE.DirectionalLight('#ffe2c0', 3.2); k.castShadow = true; k.shadow.mapSize.set(2048, 2048); Object.assign(k.shadow.camera, { left: -4, right: 4, top: 6, bottom: -4, near: 0.1, far: 40 }); k.shadow.bias = -0.0005; k.shadow.normalBias = 0.01; scene.add(k, k.target);
  const mats = materials(); for (const [n, g] of Object.entries(md.geos())) { const m = new THREE.Mesh(g, mats[n]); m.castShadow = !/glow|glass/.test(n); m.receiveShadow = true; scene.add(m); }
  const n = views.length, cols = Math.ceil(Math.sqrt(n)), rows = Math.ceil(n / cols), w = W / cols, h = H / rows;
  renderer.setScissorTest(true);
  views.forEach(([pos, at, fov = 30], i) => { const c = new THREE.PerspectiveCamera(fov, w / h, 0.05, 100); c.position.set(...pos); c.lookAt(...at); k.position.set(pos[0] - 3, pos[1] + 5, pos[2] + 2); k.target.position.set(...at); const x = (i % cols) * w, y = H - h - Math.floor(i / cols) * h; renderer.setViewport(x, y, w, h); renderer.setScissor(x, y, w, h); renderer.render(scene, c); });
  await send(name, `${name}: ${Math.round(md.tris)} треугольников`);
}
