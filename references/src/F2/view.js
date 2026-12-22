// Просмотр одной модели на столе: ?m=имя&cam=x,y,z&at=x,y,z&fov=
import * as THREE from 'three';
import { unpack } from './core.js';
import { makeTextures, patch } from './paint.js';
import { envMap } from './env.js';
const Q = new URLSearchParams(location.search), W = +(Q.get('w') || 1280), H = +(Q.get('h') || 720), DPR = +(Q.get('dpr') || 2);
const v3 = (k, d) => new THREE.Vector3(...(Q.get(k) || d).split(',').map(Number));
export async function loadModel(n) { const r = await fetch('/m/' + n + '.bin'); if (!r.ok) throw new Error('нет модели ' + n); const o = unpack(await r.arrayBuffer()), g = {}; for (const [k, a] of Object.entries(o)) { const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.BufferAttribute(a.pos, 3)); b.setAttribute('normal', new THREE.BufferAttribute(a.nor, 3)); b.setAttribute('color', new THREE.BufferAttribute(a.col, 3)); b.setAttribute('aBake', new THREE.BufferAttribute(a.bake, 4)); b.setAttribute('aUvw', new THREE.BufferAttribute(a.uvw, 3)); b.setIndex(new THREE.BufferAttribute(a.idx, 1)); g[k] = b; } return g; }
export async function view() {
  const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setPixelRatio(DPR); r.setSize(W, H); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.0; document.body.appendChild(r.domElement);
  const T = makeTextures(r), s = new THREE.Scene(); s.background = new THREE.Color('#3b4560'); s.environment = envMap(r, 1); s.environmentIntensity = 0.7;
  s.add(new THREE.HemisphereLight('#aab8ff', '#4a3a40', 1.1)); const k = new THREE.DirectionalLight('#ffd9b0', 3.2), at = v3('at', '0,1,0'); k.position.set(...(Q.get('sun') || '-3,5,4').split(',').map(Number)).add(at); k.target.position.copy(at); k.castShadow = true; k.shadow.mapSize.set(2048, 2048); const e = +(Q.get('ext') || 2); Object.assign(k.shadow.camera, { left: -e, right: e, top: e, bottom: -e, near: 0.1, far: 30 }); k.shadow.bias = -0.0005; k.shadow.normalBias = 0.01; s.add(k, k.target);
  let x = 0; for (const n of Q.get('m').split(',')) { const G = await loadModel(n); for (const [l, g] of Object.entries(G)) { const m = new THREE.Mesh(g, l === 'glass' ? new THREE.MeshBasicMaterial({ color: '#ffb04a', transparent: true, opacity: 0.35, depthWrite: false }) : !['window', 'lens', 'eye', 'flame'].includes(l) ? patch(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, vertexColors: true, wireframe: Q.has('wire') }), T, { moss: 0 }) : new THREE.MeshBasicMaterial({ vertexColors: true })); m.position.x = x; m.castShadow = l !== 'glass'; m.receiveShadow = true; s.add(m); } x += +(Q.get('dx') || 2); }
  const f = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshStandardMaterial({ color: '#59607a' })); f.rotation.x = -1.5708; f.receiveShadow = true; if (!Q.has('nofloor')) s.add(f);
  const c = new THREE.PerspectiveCamera(+(Q.get('fov') || 30), W / H, 0.05, 60); c.position.copy(v3('cam', '1.6,2.2,3.6')); c.lookAt(at); r.render(s, c);
}
