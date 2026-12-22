import * as THREE from 'three';
import type { Sim } from '../core/api.ts';

/** Временная картинка из капсул: видно мир, пока нет моделей. В T42 её сменит src/view. */
export function makeCapsules(canvas: HTMLCanvasElement, s: Sim) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.shadowMap.enabled = true;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x141a2c);
  const camera = new THREE.PerspectiveCamera(32, 1, 0.5, 200);
  const sun = new THREE.DirectionalLight(0xbfd0ff, 1.6);
  sun.position.set(-12, 22, 8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26 });
  const lamp = new THREE.PointLight(0xffb25a, 60, 12);
  scene.add(sun, new THREE.HemisphereLight(0x8fa8e8, 0x2a2438, 1.1), lamp);

  const mat = (color: number, glow = 0): THREE.Material => new THREE.MeshStandardMaterial({ color, roughness: 0.85, emissive: color, emissiveIntensity: glow });
  const flat = (color: number, opacity: number): THREE.Material => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide });
  const mats = { hero: mat(0xc8402f, 0.15), foe: mat(0x5a3f78, 0.1), elite: mat(0x2fb8b0, 0.3), prop: mat(0xe0a040, 0.4), stone: mat(0x55607a), shot: mat(0xffe08a, 1), drop: mat(0xff8a3a, 1), warn: flat(0xff3020, 0.35), aim: flat(0xffd890, 0.9) };
  const geo = { body: new THREE.CapsuleGeometry(1, 1.6, 6, 16), nose: new THREE.ConeGeometry(0.12, 0.35, 8), box: new THREE.BoxGeometry(1, 1, 1), ball: new THREE.SphereGeometry(1, 12, 8), disc: new THREE.CircleGeometry(1, 40), aim: new THREE.RingGeometry(0.22, 0.3, 24) };

  const { x0, x1, z0, z1 } = s.map.bounds;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2), mat(0x35506a));
  floor.receiveShadow = true;
  const grid = new THREE.GridHelper(40, 20, 0x4a6a88, 0x40607c);
  grid.position.y = 0.01;
  scene.add(floor, grid);
  for (const w of s.map.walls) {
    const m = new THREE.Mesh(geo.box, mats.stone);
    m.scale.set(Math.hypot(w.x2 - w.x, w.z2 - w.z) + w.r * 2, 1.6, w.r * 2);
    m.position.set((w.x + w.x2) / 2, 0.8, (w.z + w.z2) / 2);
    m.rotation.y = -Math.atan2(w.z2 - w.z, w.x2 - w.x);
    m.castShadow = m.receiveShadow = true;
    scene.add(m);
  }
  const aim = new THREE.Mesh(geo.aim.rotateX(-Math.PI / 2), mats.aim);
  scene.add(aim);

  // Одна сетка на id: пропал из мира — убрали и сетку.
  const shown = new Map<number, { mesh: THREE.Object3D; seen: number }>();
  let frame = 0;
  function show(id: number, make: () => THREE.Object3D): THREE.Object3D {
    let it = shown.get(id);
    if (!it) { it = { mesh: make(), seen: 0 }; scene.add(it.mesh); shown.set(id, it); }
    it.seen = frame;
    return it.mesh;
  }
  const mesh = (g: THREE.BufferGeometry, m: THREE.Material) => (): THREE.Object3D => { const o = new THREE.Mesh(g, m); o.castShadow = true; return o; };
  const look = new THREE.Vector3();
  const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), point = new THREE.Vector3(), ndc = new THREE.Vector2();

  return {
    canvas,
    resize() {
      renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
      renderer.setSize(innerWidth, innerHeight, false);
      camera.aspect = innerWidth / innerHeight;
      camera.updateProjectionMatrix();
    },
    ground(x: number, y: number): { x: number; z: number } {
      ray.setFromCamera(ndc.set((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), camera);
      return ray.ray.intersectPlane(plane, point) ? { x: point.x, z: point.z } : { x: 0, z: 0 };
    },
    draw(alpha: number) {
      frame++;
      const mix = (a: number, b: number): number => a + (b - a) * alpha;
      for (const a of s.w.actors) {
        const m = show(a.id, () => {
          const g = new THREE.Group(), body = new THREE.Mesh(geo.body, a.team === 'hero' ? mats.hero : a.rank === 'plain' ? mats.foe : mats.elite), nose = new THREE.Mesh(geo.nose, mats.prop);
          const k = a.weight === 'small' ? 0.75 : 1;
          body.scale.set(a.r, 0.47 * k, a.r);
          body.position.y = 0.85 * k;
          body.castShadow = true;
          nose.position.set(a.r + 0.1, 1.05 * k, 0);
          nose.rotation.z = -Math.PI / 2;
          g.add(body, nose);
          return g;
        });
        m.position.set(mix(a.px, a.x), a.layer === 'air' ? 2 : 0, mix(a.pz, a.z));
        m.rotation.y = -a.face;
        if (a.id === s.w.hero.id) { look.set(m.position.x, 0.6, m.position.z); m.rotation.x = a.hp > 0 ? 0 : Math.PI / 2; }
      }
      for (const p of s.w.props) { const m = show(p.id, mesh(geo.box, mats.prop)); m.scale.set(p.r * 1.4, p.light ? 1.8 : 0.7, p.r * 1.4); m.position.set(p.x, m.scale.y / 2, p.z); }
      for (const p of s.w.shots) { const m = show(p.id, mesh(geo.ball, mats.shot)); m.scale.setScalar(0.14); m.position.set(mix(p.px, p.x), 1, mix(p.pz, p.z)); }
      for (const d of s.w.drops) { const m = show(d.id, mesh(geo.ball, mats.drop)); m.scale.setScalar(0.12); m.position.set(d.x, 0.15, d.z); }
      for (const z of s.w.zones) {
        const m = show(z.id, () => {
          const g = z.shape.kind === 'sector' ? new THREE.CircleGeometry(z.shape.r, 24, -z.shape.arc / 2, z.shape.arc) : geo.disc;
          const o = new THREE.Mesh(g, mats.warn), turn = new THREE.Group();
          o.rotation.x = Math.PI / 2;
          if (g === geo.disc) o.scale.setScalar(z.shape.r);
          turn.add(o);
          return turn;
        });
        m.position.set(z.x, 0.03, z.z);
        m.rotation.y = -z.face;
      }
      for (const [id, it] of shown) if (it.seen !== frame) { scene.remove(it.mesh); shown.delete(id); }
      lamp.position.set(look.x, 2.2, look.z);
      camera.position.set(look.x, 19, look.z + 17);
      camera.lookAt(look);
      aim.position.set(s.w.hero.aimX, 0.05, s.w.hero.aimZ);
      renderer.render(scene, camera);
    },
  };
}
