// Grip report: node tools/bake/grip.ts [part of scene name] [index/parts, to run in parallel: 0/3, 1/3, 2/3] [full: full set] [hard: no cloth, for tuning] [rough: segments from HOLDS instead of model]
// [new: gestures, hits on hero, falls, rest] [pairs: from each motion into each] [kinds: by kind] [json: for test] [weapon=melee/sword] [family=sword: for a legendary with own name] [offhand=ranged/bow] [body=hero/knight] [head=legend/armor/head]. No scenes is an error, not a clean report.
import { familyOf, HOLDS, take } from '../../src/view/hero/holds.ts';
import { movesOf } from '../../src/view/hero/moves.ts';
import type { Model } from '../../src/view/render/model.ts';
import { checkGrip, kinds, summary, type Things } from './check-grip.ts';
import { loadMoves } from './moves.ts';
import { rough } from './rough.ts';
import { gestureScenes, pairScenes, scenes } from './scenes.ts';
import { readBaked, targetOf } from './store.ts';

const fail = (why: string): never => { console.error(`✗ ${why}`); process.exit(1); };
const get = (n: string): Model => readBaked(targetOf(`models/${n}.model.ts`)) ?? fail(`no ready model “${n}”, first run node tools/bake/run.ts ${n}`);
const args = process.argv.slice(2), given = (k: string): string | undefined => args.find((a) => a.startsWith(k + '='))?.slice(k.length + 1), held = given('weapon') ?? 'melee/hammer', family = given('family') ?? familyOf(held), hold = HOLDS[family] ?? fail(`no grip “${family}”, there are: ${Object.keys(HOLDS).join(', ')}`);
await loadMoves();
// bow wholly in left hand; paired weapons have the same item in the second hand unless another is named
const left = given('offhand') ?? (hold.offhand ? held : undefined);
const bow = family === 'bow', sketch = args.includes('rough'), thing = (n: string): Model | null => (sketch ? rough(HOLDS[given('family') ?? familyOf(n)]) : get(n));
const things: Things = { weapon: bow ? null : thing(held), offhand: left ? thing(left) : null, lantern: get('hero/lantern'), body: get(given('body') ?? 'hero/body'), head: get(given('head') ?? 'hero/head'), item: get('hero/flask') };
const bare = args.filter((a) => !a.includes('=')), part = bare.map((a) => /^(\d+)\/(\d+)$/.exec(a)).find(Boolean), full = bare.includes('full'), want = bare.find((a) => !/^(\d+\/\d+|full|hard|rough|kinds|json|new|pairs)$/.test(a)) ?? '';
if (part && +part[1] >= +part[2]) fail(`part ${part[0]}: counting from zero, last ${+part[2] - 1}/${part[2]}`);
const hits = movesOf(family).filter((m) => m.includes('.')), all = (bare.includes('pairs') ? pairScenes(hits, full ? 1 : 5) : (bare.includes('new') ? gestureScenes : scenes)(hits, full)).filter((s) => s.name.includes(want)), list = all.filter((_, i) => !part || i % +part[2] === +part[1]);
if (sketch) console.error('the item is rough, from HOLDS: before handing in, repeat with the ready model');
if (!list.length) fail(all.length ? `scenes in total ${all.length}, part ${part![0]} is empty` : `not a single scene with “${want}” for ${held}`);
if (!hits.length) console.error(`“${family}” has no hits: checking the stance and common motions`);
const r = checkGrip(things, list, (h) => take(h, family), !bare.includes('hard'));
// can't exit at once: a long report into a pipe gets cut off
if (bare.includes('json')) process.stdout.write(JSON.stringify({ frames: r.frames, problems: r.problems, worst: r.worst }));
else {
  for (const l of bare.includes('kinds') ? kinds(r) : summary(r)) console.log(l);
  console.log(Object.entries(r.worst).map(([k, v]) => `${k} ${v.toFixed(1)} (${r.where[k]})`).join('\n'));
  console.log(`scenes ${list.length}, frames ${r.frames}, violations ${r.problems.length}`);
  if (r.problems.length) process.exitCode = 1;
}
