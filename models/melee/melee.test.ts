// Ближнее оружие: вид подключён, касание до кадра, хват годен у всех восьми семейств, обычных и редких.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { melee } from '../../src/data/weapons.ts';
import { Hero, type HeroInput } from '../../src/view/hero/body.ts';
import { Flail } from '../../src/view/hero/flail.ts';
import { HOLDS, take } from '../../src/view/hero/holds.ts';
import { MODELS } from '../../src/view/hero/stand.ts';
import { look } from '../../src/view/melee/index.ts';
import { AFTER_ROLL, beyond, CLOTH, gripRuns, isCloth, joined, text, type Known } from '../../tools/bake/grip-run.ts';
import { loadMoves } from '../../tools/bake/moves.ts';
import { readBaked, targetOf } from '../../tools/bake/store.ts';
import { heroTiming } from '../../tools/bake/timing.ts';

await loadMoves();
const IDS = Object.keys(melee), ALL = IDS.flatMap((id) => [id, `${id}-rare`]);
const model = (n: string): NonNullable<ReturnType<typeof readBaked>> => { const m = readBaked(targetOf(`models/${n}.model.ts`)); assert.ok(m, `нет ${n}: node tools/bake/run.ts`); return m; };

test('у каждого семейства обычный и редкий вид, модели испечены, инвентарь их знает', () => {
  assert.equal(IDS.length, 8);
  for (const id of IDS) for (const rare of [false, true]) {
    const l = look.weapons![rare ? `${id}.rare` : id], m = model(l.model!);
    assert.equal(l.model, `melee/${id}${rare ? '-rare' : ''}`); assert.equal(l.family, id); assert.ok(MODELS.has(l.model!), `${l.model} нет в MODELS`);
    assert.equal(!!l.offhand, !!HOLDS[id].offhand, `${id}: вещь во второй руке`);
    for (const p of [l.trail?.from, l.trail?.to, l.lamp?.at]) if (p) assert.ok(p[1] < 1.9 && p[1] > -0.2 && Math.abs(p[0]) < 0.75, `${id}: точка вне вещи`);
    assert.ok(m.points!.grip.every((v) => v === 0), `${id}: ладонь не в нуле`);
  }
});

/** Где бьющая часть в осях героя, самая дальняя из двух рук. У кадила это чаша. */
function path(id: string, n: number, fps: number): { t: number; at: number[] }[] {
  const h = new Hero(), T = heroTiming(`${id}.${n}`), flail = id === 'censer' ? new Flail() : null, i: HeroInput = { x: 0, z: 0, face: 0, vx: 0, vz: 0, act: null }, hit = model(`melee/${id}`).points!.hit, out: { t: number; at: number[] }[] = [];
  const tip = (w: { at: ArrayLike<number>; turn: ArrayLike<number> }): number[] => { const [x, y, z, q] = Array.from(w.turn), [a, b, c] = hit, t = [2 * (y * c - z * b), 2 * (z * a - x * c), 2 * (x * b - y * a)]; return [w.at[0] + a + q * t[0] + y * t[2] - z * t[1], w.at[1] + b + q * t[1] + z * t[0] - x * t[2], w.at[2] + c + q * t[2] + x * t[1] - y * t[0]]; };
  take(h, id); for (let k = 0; k < 40; k++) { h.update(i, 1 / 60); flail?.update(h, i, 1 / 60); }
  for (let k = 1; k <= T.total * fps; k++) {
    i.act = { id: `${id}.${n}`, t: k / fps, ...T }; h.update(i, 1 / fps); flail?.update(h, i, 1 / fps);
    const hands = flail ? [[...flail.nodes.at(-1)!]] : [tip(h.weapon), ...(HOLDS[id].offhand ? [tip(h.offhand)] : [])]; out.push({ t: k / fps - T.touch, at: hands.reduce((a, b) => (b[2] > a[2] ? b : a)) });
  }
  return out;
}
test('касание каждого удара до кадра: оружие уже перед врагом, а не в пути и не на отходе', () => {
  for (const id of IDS) melee[id as keyof typeof melee].hits.forEach((hit, n) => {
    assert.deepEqual(heroTiming(`${id}.${n}`), { touch: hit.time * melee[id as keyof typeof melee].touch, total: hit.time });
    for (const fps of [60, 120]) {
      const p = path(id, n, fps), k = p.reduce((a, b, j) => (Math.abs(b.t) < Math.abs(p[a].t) ? j : a), 0), now = p[k].at, far = Math.max(...p.map((q) => q.at[2])), name = `${id}.${n}, ${fps} к/с`;
      assert.ok(now[2] > 0.6 && now[2] >= far * 0.86, `${name}: в касание вынос ${now[2].toFixed(2)} из ${far.toFixed(2)} м`);
      assert.ok(Math.hypot(now[0], now[2]) < hit.reach && Math.abs(Math.atan2(now[0], now[2])) <= hit.arc / 2 + 1e-3, `${name}: оружие вне зоны удара`);
      // перед касанием оно летит, а не доплывает: размах виден
      let fast = 0; for (let j = Math.max(1, k - Math.round(0.09 * fps)); j <= k; j++) fast = Math.max(fast, Math.hypot(...[0, 1, 2].map((c) => p[j].at[c] - p[j - 1].at[c])) * fps);
      assert.ok(fast > 7, `${name}: удар вялый, ${fast.toFixed(1)} м/с`);
    }
  });
});
test('удары семейств разные: ни один путь не повторяет чужой', () => {
  const paths = IDS.map((id) => path(id, 0, 60).filter((_, k, a) => k % Math.ceil(a.length / 12) === 0).map((q) => q.at));
  for (let a = 0; a < IDS.length; a++) for (let b = a + 1; b < IDS.length; b++) { const n = Math.min(paths[a].length, paths[b].length); let far = 0; for (let k = 0; k < n; k++) far = Math.max(far, Math.hypot(...[0, 1, 2].map((c) => paths[a][k][c] - paths[b][k][c]))); assert.ok(far > 0.35, `${IDS[a]} и ${IDS[b]}: разница ${far.toFixed(2)} м`); }
});

// у чаши кадила в перекате и на бегу спиной редкие одиночные кадры касания, их видно только покадрово; топор «на ходу» бывает только в проверке: по данным (walk 0) он бьёт стоя; взгляд перчаток поднят на градус выше предела один кадр
const KNOWN: Known = [...AFTER_ROLL, [/^axe\.2 на ходу/, /рывок в мире/, 3, 0.102], [/^перекат из censer/, /^чаша сквозь head/, 2, 0.05], [/^перекат из censer/, /^чаша прыгнула/, 1, 41], [/^перекат/, /^чаша в земле/, 1, 0.02], [/назад влево/, /^чаша сквозь head/, 1, 0.014], [/^potion поверх переката/, /^взгляд/, 1, 32], [/^boost поверх переката/, /^левая рука: рывок/, 1, 0.15]];
/** Выстрел с этим в руках невозможен: в игре Drive.slot меняет вещь на дальнюю. У молота он проверен в grip-moves.test.ts. */
const real = (p: { scene: string }): boolean => !/выстрел/.test(p.scene);
/** Ткань мерим теми же пределами, что у молота. Глубже него только это: древко и коса держат обе руки высоко, накидка в кувырке закрывает затылок. */
const DEEPER: CLOTHS = [[/^ткань в head \(накидка\)/, 0.11], [/^кайма накидки сквозь шарф/, 0.05], [/^(thigh|shin|foot)\.[LR] сквозь плащ/, 0.045], [/^плащ сквозь накидку/, 0.03], [/^ткань в arm\.L \(шарф\)/, 0.103], [/^ткань в \S+ \(cloak[234]\)/, 0.208], [/^spine сквозь накидку/, 0.048]];
type CLOTHS = readonly (readonly [RegExp, number])[];

const hard = ALL.map((w) => [`weapon=melee/${w}`, 'hard']), fresh = IDS.filter((id) => id !== 'hammer').flatMap((id) => [0, 1].map((k) => [`weapon=melee/${id}`, 'new', 'hard', `${k}/2`])), cloth = IDS.filter((id) => id !== 'hammer').map((id) => [`weapon=melee/${id}`, '1/6']);
const runs = gripRuns([...cloth, ...hard, ...fresh]);
test('хват в стойке, беге, ударах, перекатах и переходах: обычные и редкие', async () => {
  const all = (await runs).slice(cloth.length, cloth.length + hard.length);
  all.forEach((r, k) => assert.ok(r.frames > 8000, `${ALL[k]}: кадров ${r.frames}`));
  assert.equal(all.map((r, k) => [ALL[k], text(beyond(r.problems, KNOWN))]).filter(([, t]) => t).join('\n'), '');
});
test('жесты, удары по герою и падения с каждым оружием', async () => {
  const all = (await runs).slice(cloth.length + hard.length);
  all.forEach((r, k) => assert.ok(r.frames > 12000, `${fresh[k]}: кадров ${r.frames}`));
  assert.equal(all.map((r, k) => [fresh[k][0], text(beyond(r.problems.filter(real), KNOWN))]).filter(([, t]) => t).join('\n'), '');
});
test('ткань с каждым оружием не глубже известного, новых видов нет', async () => {
  const r = joined((await runs).slice(0, cloth.length)), left = beyond(r.problems, KNOWN).filter((p) => !(isCloth(p) && ([...CLOTH.map(([w, , d]) => [w, d] as const), ...DEEPER].some(([w, d]) => w.test(p.what) && p.size <= d))));
  assert.ok(r.frames > 8000, `кадров ${r.frames}`); assert.equal(text(left), '');
});
