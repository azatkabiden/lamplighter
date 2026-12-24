// Сцена просмотра: лесная поляна из готовых моделей, свет холодный или тёплый, герой, враг или любая модель.
import * as THREE from 'three';
import { createView, type Placed, type View } from '../../src/view/render/index.ts';
import { UNIT, type Group, type Model } from '../../src/view/render/model.ts';
import { FOREST } from '../../src/view/render/mood.ts';
import { loadModel } from '../../src/view/anim/load.ts';
import { Mob } from '../../src/view/anim/clips.ts';
import { createHero, familyOf, GESTURES, HOLDS, movesOf } from '../../src/view/hero/index.ts';
import { MOBS } from './mobs.ts';
import { scenes } from './scenes.ts';
import { heroTiming } from './timing.ts';

// удары семейств из своих файлов рядом с holds.ts
import.meta.glob(['../../src/view/hero/*.ts', '!**/*.test.ts'], { eager: true });

/** Что показывать. who: 'hero' с молотом, 'hero:melee/sword' с другой вещью, 'hero:hero/knight' в броне (можно обе через двоеточие, и голову: имя на /head), враг из MOBS или имя модели. act: движение, t секунд от его начала. */
export type Shot = { who: string; act: string; t: number; cam: string; warm: number; turn: number; zoom: number };
export type Subject = { acts: readonly string[]; /** Длительность движения и момент касания, с. */ timing: (act: string) => { touch: number; total: number }; step: (act: string, t: number, dt: number) => void; restart: (act: string) => void; at: THREE.Vector3; height: number; fire?: number[] };

/** Бег для просмотра, м/с. С ударом через плюс: back+flash это вспышка на бегу назад. */
const GAITS: Record<string, [number, number]> = { walk: [0, 1.6], run: [0, 5.2], side: [5.2, 0], back: [0, -5.2], diagonal: [-3.7, 3.7], away: [3.7, -3.7] };
/** Камеры относительно героя: место, цель, угол, доля резкости. Первые три повторяют кадры F2. */
export const CAMS: Record<string, { p: number[]; t: number[]; f: number; blur: number }> = {
  game: { p: [0, 14, 16.4], t: [0, 0.9, 0], f: 36.5, blur: 0.55 }, hero: { p: [0.28, 2.95, 6.55], t: [-0.22, 1.21, 0.1], f: 31, blur: 1 }, face: { p: [2.35, 1.45, 1.6], t: [-0.19, 1.79, -0.32], f: 35, blur: 1 },
  close: { p: [0, 7, 8.2], t: [0, 0.9, 0], f: 30, blur: 0.4 }, front: { p: [0, 1.5, 5.4], t: [0, 0.95, 0], f: 30, blur: 0 }, left: { p: [5.4, 1.5, 0], t: [0, 0.95, 0], f: 30, blur: 0 }, right: { p: [-5.4, 1.5, 0], t: [0, 0.95, 0], f: 30, blur: 0 }, rear: { p: [0, 1.7, -5.4], t: [0, 0.95, 0], f: 30, blur: 0 },
  hands: { p: [0.2, 1.7, 2.6], t: [0, 1.05, 0.2], f: 32, blur: 0 }, head: { p: [0, 1.45, 1.75], t: [0, 1.42, 0], f: 32, blur: 0 },
};

function ground(): Group {
  const N = 40, g: Group = { position: new Int16Array((N + 1) ** 2 * 4), normal: new Int8Array((N + 1) ** 2 * 4), color: new Uint8Array((N + 1) ** 2 * 4), bake: new Uint8Array((N + 1) ** 2 * 4), paint: new Int16Array((N + 1) ** 2 * 4), index: new Uint16Array(N * N * 6) };
  let v = 0, i = 0;
  for (let z = 0; z <= N; z++) for (let x = 0; x <= N; x++, v += 4) { const X = (x / N - 0.5) * 15.9, Z = (z / N - 0.5) * 15.9; g.position.set([X / UNIT, 0, Z / UNIT, 0], v); g.normal.set([0, 127, 0, 0], v); g.color.set([255, 255, 255, 0], v); g.bake.set([255, 0, 0, 0], v); g.paint.set([Math.min(7.9, Math.abs(X + Math.sin(Z) * 0.3) * 2.2) / UNIT, 7.9 / UNIT, 7.9 / UNIT, 0], v); }
  for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) { const a = z * (N + 1) + x, b = a + N + 1; g.index.set([a, b, a + 1, a + 1, b, b + 1], i); i += 6; }
  return g;
}

/** Показан сам герой, а не его часть отдельно. */
const isHero = (who: string): boolean => who.split(':')[0] === 'hero';

export type Stage = { view: View; camera: THREE.PerspectiveCamera; subject: Subject; actsOf: () => readonly string[]; use: (who: string) => Promise<void>; draw: (s: Shot, dt: number) => void };
export async function createStage(canvas: HTMLCanvasElement, quality: 'low' | 'medium' | 'high', root = '/models/', bare = false): Promise<Stage> {
  const view = createView(canvas, { quality, ...FOREST }), get = (n: string): Promise<Model> => loadModel(n, root), camera = new THREE.PerspectiveCamera(36.5, 16 / 9, 0.5, 120), focus = new THREE.Vector3();
  view.addGround([{ group: ground(), until: 200 }], { at: [0, 0, 0], scale: 3, water: false });
  if (!bare) {
    const [pine, wall] = await Promise.all([get('forest/pine'), get('forest/wall')]), trees: number[] = [];
    for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 7 + (i % 7) * 1.3, x = Math.cos(a) * r, z = Math.sin(a) * r - 3.5; if (z > 3.4) continue; const h = a * 3; trees.push(x, 0, z, 0.9 + (i % 5) * 0.12, 0, Math.sin(h / 2), 0, Math.cos(h / 2), 1, 1, 1); }
    view.addScatter({ lods: pine.lods.map((l, i) => ({ group: l.leaf!, until: [22, 32, 90][i] })), items: Float32Array.from(trees), shadow: true, height: 6 });
    view.addStatic([{ model: wall, at: new THREE.Matrix4().makeRotationY(0.35).setPosition(-3.6, 0, -2.6) }, { model: wall, at: new THREE.Matrix4().makeRotationY(-0.5).setPosition(4.2, 0, -3.4) }]);
  }
  let subject: Subject;
  const shown = new Map<string, Subject & { hide: (v: boolean) => void }>();

  async function makeHero(who: string): Promise<Subject & { hide: (v: boolean) => void }> {
    const worn = who.split(':').slice(1), held = worn.find((n) => /^(legend\/)?(melee|ranged)\//.test(n)) ?? 'melee/hammer', family = familyOf(held), hold = HOLDS[family];
    const [head, body, lantern, hook, item, weapon] = await Promise.all([worn.find((n) => n.endsWith('/head')) ?? 'hero/head', worn.find((n) => n !== held && !n.endsWith('/head') && !n.startsWith('artifacts/')) ?? 'hero/body', 'hero/lantern', 'hero/hook', worn.find((n) => n.startsWith('artifacts/')) ?? 'hero/flask', held].map(get));
    const h = createHero(view, { head, body, lantern, hook, weapon: null, item });
    h.arm(family, hold?.right === 'string' ? null : weapon, hold?.offhand ? weapon : null);
    // '@имя сцены' из scenes.ts без запятых и частоты: те же движения подряд, что и в проверке хвата
    const plain = (n: string): string => n.replaceAll(',', ''), sceneOf = (act: string) => { const s = scenes(movesOf(family).filter((m) => m.includes('.')), true).find((x) => x.fps === 60 && plain(x.name) === `${act.slice(1)} 60 к/с`); if (!s) throw new Error(`нет сцены «${act.slice(1)}»`); return s; };
    let scene = '', steps = sceneOf('@покой и поворот').steps;
    const at = new THREE.Vector3(), input = { x: 0, z: 0, face: 0, vx: 0, vz: 0, act: null as null | { id: string; t: number; touch: number; total: number } };
    return {
      acts: ['idle', ...Object.keys(GAITS), ...movesOf(family), 'hurt', ...Object.keys(GESTURES), ...['flash', 'potion', 'throw', 'boost', 'dig'].map((g) => 'run+' + g), 'back+flash', 'side+flash', 'away+flash', 'side+potion'], timing: (a) => (a[0] === '@' ? { touch: 0, total: sceneOf(a).steps.reduce((n, s) => n + (s.until ?? s.total), 0) } : heroTiming(a.slice(a.indexOf('+') + 1))), at, height: 1.8, fire: h.fire,
      restart() { input.x = input.z = input.face = 0; input.vx = input.vz = 0; input.act = null; h.hero.teleport(); for (let i = 0; i < 45; i++) h.update(input, 1 / 60); },
      step(act, t, dt) {
        if (act[0] === '@') {
          if (act !== scene) { scene = act; steps = sceneOf(act).steps; }
          let k = 0, from = 0; for (let n = steps[0].until ?? steps[0].total; k < steps.length - 1 && t > from + n + 1e-6; n = steps[k].until ?? steps[k].total) { from += n; k++; }
          const s = steps[k]; input.vx = s.vx ?? 0; input.vz = s.vz ?? 0; input.face += (s.turn ?? 0) * dt; input.act = s.act ? { id: s.act, t: Math.min(t - from, s.total), touch: s.touch, total: s.total } : null;
          input.x += input.vx * dt; input.z += input.vz * dt; h.update(input, dt); at.set(input.x, 0, input.z);
          return;
        }
        const [way, move = GAITS[act] ? 'idle' : act] = act.split('+'), g = GAITS[way], m = heroTiming(move);
        input.vx = g ? g[0] : 0; input.vz = g ? g[1] : 0;
        if (move === 'dodge' && t < m.total) input.vz = 4 / m.total;
        input.act = move === 'idle' || (t > m.total && move !== 'death') ? null : { id: move, t: Math.min(t, m.total), ...m };
        input.x += input.vx * dt; input.z += input.vz * dt;
        h.update(input, dt); at.set(input.x, 0, input.z);
      },
      hide(v) { h.show(!v); },
    };
  }
  /** Враг: бежит, бьёт и гибнет по тем же часам, что в игре. */
  async function makeMob(name: string, make: (typeof MOBS)[string]): Promise<Subject & { hide: (v: boolean) => void }> {
    const m = await get(name), kind = make.kind(m.bones!), crowd = view.addCrowd(m, 'mob', 48), a = crowd.add(), mob = new Mob(kind), at = new THREE.Vector3(), times = (act: string): { touch: number; total: number } => make.times[act] ?? { touch: 1, total: act === 'run' ? 1.2 : kind.breath };
    return {
      acts: [...Object.keys(kind.clips), 'flinch'], timing: times, at, height: 1.3,
      restart() { at.set(0, 0, 0); mob.clear(); for (let i = 0; i < 4; i++) mob.update(0, 0, 0, null, 1 / 60); },
      step(act, t, dt) {
        const k = times(act), bite = kind.clips[act] && !kind.clips[act].loop;
        if (act === 'run') at.z += make.speed * dt;
        if (act === 'flinch' && t <= dt * 1.5) mob.flinch(0, -1, 0);
        if (bite && act !== 'death' && t > k.touch * 0.75 && t <= k.touch) at.z += (make.leap / (k.touch * 0.25)) * dt;
        mob.update(at.x, at.z, 0, bite && (t <= k.total || act === 'death') ? { id: act, t: Math.min(t, k.total), ...k } : null, dt);
        mob.write(crowd.bones, a.row); a.position.copy(at);
      },
      hide(v) { a.visible = !v; },
    };
  }
  async function makeModel(name: string): Promise<Subject & { hide: (v: boolean) => void }> {
    const kind = MOBS[name];
    if (kind) return makeMob(name, kind);
    const m = await get(name), at = new THREE.Vector3();
    let low = 0, top = 0;
    for (const g of Object.values(m.lods[0])) for (let i = 1; i < g.position.length; i += 4) { low = Math.min(low, g.position[i] * UNIT); top = Math.max(top, g.position[i] * UNIT); }
    const base = { acts: ['idle'], timing: () => ({ touch: 1, total: 2 }), at, height: Math.max(m.radius, top - low), step() {}, restart() {} };
    if (m.bones) { const a = view.addCrowd(m, 'hero', 1).add(); a.position.y = 0.02 - low; return { ...base, hide(v) { a.visible = !v; } }; }
    // неподвижное кладётся при показе и убирается целиком: спрятать его рендер не умеет
    let placed: Placed[] = [];
    return {
      ...base,
      hide(v) {
        for (const p of placed) p.remove();
        placed = [];
        if (v) return;
        const leaf = m.lods.filter((l) => l.leaf);
        if (m.lods.some((l) => l.solid || l.glass)) placed.push(view.addStatic([{ model: m, at: new THREE.Matrix4() }]));
        if (leaf.length) placed.push(view.addScatter({ lods: leaf.map((l, i) => ({ group: l.leaf!, until: [22, 32, 90][i] })), items: Float32Array.of(0, 0, 0, 1, 0, 0, 0, 1, 1, 1, 1), shadow: true, height: top }));
      },
    };
  }
  const use = async (who: string): Promise<void> => {
    let s = shown.get(who);
    if (!s) shown.set(who, (s = isHero(who) ? await makeHero(who) : await makeModel(who)));
    for (const [k, o] of shown) o.hide(k !== who);
    subject = s;
  };
  await use('hero');
  const lamp = new THREE.Vector3(), p = new THREE.Vector3(), t = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  return {
    view, camera, get subject() { return subject; }, actsOf: () => subject.acts, use,
    draw(s, dt) {
      const c = CAMS[s.cam] ?? CAMS.game, k = isHero(s.who) ? 1 : Math.max(0.35, subject.height / 1.8);
      p.fromArray(c.p).sub(t.fromArray(c.t)).multiplyScalar((s.cam === 'game' ? 1 : k) / s.zoom).applyAxisAngle(up, s.turn);
      t.multiplyScalar(isHero(s.who) ? 1 : k * 0.8).add(subject.at);
      camera.position.copy(t).add(p); camera.fov = c.f; camera.lookAt(t); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
      focus.copy(subject.at).setY(1);
      view.look.focus = [camera.position.distanceTo(focus), c.blur ? 6 / c.blur : 60, 0.45 * c.blur * 14, 4 * c.blur + 0.01];
      view.setWarm(s.warm);
      const f = subject.fire ?? [1.2, 1.3, 1.6];
      view.setLantern(lamp.fromArray(f), '#ffa65c', 30 + (6 - 30) * s.warm, 16);
      view.setLamps(s.warm > 0.5 ? [{ at: [-4, 5.2, -6], color: '#ffa54e', power: 60 * s.warm, range: 24, under: 0.42 }] : [{ at: [1.8, 0.7, -1.7], color: '#7a5cff', power: 4, range: 5 }, { at: [-5, 0.8, 1.4], color: '#46d8e0', power: 5, range: 4 }]);
      view.render(camera, focus, dt);
    },
  };
}
