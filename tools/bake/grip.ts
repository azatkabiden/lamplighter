// Отчёт хвата: node tools/bake/grip.ts [часть имени сцены] [номер/частей, чтобы считать параллельно] [full: полный набор] [kinds: по видам] [json: для теста] [weapon=melee/sword] [body=hero/knight]
import { familyOf, HOLDS, take } from '../../src/view/hero/holds.ts';
import { movesOf } from '../../src/view/hero/moves.ts';
import { checkGrip, kinds, summary } from './check-grip.ts';
import { scenes } from './scenes.ts';
import { readBaked, targetOf } from './store.ts';

const get = (n: string): NonNullable<ReturnType<typeof readBaked>> => { const m = readBaked(targetOf(`models/${n}.model.ts`)); if (!m) throw new Error(`нет ${n}: сначала node tools/bake/run.ts`); return m; };
const args = process.argv.slice(2), given = (k: string, d: string): string => args.find((a) => a.startsWith(k + '='))?.slice(k.length + 1) ?? d, held = given('weapon', 'melee/hammer'), family = familyOf(held);
if (HOLDS[family]?.offhand) console.log('вещь в левой руке здесь не проверяется: смотрите её на снимках');
const things = { weapon: get(held), lantern: get('hero/lantern'), body: get(given('body', 'hero/body')), head: get('hero/head') };
const bare = args.filter((a) => !a.includes('=')), part = bare.map((a) => /^(\d+)\/(\d+)$/.exec(a)).find(Boolean), full = bare.includes('full'), want = bare.find((a) => !/^(\d+\/\d+|full|kinds|json)$/.test(a)) ?? '';
const list = scenes(movesOf(family).filter((m) => m.includes('.')), full).filter((s) => s.name.includes(want)).filter((_, i) => !part || i % +part[2] === +part[1]), r = checkGrip(things, list, (h) => take(h, family));
// выходить сразу нельзя: длинный отчёт в трубу обрывается
if (bare.includes('json')) process.stdout.write(JSON.stringify({ frames: r.frames, problems: r.problems, worst: r.worst }));
else {
  for (const l of bare.includes('kinds') ? kinds(r) : summary(r)) console.log(l);
  console.log(Object.entries(r.worst).map(([k, v]) => `${k} ${v.toFixed(1)} (${r.where[k]})`).join('\n'));
  console.log(`сцен ${list.length}, кадров ${r.frames}, нарушений ${r.problems.length}`);
  if (r.problems.length) process.exitCode = 1;
}
