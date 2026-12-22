// Страница пробы: вид, переключатели, замер. Параметры адреса: shot=0|1, q=low|medium|high, w, h, crowd, still=1 (без панели).
import * as THREE from 'three';
import { buildProbe, type Probe, type ProbeData } from './probe.ts';
import { benchmark, NAMES, OFF, report, type BenchRow } from './bench.ts';
import { DEPTH_GLSL, LAYER_GLSL } from '../../src/view/render/glsl.ts';
import { QUALITY, SIMPLIFY, type Level, type Quality } from '../../src/view/render/quality.ts';

const Q = new URLSearchParams(location.search);
const canvas = document.querySelector('canvas')!, panel = document.querySelector<HTMLElement>('#panel')!;
type Global = { __PROBE?: (shot: number) => Promise<ProbeData>; __probe?: unknown };
const g = window as unknown as Global;
const load = g.__PROBE ?? (async (shot: number): Promise<ProbeData> => {
  const r = await fetch(`../.cache/T02/probe-${shot}.json`);
  if (!r.ok) throw new Error('нет сцены: сначала node tools/perf/prepare.ts');
  return r.json() as Promise<ProbeData>;
});

let probe: Probe, level = (Q.get('q') ?? 'high') as Level, quality: Quality = QUALITY[level], crowd = +(Q.get('crowd') ?? 0), running = !Q.has('still');
function size(): [number, number] {
  return [+(Q.get('w') ?? 0) || Math.round(innerWidth * devicePixelRatio), +(Q.get('h') ?? 0) || Math.round(innerHeight * devicePixelRatio)];
}
function fit(): void {
  const [w, h] = size();
  probe.camera.aspect = w / h;
  probe.camera.updateProjectionMatrix();
  probe.view.resize(w, h);
}
async function open(shot: number): Promise<void> {
  probe?.view.dispose();
  probe = buildProbe(canvas, await load(shot), quality);
  probe.setCrowd(crowd);
  fit();
  Object.assign(g, { __probe: { get probe() { return probe; }, open, QUALITY, SIMPLIFY, OFF, THREE, LAYER_GLSL, DEPTH_GLSL, benchmark: (series: number, names: string) => benchmark(probe, size(), undefined, series, 0, names) } });
}
await open(+(Q.get('shot') ?? 0));
addEventListener('resize', fit);

if (running) buildPanel(); else { panel.hidden = true; probe!.frame(0); }

function buildPanel(): void {
  const out = document.createElement('pre'), fps = document.createElement('div');
  const button = (text: string, f: () => void): HTMLButtonElement => { const b = document.createElement('button'); b.textContent = text; b.onclick = f; panel.append(b); return b; };
  const start = button('Замерить скорость', () => { void run(); });
  button('Ночь и бой', () => { void open(0); });
  button('День и покой', () => { void open(1); });
  const list = document.createElement('select');
  list.ariaLabel = 'Качество';
  list.add(new Option('Авто', 'auto'));
  for (const [k, t] of [['high', 'Высокое'], ['medium', 'Среднее'], ['low', 'Низкое']]) list.add(new Option(t, k, false, k === level));
  list.onchange = async () => {
    if (list.value === 'auto') {
      running = false;
      const r = await probe.view.auto(() => probe.frame(1, 1 / 60));
      quality = QUALITY[r.level];
      out.textContent = `Авто выбрало: ${NAMES[r.level]}\n` + Object.entries(r.ms).map(([k, ms]) => `${ms.toFixed(1)} мс  ${NAMES[k as Level]}`).join('\n');
      running = true;
      return;
    }
    level = list.value as Level; quality = QUALITY[level]; probe.view.setQuality(quality);
  };
  panel.append(list);
  const box = document.createElement('label'), check = document.createElement('input');
  check.type = 'checkbox';
  check.checked = crowd > 0;
  check.onchange = () => { crowd = check.checked ? 40 : 0; probe.setCrowd(crowd); };
  box.append(check, ' толпа из 40 врагов');
  panel.append(box, fps, out);
  let last = performance.now(), shown = last, frames = 0;
  const tick = (now: number): void => {
    requestAnimationFrame(tick);
    if (!running || document.hidden) { last = now; return; }
    const t = now / 1000, sway = Math.sin(t * 0.5) * 1.5;
    probe.camera.position.set(probe.home.x + sway, probe.home.y, probe.home.z);
    probe.frame(t, Math.min(0.05, (now - last) / 1000));
    last = now;
    frames++;
    if (now - shown > 1000) { const s = probe.view.stats(); fps.textContent = `${Math.round((frames * 1000) / (now - shown))} кадров/с, ${s.calls} вызовов, ${(s.triangles / 1e6).toFixed(2)} млн треугольников`; frames = 0; shown = now; }
  };
  requestAnimationFrame(tick);
  async function run(): Promise<void> {
    running = false;
    start.disabled = true;
    const keep = [crowd, quality] as const, rows: BenchRow[] = [];
    const [w, h] = size();
    // сначала условие бюджета, затем то, что на экране сейчас
    for (const s of [[2560, 1440], [w, h]] as [number, number][]) {
      if (rows.length && s[0] === 2560 && s[1] === 1440) continue; // экран и есть 2560×1440
      rows.push(...(await benchmark(probe, s, (r) => { out.textContent = report([...rows, ...r], navigator.userAgent, probe.view); })));
    }
    probe.setCrowd(keep[0]);
    probe.view.setQuality(keep[1]);
    fit();
    out.textContent = report(rows, navigator.userAgent, probe.view);
    start.disabled = false;
    running = true;
  }
}
