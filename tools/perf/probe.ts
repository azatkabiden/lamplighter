// Сцена пробы: кадры F2-0 и F2-1 на новом рендере и искусственная толпа.
import * as THREE from 'three';
import { createView, type Lamp, type View } from '../../src/view/render/index.ts';
import type { Actor, Crowd } from '../../src/view/render/crowd.ts';
import { unpackModel, type Model } from '../../src/view/render/model.ts';
import { ITEM } from '../../src/view/render/world.ts';
import { FOREST } from '../../src/view/render/mood.ts';
import type { Level, Quality } from '../../src/view/render/quality.ts';

export type ProbeData = {
  models: Record<string, string>;
  statics: { model: string; m: number[]; far?: number }[];
  scatters: { lods: [string, number][]; items: string; shadow: boolean; grass: boolean; height: number }[];
  actors: { model: string; kind: 'hero' | 'mob'; item: number[] }[];
  ground: { lods: { model: string; until: number }[]; at: [number, number, number]; scale: number; water: boolean }[];
  fx: { positions: string; colors: string; index: string }[];
  sparks: { at: string; color: string };
  cam: { p: number[]; t: number[]; f: number; foc: number[]; dof: number };
  lamp: number[];
  posts: number[][];
  warm: number;
};
const bytes = (s: string): ArrayBuffer => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)).buffer;
const floats = (s: string): Float32Array => new Float32Array(bytes(s));

export type Probe = { view: View; camera: THREE.PerspectiveCamera; focus: THREE.Vector3; home: THREE.Vector3; hero: Actor | null; setCrowd: (n: number) => void; animate: (t: number) => void; warm: (w: number) => void; frame: (t: number, dt?: number) => void; /** для проверок: толпа и модель по имени */ crowd: (name: string, kind: 'hero' | 'mob') => Crowd; model: (name: string) => Model; /** номера и места елей */ pines: [number, number, number][] };

export function buildProbe(canvas: HTMLCanvasElement, data: ProbeData, quality: Quality | Level): Probe {
  const view = createView(canvas, { quality, ...FOREST }), models = new Map<string, Model>();
  const get = (n: string): Model => { let m = models.get(n); if (!m) models.set(n, (m = unpackModel(bytes(data.models[n])))); return m; };
  view.addStatic(data.statics.map((s, id) => ({ model: get(s.model), at: new THREE.Matrix4().fromArray(s.m), far: s.far, id: /^arch/.test(s.model) ? id : undefined })));
  data.scatters.forEach((s, k) => view.addScatter({ ids: /pine/.test(s.lods[0][0]) ? Array.from({ length: floats(s.items).length / ITEM }, (_, i) => (k + 1) * 1000 + i) : undefined, lods: s.lods.map(([n, until]) => ({ group: get(n).lods[0].leaf!, until })), items: floats(s.items), shadow: s.shadow, grass: s.grass, height: s.height }));
  const pines = data.scatters.flatMap((s, k) => { const p = floats(s.items); return /pine/.test(s.lods[0][0]) ? Array.from({ length: p.length / ITEM }, (_, i): [number, number, number] => [(k + 1) * 1000 + i, p[i * ITEM], p[i * ITEM + 2]]) : []; });
  for (const g of data.ground) view.addGround(g.lods.map((l) => ({ group: unpackModel(bytes(l.model)).lods[0].solid!, until: l.until })), g);
  data.fx.forEach((f, i) => view.addFx({ lies: i === 0, positions: floats(f.positions), colors: floats(f.colors), index: new Uint32Array(bytes(f.index)) }));
  view.addSparks(floats(data.sparks.at), floats(data.sparks.color));

  const crowds = new Map<string, Crowd>(), crowd = (n: string, kind: 'hero' | 'mob'): Crowd => { let c = crowds.get(n); if (!c) crowds.set(n, (c = view.addCrowd(get(n), kind, kind === 'hero' ? 2 : 64, /brute/.test(n) ? { until: [32] } : {}))); return c; };
  let hero: Actor | null = null;
  for (const a of data.actors) {
    const o = crowd(a.model, a.kind).add(), [x, y, z, s, ...q] = a.item;
    o.position.set(x, y, z);
    o.turn.set(q[0], q[1], q[2], q[3]);
    o.scale = s;
    if (a.kind === 'hero') hero = o;
  }

  const v = (a: number[]): THREE.Vector3 => new THREE.Vector3(a[0], a[1], a[2]);
  const camera = new THREE.PerspectiveCamera(data.cam.f, 16 / 9, 1, 120), focus = v(data.cam.foc), home = v(data.cam.p);
  camera.position.copy(home);
  camera.lookAt(v(data.cam.t));
  const far = home.distanceTo(focus);
  view.look.focus = [far, 6, data.cam.dof * 0.45, data.cam.dof * 4.6];

  const lan = v(data.lamp);
  const cold: Lamp[] = [
    { at: [3.72, 1.25, -2.05], color: '#ffb03d', power: 5, range: 4 }, { at: [1.3, 0.7, -1.7], color: '#7a5cff', power: 4, range: 5 }, { at: [-5.6, 0.8, 1.4], color: '#46d8e0', power: 5, range: 4 },
    { at: [6.1, 0.8, 0.4], color: '#46d8e0', power: 5, range: 4 }, { at: [5, 0.7, 2.6], color: '#46d8e0', power: 3, range: 3 }, { at: [-0.55, 0.4, 1.55], color: '#ff9a45', power: 6, range: 4 }, { at: [0.9, 2.5, 2.3], color: '#ffb27a', power: 9, range: 7 },
  ];
  const lit: Lamp[] = [
    { at: [-4.2, 5.6, -7.6], color: '#ffa54e', power: 85, range: 24, under: 0.36 }, { at: [-4.2, 5.2, -7.6], color: '#ffa54e', power: 14, range: 2.5, under: 0.25 }, { at: [3.72, 1.25, -2.05], color: '#ffb03d', power: 2.2, range: 4 },
    ...data.posts.map((p): Lamp => ({ at: [p[0], p[1], p[2]], color: '#ffa348', power: 11, range: 7 })),
  ];
  const warm = (w: number): void => {
    view.setWarm(w);
    view.setLamps([...cold.map((l) => ({ ...l, power: l.power * (1 - w) })), ...lit.map((l) => ({ ...l, power: l.power * w }))].filter((l) => l.power > 0.01));
    view.setLantern(lan, '#ffa65c', 30 + (6 - 30) * w, 16);
  };
  warm(data.warm);

  // ---------- искусственная толпа: 16 костей, каждая качается вокруг своей точки ----------
  const extra: { a: Actor; c: Crowd; bones: [number, number, number][]; phase: number; r: number; w: number }[] = [];
  function setCrowd(n: number): void {
    for (const e of extra) e.c.remove(e.a);
    extra.length = 0;
    for (let i = 0; i < n; i++) {
      const name = ['mob_a:mob', 'mob_b:mob', 'mob_c:mob'][i % 3], c = crowd(name, 'mob'), a = c.add(), r = 2.6 + (i % 5) * 0.95, w = i * 2.39996;
      a.scale = 0.9 + (i % 4) * 0.05;
      extra.push({ a, c, bones: get(name).bones!.map((b) => b.at), phase: i * 1.7, r, w });
    }
  }
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1), at = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  function animate(t: number): void {
    for (const x of extra) {
      const w = x.w + t * 0.12;
      x.a.position.set(focus.x + Math.cos(w) * x.r * 1.25, 0.05, focus.z + Math.sin(w) * x.r);
      x.a.turn.setFromAxisAngle(up, Math.atan2(focus.x - x.a.position.x, focus.z - x.a.position.z));
      x.bones.forEach((b, i) => {
        const k = i ? 0.16 : 0.05, s = t * 6 + x.phase + i * 1.3;
        q.setFromEuler(e.set(Math.sin(s) * k, Math.sin(s * 0.7) * k, Math.cos(s) * k));
        at.set(b[0], b[1], b[2]).applyQuaternion(q);
        m.compose(at.set(b[0] - at.x, b[1] - at.y + (i ? 0 : Math.abs(Math.sin(s)) * 0.04), b[2] - at.z), q, one);
        x.c.bones.set(x.a.row, i, m.elements);
      });
    }
  }
  return { view, camera, focus, home, hero, crowd, model: get, pines, setCrowd, animate, warm, frame(t, dt = 0) { animate(t); view.render(camera, focus, dt); } };
}
