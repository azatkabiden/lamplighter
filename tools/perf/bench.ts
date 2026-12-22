// Встроенный замер: серия кадров, после неё ждём видеокарту и делим время. Серия длинная, поэтому ожидание почти не искажает.
import type { View } from '../../src/view/render/index.ts';
import { QUALITY, SIMPLIFY, TARGET, type Level, type Quality } from '../../src/view/render/quality.ts';
import type { Probe } from './probe.ts';

export type BenchRow = { size: string; name: string; ms: number; spread: number; cpu: number; calls: number; triangles: number };
export const NAMES: Record<Level, string> = { high: 'Высокое', medium: 'Среднее', low: 'Низкое' };

export const median = (a: number[]): number => { const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
/** Чего нет в списке упрощений, но цену знать полезно. */
export const OFF: Record<string, Partial<Quality>> = { 'сглаживание 2× вдобавок': { msaa: 2 }, 'без FXAA': { fxaa: false }, 'без свечения': { bloom: false }, 'без тени фонаря': { lanternSize: 0 }, 'без рельефа и бликов': { detail: 0 }, 'тень солнца одной выборкой': { sunTaps: 1 } };
/** Разброс серий, при котором число не засчитывается. */
const BUSY = 0.25;
const pause = (): Promise<void> => new Promise((ok) => setTimeout(ok, 30));

/** Среднее время кадра: медиана серий и разброс между ними. */
export async function timeFrames(probe: Probe, series = 5, target = 250): Promise<{ ms: number; spread: number; cpu: number }> {
  const { view, camera, home } = probe;
  let n = 0;
  const draw = (count: number): number => {
    let cpu = 0;
    const t0 = performance.now();
    for (let i = 0; i < count; i++) {
      n++;
      camera.position.set(home.x + Math.sin(n * 0.02) * 1.2, home.y, home.z); // камера идёт, как в игре: трава и тени обновляются
      probe.frame(n / 60, 1 / 60);
      cpu += view.stats().cpu;
    }
    view.sync();
    cpuTotal = cpu / count;
    return (performance.now() - t0) / count;
  };
  let cpuTotal = 0;
  draw(4); // сборка шейдеров и первая тень в счёт не идут
  const once = draw(2), per = Math.max(2, Math.min(60, Math.round(target / once))), times: number[] = [], cpus: number[] = [];
  for (let i = 0; i < series; i++) { times.push(draw(per)); cpus.push(cpuTotal); await pause(); }
  const ms = median(times);
  return { ms, spread: (Math.max(...times) - Math.min(...times)) / ms, cpu: median(cpus) };
}

export async function benchmark(probe: Probe, [w, h]: [number, number], progress: (r: BenchRow[]) => void = () => {}, series = 5, target = 250, names = ''): Promise<BenchRow[]> {
  const rows: BenchRow[] = [], { view } = probe;
  const one = async (name: string, q: Quality): Promise<void> => {
    if (!name.includes(names)) return;
    view.setQuality(q);
    view.resize(w, h);
    let t = await timeFrames(probe, series, target);
    if (t.spread > BUSY) t = await timeFrames(probe, series, target); // что-то мешало: ещё одна попытка
    const s = view.stats();
    rows.push({ size: `${w}×${h}`, name, ...t, calls: s.calls, triangles: s.triangles });
    progress(rows);
  };
  probe.camera.aspect = w / h;
  probe.camera.updateProjectionMatrix();
  probe.setCrowd(40);
  for (const l of ['high', 'medium', 'low'] as Level[]) await one(NAMES[l], QUALITY[l]);
  for (const s of SIMPLIFY) await one('Высокое, ' + s.name, { ...QUALITY.high, ...s.set(QUALITY.high) });
  for (const [name, off] of Object.entries(OFF)) await one('Высокое, ' + name, { ...QUALITY.high, ...off });
  probe.setCrowd(0);
  await one('Высокое, без толпы', QUALITY.high);
  probe.camera.position.copy(probe.home);
  return rows;
}

export function report(rows: BenchRow[], agent: string, view: View): string {
  const gl = view.renderer.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info');
  const lines = [String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : ''), agent, `Цель: Высокое ≤ ${TARGET.smooth} мс при 2560×1440, Среднее ≤ 4.5 мс`];
  let size = '';
  for (const r of rows) {
    if (r.size !== size) { lines.push('', `${(size = r.size)}, толпа 40, мс на кадр (разброс, скрипт)`); }
    lines.push(`${r.ms.toFixed(2).padStart(7)}  ±${Math.round(r.spread * 50)}%  ${r.cpu.toFixed(1)}  ${r.name}${r.spread > BUSY ? '  ← ненадёжно, видеокарта занята' : ''}`);
  }
  return lines.join('\n');
}
