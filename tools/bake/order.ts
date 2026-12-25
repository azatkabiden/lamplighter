// Порядок граней: соседние идут подряд, и видеокарта не считает одну и ту же точку заново. Вид от порядка не зависит.
import type { Group } from '../../src/view/render/model.ts';

/** Столько последних точек видеокарта помнит с запасом. */
const KEEP = 16;

/** Обходим сетку веером вокруг точки, следующей берём соседку, которая ещё в памяти (Sander, Nehab, Barczak, 2007). */
export function orderIndex(g: Group): Group['index'] {
  const idx = g.index, n = g.position.length / 4, count = idx.length / 3, live = new Uint32Array(n + 1), start = new Uint32Array(n + 1);
  for (const v of idx) live[v]++;
  for (let i = 0; i < n; i++) start[i + 1] = start[i] + live[i];
  const fill = start.slice(), faces = new Uint32Array(idx.length);
  for (let i = 0; i < idx.length; i++) faces[fill[idx[i]]++] = Math.floor(i / 3);
  const out = idx.slice(), done = new Uint8Array(count), when = new Int32Array(n), back: number[] = [];
  let at = 0, now = KEEP + 1, next = 0, hub = 0;
  while (hub >= 0) {
    const ring: number[] = [];
    for (let i = start[hub]; i < start[hub + 1]; i++) {
      const t = faces[i];
      if (done[t]) continue;
      done[t] = 1;
      for (let k = 0; k < 3; k++) {
        const v = idx[t * 3 + k];
        out[at++] = v; ring.push(v); back.push(v); live[v]--;
        if (now - when[v] > KEEP) when[v] = now++;
      }
    }
    hub = -1;
    let best = -1;
    for (const v of ring) if (live[v]) {
      const age = now - when[v], rank = age + 2 * live[v] <= KEEP ? age : 0; // её веер ещё поместится в память
      if (rank > best) { best = rank; hub = v; }
    }
    while (hub < 0 && back.length) { const v = back.pop()!; if (live[v]) hub = v; }
    while (hub < 0 && next < n) { if (live[next]) hub = next; next++; }
  }
  return out;
}
