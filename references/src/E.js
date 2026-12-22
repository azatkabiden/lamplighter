// Направление E «Сказочный реализм». scene.html?shot=0|1|hero|ruins&w=&h=&dpr=  (cam=x,y,z,tx,ty,tz,fov — осмотр)
import * as THREE from 'three';
import { V3, Bag, reseed } from './E/core.js';
import { reliefs } from './E/tex.js';
import { U, surface } from './E/mat.js';
import { height, pathX, streamZ, towerP, WL } from './E/terrain.js';
import { TS, tower, ruins, bridge, fence, lampPost, chest } from './E/arch.js';
import { nature, ground, water } from './E/nature.js';
import { hero } from './E/hero.js';
import { mobSmall, mobBrute } from './E/mobs.js';
import { post } from './E/post.js';
import { effects } from './E/fx.js';

const Q = new URLSearchParams(location.search), shot = Q.get('shot') || '0', LIT = Q.get('l') ? Q.get('l') === '1' : shot === '1' || shot === 'ruins';
const W = +(Q.get('w') || 1280), H = +(Q.get('h') || 720), DPR = +(Q.get('dpr') || 1), PW = W * DPR, PH = H * DPR, FAST = Q.get('fast');
const T0 = performance.now(), log = (s) => console.log(`[E] ${((performance.now() - T0) / 1000).toFixed(1)}s ${s}`);
const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(1); renderer.setSize(PW, PH); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.NoToneMapping; renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.info.autoReset = false;
document.body.appendChild(renderer.domElement); renderer.debug.onShaderError = (gl, p, v, f) => console.log('SHADER ' + gl.getProgramInfoLog(p) + ' ' + gl.getShaderInfoLog(v) + gl.getShaderInfoLog(f));
U.tArr.value = reliefs(512); U.uWet.value = LIT ? 0.25 : 0.75; log('рельефы');

const HP = [0.5, -0.4];
// ---------- камеры ----------
const CAM = { 0: [2.7, 14.2, 16, 0.1, 1.25, -2.15, 35.5], 1: [2.7, 14.2, 16, 0.1, 1.25, -2.15, 35.5], hero: [0.95, 2.35, 4.35, 0.98, 1.52, -0.3, 33], ruins: [4.6, 3.5, 3.6, 5.35, 1.45, -4.6, 44] }[shot];
const cv = Q.get('cam') ? Q.get('cam').split(',').map(Number) : CAM, cam = new THREE.PerspectiveCamera(cv[6] || 36, W / H, 0.4, 130); cam.position.set(cv[0], cv[1], cv[2]); cam.lookAt(cv[3], cv[4], cv[5]); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
const kM = new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse), kF = new THREE.Frustum().setFromProjectionMatrix(kM), kS = new THREE.Sphere(), keep = (p, m) => { kS.center.set(p[0], p[1] + 1.2, p[2]); kS.radius = 1.2 + m; return kF.intersectsSphere(kS); };

const scene = new THREE.Scene(), B = new Bag(), glass = []; B.glass = glass; const tri = {};
const bz = streamZ(pathX(4.4)); reseed(21); tower(B, LIT); tri.tower = B.tris; ruins(B); tri.ruins = B.tris - tri.tower;
bridge(B, pathX(bz), bz, -0.12); fence(B, -3.1, 0.7, 1.45); fence(B, -3.75, -1.6, 1.2); fence(B, 3.4, 1.6, 1.7);
const LP = [lampPost(B, -2.05, 2.35, 0.1, LIT), lampPost(B, 2.45, -4.6, 0.2, LIT), lampPost(B, 1.95, 6.35, 0.1, LIT)]; chest(B, 3.7, -2.35, -0.5); log('постройки');
reseed(77); let nat = { inWater: [], trees: [] }; if (!FAST) { nat = nature(scene, LIT, B, keep); log('природа'); }
ground(scene, LIT); water(scene, [...nat.inWater, [pathX(bz) - 1.1, bz - 2.1, 0.12], [pathX(bz) + 1.1, bz - 2.1, 0.12]]); log('земля и вода');
const surf = surface(), hb = new Bag(); hb.glass = glass; const HR = LIT ? -0.42 : 0.5; const HK = 1.2; let heroL = V3(0.7, 1.2, 0.5);
hb.at([HP[0], height(...HP) + 0.02, HP[1]], [0, HR, 0], HK, () => { heroL = hero(hb, LIT).applyMatrix4(hb.st.at(-1)); }); tri.hero = hb.body; tri.heroAll = hb.tris; log('герой');
const mb = new Bag(); mb.glass = glass; if (!LIT) { const S = [[-1.95, 0.6, 1.0, 0], shot === 'hero' ? [4.2, 4.6, 0.95, 0.42] : [2.55, 2.2, 0.95, 0.42], [-1.65, -1.9, 0.9, 0], [2.35, -1.2, 1.05, 0], [-0.45, -3.3, 0.92, 0]]; S.forEach(([x, z, s, hop], i) => { const t = mb.tris; mobSmall(mb, x, height(x, z) + hop, z, s * 1.12, Math.atan2(HP[0] - x, HP[1] - z), i, hop); tri['mob' + i] = mb.tris - t; }); const t = mb.tris; mobBrute(mb, 1.75, height(1.75, -3.6), -3.6, Math.atan2(HP[0] - 1.75, HP[1] + 3.6)); tri.brute = mb.tris - t; log('мобы'); }
for (const [b, k] of [[B, 'arch'], [hb, 'hero'], [mb, 'mobs']]) if (b.parts.length) { const m = new THREE.Mesh(b.geo(), surf); m.castShadow = m.receiveShadow = true; m.userData.kind = k; scene.add(m); b.parts = []; }
{ // стёкла фонарей и фонарной комнаты
  const lat = (r, a, b, n, o = 0) => new THREE.LatheGeometry([new THREE.Vector2(r, a), new THREE.Vector2(r, b)], n, o), mat = (on, op) => new THREE.MeshPhysicalMaterial({ color: on ? '#ffc070' : '#9fb8d8', roughness: 0.08, transparent: true, opacity: op, side: THREE.DoubleSide, emissive: on ? '#ff9a3c' : '#000', emissiveIntensity: on ? 1.4 : 0, depthWrite: false });
  const g = lat(0.148, -0.49, -0.245, 6), g2 = lat(0.67, 4.6, 5.45, 8, 0.3927); for (const [m, on] of glass) { const k = new THREE.Mesh(g, mat(on, on ? 0.2 : 0.3)); k.applyMatrix4(m); scene.add(k); } const k = new THREE.Mesh(g2, mat(LIT, LIT ? 0.1 : 0.24)); k.scale.setScalar(TS); k.position.set(towerP[0], 0.32, towerP[1]); scene.add(k);
}

// ---------- свет ----------
const C = LIT ? { key: '#ffc891', ki: 7.0, kp: [-15, 12.5, -6.5], sky: '#b2b4e8', gr: '#74605c', hi: 2.65, exp: 1.36, fog: { sun: '#ff9458', amb: '#4c4e7c', d: [0.02, 0.42, 0.003] }, env: 0.5, bg: '#caa58c' }
              : { key: '#8fb4ff', ki: 3.8, kp: [-10, 14, -9], sky: '#6488e0', gr: '#223248', hi: 1.75, exp: 1.45, fog: { sun: '#5f8ad8', amb: '#1a2c58', d: [0.05, 0.5, 0.006] }, env: 0.42, bg: '#1b2c5c' };
{ const es = new THREE.Scene(), col = (a) => ({ value: new THREE.Color(a) }); es.add(new THREE.Mesh(new THREE.SphereGeometry(50, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { a: col(LIT ? '#7f8fd0' : '#22408a'), b: col(LIT ? '#ffb27a' : '#3a68b0'), g: col(LIT ? '#4a4022' : '#0e1a1c'), s: col(C.key), d: { value: V3(...C.kp).normalize() } }, vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 p;uniform vec3 a,b,g,s,d;void main(){vec3 v=normalize(p);float h=v.y;vec3 c=h>0.?mix(b,a,pow(h,.55)):mix(b*.35,g,min(1.,-h*4.));c+=s*(pow(max(dot(v,d),0.),60.)*9.+pow(max(dot(v,d),0.),6.)*.5);gl_FragColor=vec4(c,1.);}' }))); scene.environment = new THREE.PMREMGenerator(renderer).fromScene(es, 0.01).texture; scene.environmentIntensity = C.env; }
scene.background = new THREE.Color(C.bg).multiplyScalar(0.5); scene.add(new THREE.HemisphereLight(C.sky, C.gr, C.hi));
const key = new THREE.DirectionalLight(C.key, C.ki); key.position.set(...C.kp).multiplyScalar(2.2); key.castShadow = true; key.shadow.mapSize.set(4096, 4096); Object.assign(key.shadow.camera, { left: -21, right: 21, top: 19, bottom: -17, near: 1, far: 90 }); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.025; key.shadow.radius = LIT ? 2.2 : 1.8; key.target.position.set(0, 0, -3); scene.add(key, key.target);
const pts = [], pt = (c, i, d, p, f = 0, sh) => { const l = new THREE.PointLight(c, i, d, 1.8); l.position.set(...p); if (sh) { l.castShadow = true; l.shadow.mapSize.set(1024, 1024); l.shadow.bias = -0.003; l.shadow.normalBias = 0.03; l.shadow.radius = 5; l.shadow.camera.near = 0.24; } l.userData.fog = new THREE.Color(c).multiplyScalar(f); scene.add(l); if (f) pts.push(l); return l; };
pt('#ffa965', LIT ? 5 : 15, 15, heroL.toArray(), LIT ? 0.3 : 1.1, true).decay = 1.45;
pt('#ffdcc0', LIT ? 2 : 5, 3.6, [HP[0] + 0.45, 3.2, HP[1] + 1.7]);
pt('#ffb545', LIT ? 3.2 : 5.5, 4.2, [3.7, 1.0, -2.1], 0.35);
if (LIT) { pt('#ffa455', 80, 24, [towerP[0], 5.0, towerP[1]], 9); for (const p of LP) pt('#ffa348', 12, 7, [p.x, p.y, p.z + 0.05], 0.7); }
else { pt('#46d8e0', 5, 4.2, [-5.5, 0.8, 1.6], 0.35); pt('#46d8e0', 5, 4.2, [6.2, 0.8, 1.0], 0.35); pt('#ff8a3a', 7, 5, [hb.hit.x, hb.hit.y + 0.5, hb.hit.z + 0.35], 0.6); pt('#46d8e0', 2.2, 3, [2.2, 0.6, -7.6]); pt('#46d8e0', 2.2, 3, [-6.2, 0.6, -4.6]); }
U.uMoss.value.set(LIT ? '#6c8438' : '#6d9a44'); U.uMoss2.value.set(LIT ? '#354a22' : '#2c5030'); U.uDeep.value.set(LIT ? '#0f5058' : '#0a2a4a'); U.uShal.value.set(LIT ? '#5f8f78' : '#2f6d80');

const fx = effects(LIT, { HP, height, towerP, PH, cam, hit: hb.hit, wave: shot !== 'ruins' });

// отражение для воды: та же сцена из-под поверхности, вполовину размера, без травы
const rrt = new THREE.WebGLRenderTarget(PW >> 1, PH >> 1, { type: THREE.HalfFloatType, samples: 2 }); renderer.info.reset();
{ const mc = cam.clone(), p = cam.position.clone(); p.y = 2 * WL - p.y; const f = cam.getWorldDirection(V3()); f.y *= -1; mc.position.copy(p); mc.lookAt(p.clone().add(f)); mc.updateMatrixWorld(); U.mRefl.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(mc.projectionMatrix).multiply(mc.matrixWorldInverse); U.uClip.value = WL - 0.02; const hid = scene.children.filter((m) => m.userData.water || ['grass', 'clover', 'flower', 'fallen', 'pebble'].includes(m.userData.kind)); hid.forEach((m) => (m.visible = false)); renderer.setRenderTarget(rrt); renderer.clear(); renderer.render(scene, mc); hid.forEach((m) => (m.visible = true)); U.uClip.value = -99; U.tRefl.value = rrt.texture; } log('тени и отражение, треугольники ' + renderer.info.render.triangles);
renderer.shadowMap.autoUpdate = false; renderer.info.reset(); const foc = Q.get('cam') ? cam.position.distanceTo(V3(cv[3], cv[4], cv[5])) : shot === 'hero' ? cam.position.distanceTo(V3(HP[0], 2, HP[1])) : shot === 'ruins' ? 9.5 : cam.position.distanceTo(V3(HP[0], 0.9, HP[1]));
const P = post(renderer, cam, PW, PH, { sun: key, pts, fog: C.fog, exp: C.exp, lit: LIT, focus: foc, dof: Q.get('cam') ? 0 : { 0: 2.5, 1: 2.5, hero: 11, ruins: 7 }[shot], dz: { 0: 5, 1: 5, hero: 0.75, ruins: 4 }[shot], beam: LIT ? [towerP[0], 4.98, towerP[1], 1] : null, beamA: [0.3, 2.85, 75, 0] });
renderer.setRenderTarget(P.main); renderer.clear(); renderer.render(scene, cam); { const k = {}; scene.traverse((m) => { if (m.geometry?.index) { const q = m.userData.kind || 'прочее'; k[q] = (k[q] || 0) + m.geometry.index.count / 3 * (m.count || 1); } }); log('состав ' + JSON.stringify(k)); } log('кадр, треугольники сцены ' + renderer.info.render.triangles + ', вызовы ' + renderer.info.render.calls);
P.run(fx); log('готово ' + JSON.stringify(tri)); document.title = 'ready';
