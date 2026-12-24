import * as THREE from 'three';
import type { Crowd } from '../render/crowd.ts';
import type { View } from '../render/index.ts';
import { SOLID_VS } from '../render/glsl.ts';

/** Ближе этого перед телом ничего не считается преградой, м: трава, свой плащ, кромка плеча врага. */
const SKIN = 1.1;
const FS = `precision highp float;uniform vec3 uEye;in vec3 vWp,vNor;out vec4 o;
void main(){float f=1.-abs(dot(normalize(vNor),normalize(uEye-vWp)));o=vec4(mix(vec3(.5,.17,.07),vec3(1.4,.72,.3),f*f*f),1.);}`;

/**
 * Силуэт героя поверх того, что его закрыло: тёплый, с яркой кромкой. Рисуется теми же сетками до прозрачных преград (8.2).
 * Слои тела и вещей не складываются: в точке остаётся ярчайший.
 */
export function makeShade(view: View) {
  const m = new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: SOLID_VS, fragmentShader: FS, defines: { INST: 1, SKIN: 1, CHAR: 1, HERO: 1, SOFT: 'false', NEARER: SKIN.toFixed(2) }, uniforms: view.shared,
    transparent: true, depthWrite: false, depthFunc: THREE.GreaterDepth, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
  });
  const all = new Map<Crowd, { group: THREE.Group; remove: () => void }>();
  let on = false;
  return {
    add(c: Crowd): void {
      const group = new THREE.Group();
      group.matrixAutoUpdate = false;
      for (const r of c.ranks.slice(0, -1)) for (const g of r.geometries) group.add(new THREE.Mesh(g, m));
      group.visible = on;
      all.set(c, { group, remove: view.addLayer(group, 8.1) });
    },
    remove(c: Crowd): void { all.get(c)?.remove(); all.delete(c); },
    show(v: boolean): void { if (v !== on) { on = v; for (const { group } of all.values()) group.visible = v; } },
    free(): void { for (const { remove } of all.values()) remove(); all.clear(); m.dispose(); },
  };
}
