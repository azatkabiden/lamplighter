import assert from 'node:assert/strict';
import { test } from 'node:test';
import { emptyInput, quiet } from '../src/sim/examples/fight.ts';

/** Separate file: check.ts runs measurements after the rest, when the machine is free. */
test('a step with 40 foes takes no more than 0.1 ms', async () => {
  const s = quiet(), i = emptyInput(), me = s.hero.actor();
  me.safeUntil = 1e9;
  for (let n = 0; n < 40; n++) s.ai.spawn(n % 3 ? 'rustle' : 'spitter', (n % 8) * 2 - 8, Math.floor(n / 8) * 2 - 5).ai.state = 'chase';
  // Best of series: neighbor processes slow but don't speed up. Ten in a row, then with pauses until a calm moment comes.
  let best = 1e9;
  for (let k = 0; k < 40 && (k < 10 || best > 0.1); k++) {
    if (k >= 10) await new Promise((ok) => setTimeout(ok, 200));
    const from = performance.now();
    for (let n = 0; n < 600; n++) { i.moveX = n % 120 < 60 ? 1 : -1; s.step(i); }
    best = Math.min(best, (performance.now() - from) / 600);
  }
  assert.equal(s.w.actors.length, 41);
  console.log(`step ${best.toFixed(4)} ms`);
  assert.ok(best <= 0.1, `${best} ms`);
});
