// F3 frame counter: how long a frame takes, how much of it the script computes, what the GPU draws.
interface Drawn { calls: number; triangles: number }

/** Average and worst over an interval. */
export function tally(list: readonly number[]): { mean: number; worst: number } {
  let sum = 0, worst = 0;
  for (const v of list) { sum += v; worst = Math.max(worst, v); }
  return { mean: list.length ? sum / list.length : 0, worst };
}
const ms = (v: number): string => v.toFixed(1);
export const lines = (frames: readonly number[], scripts: readonly number[], d: Drawn): string => {
  const f = tally(frames), s = tally(scripts);
  return [`frame ${ms(f.mean)} ms, worst ${ms(f.worst)}, ${f.mean ? Math.round(1000 / f.mean) : 0} fps`, `script ${ms(s.mean)} ms, worst ${ms(s.worst)}`, `calls ${d.calls}`, `triangles ${Math.round(d.triangles / 1000)}K`].join('\n');
};

export function makeMeter(place: HTMLElement = document.body) {
  const box = document.createElement('pre'), frames: number[] = [], scripts: number[] = [];
  box.style.cssText = 'position:fixed;left:12px;bottom:12px;z-index:9000;margin:0;padding:8px 12px;font:13px/1.45 ui-monospace,Menlo,monospace;color:#f3e3c3;background:rgba(20,15,12,.78);border-radius:6px;pointer-events:none';
  box.hidden = true;
  place.append(box);
  let last = 0, since = 0;
  addEventListener('keydown', (e) => { if (e.code !== 'F3') return; e.preventDefault(); if (!e.repeat) { box.hidden = !box.hidden; last = 0; frames.length = scripts.length = 0; } });
  return {
    /** now: frame time, script: how long the script computed it, ms. */
    frame(now: number, script: number, drawn: () => Drawn): void {
      if (box.hidden) return;
      if (last) { frames.push(now - last); scripts.push(script); } else since = now;
      last = now;
      if (now - since < 500 || !frames.length) return;
      box.textContent = lines(frames, scripts, drawn());
      since = now; frames.length = scripts.length = 0;
    },
  };
}
