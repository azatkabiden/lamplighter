// Effect viewer scene: F2 items, a real sim fight, reference figures in place of creatures.
import * as THREE from 'three';
import type { Input } from '../src/core/commands.ts';
import type { EventMap, EventType, GameEvent } from '../src/core/events.ts';
import type { Actor } from '../src/core/types.ts';
import { emptyInput } from '../src/sim/examples/fight.ts';
import { makeItem, starter } from '../src/sim/loot/index.ts';
import { createSim, newProfile } from '../src/sim/sim.ts';
import type { Sim } from '../src/core/api.ts';
import { makeRig } from '../src/view/camera/index.ts';
import { createFx, type Fx, type FxOptions } from '../src/view/fx/index.ts';
import type { Actor as Body, Crowd } from '../src/view/render/crowd.ts';
import { unpackModel } from '../src/view/render/model.ts';
import { LAYER_GLSL } from '../src/view/render/glsl.ts';
import type { Level } from '../src/view/render/quality.ts';
import { buildProbe, type Probe, type ProbeData } from '../tools/perf/probe.ts';

export interface Play {
  s: Sim; me: Actor; input: Input; fx: Fx;
  /** A target that stands and takes it. */
  foe(x: number, z: number, o?: Partial<Actor>, def?: string): Actor;
  emit<K extends EventType>(type: K, data: Partial<EventMap[K]>): void;
  at(t: number, f: () => void): void;
  /** Every tick. */
  each: ((t: number) => void) | null;
  arm(slot: 'melee' | 'ranged', family: string): void;
}
export interface Scene { shots: number[]; /** Window center, m. */ x?: number; z?: number; /** Window in 1920×1080 frame pixels. */ size?: [number, number]; warm?: number; weapon?: ['melee' | 'ranged', string]; quietHero?: boolean; /** Ground under snow: the lightest background the game will have. */ snow?: boolean; make(p: Play): void }

const FULL: [number, number] = [1920, 1080];
const bytes = (s: string): ArrayBuffer => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)).buffer;

/** No sparks at the reference lantern: here the effects draw them. */
function calm(sparks: ProbeData['sparks']): ProbeData['sparks'] {
  const at = new Float32Array(bytes(sparks.at));
  for (let i = 0; i < at.length; i += 4) if (Math.hypot(at[i] + 0.4, at[i + 2] - 1) < 2.6 || (Math.hypot(at[i], at[i + 2]) < 3 && at[i + 1] < 2)) at[i + 3] = 0;
  let text = '';
  for (const b of new Uint8Array(at.buffer)) text += String.fromCharCode(b);
  return { ...sparks, at: btoa(text) };
}

/** Snowy ground under the effects: lit by the same light as the scene. */
function snowField(view: Probe['view']): THREE.Mesh {
  const g = new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2).translate(0, 0.03, 0);
  const m = new THREE.Mesh(g, new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, uniforms: view.shared, transparent: true, depthWrite: false,
    // Same picture on screen, but a twentieth closer to the eye: bumps and grass do not hide it.
    vertexShader: 'precision highp float;in vec3 position;out vec3 p;uniform vec3 uEye;uniform mat4 projectionMatrix,viewMatrix;void main(){p=position;gl_Position=projectionMatrix*viewMatrix*vec4(mix(uEye,p,.95),1.);}',
    fragmentShader: `${LAYER_GLSL}in vec3 p;out vec4 o;void main(){vec3 n=vec3(0.,1.,0.),d=uLan.xyz-p;float l=length(d),g=texture(tNoise,p.xz*.09).g;vec3 light=ambient(n)+uSunCol*uSunDir.y*sunShade(p,n,true)+lamps(p,n);if(l<uLan.w)light+=uLanCol*lanFall(l,uLan.w)*d.y/l;o=vec4(vec3(.6,.65,.72)*mix(.86,1.,g)*light,1.);}`,
  }));
  m.frustumCulled = false;
  view.addLayer(m, 5.01);
  return m;
}

export function openStage(canvas: HTMLCanvasElement, data: ProbeData, quality: Level, o: FxOptions = {}) {
  const probe: Probe = buildProbe(canvas, { ...data, actors: [], fx: [], sparks: calm(data.sparks) }, quality), { view, camera } = probe, rig = makeRig(), crowds = new Map<string, Crowd>();
  const crowd = (n: string): Crowd => { let c = crowds.get(n); if (!c) crowds.set(n, (c = view.addCrowd(unpackModel(bytes(data.models[n])), n.startsWith('hero') ? 'hero' : 'mob', n.startsWith('hero') ? 2 : 48))); return c; };
  const bodies = new Map<number, { b: Body; c: Crowd; seen: number }>(), up = new THREE.Vector3(0, 1, 0), focus = new THREE.Vector3();
  const base = data.warm ? [] : [{ at: [-0.55, 0.4, 1.55], color: '#ff9a45', power: 6, range: 4 }, { at: [0.9, 2.5, 2.3], color: '#ffb27a', power: 9, range: 7 }] as Parameters<typeof view.setLamps>[0];
  const snow = snowField(view);
  view.look.focus = [21, 6.5, 0.336, 3.7];
  let fx = createFx(view, { quality, ...o }), play: Play, scene: Scene, t = 0, frameNo = 0, todo: { t: number; f: () => void }[] = [], heroShown = true;

  function start(next: Scene, how: FxOptions = {}): Play {
    scene = next; t = 0; todo = [];
    const profile = starter(newProfile());
    if (next.weapon) { const it = makeItem(profile, next.weapon[0], next.weapon[1], 1); profile.bag.push(it); profile.worn[next.weapon[0]] = it.uid; }
    const s = createSim({ kind: 'trial', level: 'test', difficulty: 'dusk', power: 1, seed: 3, conditions: [] }, profile, { listeners: [(e) => { if (e.type !== 'noticed') fx.on(e); }] });
    s.map.walls.length = 0;
    const me = s.hero.actor();
    me.maxHp = me.hp = 9000;
    s.w.env.warm = s.w.env.warmTarget = next.warm ?? data.warm;
    fx.set({ quality, lessFlashes: false, lessMotion: false, scheme: 'plain', numbers: true, ...o, ...how });
    play = {
      s, me, input: emptyInput(), fx, each: null,
      foe: (x, z, q = {}, def = 'dummy') => { const a = Object.assign(s.ai.spawn(def, x, z), def === 'dummy' ? { hp: 1000, maxHp: 1000 } : {}, q); a.px = a.x; a.pz = a.z; return a; },
      emit: (type, d) => fx.on({ type, actor: 0, x: 0, z: 0, value: 0, source: me.id, target: 0, ...d } as unknown as GameEvent),
      at: (when, f) => { todo.push({ t: when, f }); },
      arm: () => {},
    };
    heroShown = !next.quietHero; snow.visible = !!next.snow;
    fx.frame(s.w, 1, 0, camera.position);
    next.make(play);
    return play;
  }
  function people(): void {
    frameNo++;
    for (const a of play.s.w.actors) {
      if (a.dead || a.def.startsWith('artifact') || (a.id === play.me.id && !heroShown)) continue;
      let it = bodies.get(a.id);
      if (!it) { const n = a.id === play.me.id ? 'hero_fight:hero' : a.weight === 'heavy' || a.rank === 'boss' ? 'mob_brute:mob' : ['mob_a:mob', 'mob_b:mob', 'mob_c:mob'][a.id % 3], c = crowd(n); it = { b: c.add(), c, seen: 0 }; bodies.set(a.id, it); }
      it.seen = frameNo;
      it.b.position.set(a.x, 0, a.z);
      it.b.turn.setFromAxisAngle(up, Math.PI / 2 - a.face);
      it.b.scale = a.id === play.me.id ? 1.12 : Math.max(0.8, a.r / (a.weight === 'heavy' || a.rank === 'boss' ? 0.7 : 0.42));
    }
    for (const [id, it] of bodies) if (it.seen !== frameNo) { it.c.remove(it.b); bodies.delete(id); }
  }
  /** Step the world until time to. */
  function run(to: number): void {
    while (t < to - 1e-6) {
      t += 1 / 60;
      for (const q of todo) if (q.t <= t) { q.f(); q.t = Infinity; }
      play.each?.(t);
      play.s.step(play.input);
      play.input.pressed.length = 0;
      fx.frame(play.s.w, 1, 1 / 60, camera.position);
    }
  }
  /** Draw a frame; window: a window inside 1920×1080, otherwise the whole frame. */
  function draw(window?: { x: number; z: number; size: [number, number] }, focusHero = true): void {
    people();
    const w = window?.size[0] ?? canvas.width, h = window?.size[1] ?? canvas.height;
    rig.resize(...(window ? FULL : [w, h] as [number, number])); rig.cut();
    rig.update({ x: focusHero ? play.me.x : 0, z: focusHero ? play.me.z : 0, mouse: null, arena: false }, 0);
    camera.clearViewOffset();
    rig.apply(camera);
    if (window) {
      const p = new THREE.Vector3(window.x, 0.7, window.z).project(camera);
      camera.setViewOffset(...FULL, (p.x * 0.5 + 0.5) * FULL[0] - w / 2, (0.5 - p.y * 0.5) * FULL[1] - h / 2, w, h);
    }
    camera.updateProjectionMatrix();
    focus.set(rig.focus.x, rig.focus.y, rig.focus.z);
    const warm = play.s.w.env.warm;
    view.setWarm(warm);
    view.setLantern(new THREE.Vector3(play.me.x + 0.6, 0.75, play.me.z + 0.1), '#ffa65c', (30 - 24 * warm) * (scene.snow ? 0.3 : 1), 16);
    view.setLamps([...base, ...fx.lamps]);
    view.render(camera, focus, 1 / 60);
  }
  return {
    view, camera, start, run, draw, get fx() { return fx; }, get play() { return play; }, get scene() { return scene; }, get time() { return t; },
    /** Storyboard as one image. */
    sheet(name: string, next: Scene, how: FxOptions = {}, cols = 4, scale = 1): HTMLCanvasElement {
      const size = next.size ?? [470, 390], rows = Math.ceil(next.shots.length / cols), out = document.createElement('canvas'), g = out.getContext('2d')!, W = Math.round(size[0] * scale), H = Math.round(size[1] * scale);
      out.width = W * Math.min(cols, next.shots.length); out.height = H * rows;
      start(next, how);
      view.resize(...size);
      next.shots.forEach((at, i) => {
        run(at); draw({ x: next.x ?? 0, z: next.z ?? 0, size }, false);
        const x = (i % cols) * W, y = Math.floor(i / cols) * H;
        g.drawImage(canvas, x, y, W, H);
        g.font = '12px sans-serif'; g.fillStyle = '#000a'; g.fillRect(x, y, 78, 17); g.fillStyle = '#fff'; g.fillText(`${i ? '' : name.slice(0, 5) + ' '}${at.toFixed(2)} s`, x + 4, y + 13);
      });
      return out;
    },
    dispose(): void { fx.dispose(); view.dispose(); },
  };
}
export type Stage = ReturnType<typeof openStage>;
