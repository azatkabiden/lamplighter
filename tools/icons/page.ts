// Съёмка одной картинки в браузере: свой простой свет по цветам модели, прозрачный фон, общий тёмный контур.
import * as THREE from 'three';
import { loadModel } from '../../src/view/anim/load.ts';
import { FOREST } from '../../src/view/render/mood.ts';
import { MAT, UNIT, type Group } from '../../src/view/render/model.ts';
import type { Job } from './jobs.ts';

/** Сторона готовой картинки и запас на сглаживание, точки. */
const SIZE = 192, SUPER = 4, OUTLINE = 4.5, MARGIN = 0.05;
const INK = '#160f1c';
const METAL: readonly number[] = [MAT.metal, MAT.steel, MAT.gem];

const canvas = document.createElement('canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true });
renderer.setSize(SIZE * SUPER, SIZE * SUPER, false);
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
const glows = FOREST.cold.glow.map(([hex, k]) => new THREE.Color(hex).multiplyScalar(k));

const material = new THREE.RawShaderMaterial({
  glslVersion: THREE.GLSL3, side: THREE.DoubleSide,
  vertexShader: 'in vec3 position,normal,tint,light;in vec3 bake;uniform mat4 modelViewMatrix,projectionMatrix;uniform mat3 normalMatrix;out vec3 vN,vC,vL,vB;void main(){vN=normalMatrix*normal;vC=tint;vL=light;vB=bake;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  // Свет задан в осях камеры: ключевой сверху слева, холодная заливка справа, кромка по краю.
  fragmentShader: `precision highp float;in vec3 vN,vC,vL,vB;out vec4 o;
void main(){
  vec3 n=normalize(vN);if(n.z<0.)n=-n;
  float ao=mix(.45,1.,vB.x),edge=vB.y,metal=vB.z;
  vec3 key=normalize(vec3(-.55,.65,.55)),fill=normalize(vec3(.8,.1,.45));
  float k=max(dot(n,key),0.),f=max(dot(n,fill),0.),rim=pow(1.-n.z,3.)*smoothstep(-.3,.7,n.y);
  vec3 c=vC*(1.+.5*edge);
  vec3 col=c*ao*(vec3(.55,.52,.62)+vec3(1.55,1.38,1.12)*k+vec3(.2,.3,.55)*f)+rim*ao*(c+.05)*vec3(.9,.8,1.2);
  col+=metal*pow(max(dot(n,normalize(key+vec3(0.,0.,1.))),0.),24.)*(c+.25)*1.4;
  col+=vL;
  col=col*(1.+col/9.)/(1.+col*.55);
  o=vec4(pow(clamp(col,0.,1.),vec3(1./2.2)),1.);
}`,
});

function geometry(g: Group): THREE.BufferGeometry {
  const n = g.position.length / 4, position = new Float32Array(n * 3), normal = new Float32Array(n * 3), tint = new Float32Array(n * 3), light = new Float32Array(n * 3), bake = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const at = i * 4, mat = g.bake[at + 3], color = [0, 1, 2].map((c) => (g.color[at + c] / 255) ** 2), glow = mat === MAT.glow ? glows[g.bake[at + 2]] ?? glows[0] : null;
    for (let c = 0; c < 3; c++) {
      position[i * 3 + c] = g.position[at + c] * UNIT;
      normal[i * 3 + c] = g.normal[at + c] / 127;
      // Светящееся не освещаем, а только зажигаем своим цветом.
      tint[i * 3 + c] = glow ? 0 : color[c];
      light[i * 3 + c] = glow ? color[c] * [glow.r, glow.g, glow.b][c] : color[c] * (g.color[at + 3] / 255) * 4;
    }
    bake.set(glow ? [1, 0, 0] : [g.bake[at] / 255, g.bake[at + 1] / 255, METAL.includes(mat) ? 1 : 0], i * 3);
  }
  const out = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries({ position, normal, tint, light, bake })) out.setAttribute(name, new THREE.BufferAttribute(a, 3));
  out.setIndex(new THREE.BufferAttribute(g.index, 1));
  return out;
}
async function meshOf(model: string): Promise<THREE.Group> {
  const m = await loadModel(model, '/models/'), out = new THREE.Group();
  for (const g of Object.values(m.lods[0])) out.add(new THREE.Mesh(geometry(g), material));
  return out;
}

const points = (root: THREE.Object3D): THREE.Vector3[] => {
  const out: THREE.Vector3[] = [];
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    const p = (o as THREE.Mesh).geometry?.getAttribute('position');
    if (p) for (let i = 0; i < p.count; i++) out.push(new THREE.Vector3().fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld));
  });
  return out;
};
/** Главные оси вещи, от длинной к тонкой. */
function axes(list: THREE.Vector3[]): THREE.Vector3[] {
  const mid = list.reduce((s, p) => s.add(p), new THREE.Vector3()).divideScalar(list.length), c = [0, 0, 0, 0, 0, 0, 0, 0, 0];
  for (const p of list) { const d = [p.x - mid.x, p.y - mid.y, p.z - mid.z]; for (let i = 0; i < 9; i++) c[i] += d[(i / 3) | 0] * d[i % 3]; }
  const times = (v: THREE.Vector3): THREE.Vector3 => new THREE.Vector3(c[0] * v.x + c[1] * v.y + c[2] * v.z, c[3] * v.x + c[4] * v.y + c[5] * v.z, c[6] * v.x + c[7] * v.y + c[8] * v.z);
  const top = (skip?: THREE.Vector3): THREE.Vector3 => {
    let v = new THREE.Vector3(0.53, 0.71, 0.46);
    for (let i = 0; i < 64; i++) { v = times(v); if (skip) v.addScaledVector(skip, -v.dot(skip)); v.normalize(); }
    return v;
  };
  const a = top(), b = top(a), t = new THREE.Vector3().crossVectors(a, b);
  // От рукояти (начало координат) к концу, лицом к тому, что было спереди.
  if (mid.dot(a) < 0) a.negate();
  if (t.z < 0 || (t.z === 0 && t.x < 0)) t.negate();
  return [a, new THREE.Vector3().crossVectors(t, a), t];
}
/** Положить вещь наискосок: длинная ось вверх вправо, тонкая к камере. angle: направление клинка, рад. */
function lay(part: THREE.Group, angle: number): THREE.Group {
  const [a, b, t] = axes(points(part)), from = new THREE.Matrix4().makeBasis(a, b, t).transpose(), holder = new THREE.Group(), inner = new THREE.Group();
  // Древко и клинок чуть толще настоящих: тонкое в 48 точках пропадает.
  const spread = (axis: THREE.Vector3): number => { const all = points(part).map((v) => v.dot(axis)); return all.reduce((m, v) => Math.max(m, v), -1e9) - all.reduce((m, v) => Math.min(m, v), 1e9); };
  const fat = Math.min(1.6, Math.max(1, spread(a) / spread(b) / 3.5));
  inner.add(part);
  // Лёгкий поворот вокруг клинка даёт объём.
  inner.applyMatrix4(new THREE.Matrix4().makeRotationX(0.32).multiply(new THREE.Matrix4().makeScale(1, fat, fat)).multiply(from));
  holder.add(inner);
  holder.rotation.z = angle;
  return holder;
}
const turned = (o: THREE.Object3D, yaw: number, pitch: number): THREE.Group => {
  const spin = new THREE.Group(), tilt = new THREE.Group();
  spin.rotation.y = yaw; tilt.rotation.x = pitch;
  spin.add(o); tilt.add(spin);
  return tilt;
};
const center = (o: THREE.Object3D): void => { const box = new THREE.Box3().setFromPoints(points(o)); o.position.sub(box.getCenter(new THREE.Vector3())); };

async function scene(job: Job): Promise<THREE.Group> {
  const parts = await Promise.all(job.parts.map(async (p) => { const g = await meshOf(p.model); if (p.at) g.position.set(...p.at); return g; })), all = new THREE.Group();
  if (job.pose === 'weapon') return all.add(lay(parts[0], Math.PI / 4));
  if (job.pose === 'pair') {
    for (const [i, part] of parts.entries()) {
      const one = lay(part, i ? (3 * Math.PI) / 4 : Math.PI / 4);
      center(one);
      one.position.z += i * -0.1;
      all.add(one);
    }
    return all;
  }
  if (job.pose === 'twin') {
    const width = new THREE.Box3().setFromPoints(points(parts[0])).getSize(new THREE.Vector3());
    for (const [i, part] of parts.entries()) { const one = turned(part, i ? -0.5 : 0.5, 0.45); center(one); one.position.x += (i ? 0.5 : -0.5) * Math.max(width.x, width.z) * 1.05; all.add(one); }
    return all;
  }
  for (const p of parts) all.add(p);
  const yaw = { wear: -0.35, thing: -0.55, creature: -0.45, portrait: -0.3 }[job.pose], pitch = { wear: 0.12, thing: 0.45, creature: 0.22, portrait: 0.08 }[job.pose];
  const out = turned(all, yaw, pitch), size = new THREE.Box3().setFromPoints(points(out)).getSize(new THREE.Vector3()), tall = new THREE.Group();
  // Узкую стоячую вещь кладём наискосок: в 48 точках палочку не разглядеть.
  if (job.kind === 'artifact' && size.y > 2.2 * size.x) tall.rotation.z = -0.65;
  return tall.add(out);
}

/** Квадрат кадра по тому, что видно: у жителя голова и плечи, у всего остального всё целиком. */
function frame(job: Job, list: THREE.Vector3[]): THREE.OrthographicCamera {
  let box = new THREE.Box3().setFromPoints(list);
  const tall = box.max.y - box.min.y;
  // Высокий житель: только верх. Кошки и сорока целиком.
  if (job.pose === 'portrait' && tall > 1.2) box = new THREE.Box3().setFromPoints(list.filter((p) => p.y > box.max.y - tall * 0.46));
  const size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3()), half = (Math.max(size.x, size.y) / 2) * (1 + 2 * MARGIN);
  const camera = new THREE.OrthographicCamera(-half, half, half, -half, 0.1, 100);
  camera.position.set(mid.x, mid.y, 40);
  return camera;
}

const paper = (w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] => {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d')!;
  g.imageSmoothingQuality = 'high';
  return [c, g];
};
async function shoot(job: Job): Promise<string> {
  const world = new THREE.Scene(), root = await scene(job);
  world.add(root);
  renderer.render(world, frame(job, points(root)));
  let from: HTMLCanvasElement = canvas;
  for (let side = (SIZE * SUPER) / 2; side >= SIZE; side /= 2) { const [c, g] = paper(side, side); g.drawImage(from, 0, 0, side, side); from = c; }
  const [shade, s] = paper(SIZE, SIZE);
  s.drawImage(from, 0, 0);
  s.globalCompositeOperation = 'source-in';
  s.fillStyle = INK;
  s.fillRect(0, 0, SIZE, SIZE);
  const [out, g] = paper(SIZE, SIZE);
  for (let i = 0; i < 24; i++) g.drawImage(shade, Math.cos((i * Math.PI) / 12) * OUTLINE, Math.sin((i * Math.PI) / 12) * OUTLINE);
  g.drawImage(from, 0, 0);
  world.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
  return out.toDataURL('image/webp', 0.9);
}

/** Лист для глаз: каждая картинка крупно (96) и мелко (48) на бумаге гнезда, с подписью. */
async function sheet(cells: { name: string; url: string }[], columns: number): Promise<string> {
  const W = 176, H = 124, [out, g] = paper(columns * W, Math.ceil(cells.length / columns) * H);
  g.fillStyle = '#4a2f22'; g.fillRect(0, 0, out.width, out.height);
  g.font = '12px sans-serif';
  for (const [i, cell] of cells.entries()) {
    const x = (i % columns) * W, y = Math.floor(i / columns) * H, img = new Image();
    img.src = cell.url;
    await img.decode();
    g.fillStyle = '#2c1c16'; g.fillRect(x + 4, y + 4, 104, 104); g.fillRect(x + 116, y + 34, 52, 52);
    g.drawImage(img, x + 8, y + 8, 96, 96);
    g.drawImage(img, x + 118, y + 36, 48, 48);
    g.fillStyle = '#f5e3bd'; g.fillText(cell.name, x + 6, y + 120);
  }
  return out.toDataURL('image/png');
}

Object.assign(window, { shoot, sheet, __ready: true });
