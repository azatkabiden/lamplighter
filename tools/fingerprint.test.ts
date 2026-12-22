import assert from 'node:assert/strict';
import { test } from 'node:test';
import { emptyInput, quiet } from '../src/sim/examples/fight.ts';
import { compare } from './fingerprint.ts';

test('10 минут боя: отпечаток в Node и Chromium одинаков', { timeout: 120000 }, async () => {
  const r = await compare(36000, 7);
  assert.equal(r.node.length, 60);
  assert.deepEqual(r.browser, r.node);
  assert.ok(r.kills > 100, `бой слишком вялый: ${r.kills}`);
});

test('шаг при 40 врагах не дольше 0,1 мс', () => {
  const s = quiet(), i = emptyInput(), me = s.hero.actor();
  me.safeUntil = 1e9;
  for (let n = 0; n < 40; n++) s.ai.spawn(n % 3 ? 'shoroh' : 'plevun', (n % 8) * 2 - 8, Math.floor(n / 8) * 2 - 5).ai.state = 'chase';
  // Лучший из десяти кусков: соседние процессы замедляют, но не ускоряют.
  let best = 1e9;
  for (let k = 0; k < 10; k++) {
    const from = performance.now();
    for (let n = 0; n < 600; n++) { i.moveX = n % 120 < 60 ? 1 : -1; s.step(i); }
    best = Math.min(best, (performance.now() - from) / 600);
  }
  assert.equal(s.w.actors.length, 41);
  console.log(`шаг ${best.toFixed(4)} мс`);
  assert.ok(best <= 0.1, `${best} мс`);
});
