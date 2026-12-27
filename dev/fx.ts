// Effect viewer. URL: ?warm=0|1&q=high|medium|low; still: no panel, shots are driven by fx-shot.ts
import type { Scheme } from '../src/view/fx/index.ts';
import type { Level } from '../src/view/render/quality.ts';
import type { ProbeData } from '../tools/perf/probe.ts';
import { CROWD, SCENES } from './fx-scenes.ts';
import { openStage } from './fx-stage.ts';

const Q = new URLSearchParams(location.search), canvas = document.querySelector('canvas')!, panel = document.querySelector<HTMLElement>('#panel')!;
const warm = Q.get('warm') === '1' ? 1 : 0, quality = (Q.get('q') ?? 'high') as Level;
const answer = await fetch(`../.cache/T02/probe-${warm}.json`);
if (!answer.ok) throw new Error('no scene: run node tools/perf/prepare.ts first');
const place = await answer.json() as ProbeData;
// The reference warm frame has no foes, their figures are in the cold one.
if (warm) { const cold = await (await fetch('../.cache/T02/probe-0.json')).json() as ProbeData; for (const n in cold.models) place.models[n] ??= cold.models[n]; }
const stage = openStage(canvas, { ...place, warm }, quality);
Object.assign(window, { __fx: { stage, SCENES, CROWD }, __ready: true });
if (Q.has('still')) panel.hidden = true; else live();

function live(): void {
  const how = { lessFlashes: false, lessMotion: false, scheme: 'plain' as Scheme, numbers: true }, out = document.createElement('pre'), all = { ...SCENES, 'all at once': { ...CROWD, shots: [60] } };
  let name = 'sword', last = performance.now(), since = last, n = 0, script = 0, slow = 1;
  const row = (title: string): HTMLElement => { const d = document.createElement('div'); d.append(title + ' '); panel.append(d); return d; };
  const list = document.createElement('select'); list.ariaLabel = 'Effect';
  for (const k of Object.keys(all)) list.add(new Option(k, k));
  const fit = (): void => { const k = devicePixelRatio; canvas.width = innerWidth * k; canvas.height = innerHeight * k; stage.view.resize(canvas.width, canvas.height); };
  const go = (): void => { stage.start(all[name as keyof typeof all], how); };
  list.onchange = () => { name = list.value; go(); };
  row('Effect').append(list);
  const flip = (title: string, f: (on: boolean) => void, on = false): void => { const b = document.createElement('button'); b.textContent = title; b.ariaPressed = String(on); b.onclick = () => { on = !on; b.ariaPressed = String(on); f(on); stage.fx.set(how); }; panel.append(b); };
  flip('Fewer flashes', (v) => { how.lessFlashes = v; }); flip('Less motion', (v) => { how.lessMotion = v; }); flip('Numbers', (v) => { how.numbers = v; }, true); flip('Slowly', (v) => { slow = v ? 0.2 : 1; });
  const scheme = document.createElement('select'); scheme.ariaLabel = 'Zone colors';
  for (const [k, t] of [['plain', 'Normal colors'], ['red-green', 'Red and green look alike'], ['blue-yellow', 'Blue and yellow look alike']]) scheme.add(new Option(t, k));
  scheme.onchange = () => { how.scheme = scheme.value as Scheme; stage.fx.set(how); };
  row('').append(scheme);
  const a = document.createElement('a'); a.href = `?warm=${1 - warm}&q=${quality}`; a.textContent = warm ? 'Cold world' : 'Warm world'; a.style.color = '#ffc46a'; panel.append(a, out);
  addEventListener('resize', fit); fit(); go();
  let clock = 0;
  const loop = (now: number): void => {
    clock += Math.min(0.05, (now - last) / 1000) * slow; last = now;
    const t0 = performance.now();
    if (clock > stage.time) stage.run(clock);
    script += performance.now() - t0;
    if (clock > stage.scene.shots.at(-1)! + 0.8) { go(); clock = 0; }
    stage.draw();
    if (++n && now - since > 700) { const s = stage.fx.stats(), v = stage.view.stats(); out.textContent = `${Math.round((n * 1000) / (now - since))} fps, combat and effects ${(script / n).toFixed(2)} ms\nparticles ${s.puffs}, zones ${s.zones}, drawings ${s.marks}\neffect calls ${s.calls}, total ${v.calls}`; n = 0; since = now; script = 0; }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
