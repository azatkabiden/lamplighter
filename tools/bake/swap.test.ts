// Смена оружия выстрелом и ударом (docs/GRIP.md): вещь в кулаке в тот же кадр, фонарь на месте за 0,1 с, снаряд идёт от точки вылета, хват годен. Все пары 8×5 в обе стороны.
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { test } from 'node:test';
import { promisify } from 'node:util';
import { HOLDS } from '../../src/view/hero/holds.ts';
import type { Problem, Report } from './check-grip.ts';
import { beyond, text, type Known } from './grip-run.ts';
import { ROOT } from './store.ts';
import { FAR, HOW, NEAR, swap } from './swap.probe.test.ts';

// отдельные процессы: пока миры играют здесь, хват считается рядом
const grips = Promise.all([0, 1].map(async (k) => JSON.parse((await promisify(execFile)(process.execPath, ['tools/bake/swap-grip.ts', `${k}/2`, 'json'], { cwd: ROOT, maxBuffer: 1 << 28 })).stdout) as Report));
grips.catch(() => {});
const FRAME = 1 / 60 + 1e-6;

test('новая вещь в кулаке в кадр выстрела или начала удара, прежней уже нет, фонарь у своего хозяина за 0,1 с', () => {
  for (const to of ['ranged', 'melee'] as const) for (const how of HOW) for (const near of NEAR) for (const away of FAR) {
    const { list } = swap(near, away, to, how, 14), name = `${to === 'ranged' ? `${near} → ${away}` : `${away} → ${near}`}, ${how}`, family = to === 'ranged' ? away : near, hook = HOLDS[family].base.hook === 1;
    // диск вылетел целиком: ладонь пуста, пока он летит
    if (family !== 'disc') { assert.ok(list.every((x) => x.new), `${name}: вещи нет в руке`); assert.ok(list[0].size >= 0.7 && list.find((x) => x.t > 0.05)!.size === 1, `${name}: вещь растёт ${list.map((x) => x.size.toFixed(2))}`); }
    assert.ok(list.every((x) => !x.old), `${name}: прежняя вещь ещё видна`);
    if (hook) assert.ok(list.filter((x) => x.t > 0.1).every((x) => x.hook < 0.004), `${name}: фонарь не на крюке ${list.map((x) => (x.hook * 1000).toFixed(0))}`);
    // бежит боком, лицом к прицелу: таз уносит крюк за спину, путь руки длиннее на кадр
    else assert.ok(list.some((x) => x.t < 0.1 + (how === 'бег' ? 3 : 2) * FRAME && x.palm < 0.02), `${name}: фонарь не в ладони ${list.map((x) => (x.palm * 1000).toFixed(0))}`);
    // сам он не прыгает: за кадр не дальше четверти метра в осях тела. Вне боя герой бежит лицом по ходу, и выстрел разворачивает его целиком
    const spots = list.map((x) => { const [, , , sin, cos] = x.root, dx = x.lamp[0] - x.root[0], dz = x.lamp[2] - x.root[2]; return [dx * cos - dz * sin, x.lamp[1], dx * sin + dz * cos]; });
    for (let k = 1; k < spots.length; k++) { const d = Math.hypot(...spots[k].map((v, n) => v - spots[k - 1][n])); assert.ok(d < 0.25, `${name}, кадр ${k}: фонарь прыгнул на ${d.toFixed(2)} м`); }
    if (how === 'покой') assert.ok(list.every((x) => x.tilt < 20), `${name}: фонарь наклонён ${list.map((x) => x.tilt.toFixed(0))}`);
    if (to === 'ranged' && away !== 'wand') { const shots = list.flatMap((x) => x.shots); assert.ok(shots.length > 0 && shots.every((d) => d < 0.02), `${name}: снаряд не от вещи, м: ${shots.map((d) => d.toFixed(2))}`); }
  }
});
/** Быстрый ход руки в первые 0,2 с: крюк и рукоять далеко, а времени 0,1 с. Поднимать нельзя. */
const KNOWN: Known = [
  [/./, /^левая рука: рывок, кисть/, 24, 0.193], [/→ scythe, бег боком/, /^фонарь на крюке наискось: в среднем/, 2, 12.3],
  [/после переката/, /^цепь сквозь fore\.R/, 2, 0.019], [/→ gloves, бег боком/, /^левая ладонь не на своём оружии/, 2, 0.005], [/→ spear, бег боком/, /^голова: рывок/, 1, 0.085], [/→ disc, и сразу перекат/, /^оружие сквозь arm\.R/, 1, 0.026],
];
test('хват при смене: пределы суставов, пальцы, ладонь на рукояти, вещи мимо тела', async () => {
  const all = await grips, problems: Problem[] = all.flatMap((r) => r.problems);
  assert.ok(all.reduce((a, r) => a + r.frames, 0) > 35000); assert.equal(text(beyond(problems, KNOWN)), '');
});
