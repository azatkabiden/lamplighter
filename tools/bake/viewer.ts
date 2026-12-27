// Preview page: dev/models.html. Any model, camera, light and frame-by-frame motion. The URL remembers the choice: ?who=hero&act=hammer.0&t=0.3&cam=hands&warm=1
import { CAMS, createStage, type Shot } from './stage.ts';

const Q = new URLSearchParams(location.search), canvas = document.querySelector('canvas')!, panel = document.querySelector<HTMLElement>('#panel')!, still = Q.has('still'), STEP = 1 / 60;
const shot: Shot = { who: Q.get('who') ?? 'hero', act: Q.get('act') ?? 'idle', t: +(Q.get('t') ?? 0), cam: Q.get('cam') ?? 'game', warm: +(Q.get('warm') ?? 0), turn: +(Q.get('turn') ?? 0), zoom: +(Q.get('zoom') ?? 1) };
const stage = await createStage(canvas, (Q.get('q') as 'high' | null) ?? 'high', '/models/', Q.has('bare'));
const size = (w: number, h: number): void => { const d = still ? 1 : devicePixelRatio; canvas.width = w * d; canvas.height = h * d; stage.view.resize(w * d, h * d); stage.camera.aspect = w / h; };

let at = -1, was = '';
/** Advance the motion to second t in even steps: same frame at any machine speed. */
function seek(t: number): void {
  const key = shot.who + shot.act;
  if (key !== was || t < at - 1e-6 || at < 0) { stage.subject.restart(shot.act); was = key; at = 0; }
  while (at < t - 1e-6) { const d = Math.min(STEP, t - at); at += d; stage.subject.step(shot.act, at, d); }
}
export type Viewer = { shot: Shot; size: typeof size; use: (who: string) => Promise<void>; frame: (o: Partial<Shot>) => void; total: (act: string) => number };
const viewer: Viewer = { shot, size, async use(who) { shot.who = who; await stage.use(who); was = ''; }, frame(o) { Object.assign(shot, o); seek(shot.t); stage.draw(shot, 0); stage.draw(shot, 0); stage.view.sync(); }, total: (act) => stage.subject.timing(act).total };
await viewer.use(shot.who);
size(+(Q.get('w') ?? innerWidth), +(Q.get('h') ?? innerHeight));

if (!still) {
  addEventListener('resize', () => size(innerWidth, innerHeight));
  const models = [...new Set(Object.keys(import.meta.glob('../../models/**/*.model.ts')).map((f) => f.replace(/^.*\/models\//, '').replace('.model.ts', '')))];
  let playing = true, speed = 1, last = performance.now();
  const el = <K extends keyof HTMLElementTagNameMap>(tag: K, text = ''): HTMLElementTagNameMap[K] => { const e = document.createElement(tag); e.textContent = text; return e; };
  const pick = (name: string, list: readonly string[], value: string, on: (v: string) => void): HTMLSelectElement => { const l = el('label', name), s = el('select'); for (const v of list) s.add(new Option(v, v, false, v === value)); s.onchange = () => { on(s.value); save(); }; l.append(s); panel.append(l); return s; };
  const save = (): void => { const p = new URLSearchParams(); for (const [k, v] of Object.entries(shot)) p.set(k, typeof v === 'number' ? String(+v.toFixed(3)) : v); history.replaceState(null, '', '?' + p); };
  const fill = (): void => { acts.replaceChildren(...stage.actsOf().map((v) => new Option(v, v, false, v === shot.act))); };
  pick('Who', ['hero', ...models.filter((m) => /^(melee|ranged)\//.test(m) && m !== 'melee/hammer').map((m) => 'hero:' + m), ...models], shot.who, async (v) => { await viewer.use(v); shot.act = 'idle'; shot.t = 0; fill(); });
  const acts = pick('Motion', [], shot.act, (v) => { shot.act = v; shot.t = 0; });
  pick('Camera', Object.keys(CAMS), shot.cam, (v) => { shot.cam = v; shot.turn = 0; shot.zoom = 1; });
  pick('Light', ['cold', 'warmth'], shot.warm ? 'warmth' : 'cold', (v) => { shot.warm = v === 'warmth' ? 1 : 0; });
  pick('Speed', ['1', '0.5', '0.25', '0.1'], '1', (v) => { speed = +v; });
  const time = el('input'), row = el('div'), info = el('pre'), play = el('button', 'Paused'), back = el('button', '−1 frame'), next = el('button', '+1 frame'), lab = el('label', 'Time');
  time.type = 'range'; time.min = '0'; time.step = String(STEP); row.id = 'row'; lab.append(time); row.append(play, back, next); panel.append(lab, row, info);
  const hold = (t: number): void => { playing = false; play.textContent = 'Play'; shot.t = Math.max(0, t); save(); };
  play.onclick = () => { playing = !playing; play.textContent = playing ? 'Paused' : 'Play'; };
  back.onclick = () => hold(shot.t - STEP); next.onclick = () => hold(shot.t + STEP); time.oninput = () => hold(+time.value);
  addEventListener('keydown', (e) => { if (e.target instanceof HTMLSelectElement) return; if (e.code === 'Space') { e.preventDefault(); play.click(); } if (e.key === ',') back.click(); if (e.key === '.') next.click(); });
  canvas.onpointermove = (e) => { if (e.buttons) { shot.turn -= e.movementX * 0.008; save(); } };
  canvas.onwheel = (e) => { e.preventDefault(); shot.zoom = Math.max(0.4, Math.min(8, shot.zoom * Math.exp(-e.deltaY * 0.001))); save(); };
  fill();
  let cpu = 0;
  const loop = (now: number): void => {
    requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - last) / 1000) * speed, m = stage.subject.timing(shot.act), end = m.total + 0.4;
    last = now;
    const a = performance.now();
    if (playing) { shot.t += dt; const loops = !['idle', 'walk', 'run', 'side', 'back', 'diagonal'].includes(shot.act); if (loops && shot.t > end) shot.t = 0; if (!loops && shot.t > 60) shot.t = 0; }
    seek(shot.t);
    stage.draw(shot, dt);
    cpu += (performance.now() - a - cpu) * 0.05;
    time.max = String(end); time.value = String(shot.t);
    const s = stage.view.stats();
    info.textContent = `${shot.t.toFixed(3)} s, contact ${m.touch.toFixed(3)}\nscript ${cpu.toFixed(2)} ms, calls ${s.calls}\nspace pause, , and . by frame,\nmouse rotates, wheel zooms`;
  };
  requestAnimationFrame(loop);
} else panel.hidden = true;
(window as unknown as { __viewer: Viewer }).__viewer = viewer;
