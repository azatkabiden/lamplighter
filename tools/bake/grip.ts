// Отчёт хвата: node tools/bake/grip.ts [часть имени сцены | номер/частей, чтобы считать параллельно] [weapon=melee/sword] [body=hero/knight]
import { familyOf, HOLDS, take } from '../../src/view/hero/holds.ts';
import { movesOf } from '../../src/view/hero/moves.ts';
import { checkGrip, summary } from './check-grip.ts';
import { scenes } from './scenes.ts';
import { readBaked, targetOf } from './store.ts';

const get = (n: string): NonNullable<ReturnType<typeof readBaked>> => { const m = readBaked(targetOf(`models/${n}.model.ts`)); if (!m) throw new Error(`нет ${n}: сначала node tools/bake/run.ts`); return m; };
const args = process.argv.slice(2), given = (k: string, d: string): string => args.find((a) => a.startsWith(k + '='))?.slice(k.length + 1) ?? d, held = given('weapon', 'melee/hammer'), family = familyOf(held);
if (HOLDS[family]?.offhand) console.log('вещь в левой руке здесь не проверяется: смотрите её на снимках');
const things = { weapon: get(held), lantern: get('hero/lantern'), body: get(given('body', 'hero/body')), head: get('hero/head') };
const want = args.find((a) => !a.includes('=')) ?? '', part = /^(\d+)\/(\d+)$/.exec(want);
const list = scenes(movesOf(family).filter((m) => m.includes('.'))).filter((s, i) => (part ? i % +part[2] === +part[1] : s.name.includes(want))), r = checkGrip(things, list, (h) => take(h, family));
for (const l of summary(r)) console.log(l);
console.log(Object.entries(r.worst).map(([k, v]) => `${k} ${v.toFixed(1)}`).join('; '));
console.log(`сцен ${list.length}, кадров ${r.frames}, нарушений ${r.problems.length}`);
if (r.problems.length) process.exitCode = 1;
