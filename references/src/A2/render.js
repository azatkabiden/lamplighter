import * as THREE from 'three';
// светится собственным цветом и при этом принимает свет сцены
const lum = (m, k) => { m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `totalEmissiveRadiance += vColor * ${k.toFixed(3)};`); }; m.customProgramCacheKey = () => 'lum' + k; return m; };
// кожа не проваливается в холодную тень: у неё есть тёплый нижний порог
const skin = (m) => { m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `vec3 warm = diffuseColor.rgb * vec3(1.0, 0.86, 0.78); float have = dot(outgoingLight, vec3(0.3, 0.6, 0.1)), want = dot(warm, vec3(0.3, 0.6, 0.1)) * 0.5;
  outgoingLight = mix(outgoingLight, warm * (0.5 + 0.35 * have / max(want, 1e-3) * 0.5), smoothstep(1.7, 0.5, have / max(want, 1e-3)) * 0.85);
  #include <opaque_fragment>`); }; m.customProgramCacheKey = () => 'skin'; return m; };
// у травинок нормаль всегда вверх, с какой стороны ни смотри
const twoSided = (m) => { m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0')); }; m.customProgramCacheKey = () => 'grass'; return m; };
export const materials = (o = {}) => {
  const st = (q) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0, ...q });
  return { base: st(), metal: st({ roughness: 0.42, metalness: 0.35 }), eye: lum(st({ roughness: 0.25 }), 0.22), leaf: st({ side: THREE.DoubleSide, roughness: 0.8 }), grass: twoSided(st({ side: THREE.DoubleSide })), ground: st({ roughness: 0.95 }), water: st({ roughness: 0.34, metalness: 0 }),
    skin: skin(st({ roughness: 0.7 })),
    lum: lum(st({ roughness: 0.5 }), o.lum ?? 0.5), shroom: lum(st({ roughness: 0.6 }), o.shroom ?? 0.5),
    glow: new THREE.MeshBasicMaterial({ vertexColors: true }),
    glass: new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.35, roughness: 0.1, metalness: 0.1, depthWrite: false }),
    glassOn: new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.42, depthWrite: false, toneMapped: false }) };
};
