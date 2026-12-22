// Пробная страница: настоящие ввод, цикл, бой и камера на простых фигурах. Её же водит probe.test.ts.
import * as THREE from 'three';
import { quiet } from '../../sim/examples/fight.ts';
import { makeFader, makeRig, sightTargets } from '../../view/camera/index.ts';
import type { Blocker } from '../../view/camera/index.ts';
import { makeLoop } from '../loop.ts';
import { makeInput } from './index.ts';

const sim = quiet(), rig = makeRig(), fader = makeFader(), me = sim.hero.actor();
me.safeUntil = 1e9;
sim.ai.spawn('shoroh', 2.5, -2);
const canvas = document.querySelector('canvas')!, renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera();
scene.background = new THREE.Color(0x141a2c);
const sun = new THREE.DirectionalLight(0xbfd0ff, 2.5);
sun.position.set(-6, 12, 5);
const grid = new THREE.GridHelper(40, 20, 0x6a8aa8, 0x40607c), floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 30).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x35506a }));
grid.position.y = 0.01;
scene.add(sun, new THREE.HemisphereLight(0x8fa8e8, 0x2a2438, 1.5), floor, grid);
const add = (g: THREE.BufferGeometry, color: number): THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial> => { const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color, transparent: true })); scene.add(m); return m; };
const body = new THREE.CapsuleGeometry(0.4, 0.9, 6, 16), actors = new Map(sim.w.actors.map((a) => [a.id, add(body, a === me ? 0xc8402f : 0x7a4fa8)]));
/** Маленькая метка там, куда целит мир. */
const mark = add(new THREE.CircleGeometry(0.1, 24).rotateX(-Math.PI / 2), 0x40ff80);

const trees = [[0.6, 2.2], [2.5, -0.2], [-4, 3], [-6, -4], [7, -5]].map(([x, z], id) => {
  const mesh = add(new THREE.ConeGeometry(1.1, 4.5, 12), 0x2f7a58);
  mesh.position.set(x, 2.65, z);
  return { mesh, blocker: { id, x, z, r: 1.1, y0: 0.4, y1: 4.9, cone: true } satisfies Blocker };
});

const menus: string[] = [], reply = { answer: true };
const input = makeInput((x, y) => rig.ground(x, y), { onMenu: (a) => { menus.push(a); return reply.answer; } });
const drawn = { x: me.x, z: me.z, at: 0, frames: 0 }, targets = [{ x: 0, y: 0, z: 0 }];
let last = input.read();
const loop = makeLoop(() => sim.step((last = input.read())), (alpha, dt) => {
  drawn.x = me.px + (me.x - me.px) * alpha;
  drawn.z = me.pz + (me.z - me.pz) * alpha;
  rig.update({ x: drawn.x, z: drawn.z, mouse: input.enabled ? input.mouse : null, arena: !!sim.boss.active() }, dt);
  rig.apply(camera);
  for (const a of sim.w.actors) actors.get(a.id)?.position.set(a.px + (a.x - a.px) * alpha, 0.85, a.pz + (a.z - a.pz) * alpha);
  const faded = fader.update(trees.map((t) => t.blocker), sightTargets(sim.w.actors, me.id, alpha, targets), rig.eye, dt);
  for (const t of trees) t.mesh.material.opacity = faded.find((f) => f.id === t.blocker.id)?.opacity ?? 1;
  const at = rig.ground(input.mouse.x, input.mouse.y);
  mark.position.set(at.x, 0.02, at.z);
  renderer.render(scene, camera);
  drawn.at = performance.now();
  drawn.frames++;
});

const resize = (): void => { renderer.setPixelRatio(devicePixelRatio); renderer.setSize(innerWidth, innerHeight, false); rig.resize(innerWidth, innerHeight); };
addEventListener('resize', resize);
resize();
const probe = { menus, reply, get last() { return last; }, sim, rig, input, loop, drawn, fader, camera, screen(x: number, z: number) { const p = new THREE.Vector3(x, 0, z).project(camera); return { x: ((p.x + 1) / 2) * innerWidth, y: ((1 - p.y) / 2) * innerHeight }; } };
export type Probe = typeof probe;
declare global { interface Window { __probe: Probe } }
window.__probe = probe;
const frame = (now: number): void => { loop.frame(now); window.__ready = true; requestAnimationFrame(frame); };
requestAnimationFrame(frame);
