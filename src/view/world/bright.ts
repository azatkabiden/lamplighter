// Ближние огни без рывков. Мест мало, ламп много: место отдаётся другой лампе только погасшим. Без Three.

/** Полный переход, с. */
export const FADE = 0.45;
/** Новая лампа вытесняет старую, только если ближе хотя бы на столько метров: на границе выбор не дрожит. */
const HOLD = 0.8;

export type Slots = {
  /** Номер лампы в каждом месте, −1 пусто. */
  id: Int32Array;
  /** Сила 0…1, меняется плавно. */
  k: Float32Array;
  /** near(i): расстояние до лампы i, Infinity значит «не горит». snap: сразу, без перехода (новое место, новые лампы). */
  step: (count: number, near: (i: number) => number, dt: number, snap: boolean) => void;
};

export function makeSlots(size: number): Slots {
  const id = new Int32Array(size).fill(-1), k = new Float32Array(size), want = new Int32Array(size), far = new Float64Array(size);
  return {
    id, k,
    step(count, near, dt, snap) {
      let n = 0;
      for (let i = 0; i < count && size; i++) {
        let d = near(i);
        if (d === Infinity) continue;
        if (!snap && id.includes(i)) d -= HOLD;
        let at = n;
        while (at > 0 && far[at - 1] > d) at--;
        if (at >= size) continue;
        n = Math.min(n + 1, size);
        for (let q = n - 1; q > at; q--) { want[q] = want[q - 1]; far[q] = far[q - 1]; }
        want[at] = i;
        far[at] = d;
      }
      const go = snap ? 1 : dt / FADE;
      for (let s = 0; s < size; s++) {
        if (id[s] < 0) continue;
        const at = want.indexOf(id[s]), stay = at >= 0 && at < n;
        k[s] = Math.min(1, Math.max(0, k[s] + (stay ? go : -go)));
        if (!stay && k[s] === 0) id[s] = -1;
      }
      for (let w = 0; w < n; w++) {
        if (id.includes(want[w])) continue;
        const free = id.indexOf(-1);
        if (free < 0) break;
        id[free] = want[w];
        k[free] = snap ? 1 : 0;
      }
    },
  };
}
