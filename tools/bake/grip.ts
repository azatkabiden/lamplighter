// Отчёт хвата: node tools/bake/grip.ts [часть имени сцены] [номер/частей, чтобы считать параллельно: 0/3, 1/3, 2/3] [full: полный набор] [hard: без ткани, для подбора] [rough: вместо модели отрезки из HOLDS]
// [new: жесты, удары по герою, падения, отдых] [pairs: из каждого движения в каждое] [kinds: по видам] [json: для теста] [weapon=melee/sword] [family=sword: у легенды со своим именем] [offhand=ranged/bow] [body=hero/knight] [head=legend/armor/head]. Ни одной сцены это ошибка, а не чистый отчёт.
import { familyOf, HOLDS, take } from '../../src/view/hero/holds.ts';
import { movesOf } from '../../src/view/hero/moves.ts';
import type { Model } from '../../src/view/render/model.ts';
import { checkGrip, kinds, summary, type Things } from './check-grip.ts';
import { loadMoves } from './moves.ts';
import { rough } from './rough.ts';
import { gestureScenes, pairScenes, scenes } from './scenes.ts';
import { readBaked, targetOf } from './store.ts';

const fail = (why: string): never => { console.error(`✗ ${why}`); process.exit(1); };
const get = (n: string): Model => readBaked(targetOf(`models/${n}.model.ts`)) ?? fail(`нет готовой модели «${n}», сначала node tools/bake/run.ts ${n}`);
const args = process.argv.slice(2), given = (k: string): string | undefined => args.find((a) => a.startsWith(k + '='))?.slice(k.length + 1), held = given('weapon') ?? 'melee/hammer', family = given('family') ?? familyOf(held), hold = HOLDS[family] ?? fail(`нет хвата «${family}», есть: ${Object.keys(HOLDS).join(', ')}`);
await loadMoves();
// лук целиком в левой руке; у парного оружия во второй руке такая же вещь, если не названа другая
const left = given('offhand') ?? (hold.offhand ? held : undefined);
const bow = family === 'bow', sketch = args.includes('rough'), thing = (n: string): Model | null => (sketch ? rough(HOLDS[given('family') ?? familyOf(n)]) : get(n));
const things: Things = { weapon: bow ? null : thing(held), offhand: left ? thing(left) : null, lantern: get('hero/lantern'), body: get(given('body') ?? 'hero/body'), head: get(given('head') ?? 'hero/head'), item: get('hero/flask') };
const bare = args.filter((a) => !a.includes('=')), part = bare.map((a) => /^(\d+)\/(\d+)$/.exec(a)).find(Boolean), full = bare.includes('full'), want = bare.find((a) => !/^(\d+\/\d+|full|hard|rough|kinds|json|new|pairs)$/.test(a)) ?? '';
if (part && +part[1] >= +part[2]) fail(`часть ${part[0]}: счёт с нуля, последняя ${+part[2] - 1}/${part[2]}`);
const hits = movesOf(family).filter((m) => m.includes('.')), all = (bare.includes('pairs') ? pairScenes(hits, full ? 1 : 5) : (bare.includes('new') ? gestureScenes : scenes)(hits, full)).filter((s) => s.name.includes(want)), list = all.filter((_, i) => !part || i % +part[2] === +part[1]);
if (sketch) console.error('вещь грубая, из HOLDS: перед сдачей повторите с готовой моделью');
if (!list.length) fail(all.length ? `сцен всего ${all.length}, в части ${part![0]} пусто` : `ни одной сцены с «${want}» для ${held}`);
if (!hits.length) console.error(`у «${family}» нет ударов: проверяются стойка и общие движения`);
const r = checkGrip(things, list, (h) => take(h, family), !bare.includes('hard'));
// выходить сразу нельзя: длинный отчёт в трубу обрывается
if (bare.includes('json')) process.stdout.write(JSON.stringify({ frames: r.frames, problems: r.problems, worst: r.worst }));
else {
  for (const l of bare.includes('kinds') ? kinds(r) : summary(r)) console.log(l);
  console.log(Object.entries(r.worst).map(([k, v]) => `${k} ${v.toFixed(1)} (${r.where[k]})`).join('\n'));
  console.log(`сцен ${list.length}, кадров ${r.frames}, нарушений ${r.problems.length}`);
  if (r.problems.length) process.exitCode = 1;
}
