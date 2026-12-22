// Лист поз: герой с каждой вещью и крупно кисти с двух сторон. ?sheet=1[&only=fight,calm] (only: крупная проверка отдельных поз)
import * as THREE from 'three';
import { makeTextures } from './paint.js';
import { envMap } from './env.js';
import { loadModel } from './view.js';
import { heroMat, glowMat } from './heroMat.js';
// имя, подпись, откуда смотреть (угол вокруг, наклон), смещение взгляда, охват по высоте, какие кисти: [сторона, поворот вокруг рукояти от ладони, наклон]
const CELLS = [
  ['calm', 'Молот одной рукой', -0.42, 0.1, [0, 0.92, 0], 2.05, [['R', 60], ['R', 200]]], ['sword', 'Меч', 0.75, 0.1, [-0.05, 0.98, 0], 2.15, [['R', 60], ['R', 200]]], ['maul', 'Двуручный молот', -0.1, 0.1, [-0.1, 0.95, 0], 2.1, [['R', 60], ['L', 60]]], ['spear', 'Копьё', -0.75, 0.12, [0.1, 1.0, 0.2], 2.35, [['R', 60], ['L', 60]]], ['bow', 'Лук', -0.95, 0.08, [0, 0.98, 0.2], 2.1, [['R', 165, -30], ['L', 60]]],
  ['dagger', 'Парные кинжалы', 0.25, 0.1, [0, 0.95, 0], 2.05, [['R', 60], ['L', 60]]], ['lantern', 'Фонарь', 0.4, 0.06, [0.1, 0.95, 0], 2.05, [['L', 60], ['L', 200]]], ['wind', 'Молот: замах', -0.7, 0.08, [0, 1.0, 0], 2.3, [['R', 60], ['R', 200]]], ['fight', 'Молот: удар', 0.5, 0.08, [-0.13, 0.9, 0.35], 2.3, [['R', 60], ['R', 200]]], ['end', 'Молот: конец удара', 0.5, 0.08, [-0.05, 0.9, 0.3], 2.3, [['R', 60], ['R', 200]]],
];
export async function sheet(Q) {
  if (Q.has('try')) { const [n, sd, near] = Q.get('try').split(','), c = CELLS.find((c) => c[0] === n); CELLS.length = 0; for (const [a, b, e, f] of [[20, 10, 60, 10], [90, 10, 120, 10], [150, 10, 180, 10], [200, 10, 230, 10], [270, 20, 320, 20], [20, -30, 60, -30], [90, -30, 120, -30], [150, -30, 180, -30], [90, 40, 120, 45], [60, 40, 0, 40]]) CELLS.push([...c.slice(0, 1), `${a}/${b}  ${e}/${f}`, ...c.slice(2, 6), [[sd, a, b, +near], [sd, e, f, +near]]]); }
  const only = Q.get('only')?.split(','), list = only ? only.map((n) => CELLS.find((c) => c[0] === n && !Q.has('head')) || [n, n, 0, 0.08, [0, 0.95, 0], 2.1, [['R', 60], ['L', 60]]]) : CELLS, SS = 2, cols = only ? Math.min(3, list.length) : 5, CW = only ? 640 : 384, CH = only ? 900 : 540, W = CW * cols, H = CH * Math.ceil(list.length / cols), k = CW / 384, turn = +(Q.get('turn') || 0);
  const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setPixelRatio(1); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
  const T = makeTextures(r), out = document.createElement('canvas'); out.width = W * SS; out.height = H * SS; const g = out.getContext('2d'); g.scale(SS, SS);
  const s = new THREE.Scene(); s.environment = envMap(r, 1); s.environmentIntensity = 0.75; s.background = new THREE.Color('#5a6480'); s.fog = new THREE.Fog('#5a6480', 9, 16); s.add(new THREE.HemisphereLight('#b4c2ff', '#5a4a4c', 1.2));
  const key = new THREE.DirectionalLight('#ffdcb4', 3.1); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -1.8, right: 1.8, top: 2, bottom: -1.6, near: 0.1, far: 20 }); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.008; key.shadow.radius = 3; const rim = new THREE.DirectionalLight('#9db4ff', 1.6); s.add(key, key.target, rim, rim.target);
  const fl = new THREE.Mesh(new THREE.CircleGeometry(20, 48), new THREE.MeshStandardMaterial({ color: '#6b7592', roughness: 1 })); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; s.add(fl);
  const IDX = await (await fetch('/m/index.json')).json(), mat = heroMat(T, { rim: 0.7, rimC: '#9fb4ff' }), v = (a) => new THREE.Vector3(...a);
  const snap = (cam, x, y, w, h) => { r.setSize(w * SS, h * SS, false); cam.aspect = w / h; cam.updateProjectionMatrix(); r.render(s, cam); g.drawImage(r.domElement, x, y, w, h); };
  for (let [i, [n, label, yaw0, tilt, at, span, hands]] of list.entries()) { if (Q.has('head')) { const f = IDX['hero_' + n].face; at = [f[0], f[1] - 0.03, f[2] - 0.15]; span = 0.85; yaw0 = [0.12, 0.75, -0.5][i]; tilt = 0; }
    const X = (i % cols) * CW, Y = Math.floor(i / cols) * CH, G = await loadModel('hero_' + n), grp = new THREE.Group(), M = IDX['hero_' + n], yaw = yaw0 + turn;
    for (const [l, geo] of Object.entries(G)) { const m = new THREE.Mesh(geo, l === 'hglow' ? glowMat() : l === 'glass' ? new THREE.MeshBasicMaterial({ color: '#ffb04a', transparent: true, opacity: 0.3, depthWrite: false }) : mat); m.castShadow = l === 'main'; m.receiveShadow = l === 'main'; grp.add(m); } s.add(grp);
    const dir = new THREE.Vector3(Math.sin(yaw), Math.sin(tilt), Math.cos(yaw)).normalize(), side = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw)), t = v(at);
    key.position.copy(t).addScaledVector(dir, 4).addScaledVector(side, -3).add(v([0, 4.5, 0])); key.target.position.copy(t); rim.position.copy(t).addScaledVector(dir, -4).addScaledVector(side, 3).add(v([0, 3, 0])); rim.target.position.copy(t);
    const hw = CW / 2 - 9 * k, hh = 176 * k, fh = CH - hh - 40 * k, cam = new THREE.PerspectiveCamera(20, 1, 0.05, 60), D = span / 2 / Math.tan((10 * Math.PI) / 180); cam.position.copy(t).addScaledVector(dir, D); cam.lookAt(t); snap(cam, X, Y + 30 * k, CW, fh);
    g.fillStyle = '#5a6480'; g.fillRect(X, Y, CW, 30 * k); g.fillStyle = '#6b7592'; g.fillRect(X, Y + 30 * k + fh, CW, CH);
    if (Q.has('head')) hands = [];
    hands.forEach(([sd, a, el = 18, near = 1.35], j) => { const h = M.hands[sd], q = a * Math.PI / 180, o = v(h.at), d = v(h.Z).multiplyScalar(Math.cos(q)).addScaledVector(v(h.X), Math.sin(q)).multiplyScalar(Math.cos(el / 57.3)).addScaledVector(v(h.Y), Math.sin(el / 57.3)).normalize(), c = new THREE.PerspectiveCamera(19, 1, near, 60); fl.visible = false; o.addScaledVector(v(h.X), -0.04); c.position.copy(o).addScaledVector(d, 1.72); if (Math.abs(d.y) > 0.93) c.up.copy(v(h.Y)); c.lookAt(o); key.position.copy(o).addScaledVector(d, 4).add(v([-1.5, 3, 0.5])); key.target.position.copy(o); snap(c, X + 6 * k + j * (hw + 6 * k), Y + CH - hh - 6 * k, hw, hh); fl.visible = true; });
    g.fillStyle = '#f3e9d6'; g.font = `600 ${17 * k}px -apple-system, "Helvetica Neue", sans-serif`; g.textBaseline = 'middle'; g.fillText(label, X + 12 * k, Y + 18 * k);
    g.strokeStyle = 'rgba(30,34,52,.55)'; g.lineWidth = 2; g.strokeRect(X, Y, CW, CH); s.remove(grp);
  }
  r.domElement.remove(); document.body.appendChild(out);
}
