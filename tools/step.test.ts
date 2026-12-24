import assert from 'node:assert/strict';
import { test } from 'node:test';
import { emptyInput, quiet } from '../src/sim/examples/fight.ts';

/** Отдельный файл: check.ts гоняет замеры после остальных, когда машина свободна. */
test('шаг при 40 врагах не дольше 0,1 мс', async () => {
  const s = quiet(), i = emptyInput(), me = s.hero.actor();
  me.safeUntil = 1e9;
  for (let n = 0; n < 40; n++) s.ai.spawn(n % 3 ? 'shoroh' : 'plevun', (n % 8) * 2 - 8, Math.floor(n / 8) * 2 - 5).ai.state = 'chase';
  // Лучшая из серий: соседние процессы замедляют, но не ускоряют. Десять подряд, потом с передышкой, пока не выпадет спокойный миг.
  let best = 1e9;
  for (let k = 0; k < 40 && (k < 10 || best > 0.1); k++) {
    if (k >= 10) await new Promise((ok) => setTimeout(ok, 200));
    const from = performance.now();
    for (let n = 0; n < 600; n++) { i.moveX = n % 120 < 60 ? 1 : -1; s.step(i); }
    best = Math.min(best, (performance.now() - from) / 600);
  }
  assert.equal(s.w.actors.length, 41);
  console.log(`шаг ${best.toFixed(4)} мс`);
  assert.ok(best <= 0.1, `${best} мс`);
});
