// Renderer check on the probe: frame limits, each switch, warmth, scene change, "Auto", context loss.
// sabotage arg (Russian word in code)=file|what|with spoils renderer code on the fly without changing the file: shows the check catches breakage.
// node tools/perf/verify.ts [part=<Russian name in code: night|day|light|obstacles|living|layers|props|frame|combat|life>] [proba=path to built file]. Without part all parts run in a row, up to three minutes on a free machine, so better one per core.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import type * as Three from 'three';
import type { buildProbe } from './probe.ts';
import type { QUALITY, Quality, SIMPLIFY } from '../../src/view/render/quality.ts';
import { launch, needProbe, root, serve } from './browser.ts';

type Page = { probe: ReturnType<typeof buildProbe>; open: (shot: number) => Promise<void>; QUALITY: typeof QUALITY; SIMPLIFY: typeof SIMPLIFY; OFF: Record<string, Partial<Quality>>; THREE: typeof Three; LAYER_GLSL: string; DEPTH_GLSL: string };
type Result = { bad: string[]; shots: Record<string, string> };
const packed = process.argv.find((a) => a.startsWith('proba='))?.slice(6);
const only = process.argv.find((a) => a.startsWith('part='))?.slice(5) ?? '';
const w = 480, h = 270, query = `still=1&w=${w}&h=${h}`;
if (!packed) needProbe();
const { url, server } = await serve(), { browser, page, problems } = await launch(w, h);
page.on('console', (m) => { if (m.type() === 'log') console.log(m.text()); });
try {
  await page.goto(packed ? `${pathToFileURL(resolve(packed))}?${query}` : `${url}/dev/render.html?${query}`);
  await page.waitForFunction(() => (window as unknown as { __probe?: Page }).__probe, null, { timeout: 200000 });
  const r = await page.evaluate(async (only): Promise<Result> => {
    const P = (window as unknown as { __probe: Page }).__probe, bad: string[] = [], shots: Record<string, string> = {};
    const canvas = document.querySelector('canvas')!, flat = new OffscreenCanvas(canvas.width, canvas.height).getContext('2d', { willReadFrequently: true })!;
    const must = (ok: boolean, text: string): void => { if (ok) console.log('✓ ' + text); else { console.log('✗ ' + text); bad.push(text); } };
    const grab = (name = ''): Uint8ClampedArray => {
      P.probe.frame(1);
      flat.drawImage(canvas, 0, 0);
      if (name) shots[name] = canvas.toDataURL('image/png');
      return flat.getImageData(0, 0, canvas.width, canvas.height).data;
    };
    const differ = (a: Uint8ClampedArray, b: Uint8ClampedArray): number => { let s = 0; for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i]); return s / a.length; };
    const mean = (a: Uint8ClampedArray): number => { let s = 0; for (let i = 0; i < a.length; i += 4) s += a[i] + a[i + 1] + a[i + 2]; return s / a.length; };

    const wants = (part: string): boolean => !only || only === part;
    for (const shot of [0, 1]) {
      if (!wants(['night', 'day'][shot])) continue;
      await P.open(shot);
      P.probe.setCrowd(40);
      // limits hold not in one point: hero with camera walks around the glade
      const { camera, home, focus } = P.probe, was = focus.clone(), seen: { at: string; calls: number; triangles: number; shadow: number }[] = [];
      for (const [x, z] of [[0, 0], [0, 6], [0, -6], [6, 0], [-6, 0], [5, -5], [-5, -5]]) {
        camera.position.set(home.x + x, home.y, home.z + z);
        focus.set(was.x + x, was.y, was.z + z);
        for (let i = 0; i < 5; i++) P.probe.frame(1); // sun shadow finished building
        const s = P.probe.view.stats();
        seen.push({ at: `${x},${z}`, calls: s.calls, triangles: Math.round(s.triangles / 1000), shadow: Math.round(s.shadowTriangles / 1000) });
      }
      camera.position.copy(home);
      focus.copy(was);
      for (let i = 0; i < 5; i++) P.probe.frame(1);
      const list = (k: 'calls' | 'triangles' | 'shadow'): string => seen.map((s) => `${s.at}: ${s[k]}`).join('  ');
      must(seen.every((s) => s.calls <= 250), `frame ${shot}, crowd 40, calls up to 250:  ${list('calls')}`);
      must(seen.every((s) => s.triangles <= 1000), `frame ${shot}, crowd 40, thousands of triangles up to 1000:  ${list('triangles')}`);
      console.log(`  plus in shadows, thousands:  ${list('shadow')}`);
      P.probe.setCrowd(0);
      const full = grab(), high = P.QUALITY.high;
      const all: [string, Quality][] = [['Medium', P.QUALITY.medium], ['Low', P.QUALITY.low], ...P.SIMPLIFY.map((x): [string, Quality] => [x.name, { ...high, ...x.set(high) }]), ...Object.entries(P.OFF).map(([k, v]): [string, Quality] => [k, { ...high, ...v }])];
      for (const [name, q] of all) {
        P.probe.view.setQuality(q);
        const d = differ(full, grab());
        must(d > 0 && d < 12, `frame ${shot}, ${name}: difference from High ${d.toFixed(2)} of 255`);
      }
      P.probe.view.setQuality(high);
      must(differ(full, grab()) < 0.05, `frame ${shot}: going back to High gives the same frame`);
    }

    if (wants('light') || wants('obstacles') || wants('life')) await P.open(1);
    if (wants('light')) {
    const light: number[] = [];
    for (let i = 0; i <= 4; i++) { P.probe.warm(i / 4); for (let k = 0; k < 4; k++) P.probe.frame(1); light.push(mean(grab(`warm-${i / 4}`))); }
    must(light.every((x, i) => !i || x > light[i - 1]), 'from cold to warm the frame brightens evenly: ' + light.map((x) => x.toFixed(0)).join(' '));
    }
    if (wants('obstacles')) {
    for (let i = 0; i < 6; i++) P.probe.frame(1); // let the sun shadow finish, or its calls get counted
    const v = P.probe.view, solid = grab(), calls = v.stats().calls;
    v.setFade([{ id: 0, opacity: 0.25 }, { id: 1, opacity: 0.25 }, { id: 1003, opacity: 0.25 }, { id: 2009, opacity: 0.6 }]);
    const thin = differ(solid, grab('fade')), more = v.stats().calls - calls;
    must(thin > 0.5 && thin < 15 && more <= 12, `transparent obstacles: difference ${thin.toFixed(2)}, calls up by ${more}`);
    v.setFade([]);
    must(differ(solid, grab()) < 0.05, 'obstacles returned without a trace');
    }
    const extra = wants('layers') || wants('props') || wants('frame') || wants('fight');
    if (wants('alive') || extra) await P.open(1);
    const T = P.THREE;
    /** Mean brightness of a small square around a world point. */
    const spot = (px: Uint8ClampedArray, at: Three.Vector3, r = 3): number => {
      const p = at.clone().project(P.probe.camera), cx = Math.round((p.x + 1) / 2 * canvas.width), cy = Math.round((1 - p.y) / 2 * canvas.height);
      let s = 0, n = 0;
      for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) { const i = (y * canvas.width + x) * 4; s += px[i] + px[i + 1] + px[i + 2]; n += 3; }
      return s / n;
    };
    if (wants('alive')) {
      const { view: v, focus } = P.probe, high = P.QUALITY.high;
      v.setQuality({ ...high, bloom: false, ao: 0, dof: false }); // halo and crack occlusion hinder measuring one point
      // lamp: shines near itself and only there
      const lamp = new T.Vector3(focus.x + 3, 1, focus.z), away = new T.Vector3(focus.x - 6, 0, focus.z + 1);
      v.setLamps([]);
      const dark = grab();
      v.setLamps([{ at: [lamp.x, 1.2, lamp.z], color: '#ffb060', power: 20, range: 4 }]);
      const lit = grab('lamp'), under = lamp.clone().setY(0);
      must(spot(lit, under) - spot(dark, under) > 25 && Math.abs(spot(lit, away) - spot(dark, away)) < 3, `lamp: under it ${spot(dark, under).toFixed(0)} → ${spot(lit, under).toFixed(0)}, to the side ${spot(dark, away).toFixed(0)} → ${spot(lit, away).toFixed(0)}`);
      // same one-and-a-half-meter path to the same ground: from above light falls straight, from side it grazes
      const gain = (x: number, y: number): number => { v.setLamps([{ at: [lamp.x + x, y, lamp.z], color: '#ffffff', power: 12, range: 4 }]); return spot(grab(), under) - spot(dark, under); };
      const straight = gain(0, 1.5), aslant = gain(1.49, 0.15);
      must(straight > 15 && aslant > 0 && aslant < straight / 2, `lamp and tilt: straight from above +${straight.toFixed(0)}, grazing +${aslant.toFixed(0)}`);
      const row = Array.from({ length: 14 }, (_, i) => ({ at: [focus.x + 2 + ((i * 5) % 14) * 2, 1, focus.z] as [number, number, number], color: '#ffffff', power: 1, range: 3 }));
      v.setLamps(row);
      P.probe.frame(1);
      const taken = (v.shared.uLampPos.value as Three.Vector4[]).slice(0, v.shared.uLamps.value as number).map((l) => Math.round((l.x - focus.x) * 10) / 10);
      must(taken.join() === '2,4,6,8,10,12,14,16', `of 14 lamps the near ones are lit: within ${taken.join(', ')} m`);
      P.probe.warm(1);

      // a living one hovers above the glade: itself in one spot of the frame, shadow in another
      v.setLantern(new T.Vector3(0, -99, 0), '#000000', 0, 16);
      const sun = v.shared.uSunDir.value as Three.Vector3, foot = new T.Vector3(focus.x + 1.6, 0, focus.z + 0.3);
      focus.x += 1.5; // living map follows the hero, the finished map still stands at the old place
      const empty = grab(), c = P.probe.crowd('mob_a:mob', 'mob'), a = c.add();
      P.probe.model('mob_a:mob').bones!.forEach((_, i) => c.bones.set(a.row, i, new T.Matrix4().elements));
      a.position.copy(foot).addScaledVector(sun, 3 / sun.y);
      const shade = foot.clone().addScaledVector(sun, -0.4 / sun.y).setY(0); // body middle is 0.4 above the feet
      const hung = grab('shade');
      /** How many points darkened in a body-radius circle around a ground spot. */
      const darker = (at: Three.Vector3): number => {
        const p = at.clone().project(P.probe.camera), cx = (p.x + 1) / 2 * canvas.width, cy = (1 - p.y) / 2 * canvas.height;
        let n = 0;
        for (let y = 0; y < canvas.height; y++) for (let x = 0; x < canvas.width; x++) { const i = (y * canvas.width + x) * 4; if (Math.hypot(x - cx, y - cy) < 9 && empty[i] + empty[i + 1] + empty[i + 2] - hung[i] - hung[i + 1] - hung[i + 2] > 9) n++; }
        return n;
      };
      const there = darker(shade), beside = [[1.7, 0], [-1.7, 0.4], [0, 1.7]].map(([x, z]) => darker(shade.clone().add(new T.Vector3(x, 0, z))));
      must(there > 15 && beside.every((n) => n < there / 5), `a living one's shadow is there and in its place: points darkened ${there}, nearby ${beside.join(', ')}`);
      // turn: face forward and back forward are different pictures, a full turn returns the same
      a.position.copy(foot);
      const front = grab();
      a.turn.setFromAxisAngle(new T.Vector3(0, 1, 0), Math.PI);
      const back = grab('turned');
      a.turn.setFromAxisAngle(new T.Vector3(0, 1, 0), Math.PI * 2);
      must(differ(front, back) > 0.05 && differ(front, grab()) < 0.02, `a living one's turn is visible: ${differ(front, back).toFixed(2)}`);
      a.flash = 1.02; a.tint.setRGB(2.01, 2.01, 2.01);
      const white = grab(), chest = foot.clone().setY(0.6);
      a.flash = 0; a.tint.setRGB(1, 1, 1);
      must(spot(white, chest) > spot(front, chest), 'an overdriven flash shines rather than goes out');
      // by the fire in hand a living one has its own limit: cloth is lighter than ground
      v.setLantern(foot.clone().add(new T.Vector3(0.1, 0.75, 0.55)), '#ffa65c', 30, 16);
      const held = spot(grab('held'), chest, 5);
      must(held > 60 && held < 150, `lantern right at the chest: brightness ${held.toFixed(0)}, not burnt out`);
      v.setLantern(new T.Vector3(0, -99, 0), '#000000', 0, 16);
      c.remove(a);
      // fire at the ground shines warm, not burns out
      v.setLantern(foot.clone().setY(0.35), '#ffa65c', 30, 16);
      const burnt = grab('lantern'), hot = [0, 1, 2].map((k) => { const p = foot.clone().project(P.probe.camera), i = (Math.round((1 - p.y) / 2 * canvas.height) * canvas.width + Math.round((p.x + 1) / 2 * canvas.width)) * 4; return burnt[i + k]; });
      must(spot(burnt, foot) > spot(empty, foot) + 20 && hot[2] < 125, `lantern 35 cm from the ground: ${hot.join(' ')}, not white`);
      v.setLantern(new T.Vector3(0, -99, 0), '#000000', 0, 16);
      must(differ(empty, grab()) < 0.02, 'a removed living one left neither itself nor a shadow');
      focus.x -= 1.5;
      v.setQuality(high);
    }
    if (extra) {
      const { view: v, focus, camera } = P.probe, seen = grab();
      /** The sun arrives and the shadow flows over thirty frames: draw them tiny. */
      const settle = (): void => { const size = [canvas.width, canvas.height] as const; v.resize(48, 27); for (let i = 0; i < 40; i++) P.probe.frame(1); v.resize(...size); };
      if (wants('layers')) {
        const quad = (fragment: string, o: Three.ShaderMaterialParameters = {}): Three.Mesh => {
          const g = new T.PlaneGeometry(3, 3).rotateX(-Math.PI / 2);
          return new T.Mesh(g, new T.RawShaderMaterial({ glslVersion: T.GLSL3, uniforms: { ...v.shared }, transparent: true, depthWrite: false, vertexShader: 'in vec3 position;uniform mat4 projectionMatrix,viewMatrix,modelMatrix;out vec3 p;void main(){p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}', fragmentShader: P.LAYER_GLSL + P.DEPTH_GLSL + 'in vec3 p;out vec4 o;void main(){' + fragment + '}', ...o }));
        };
        // scarlet zone with normal blending, world light inside the shader
        const zone = quad('o=vec4(vec3(.7,.02,.03)*(ambient(vec3(0,1,0))+uSunCol*sunShade(p,vec3(0,1,0),true)),.6);'), at = new T.Vector3(focus.x + 3.2, 0.12, focus.z);
        zone.position.copy(at);
        const off = v.addLayer(zone, 5.1), red = grab('layer');
        const px = (a: Uint8ClampedArray, k: number): number => { const p = at.clone().project(camera); return a[(Math.round((1 - p.y) / 2 * canvas.height) * canvas.width + Math.round((p.x + 1) / 2 * canvas.width)) * 4 + k]; };
        must(px(red, 1) < px(seen, 1) * 0.8 && px(red, 0) > px(red, 1) * 1.5, `a normal-blending layer tints the ground: ${[0, 1, 2].map((k) => px(seen, k)).join(' ')} → ${[0, 1, 2].map((k) => px(red, k)).join(' ')}`);
        off();
        must(differ(seen, grab()) < 0.02, 'the removed layer left no trace');
        // order is decided by number, not add sequence; points and lines obey it too
        const paint = (o: Three.Object3D, order: number): (() => void) => { o.position.copy(at); return v.addLayer(o, order); };
        const flat = (rgb: string): Three.Mesh => quad(`o=vec4(${rgb},1.);`, { transparent: true });
        for (const first of [0, 1]) {
          const offs = [first, 1 - first].map((i) => paint(flat(i ? '0.,1.,0.' : '1.,0.,0.'), 5.1 + i / 10)), two = grab();
          must(px(two, 1) > px(two, 0) + 50, `layer order, ${first ? 'upper' : 'lower'} added first: the upper one is visible, ${[0, 1, 2].map((k) => px(two, k)).join(' ')}`);
          for (const f of offs) f();
        }
        const green = flat('0.,1.,0.').material as Three.RawShaderMaterial, dots = new T.Points(new T.PlaneGeometry(1.6, 1.6, 24, 24).rotateX(-Math.PI / 2), green), line = new T.Line(new T.PlaneGeometry(1.6, 1.6, 1, 60).rotateX(-Math.PI / 2), green), under = paint(flat('1.,0.,0.'), 5.4);
        green.vertexShader = green.vertexShader.replace('gl_Position=', 'gl_PointSize=6.;gl_Position=');
        const plain = grab();
        for (const [name, o] of [['dots', dots], ['stroke', line]] as const) {
          const low = paint(o, 5.2), covered = differ(plain, grab());
          low();
          const high = paint(o, 5.6), shown = differ(plain, grab());
          high();
          must(covered < 0.03 && shown > 0.3, `${name} in a layer: difference under the neighbor ${covered.toFixed(3)}, above it ${shown.toFixed(3)}`);
        }
        under();
        let said = '';
        try { v.addLayer(new T.Group().add(new T.Sprite()), 1); } catch (e) { said = String(e); }
        must(said.includes('Sprite'), 'Sprite in a layer: clear error');
        must(differ(seen, grab()) < 0.02, 'removed layers left no trace');
        // layer with depth: drawn without depth test and hides itself behind what's closer
        const mist = quad('float gap=sceneZ()-layerZ(p);if(gap<0.)discard;o=vec4(0.,1.,1.,clamp(gap*.5+.2,0.,1.));', { depthTest: false });
        mist.scale.setScalar(20);
        mist.position.set(focus.x, 0.9, focus.z);
        mist.updateMatrixWorld(true);
        const offMist = v.addLayer(mist, 1, { depth: true }), foggy = grab('layer-depth'), tower = new T.Vector3(-4.2, 3.2, -6.2), lawn = new T.Vector3(focus.x + 3, 0, focus.z);
        must(spot(foggy, lawn) > spot(seen, lawn) + 15 && Math.abs(spot(foggy, tower) - spot(seen, tower)) < 8, `depth layer: clearing ${spot(seen, lawn).toFixed(0)} → ${spot(foggy, lawn).toFixed(0)}, tower in front of it ${spot(seen, tower).toFixed(0)} → ${spot(foggy, tower).toFixed(0)}`);
        offMist();
        must(differ(seen, grab()) < 0.02, 'the removed depth layer left no trace');
        // a beam melts near a surface: a sheet at the ground is barely visible, the same high above shines at full
        const beam = (y: number): number => {
          const [x, z] = [lawn.x, lawn.z], colors = new Float32Array(16).fill(0.25), sheet = v.addFx({ positions: new Float32Array([x - 6, y, z - 6, x + 6, y, z - 6, x + 6, y, z + 6, x - 6, y, z + 6]), colors, index: new Uint32Array([0, 1, 2, 0, 2, 3]) });
          const got = spot(grab(), lawn) - spot(seen, lawn);
          sheet.remove();
          return got;
        };
        const close = beam(0.15), high = beam(2.5);
        must(high > 10 && close < high / 3, `a beam fades near the ground: 15 cm above it +${close.toFixed(0)}, at 2.5 m +${high.toFixed(0)}`);
      }
      if (wants('props')) {
        // wind bends grass, fog thickens, both return
        v.setWind(1, 0, 3);
        const windy = differ(seen, grab('wind'));
        v.setWind(1, 0, 1);
        v.setFog(2);
        const haze = differ(seen, grab('fog'));
        P.probe.warm(1);
        const kept = differ(seen, grab());
        v.setFog(1);
        must(windy > 0.5 && haze > 1 && Math.abs(kept - haze) < 0.01 && differ(seen, grab()) < 0.02, `wind ${windy.toFixed(2)}, fog ${haze.toFixed(2)}, same frame after return`);

        // wind direction: look from above at a lone tuft in empty sky, it leans downwind already at low strength
        const pose = [camera.position.clone(), camera.quaternion.clone()] as const, sky = new T.Vector3(focus.x, 400, focus.z);
        camera.position.copy(sky).y += 4;
        camera.up.set(0, 0, -1);
        camera.lookAt(sky);
        const empty = grab(), tuft = v.addScatter({ lods: [P.probe.model('nat_mgrass1:leaf').lods[0].leaf!], items: new Float32Array([sky.x, sky.y, sky.z, 2, 0, 0, 0, 1, 2, 0.2, 2]), shadow: false, height: 1.9 });
        const middle = (x: number, z: number, k: number): number[] => {
          v.setWind(x, z, k);
          const a = grab(), sum = [0, 0, 0];
          for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - empty[i]) + Math.abs(a[i + 1] - empty[i + 1]) + Math.abs(a[i + 2] - empty[i + 2]) > 40) { sum[0] += (i / 4) % canvas.width; sum[1] += Math.floor(i / 4 / canvas.width); sum[2]++; }
          return [sum[0] / sum[2], sum[1] / sum[2]];
        };
        for (const k of [0.5, 1, 4]) {
          const [e, w, n, s] = [[1, 0], [-1, 0], [0, -1], [0, 1]].map(([x, z]) => middle(x, z, k)), east = e[0] - w[0], south = s[1] - n[1];
          must(east > 0.4 * k && south > 0.4 * k, `wind of strength ${k}: the tuft moved along it, points ${east.toFixed(1)} and ${south.toFixed(1)}`);
        }
        v.setWind(1, 0, 1);
        tuft.remove();
        camera.up.set(0, 1, 0);
        camera.position.copy(pose[0]);
        camera.quaternion.copy(pose[1]);

        // removing with copies takes its shadow along: nothing nearby would rebuild it
        const crate = v.addScatter({ lods: [P.probe.model('prop_chest:clean').lods[0].solid!], items: new Float32Array([focus.x + 2, 0, focus.z + 1, 1.6, 0, 0, 0, 1, 1, 1, 1]), shadow: true, height: 1 }, 'solid');
        for (let i = 0; i < 6; i++) P.probe.frame(1);
        crate.remove();
        for (let i = 0; i < 6; i++) P.probe.frame(1);
        must(differ(seen, grab()) < 0.02, 'removed copies took their shadow away');

        // placed and removed: no meshes, no pixels
        const memory = { ...v.renderer.info.memory }, chest = P.probe.model('prop_chest:clean'), m = (x: number): Three.Matrix4 => new T.Matrix4().makeTranslation(focus.x + x, 0, focus.z + 0.5);
        const item = new Float32Array([focus.x + 2, 0, focus.z + 1, 1, 0, 0, 0, 1, 1, 1, 1]);
        const at4 = new Float32Array([focus.x + 2, 1, focus.z, 0.3]), glow = new Float32Array([4, 2, 1]), sparks = v.addSparks(at4, glow), spark0 = grab();
        at4[0] -= 4;
        sparks.refresh();
        const spark1 = grab();
        must(differ(spark0, seen) > 0.01 && differ(spark0, spark1) > 0.01, 'sparks are visible and moving');
        const things = [sparks, v.addStatic([{ model: chest, at: m(2.4) }]), v.addScatter({ lods: [chest.lods[0].solid!], items: item, shadow: true, grass: false, height: 1 }, 'solid')], prop = v.addCrowd(chest, 'prop', 2), box = prop.add();
        box.position.set(focus.x - 2.4, 0, focus.z + 1);
        const full = grab('things');
        box.position.x -= 1;
        must(differ(seen, full) > 0.3 && differ(full, grab()) > 0.1, `props appeared, the movable one moves: ${differ(seen, full).toFixed(2)}`);
        for (const x of things) x.remove();
        v.removeCrowd(prop);
        for (let i = 0; i < 6; i++) P.probe.frame(1);
        const left = differ(seen, grab('removed')), now = v.renderer.info.memory;
        must(left < 0.02 && now.geometries === memory.geometries && now.textures === memory.textures, `all removed: difference ${left.toFixed(3)}, meshes ${memory.geometries} → ${now.geometries}, textures ${memory.textures} → ${now.textures}`);

      }
      if (wants('frame')) {
        // more obstacles than slots: those near the hero are transparent
        const pines = P.probe.pines.map(([id]) => ({ id, opacity: 0.3 }));
        v.setFade(pines);
        P.probe.frame(1);
        const used = v.shared.uFades.value as number, far = (v.shared.uFade.value as Three.Vector4[]).slice(0, used).map((f) => Math.hypot(f.x - focus.x, f.y - focus.z));
        const every = P.probe.pines.map(([, x, z]) => Math.hypot(x - focus.x, z - focus.z)).sort((a, b) => a - b);
        must(used === v.shared.uFade.value.length && far.every((d, i) => Math.abs(d - every[i]) < 0.01), `transparent obstacles ${used} of ${every.length}, the farthest at ${far.at(-1)?.toFixed(1)} m`);
        v.setFade([]);

        // narrow window became wide: grass and firs at the sides in place at once
        const size = [canvas.width, canvas.height] as const;
        camera.aspect = 0.5; camera.updateProjectionMatrix(); v.resize(size[1] / 2, size[1]);
        v.setQuality(P.QUALITY.high); // grass filled for a narrow window
        P.probe.frame(1);
        camera.aspect = size[0] / size[1]; camera.updateProjectionMatrix(); v.resize(...size);
        const wide = differ(seen, grab('resized'));
        must(wide < 0.02, `after a resize the frame is complete at once: difference ${wide.toFixed(3)}`);

        // lantern approached a fir: shadow same as built from scratch
        const [, px, pz] = P.probe.pines.map((x) => [...x]).sort((a, b) => Math.hypot(a[1] - focus.x, a[2] - focus.z) - Math.hypot(b[1] - focus.x, b[2] - focus.z))[0];
        const to = new T.Vector3(focus.x - px, 0, focus.z - pz).normalize().multiplyScalar(1.6);
        P.probe.warm(0);
        for (const k of [5, 1]) { v.setLantern(new T.Vector3(px + to.x * k, 1, pz + to.z * k), '#ffa65c', 40, 16); settle(); }
        const came = grab('pine-lantern');
        v.touchShadows();
        for (let i = 0; i < 6; i++) P.probe.frame(1);
        const fresh = differ(came, grab());
        v.setQuality({ ...P.QUALITY.high, lanternSize: 0 });
        const bare = differ(came, grab());
        v.setQuality(P.QUALITY.high);
        P.probe.warm(1);
        must(fresh < 0.02 && bare > 0.3, `fir shadow from an approaching lantern: difference from a rebuilt one ${fresh.toFixed(3)}, from a frame without shadow ${bare.toFixed(2)}`);

      }
      if (wants('fight')) {
        // no call in the frame waits for the GPU: combat, walking, lantern, shadow rebuild
        settle();
        P.probe.setCrowd(40);
        for (let i = 0; i < 3; i++) P.probe.frame(1);
        const gl = v.renderer.getContext() as unknown as Record<string, (...a: unknown[]) => unknown>, waits: Record<string, number> = {}, home = camera.position.clone(), was = focus.clone(), rebuilt = v.sunRebuilds;
        const slow = ['getParameter', 'getError', 'readPixels', 'finish', 'getProgramParameter', 'getShaderParameter', 'getSyncParameter', 'clientWaitSync', 'getBufferSubData', 'checkFramebufferStatus', 'getUniformLocation', 'getTexParameter', 'getFramebufferAttachmentParameter', 'getProgramInfoLog', 'isContextLost'];
        for (const k of slow) { const real = gl[k]; gl[k] = (...a) => { waits[k] = (waits[k] ?? 0) + 1; return real.apply(gl, a); }; }
        for (let i = 0; i < 10; i++) {
          camera.position.x = home.x + i * 0.4; focus.x = was.x + i * 0.4;
          v.setLantern(focus.clone().setY(1), '#ffa65c', 20, 16);
          P.probe.warm(1 - i / 10);
          P.probe.frame(i, 1 / 60);
      }
        for (const k of slow) delete gl[k];
        camera.position.copy(home); focus.copy(was);
        must(!Object.keys(waits).length && v.sunRebuilds > rebuilt, `10 combat frames on the move: video card waits ${JSON.stringify(waits)}, sun shadow rebuilt ${v.sunRebuilds - rebuilt} times`);
      }
    }
    if (!wants('life')) return { bad, shots };
    if (extra) await P.open(1);

    const { view, camera, home, focus } = P.probe, full = [canvas.width, canvas.height] as const, rebuilds = view.sunRebuilds, at = focus.clone();
    // first pass uploads what wasn't yet in frame, the second should add nothing
    const walk = (): { textures: number; geometries: number } => { for (let i = 0; i < 6; i++) { camera.position.x = home.x + i; focus.x = at.x + i; P.probe.frame(1); } return { ...view.renderer.info.memory }; };
    view.resize(160, 90);
    const before = walk(), after = walk();
    must(after.textures === before.textures && after.geometries === before.geometries, `5 m walk there and back: textures ${after.textures}, meshes ${after.geometries}, sun shadow rebuilt ${view.sunRebuilds - rebuilds} times`);
    camera.position.copy(home);
    focus.copy(at);
    view.resize(...full);
    for (let i = 0; i < 6; i++) P.probe.frame(1);

    // a foreign layer with own texture survives context loss
    const dye = new T.DataTexture(new Uint8Array([255, 0, 0, 255]), 1, 1), sheet = new T.PlaneGeometry(3, 3).rotateX(-Math.PI / 2), ink = new T.RawShaderMaterial({ glslVersion: T.GLSL3, uniforms: { tDye: { value: dye } }, vertexShader: 'in vec3 position;uniform mat4 projectionMatrix,modelViewMatrix;void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'precision highp float;uniform sampler2D tDye;out vec4 o;void main(){o=texture(tDye,vec2(.5));}' });
    dye.needsUpdate = true;
    const rug = new T.Mesh(sheet, ink), blank = grab();
    rug.position.set(focus.x + 3.2, 0.2, focus.z);
    const roll = view.addLayer(rug, 5.1), seen = grab(), gl = view.renderer.getContext(), ext = gl.getExtension('WEBGL_lose_context')!;
    const once = (name: string): Promise<void> => new Promise((ok) => { canvas.addEventListener(name, () => setTimeout(ok, 50), { once: true }); });
    for (let i = 0; i < 2; i++) {
      const lost = once('webglcontextlost');
      ext.loseContext();
      await lost;
      P.probe.frame(1);
      const back = once('webglcontextrestored');
      ext.restoreContext();
      await back;
      const d = differ(seen, grab(i ? 'restored' : ''));
      must(d < 0.05, `context loss ${i + 1}: difference after return ${d.toFixed(3)}`);
    }
    roll();
    for (const x of [dye, sheet, ink]) x.dispose();
    must(differ(blank, seen) > 0.3 && differ(blank, grab()) < 0.05, 'the layer survived context loss and was removed cleanly');
    view.resize(160, 90);
    const auto = await view.auto(() => P.probe.frame(1));
    must(view.quality === P.QUALITY[auto.level] && Object.keys(auto.ms).length > 0, `“Auto” chose and enabled ${auto.level}: ${Object.entries(auto.ms).map(([k, t]) => `${k} ${t.toFixed(0)} ms`).join(', ')}`);
    // a closed view releases everything: we count GPU objects ourselves, Three's counter errs on the shared texture of a second pass
    P.probe.view.dispose();
    const kinds = ['Texture', 'Buffer', 'Framebuffer', 'Renderbuffer', 'Program', 'VertexArray'], alive: Record<string, number> = {}, raw = gl as unknown as Record<string, (...a: unknown[]) => unknown>;
    for (const k of kinds) {
      alive[k] = 0;
      const make = raw['create' + k], kill = raw['delete' + k];
      raw['create' + k] = (...a) => { alive[k]++; return make.apply(gl, a); };
      raw['delete' + k] = (...a) => { if (a[0]) alive[k]--; return kill.apply(gl, a); };
    }
    await P.open(0);
    P.probe.frame(1);
    alive.Texture -= 4; // dummies and draft targets of Three itself, it doesn't delete them
    alive.Framebuffer -= 3;
    const made = Object.values(alive).join(' ');
    for (const k of kinds) alive[k] = 0;
    P.probe.view.dispose();
    const gone = kinds.map((k) => -alive[k]).join(' ');
    must(made === gone, `the closed view gave everything back: created ${made}, deleted ${gone}`);
    for (const k of kinds) { delete raw['create' + k]; delete raw['delete' + k]; }
    await P.open(0);
    must(gl.getError() === 0, 'no WebGL errors after return and scene change');
    return { bad, shots };
  }, only);
  const dir = join(root, 'shots/T02/verify');
  mkdirSync(dir, { recursive: true });
  for (const [name, png] of Object.entries(r.shots)) writeFileSync(join(dir, name + '.png'), Buffer.from(png.split(',')[1], 'base64'));
  // Three itself reports context loss, and pixel reading is needed by the check
  const real = problems.filter((t) => !/GPU stall due to ReadPixels|Context Lost|Context Restored|context lost/i.test(t));
  if (real.length) console.log(real.slice(0, 6).join('\n').slice(0, 5000));
  if (r.bad.length || real.length) process.exitCode = 1; else console.log('no warnings in the console');
} finally {
  await browser.close();
  await server.close();
}
