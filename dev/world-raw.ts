// Проверки по слоям: каждый слой рисуется один, в свою цель с числами float, без света, размытия и чужих предметов.
// Меряем устойчивое: где слой есть и где его нет, доли и отношения, а не точные точки. Запускает world-verify.ts.

/** Общее начало кода страницы. raw(имя) отдаёт функцию (x, z, y) → [r, g, b, a] слоя в этом месте земли; без места null. */
export const RAW = `
  const w = W.scene.world, s = W.scene.state, V = w.values, T = W.THREE, cam = W.camera, R = w.view.renderer, X = 240, Y = 135, rt = new T.WebGLRenderTarget(X, Y, { type: T.FloatType }), at3 = new T.Vector3();
  const hero = s.actors.find((a) => a.id === s.hero.id), focus = W.scene.focus, step = (dt) => { s.time += dt; w.update(s, focus, dt); }, shoot = () => w.frame(s, cam, focus, 0); // step не рисует мир: он нужен слоям, только когда сдвинулась камера
  const raw = (name, one = 0) => {
    const mesh = w.meshes().find((m) => m.name === name), out = new Float32Array(X * Y * 4), seen = mesh.visible; mesh.visible = seen; out.fill(one);
    if (seen) { R.setRenderTarget(rt); R.setClearColor(one ? 0xffffff : 0, one); R.clear(); const auto = R.autoClear; R.autoClear = false; R.render(mesh, cam); R.autoClear = auto; R.readRenderTargetPixels(rt, 0, 0, X, Y, out); R.setRenderTarget(null); }
    const f = (x, z, y = 0) => { at3.set(x, y, z).project(cam); const i = Math.floor((at3.x + 1) * X / 2), j = Math.floor((at3.y + 1) * Y / 2); if (i < 1 || j < 1 || i >= X - 1 || j >= Y - 1 || at3.z > 1) return null; const k = (j * X + i) * 4; return out.subarray(k, k + 4); };
    f.data = out; f.sum = () => { let q = 0; for (let i = 3; i < out.length; i += 4) q += out[i]; return q; }; return f;
  };
  const around = (step, far = 16) => { const list = []; for (let x = -far; x <= far; x += step) for (let z = -far - 6; z <= 7; z += step) list.push([hero.x + x, hero.z + z]); return list; };
  const mean = (l) => l.reduce((a, b) => a + b, 0) / Math.max(1, l.length), lum = (c) => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11, dist = (a, b, c, d) => Math.hypot(a - c, b - d);
  step(1 / 60); shoot();
`;
type Run = (address: string, body: string) => Promise<Record<string, unknown>>;
type Must = (ok: boolean, text: string) => void;
const n = (v: unknown): number => Number(v), pc = (v: unknown): string => `${(n(v) * 100).toFixed(1)}%`;

export const layerChecks = (run: Run, must: Must): Record<string, () => Promise<void>> => ({
  async туман() {
    // Порыв на 5-й секунде и на 30-й минуте, у нуля и в 160 м: туман меняется за кадр одинаково мало.
    const r = await run('place=pass&warm=0&weather=снег', `${RAW}
      const go = (dx) => { hero.x += dx; hero.z += dx; focus.x += dx; focus.z += dx; cam.position.x += dx; cam.position.z += dx; cam.updateMatrixWorld(true); shoot(); }, moved = (a, b) => { let d = 0, all = 0; for (let i = 3; i < a.data.length; i += 4) { d += Math.abs(a.data[i] - b.data[i]); all += a.data[i]; } return d / all; };
      const gust = () => { s.zones = [Object.assign(W.gustZone(s.time), { x: hero.x, z: hero.z })]; let top = 0, was = raw('mist'); for (let i = 0; i < 30; i++) { step(1 / 60); const now = raw('mist'); top = Math.max(top, moved(was, now)); was = now; } s.zones = []; step(5); return top; };
      const out = {}; const a = raw('mist'); step(1 / 60); out.calm = moved(a, raw('mist')); step(5); out.near5 = gust(); go(160); out.far5 = gust(); go(-160); step(1800); out.near30 = gust(); go(160); out.far30 = gust();
      // герой идёт, время стоит: узор лежит на месте
      const p = around(1.5).filter(([x, z]) => dist(x, z, hero.x, hero.z) > 14), y = 0.1, before = raw('mist'), was = p.map(([x, z]) => before(x, z, y)?.[3] ?? -1); focus.x += 1.7; cam.position.x += 1.7; cam.updateMatrixWorld(true); shoot(); const after = raw('mist'), d = []; p.forEach(([x, z], i) => { const v = after(x, z, y); if (v && was[i] >= 0) d.push([Math.abs(v[3] - was[i]), was[i]]); }); out.walk = mean(d.map((v) => v[0])) / mean(d.map((v) => v[1])); out.count = d.length; return out;`);
    const g = [r.near5, r.far5, r.near30, r.far30].map(n);
    must(Math.max(...g) < 0.09 && Math.max(...g) < Math.min(...g) * 1.8, `порыв за кадр меняет туман на ${g.map(pc).join(', ')} (5 с у нуля и в 160 м, 30 мин у нуля и в 160 м), штиль ${pc(r.calm)}`);
    must(n(r.count) > 40 && n(r.walk) < 0.12, `взгляд сдвинулся на 1,7 м, узор тумана на земле тот же: ${pc(r.walk)}`);
  },
  async вода() {
    const r = await run('place=swamp&warm=0&weather=туман', `${RAW}
      const spots = around(0.8), S = w.shores, look = (level) => { const f = raw('water'), o = { wet: 0, wetOk: 0, dry: 0, dryBad: 0 }; for (const [x, z] of spots) { const d = S.depth(x, z, level), v = f(x, z, d > 0 ? S.surface(x, z, level) : S.bed(x, z)); if (!v || S.stand(x, z) !== S.bed(x, z)) continue; if (d > 0.12) { o.wet++; if (v[3] > 0.6) o.wetOk++; } else if (d === 0 && [[0.6, 0], [-0.6, 0], [0, 0.6], [0, 1.2], [0, 1.7], [0, -0.6]].every(([a, b]) => S.depth(x + a, z + b, level) === 0)) { o.dry++; if (v[3] > 0.1) o.dryBad++; } } return o; };
      const low = look(0), f0 = raw('water'), keep = V.uWeed.value; V.uWeed.value = 0; const bare = raw('water'); V.uWeed.value = keep; let weed = 0, all = 0; for (let i = 0; i < f0.data.length; i += 4) if (f0.data[i + 3] > 0.7) { all++; if (Math.abs(f0.data[i + 1] - bare.data[i + 1]) > 0.004) weed++; }
      // уровень 2: вода выше, но за берег не идёт
      s.env.water = 2; step(1 / 60); const high = look(2), dryAt = spots.filter(([x, z]) => S.depth(x, z, 2) === 0).slice(0, 47), wetAt = spots.filter(([x, z]) => S.depth(x, z, 2) > 0.3 && dist(x, z, hero.x, hero.z) < 9).filter((_, i) => i % 5 === 0).slice(0, 24);
      s.actors.length = 0; s.actors.push(hero); for (const [x, z] of dryAt) w.ripple(x, z, 0.6); step(0.3); const onLand = raw('rings').sum(); for (const [x, z] of wetAt) w.ripple(x, z, 0.6); step(0.3); const f = raw('rings'); let seen = 0; for (const [x, z] of wetAt) { let top = 0; for (let a = -1; a <= 1; a += 0.1) { const v = f(x + a, z, S.surface(x, z, 2)); if (v) top = Math.max(top, v[3]); } if (top > 0.08) seen++; }
      // спад: мокрый след есть сразу и высыхает
      s.env.water = 0; step(1 / 60); const trail = spots.filter(([x, z]) => S.depth(x, z, 2) > 0.2 && S.depth(x, z, 0) === 0 && S.depth(x + 0.5, z, 0) === 0 && S.depth(x - 0.5, z, 0) === 0 && S.depth(x, z + 0.5, 0) === 0 && S.depth(x, z - 0.5, 0) === 0), wetness = () => { const f = raw('water'); return mean(trail.map(([x, z]) => f(x, z, S.bed(x, z))?.[3] ?? 0)); }, fresh = wetness(); for (let i = 0; i < 40; i++) step(1); const later = wetness();
      return { low, high, weed: weed / all, onLand, seen, rings: wetAt.length, dryRings: dryAt.length, trail: trail.length, fresh, later };`);
    const low = r.low as Record<string, number>, high = r.high as Record<string, number>;
    for (const [name, o] of [['0', low], ['2', high]] as const) must(o.wet > 40 && o.wetOk > o.wet * 0.93 && o.dry > 10 && o.dryBad <= o.dry * 0.02, `уровень ${name}: вода видна в ${o.wetOk} из ${o.wet} мокрых мест, на суше в ${o.dryBad} из ${o.dry}`);
    must(high.wet > low.wet * 1.15, `подъём: мокрых мест ${low.wet} → ${high.wet}`);
    must(n(r.weed) > 0.12 && n(r.weed) < 0.85, `тина занимает ${pc(r.weed)} воды топи`);
    must(r.onLand === 0 && n(r.dryRings) > 10, `круги на суше не появляются (${String(r.dryRings)} шагов, след ${n(r.onLand).toFixed(2)})`);
    must(n(r.seen) >= n(r.rings) * 0.8 && n(r.rings) > 5, `круги на воде видны: ${String(r.seen)} из ${String(r.rings)}`);
    must(n(r.trail) > 5 && n(r.fresh) > 0.2 && n(r.later) < 0.02, `после спада земля мокрая (${n(r.fresh).toFixed(2)}) и через 40 с сухая (${n(r.later).toFixed(3)}), мест ${String(r.trail)}`);
  },
  async темнота() {
    for (const q of ['low', 'high']) {
      const r = await run(`place=mines&warm=0&q=${q}`, `${RAW}
        const f = raw('tint', 1), count = V.uBrights.value; V.uBrights.value = 0; const bare = raw('tint', 1); V.uBrights.value = count; const sight = s.env.sight, L = V.uBright.value.slice(0, V.uBrights.value), near = [], far = [];
        for (const [x, z] of around(0.7, 22)) { const v = bare(x, z, 0.4), d = dist(x, z, hero.x, hero.z); if (!v) continue; if (d > sight * 0.35 && d < sight * 0.5) near.push(lum(v)); if (d > sight * 1.35) far.push(lum(v)); }
        const lamps = L.filter((l) => dist(l.x, l.y, hero.x, hero.z) > sight * 1.2 && l.w > 0.9).map((l) => f(l.x, l.y, 0.4)).filter(Boolean).map(lum);
        return { near: mean(near), far: mean(far), worst: Math.min(...lamps), lamps: lamps.length, drawn: w.view.shared.uLamps.value, counts: [near.length, far.length] };`);
      must(n(r.near) > 0.9 && n(r.far) < 0.35, `${q}: вблизи видно (${n(r.near).toFixed(2)}), дальше ${n(r.far).toFixed(2)}, мест ${String(r.counts)}`);
      must(n(r.lamps) >= 3 && n(r.worst) > 0.8, `${q}: у ${String(r.lamps)} дальних огней видно, худший ${n(r.worst).toFixed(2)}; рендер рисует ламп: ${String(r.drawn)}`);
    }
  },
  async волна() {
    const r = await run('place=forest&warm=0', `${RAW}
      const B = [-4.2, -7.6], at = (warm) => { s.env.warm = warm; step(0); shoot(); const f = raw('tint', 1), near = [], far = []; for (const [x, z] of around(1, 18)) { const v = f(x, z, 0.4), d = dist(x, z, ...B); if (v) (d < 4 ? near : d > 15 ? far : []).push([v[0], v[2]]); } const c = (l) => mean(l.map((v) => v[0])) / mean(l.map((v) => v[1])); return [c(near), c(far)]; };
      return { early: at(0.004), mid: at(0.42), late: at(0.996) };`);
    const [early, mid, late] = [r.early, r.mid, r.late] as number[][];
    must(mid[0] > mid[1] * 1.5, `посреди волны у маяка теплее, чем вдали: красный к синему ${mid[0].toFixed(2)} против ${mid[1].toFixed(2)}`);
    must([...early, ...late].every((v) => v > 0.85 && v < 1.18), `в начале и в конце слой волны ничего не меняет: ${[...early, ...late].map((v) => v.toFixed(2)).join(', ')}`);
  },
  async осадки() {
    const r = await run('place=city&warm=0&weather=ливень', `${RAW}
      const lift = (a, b) => { let best = 0, at = 0; for (let d = -9; d <= 9; d++) { let q = 0; for (let j = 12; j < Y - 12; j++) for (let i = 0; i < X; i += 2) q += a.data[(j * X + i) * 4 + 3] * b.data[((j + d) * X + i) * 4 + 3]; if (q > best) { best = q; at = d; } } return at; };
      const falls = []; for (let i = 0; i < 6; i++) { const a = raw('fall'); step(0.05); falls.push(lift(a, raw('fall'))); step(0.11); }
      let onHero = 0, beside = 0, close = 0, wide = 0, nc = 0, nw = 0; at3.set(hero.x, 0.9, hero.z).project(cam); const hx = (at3.x + 1) * X / 2, hy = (at3.y + 1) * Y / 2, px = X / 26;
      for (let k = 0; k < 90; k++) { step(0.47); const f = raw('splash'); for (let a = -0.8; a <= 0.8; a += 0.08) for (let b = -0.8; b <= 0.8; b += 0.08) { if (a * a + b * b > 0.64) continue; onHero += f(hero.x + a, hero.z + b, 0.06)?.[3] ?? 0; for (const [x, z] of [[4, 0], [-4, 0], [3, 3], [-3, 3]]) beside += (f(hero.x + x + a, hero.z + z + b, 0.06)?.[3] ?? 0) / 4; } } for (let k = 0; k < 40; k++) { step(0.09); const g = raw('fall'); for (let j = 0; j < Y; j++) for (let i = 0; i < X; i++) { const d = Math.hypot(i - hx, j - hy) / px, v = g.data[(j * X + i) * 4 + 3]; if (d < 1.1) { close += v; nc++; } else if (d > 4 && d < 6) { wide += v; nw++; } } }
      return { falls, onHero, beside, close: close / nc, wide: wide / nw };`);
    const down = (r.falls as number[]).filter((v) => v < 0).length;
    must(down >= 5, `дождь падает вниз: сдвиг за 0,05 с ${String(r.falls)} точек`);
    must(n(r.beside) > 1 && n(r.onHero) < n(r.beside) * 0.02, `брызги вокруг героя есть (${n(r.beside).toFixed(1)}), на нём нет (${n(r.onHero).toFixed(2)})`);
    must(n(r.close) < n(r.wide) * 0.3 && n(r.wide) > 0, `капель перед героем меньше: ${(n(r.close) / n(r.wide)).toFixed(2)} от обычного`);
  },
  async цвета() {
    const gas = await run('place=swamp&warm=0', `${RAW} const f = raw('gas'), on = s.props.map((p) => { let q = 0, m = 0; for (let a = 0; a < 6.28; a += 0.1) for (let d = 0.3; d < 3; d += 0.15) { const v = f(p.x + Math.cos(a) * d, p.z + Math.sin(a) * d, 0.1); if (v) { q += v[3]; m++; } } return m > 200 ? q / m : -1; }).filter((v) => v >= 0), line = s.props.map((p) => { let top = 0; for (let a = 0; a < 6.28; a += 0.05) for (let d = 2.7; d < 3.1; d += 0.05) { const v = f(p.x + Math.cos(a) * d, p.z + Math.sin(a) * d, 0.1); if (v) top = Math.max(top, v[3]); } return top; }); return { on, line: Math.max(...line) };`);
    must((gas.on as number[]).length > 0 && (gas.on as number[]).every((v) => v > 0.04) && n(gas.line) > 0.08, `газ нарисован: облака ${(gas.on as number[]).map((v) => v.toFixed(2)).join(', ')}, граница ${n(gas.line).toFixed(2)}`);
    const tone = `const f = raw('tint', 1); let hue = 0, all = 0; for (let i = 0; i < f.data.length; i += 4) { const [a, b, c] = [f.data[i], f.data[i + 1], f.data[i + 2]]; all++; if (Math.max(a, b, c) > Math.min(a, b, c) * 1.12) hue++; } return { hue: hue / all };`;
    const aurora = await run('place=pass&warm=1', RAW + tone), rainbow = await run('place=mines&warm=1', `${RAW} s.env.sight = 1e9; step(0); ${tone}`);
    must(n(aurora.hue) > 0.25, `сияние перевала красит ${pc(aurora.hue)} кадра`);
    must(n(rainbow.hue) > 0.02, `радуга кристаллов красит ${pc(rainbow.hue)} кадра`);
  },
});
