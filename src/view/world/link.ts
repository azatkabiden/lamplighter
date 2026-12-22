// Стык с рендером. createView пока не отдаёт сцену и общие величины света, поэтому на первом кадре
// перехватываем один вызов renderer.render, добавляем свои слои и возвращаем всё как было.
// Появится view.addLayer (см. отчёт T23): заменить только этот файл.
import * as THREE from 'three';
import type { View } from '../render/index.ts';
import { WATER_FS } from '../render/glsl.ts';

export type Uniforms = Record<string, THREE.IUniform>;

/** Объявления и функции света рендера: ambient, falloff, lamps, sunShade, fogOf, tNoise. */
export const LIGHT = WATER_FS.slice(0, WATER_FS.indexOf('uniform float uEnv'));
if (!LIGHT.includes('float falloff(') || !LIGHT.includes('tNoise')) throw new Error('view/world: шейдер рендера изменился, проверьте link.ts');

/** build зовётся один раз внутри первого кадра, до рисования мира. */
export function attach(view: View, build: (shared: Uniforms, add: (mesh: THREE.Mesh, order: number) => void) => void): { detach: () => void } {
  const renderer = view.renderer, real = renderer.render;
  // Пустая пачка искр: по ней узнаём нужную сцену среди сцен теней.
  const marker = view.addSparks(new Float32Array(4), new Float32Array(3));
  marker.instanceCount = 0;
  let scene: THREE.Scene | null = null;
  const added: THREE.Mesh[] = [];
  const restore = (): void => { if (renderer.render === tap) renderer.render = real; };
  const tap: typeof real = (s, camera) => {
    const list = s.children as THREE.Mesh<THREE.BufferGeometry, THREE.RawShaderMaterial>[];
    if (list.some((o) => o.geometry === marker)) {
      const shared = list.find((o) => o.material.uniforms?.uSunDir)?.material.uniforms;
      if (shared) {
        restore();
        scene = s as THREE.Scene;
        build(shared, (mesh, order) => {
          mesh.renderOrder = order;
          mesh.frustumCulled = mesh.matrixAutoUpdate = false;
          mesh.geometry.boundingSphere ??= new THREE.Sphere(new THREE.Vector3(), Infinity);
          added.push(mesh);
          s.add(mesh);
        });
      }
    }
    real.call(renderer, s, camera);
  };
  renderer.render = tap;
  return { detach() { restore(); for (const m of added) scene?.remove(m); } };
}
