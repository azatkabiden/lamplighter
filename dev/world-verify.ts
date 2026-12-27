// Weather and water check in the browser. node dev/world-verify.ts part [part …]; parts: maps, quality, context, pause, repeat, comfort, price, readability, swamp, rest; per layer: fog, water, darkness, wave, precipitation, colors
// ONLY='place=city&warm=0' keeps one place in price, readability and rest.
// sabotage='file|what|with' patches src/view/world code (and only it) on the fly without changing the file: shows that the check catches a breakage.
import type { Plugin } from 'vite';
import { createServer } from 'vite';
import { rmSync } from 'node:fs';
import { join } from 'node:path';
import { open, ROOT } from '../tools/browser.ts';
import { data } from '../src/data/index.ts';
import { byId } from '../src/data/units.ts';
import { sampleOf } from '../src/data/worlds/sample/index.ts';
import { build } from '../src/sim/level/build.ts';
import { makeShores } from '../src/view/world/shores.ts';
import { layerChecks } from './world-raw.ts';
import type { Scene } from './world-scene.ts';

const args = process.argv.slice(2), parts = args.filter((a) => !a.startsWith('sabotage=')), spoil = args.find((a) => a.startsWith('sabotage='))?.slice(9).split('|');
let spoiled = false;
const spoiler: Plugin = { name: 'spoil', enforce: 'pre', transform(code, id) { if (!spoil || !id.split('?')[0].endsWith(`/src/view/world/${spoil[0]}`)) return; if (!code.includes(spoil[1])) throw new Error(`nothing to sabotage: ${spoil[1]}`); spoiled = true; return code.replace(spoil[1], () => spoil[2]); } };
const cache = `.cache/vite-${process.pid}`;
const server = await createServer({ root: ROOT, configFile: join(ROOT, 'vite.config.ts'), cacheDir: cache, logLevel: 'warn', plugins: [spoiler], server: { host: '127.0.0.1', port: 0, hmr: false, watch: null } });
await server.listen();
const at = server.httpServer!.address(), url = `http://127.0.0.1:${typeof at === 'object' && at ? at.port : 0}`;
const { browser, page, problems } = await open(480, 270);
page.setDefaultTimeout(150000);
type Global = { scene: Scene; frame(dt: number): void; open(p: string, q?: string, calm?: boolean): void; camera: never };
const bad: string[] = [], ONLY = process.env.ONLY;
/** Opens a place and runs code in it. Empty URL: the page stays as is. */
async function run(address: string, body: string): Promise<Record<string, unknown>> {
  // The machine's network sometimes switches mid-load: retry such an attempt, other errors are real.
  for (let n = 0; ; n++) {
    if (address) await page.goto(`${url}/dev/world.html?still=1&w=480&h=270&${address}`);
    const ok = await page.waitForFunction(() => (window as { __ready?: boolean }).__ready, null, { timeout: 50000 }).then(() => true, () => false);
    if (ok) break;
    if (n > 1 || !problems.some((p) => p.includes('ERR_NETWORK_CHANGED'))) throw new Error(problems.join('\n') || 'the page did not open');
    problems.length = 0;
  }
  return page.evaluate(async (body) => {
    const W = (window as unknown as { __world: Global }).__world, canvas = document.querySelector('canvas')!, flat = new OffscreenCanvas(480, 270).getContext('2d', { willReadFrequently: true })!;
    const grab = (dt = 0): Uint8ClampedArray => { W.frame(dt); flat.drawImage(canvas, 0, 0, 480, 270); return flat.getImageData(0, 0, 480, 270).data; };
    /** Mean difference per pixel, 0…255; share of pixels that changed noticeably. */
    const diff = (a: Uint8ClampedArray, b: Uint8ClampedArray): number => { let s = 0; for (let i = 0; i < a.length; i++) if (i % 4 < 3) s += Math.abs(a[i] - b[i]); return s / (a.length * 0.75); };
    const light = (a: Uint8ClampedArray): number => { let s = 0; for (let i = 0; i < a.length; i++) if (i % 4 < 3) s += a[i]; return s / (a.length * 0.75); };
    const names = (): string => W.scene.world.cost().names.join(' '), sleep = (ms: number): Promise<void> => new Promise((ok) => { setTimeout(ok, ms); });
    return await (new Function('W', 'canvas', 'grab', 'diff', 'light', 'names', 'sleep', `return (async () => { ${body} })()`) as (...a: unknown[]) => Promise<Record<string, unknown>>)(W, canvas, grab, diff, light, names, sleep);
  }, body);
}
const must = (ok: boolean, text: string): void => { console.log(`${ok ? '✓' : '✗'} ${text}`); if (!ok) bad.push(text); };
const n = (v: unknown): number => Number(v);

const CHECKS: Record<string, () => Promise<void>> = {
  ...layerChecks(run, must),
  async maps() {
    // Water on real generator maps: surface near the ground, deep is deep, the grid is small.
    const bank = { ...data, pieces: byId((['forest', 'swamp', 'mines', 'pass', 'city'] as const).flatMap(sampleOf)) };
    for (const level of Object.keys(data.levels)) {
      const map = build({ kind: 'campaign', level, difficulty: 'dusk', power: 1, seed: 7, conditions: [] }, bank), t = performance.now(), s = makeShores(map), ms = performance.now() - t, deep = map.grounds.filter((g) => g.kind === 'deep');
      // sim counts exact rectangles as water: the picture does not diverge from it by more than the width of the jagged shore
      if (s.sheet) for (const water of [0, 2]) {
        const wetAt = (x: number, z: number): boolean => { let on = false; for (const g of map.grounds) { const c = Math.cos(g.face), k = Math.sin(g.face), dx = x - g.x, dz = z - g.z; if (Math.abs(dx * c + dz * k) <= g.hw && Math.abs(dz * c - dx * k) <= g.hd) on = g.kind === 'shallow' || g.kind === 'deep' || (g.kind !== 'ice' && g.level < water); } return on; };
        const ring = (x: number, z: number, r: number): boolean[] => Array.from({ length: 12 }, (_, i) => wetAt(x + Math.cos(i * 0.524) * r, z + Math.sin(i * 0.524) * r));
        let bad = 0, all = 0, where = '';
        for (const g of map.grounds) if (g.kind !== 'pit' && g.kind !== 'lava' && g.level < 1e9 || g.kind === 'deep' || g.kind === 'shallow') for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) {
          const x = g.x + (i / 4) * (g.hw + 1.5), z = g.z + (j / 4) * (g.hd + 1.5), wet = wetAt(x, z), near = [...ring(x, z, 0.45), ...ring(x, z, 0.9)];
          if (near.some((v) => v !== wet)) continue;
          all++;
          if (s.depth(x, z, water) > 0.05 !== wet) { bad++; where ||= `${x.toFixed(1)},${z.toFixed(1)}`; }
        }
        must(bad <= all * 0.01, `${level}: level ${water}, picture water and sim water differ in ${bad} of ${all} spots${where && ` (first ${where})`}`);
      }
      if (!s.sheet) { must(!deep.length, `${level}: no water`); continue; }
      const top = s.sheet.place.filter((v, i) => i % 4 === 3 && v !== -50), high = Math.max(...top.map(Math.abs));
      must(high < 5 && deep.every((g) => s.depth(g.x, g.z, 0) > 0.3 || map.grounds.at(-1) !== g) && ms < 500, `${level} ${map.world}: surface up to ${high.toFixed(2)} m, triangles ${s.sheet.index.length / 3}, calculation ${ms.toFixed(0)} ms`);
    }
  },
  async quality() {
    const r = await run('place=city&warm=0&weather=downpour', `
      const w = W.scene.world, a0 = grab(1 / 60), first = names(), out = { first }; const a = grab(), again = diff(a, grab());
      for (const q of ['low', 'medium', 'high', 'low', 'high']) { w.setQuality(q); W.frame(0); out[q] = names(); const c = w.meshes().find((m) => m.name === 'splash').geometry.instanceCount; out[q + 'N'] = c; }
      out.back = diff(a, grab()); out.again = again; out.programs = w.view.renderer.info.programs.length; for (let i = 0; i < 6; i++) { w.setQuality(i % 2 ? 'high' : 'low'); W.frame(0); } out.programsLater = w.view.renderer.info.programs.length; return out;`);
    must(r.first === r.high && r.first === r.medium && `${String(r.low)} tint` === r.first, `quality on the fly: the weather stays, on Low only the cloud tint goes away, layers “${String(r.high)}”`);
    must(n(r.lowN) < n(r.highN), `fewer splashes on Low: ${String(r.lowN)} against ${String(r.highN)}`);
    must(n(r.back) < 0.3, `there and back: same frame, difference ${n(r.back).toFixed(3)} of 255 (against itself ${n(r.again).toFixed(3)})`);
    must(n(r.programsLater) <= n(r.programs), `shaders don't pile up: ${String(r.programs)} → ${String(r.programsLater)}`);
  },
  async context() {
    const r = await run('place=swamp&warm=0&weather=drizzle', `
      W.frame(1 / 60); const a = grab(), first = names(), g = canvas.getContext('webgl2'), x = g.getExtension('WEBGL_lose_context');
      x.loseContext(); await sleep(60); for (let i = 0; i < 3; i++) W.frame(1 / 60); const lost = W.scene.world.view.lost;
      const drift = W.scene.world.values.uT.value; x.restoreContext(); for (let i = 0; i < 40 && W.scene.world.view.lost; i++) await sleep(50);
      W.scene.world.values.uT.value = drift; const b = grab(), c = grab(); return { lost, back: !W.scene.world.view.lost, names: names(), first, d: diff(a, b), own: diff(b, c), light: light(b), was: light(a) };`);
    must(r.lost === true && r.back === true, 'context lost and restored');
    must(r.names === r.first, `same layers after restore: ${String(r.names)}`);
    must(n(r.d) < 3 && Math.abs(n(r.light) - n(r.was)) < 1.5, `picture is back: difference ${n(r.d).toFixed(2)}, light ${n(r.was).toFixed(1)} → ${n(r.light).toFixed(1)}`);
  },
  async pause() {
    const r = await run('place=pass&warm=0&weather=blizzard', `
      const s = W.scene.state; for (let i = 0; i < 3; i++) W.frame(1 / 30); s.zones = [W.gustZone(s.time)]; for (let i = 0; i < 8; i++) W.frame(1 / 30); const a = grab(0), b = grab(0); let c = b; for (let i = 0; i < 12; i++) c = grab(0); const moved = grab(1 / 30);
      const v = W.scene.world.view; const sizes = []; for (const [w, h] of [[300, 400], [960, 270], [480, 270]]) { v.resize(w, h); W.camera.aspect = w / h; W.camera.updateProjectionMatrix(); W.scene.frame(W.camera, 0); sizes.push(canvas.width + 'x' + canvas.height); } const back = grab(0); return { still: Math.max(diff(a, b), diff(a, c)), moved: diff(c, moved), sizes, back: diff(moved, back) };`);
    must(n(r.still) === 0, `pause mid-gust: 14 frames with dt 0 are identical (${n(r.still).toFixed(4)})`);
    must(n(r.moved) > 0.3, `and with dt the blizzard moves (${n(r.moved).toFixed(2)})`);
    must(n(r.back) < 0.3, `window size ${(r.sizes as string[]).join(' → ')}: same frame (${n(r.back).toFixed(3)})`);
  },
  async repeat() {
    // Measure the heap after a GC that we ask of the browser itself.
    const cdp = await page.context().newCDPSession(page), heap: number[] = [], own: string[] = [];
    let left: number[] = [];
    for (const [from, to] of [[0, 6], [6, 14], [14, 22]]) {
      const r = await run(from ? '' : 'place=swamp&warm=0&weather=drizzle', `
        const count = []; for (let i = ${from}; i < ${to}; i++) { W.open(i % 2 ? 'pass' : 'swamp'); W.frame(1 / 60); const w = W.scene.world, m = w.view.renderer.info; w.setQuality('low'); W.frame(0); w.setQuality('high'); W.frame(0); count.push([m.memory.geometries, m.memory.textures, m.programs.length].join('/')); }
        if (${to} === 22) W.scene.world.dispose(); const left = W.scene.world.view.renderer.info.memory; return { count, left: [left.geometries, left.textures] };`);
      own.push(...(r.count as string[]));
      left = r.left as number[];
      await cdp.send('HeapProfiler.collectGarbage');
      heap.push(await page.evaluate(() => (performance as unknown as { memory: { usedJSHeapSize: number } }).memory.usedJSHeapSize / 1e6));
    }
    must(own[2] === own[20] && own[3] === own[21], `22 openings: meshes/textures/shaders ${own[2]} and ${own[3]} at the start, ${own[20]} and ${own[21]} at the end`);
    must(heap[2] < heap[0] + 6, `heap after cleanup: ${heap.map((h) => h.toFixed(1)).join(' → ')} MB`);
    must(left[0] === 0, `after closing: meshes ${left[0]}, textures ${left[1]} (the renderer holds them)`);
  },
  async comfort() {
    const r = await run('place=city&warm=0&weather=downpour', `
      const w = W.scene.world, s = W.scene.state; W.frame(1 / 30); const peak = (c) => { w.setComfort(c); let top = 0, low = 1e9, jump = 0, was = -1; for (let t = 8; t < 10.4; t += 1 / 30) { s.time = t; w.update(s, W.scene.focus, 0); const f = w.values.uFlash.value; top = Math.max(top, f); if (was >= 0) jump = Math.max(jump, f - was); was = f; } return [top, jump]; };
      const full = peak({ calm: false, lessFlashes: false }), soft = peak({ calm: false, lessFlashes: true }), calm = peak({ calm: true, lessFlashes: false });
      const shine = (c, t) => { w.setComfort(c); s.time = t; return light(grab(0)); }; const base = shine({ calm: false, lessFlashes: false }, 6), hit = shine({ calm: false, lessFlashes: false }, 9), less = shine({ calm: false, lessFlashes: true }, 9);
      s.env.warm = 0.4; w.setComfort({ calm: false, lessFlashes: false }); w.update(s, W.scene.focus, 0); const wave = w.values.uTint.value.w; w.setComfort({ calm: true, lessFlashes: false }); w.update(s, W.scene.focus, 0); const none = w.values.uTint.value.w, kind = w.values.uKind.value.x;
      w.setComfort({ calm: false, lessFlashes: false }); w.update(s, W.scene.focus, 0); return { full, soft, calm, base, hit, less, wave, none, kind, fullKind: w.values.uKind.value.x };`);
    const [full, soft, calm] = [r.full, r.soft, r.calm] as number[][];
    must(n(r.hit) > n(r.base) * 1.15, `normal heat lightning is visible: light ${n(r.base).toFixed(1)} → ${n(r.hit).toFixed(1)}`);
    must(soft[0] <= 0.1 && soft[1] < 0.02 && n(r.less) < n(r.base) * 1.08, `“fewer flashes”: light ${n(r.less).toFixed(1)}, step per frame ${soft[1].toFixed(3)} against ${full[1].toFixed(3)}`);
    must(calm[0] === 0 && r.wave === 1 && r.none === 0 && n(r.kind) < n(r.fullKind), `“less motion”: no flashes or wave, precipitation ${(n(r.kind) / n(r.fullKind)).toFixed(2)} of normal`);
  },
  async price() {
    let worst = 0, calls = 0;
    for (const a of ONLY ? [ONLY] : ['place=forest&warm=0&weather=rain', 'place=swamp&warm=0&weather=drizzle', 'place=mines&warm=0', 'place=pass&warm=0&weather=blizzard', 'place=city&warm=0&weather=downpour', 'place=abyss&warm=0', 'place=forest&warm=1&weather=leaf fall']) {
      const r = await run(`${a}&crowd=40`, `
        const w = W.scene.world, v = w.view, one = () => { v.render(W.camera, W.scene.focus, 0); const s = v.stats(); return [s.calls, s.triangles, s.shadowTriangles, s.passes]; };
        W.frame(1 / 60); W.frame(1 / 60); const on = one(), seen = w.meshes().filter((m) => m.visible); for (const m of seen) m.visible = false; const off = one(); for (const m of seen) m.visible = true; return { on, off, living: W.scene.state.actors.length };`);
      const on = r.on as number[], off = r.off as number[], extra = on[1] - off[1];
      worst = Math.max(worst, extra); calls = Math.max(calls, on[0] - off[0]);
      console.log(`  ${a}: alive ${String(r.living)}, calls ${off[0]} → ${on[0]}, triangles ${off[1]} → ${on[1]} (+${extra}), in shadow ${on[2]}, passes ${off[3]} → ${on[3]}`);
      must(on[1] <= 1e6 && on[3] === off[3], 'up to 1 million triangles, no extra passes');
    }
    must(worst <= 20000 && calls <= 9, `weather and water: no more than ${worst} triangles and ${calls} calls`);
  },
  async readability() {
    // Foe closer than 14 m to the hero: how much its color differs from the ground around, with weather and without.
    for (const a of ONLY ? [ONLY] : ['place=forest&warm=0&weather=fog', 'place=swamp&warm=0&weather=fog', 'place=swamp&warm=1&weather=dawn', 'place=pass&warm=0&weather=blizzard', 'place=pass&warm=0&weather=haze', 'place=city&warm=0&weather=downpour', 'place=abyss&warm=0&weather=haze']) {
      const r = await run(`${a}&crowd=40`, `
        const w = W.scene.world, s = W.scene.state, h = s.actors.find((x) => x.id === s.hero.id), V = new W.THREE.Vector3(), spots = [];
        for (let i = 0; i < 4; i++) W.frame(1 / 30);
        for (const m of s.actors) { const d = Math.hypot(m.x - h.x, m.z - h.z); if (d > 14 || w.shores.depth(m.x, m.z, 0) > 0.05) continue; V.set(m.x, 0.45, m.z).project(W.camera); const x = (V.x + 1) * 240, y = (1 - V.y) * 135; if (x < 24 || y < 24 || x > 456 || y > 246) continue; spots.push([x, y, m.id === h.id]); }
        const look = () => { W.scene.world.view.render(W.camera, W.scene.focus, 0); flat2.drawImage(canvas, 0, 0, 480, 270); const d = flat2.getImageData(0, 0, 480, 270).data;
          return spots.map(([x, y]) => { const m = [0, 0, 0], g = [0, 0, 0]; let a = 0, b = 0; for (let j = -14; j <= 14; j++) for (let i = -16; i <= 16; i++) { const k = (Math.round(y + j) * 480 + Math.round(x + i)) * 4, r = Math.hypot(i, j); if (r < 4) { a++; for (let q = 0; q < 3; q++) m[q] += d[k + q]; } else if (r > 11 && r < 15) { b++; for (let q = 0; q < 3; q++) g[q] += d[k + q]; } } return Math.hypot(m[0] / a - g[0] / b, m[1] / a - g[1] / b, m[2] / a - g[2] / b); }); };
        const flat2 = new OffscreenCanvas(480, 270).getContext('2d', { willReadFrequently: true }), on = look(), seen = w.meshes().filter((m) => m.visible); for (const m of seen) m.visible = false; const off = look();
        const kept = [], low = []; let hero = 1; spots.forEach((p, i) => { if (off[i] < 18) return; if (p[2]) hero = on[i] / off[i]; else { kept.push(on[i] / off[i]); if (on[i] / off[i] < 0.5) low.push([p[0] | 0, p[1] | 0, off[i] | 0, on[i] | 0].join(' ')); } }); kept.sort((x, y) => x - y); return { kept, hero, low };`);
      const kept = r.kept as number[], mid = kept[kept.length >> 1];
      must(kept.length > 5 && kept[0] >= 0.5 && mid >= 0.75 && n(r.hero) >= 0.75, `${a}: foes ${kept.length}, contrast remaining: worst ${kept[0].toFixed(2)}, average ${mid.toFixed(2)}, hero ${n(r.hero).toFixed(2)}${(r.low as string[]).map((x) => `; bad in ${x}`).join('')}`);
    }
  },
  async marsh() {
    // Average frame color: cold and warm are far apart, the warm swamp is no paler than the warm forest from the reference.
    const tone = async (a: string): Promise<number[]> => (await run(a, `W.frame(1 / 30); const d = grab(), c = [0, 0, 0]; let sat = 0; for (let i = 0; i < d.length; i += 4) { const hi = Math.max(d[i], d[i + 1], d[i + 2]), lo = Math.min(d[i], d[i + 1], d[i + 2]); sat += hi ? (hi - lo) / hi : 0; for (let q = 0; q < 3; q++) c[q] += d[i + q]; } return { c: [...c, sat].map((v) => v / (d.length / 4)) };`)).c as number[];
    const cold = await tone('place=swamp&warm=0&weather=fog'), warm = await tone('place=swamp&warm=1&weather=dawn'), forest = await tone('place=forest&warm=1');
    const far = Math.hypot(warm[0] - cold[0], warm[1] - cold[1], warm[2] - cold[2]), say = (c: number[]): string => c.slice(0, 3).map(Math.round).join(',');
    must(far > 75 && cold[1] > cold[0] && warm[0] > warm[1], `cold ${say(cold)} and warmth ${say(warm)}: difference ${far.toFixed(0)}`);
    must(warm[3] > forest[3] * 0.75, `saturation of warm marsh ${warm[3].toFixed(2)}, of forest ${forest[3].toFixed(2)}`);
  },
  async idle() {
    // Combat panels are translucent: behind them, bottom and top center, nothing should jitter back and forth.
    for (const a of ONLY ? [ONLY] : ['place=forest&warm=0&weather=rain', 'place=pass&warm=0&weather=blizzard', 'place=city&warm=0&weather=downpour', 'place=swamp&warm=0', 'place=forest&warm=1']) {
      const r = await run(a, `
        const w = W.scene.world, blurred = (d) => { const o = []; for (const [x0, y0, x1, y1] of [[110, 226, 370, 268], [150, 6, 330, 34]]) for (let y = y0; y + 4 <= y1; y += 4) for (let x = x0; x + 4 <= x1; x += 4) { let s = 0; for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const k = ((y + j) * 480 + x + i) * 4; s += (d[k] * 0.3 + d[k + 1] * 0.59 + d[k + 2] * 0.11) / 16; } o.push(s); } return o; };
        const roll = () => { let a = blurred(grab(1 / 60)), b = blurred(grab(1 / 60)), flips = 0, top = 0, all = 0; for (let k = 0; k < 12; k++) { const c = blurred(grab(1 / 60)); for (let i = 0; i < c.length; i++) { const p = b[i] - a[i], q = c[i] - b[i], m = p * q < 0 ? Math.min(Math.abs(p), Math.abs(q)) : 0; if (m > 6) flips++; top = Math.max(top, m); all++; } a = b; b = c; } return [flips / all * 100, top]; };
        return { r: roll() };`);
      const [flips, top] = r.r as number[];
      must(flips < 0.6 && top < 40, `${a}: ${flips.toFixed(2)}% of cells flicker under the panels, strongest jump ${top.toFixed(0)} of 255`);
    }
  },
};
try {
  for (const p of parts.length ? parts : Object.keys(CHECKS)) { console.log(p); await CHECKS[p](); }
} catch (e) { bad.push(String(e)); console.error(String(e)); } finally {
  await browser.close();
  await Promise.race([server.close(), new Promise((ok) => { setTimeout(ok, 3000); })]);
  rmSync(join(ROOT, cache), { recursive: true, force: true });
}
if (spoil && !spoiled) { console.error('sabotage did not reach the page'); process.exit(2); }
for (const p of new Set(problems)) { bad.push(p); console.error(p.slice(0, 1500)); }
console.log(bad.length ? `bad: ${bad.length}` : 'all good');
process.exit(bad.length ? 1 : 0);
