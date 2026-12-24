import { hypot } from '../../core/math.ts';
import type { GroundKind, World5 } from '../../core/types.ts';
import type { PieceDef } from '../types.ts';
import { CELL, tag } from './format.ts';
import { flood, indexOf, slits, snap, snapAll, ways } from './raster.ts';
import { EDGE } from './place.ts';
import { blockOf, BODY, deadEnds, mouth, nooksOf, pieceRaster, REWARD_NEAR, REWARDS, road, survey, WIDE } from './survey.ts';

export const KINDS = [
  'start', 'rest', 'foe', 'chest', 'note', 'rescue', 'boss', 'beacon', 'descent',
  'secret', 'door', 'lever', 'deadlamp', 'track',
  'prop', 'zone', 'platform', 'path', 'lamp', 'decor', 'npc', 'block',
] as const;
export const SECRETS = ['crack', 'bush', 'lever', 'lamp', 'tracks', 'sound'] as const;
/** Сколько выходов нужно роли: лишние генератор закрывает. */
const EXITS = { fight: 2, passage: 2, fork: 3, special: 3, arena: 1 };
/** У каждого мира: сколько кусков какой роли. */
export const SET = { fight: 9, passage: 5, fork: 2, special: 3, arena: 2 };
const FOE_ROOM = 0.9;
const GROUNDS: GroundKind[] = ['floor', 'shallow', 'deep', 'pit', 'lava', 'ice', 'rail'];
/** Места, которые бывают только в своей роли: в чужой генератор их молча пропустит. */
const HOME: Record<string, PieceDef['role']> = { start: 'passage', boss: 'arena', beacon: 'arena', rescue: 'special' };
/** Подсказки и ключи секрета и вид, к которому они относятся. */
const KEYS: Record<string, string> = { lever: 'lever', deadlamp: 'lamp', track: 'tracks' };
type Spot = PieceDef['layouts'][number]['spots'][number];
const words = (s: Spot): string[] => (s.tags ?? []).filter((t) => !t.includes('='));

/** Ошибки куска простыми словами. Пустой список — кусок годен. */
export function validatePiece(p: PieceDef): string[] {
  const out: string[] = [], bad = (text: string): void => void out.push(`${p.id}: ${text}`);
  if (!p.id.startsWith(`${p.world}.`)) bad(`id начинается с имени мира: ${p.world}.…`);
  if (![24, 32, 40].includes(p.w) || ![24, 32].includes(p.d)) bad(`размер ${p.w}×${p.d}, а нужно 24, 32 или 40 на 24 или 32`);
  if (p.exits.length < EXITS[p.role] || p.exits.length > 4) bad(`выходов ${p.exits.length}, а для роли ${p.role} нужно от ${EXITS[p.role]} до 4`);
  p.exits.forEach((e, i) => {
    const flat = e.side === 'n' || e.side === 's', at = flat ? e.x : e.z, line = flat ? e.z : e.x;
    const edge = e.side === 'e' ? p.w : e.side === 's' ? p.d : 0;
    if (line !== edge || (at - CELL / 2) % CELL || at < 0 || at > (flat ? p.w : p.d)) bad(`выход ${i + 1} (${e.x},${e.z}) не посередине клетки 8 м на стороне ${e.side}`);
    if (e.width < 4 || e.width > 7) bad(`выход ${i + 1} шириной ${e.width}, а можно от 4 до 7 м`);
    if (p.exits.findIndex((o) => o.x === e.x && o.z === e.z) !== i) bad(`выход ${i + 1} повторяется`);
  });
  for (const { at: [x, z, x2, z2, thick] } of p.walls) {
    const r = thick / 2;
    if (!(thick > 0)) bad(`стена ${x},${z} ${x2},${z2} без толщины`);
    // Край куска сам стена в полметра наружу: дальше неё чужая сторона.
    if (Math.min(x, x2) - r < -EDGE || Math.min(z, z2) - r < -EDGE || Math.max(x, x2) + r > p.w + EDGE || Math.max(z, z2) + r > p.d + EDGE) bad(`стена ${x},${z} ${x2},${z2} торчит за край куска и сузит проход соседу`);
  }
  for (const g of p.grounds) {
    if (!(GROUNDS as string[]).includes(g.kind)) bad(`незнакомая земля «${g.kind}», есть: ${GROUNDS.join(', ')}`);
    if (!(g.at[2] > 0 && g.at[3] > 0)) bad(`земля ${g.kind} ${g.at[0]},${g.at[1]} без размера`);
  }
  if (!p.layouts.length) bad('нет ни одной расстановки');
  if (p.role === 'fight' && p.layouts.length !== 3) bad(`расстановок ${p.layouts.length}, а у боевого куска их 3`);
  if (out.length) return out;
  p.layouts.forEach((_, i) => validateLayout(p, i, (text) => bad(`расстановка ${i + 1}: ${text}`)));
  return out;
}

function validateLayout(p: PieceDef, layout: number, bad: (text: string) => void): void {
  const list = p.layouts[layout].spots, of = (kind: string) => list.filter((s) => s.kind === kind), at = (s: { x: number; z: number }): string => `${s.x},${s.z}`;
  for (const s of list) {
    if (!(KINDS as readonly string[]).includes(s.kind)) bad(`незнакомый вид места «${s.kind}»`);
    if (!(s.x >= 0 && s.x <= p.w && s.z >= 0 && s.z <= p.d)) bad(`${s.kind} ${at(s)} вне куска`);
    if (HOME[s.kind] && HOME[s.kind] !== p.role) bad(`${s.kind} ${at(s)}: бывает только в роли ${HOME[s.kind]}, а кусок ${p.role}`);
    if (['prop', 'zone', 'platform', 'block'].includes(s.kind) && !words(s).length) bad(`${s.kind} ${at(s)}: первой меткой нужен вид`);
    if (s.kind === 'foe') for (const t of s.tags ?? []) if (t !== 'far') bad(`foe ${at(s)}: незнакомая метка «${t}», есть только far`);
    for (const name of ['w', 'd', 'r', 'speed']) if (!(tag(s.tags, name, 1) > 0)) bad(`${s.kind} ${at(s)}: ${name} должно быть больше нуля`);
    if (s.kind === 'platform' && !of('path').some((q) => words(q).includes(words(s)[1]))) bad(`platform ${at(s)}: нет ни одной остановки path с меткой «${words(s)[1] ?? ''}»`);
    if (s.kind === 'path' && !of('platform').some((q) => words(s).includes(words(q)[1]))) bad(`path ${at(s)}: нет платформы с меткой «${words(s).join(' ')}»`);
    if (KEYS[s.kind] && !of('secret').some((q) => words(q).includes(KEYS[s.kind]))) bad(`${s.kind} ${at(s)}: нужен секрет «${KEYS[s.kind]}» в этой же расстановке`);
    for (const t of s.tags ?? []) if (t.includes('=') && Number.isNaN(tag([t], t.split('=')[0], 0))) bad(`${s.kind} ${at(s)}: метка ${t} не число`);
  }
  const { shut, mouths, wide } = survey(p, layout);
  for (const s of of('lamp')) if (shut.clear[indexOf(shut, s.x, s.z)] < 0.2) bad(`lamp ${at(s)} стоит в стене, постройке или воде`);
  for (const b of of('block').map(blockOf)) if (Math.min(b.x, b.x2) - b.r < -EDGE || Math.min(b.z, b.z2) - b.r < -EDGE || Math.max(b.x, b.x2) + b.r > p.w + EDGE || Math.max(b.z, b.z2) + b.r > p.d + EDGE) bad(`block ${at({ x: (b.x + b.x2) / 2, z: (b.z + b.z2) / 2 })} торчит за край куска`);
  p.exits.forEach((e, i) => {
    const open = pieceRaster(p, layout, [e]), edge = mouth(e, 0.25), k = snap(open, mouths[i].x, mouths[i].z, WIDE, 1.5);
    const go = flood(open, WIDE, k < 0 ? [] : [k]);
    if (go[indexOf(open, edge.x, edge.z)] < 0) bad(`выход ${i + 1} (${e.side}) завален: у края нужен проход 3 м`);
    p.exits.forEach((_, j) => { if (j > i && road(p, layout, i, j).length < 0) bad(`от выхода ${i + 1} до выхода ${j + 1} нет дороги шириной 3 м`); });
  });
  const main = wide(0), hero = flood(shut, 0.45, [...main.keys()].filter((k) => main[k] >= 0));
  // Щели ищем между стенами: сундук посреди поляны проход не сужает, а дорогу мимо него уже проверили выше.
  const bare = pieceRaster(p, layout, [], true, () => 0), from = snap(bare, mouths[0].x, mouths[0].z, WIDE, 1.5);
  for (const s of slits(bare, WIDE, 0.45, flood(bare, WIDE, from < 0 ? [] : [from])).slice(0, 4)) bad(`щель у ${s.x},${s.z}: герой пройдёт, тяжёлый враг нет. Расширь до 3 м или закрой`);

  // Сундук встаёт не всегда, поэтому каждый по одному и все вместе. На месте записки в Бездне тоже сундук.
  const boxes = list.filter((s) => ['chest', 'note', 'rescue'].includes(s.kind)), holes = new Map<string, string>();
  for (const set of [[], ...boxes.map((s) => [s]), boxes]) for (const h of nooksOf(p, layout, set)) if (!holes.has(at(h))) holes.set(at(h), set.length ? ` за ${set.map((s) => `${s.kind} ${at(s)}`).join(', ')}` : '');
  for (const [h, by] of holes) bad(`карман у ${h}${by}: герой протиснется, а врагам не дойти. Закрой щель или оставь проход от 1,5 м`);

  const reach = (s: { x: number; z: number }, min: number, r: number): boolean => snap(shut, s.x, s.z, min, r, hero) >= 0;
  for (const s of list) {
    if (['start', 'rest', 'boss', 'beacon', 'descent', 'platform'].includes(s.kind) && !reach(s, WIDE, 1.5)) bad(`${s.kind} ${at(s)}: нужно свободное место 3 м`);
    if (['chest', 'note', 'rescue', 'lever', 'deadlamp', 'npc'].includes(s.kind) && !reach(s, 0.45, 1.6)) bad(`${s.kind} ${at(s)}: герой не подойдёт`);
    if (s.kind === 'foe' && !(shut.clear[indexOf(shut, s.x, s.z)] >= FOE_ROOM && reach(s, FOE_ROOM, 0.8))) bad(`foe ${at(s)}: врагу тесно, нужен круг ${FOE_ROOM} м вдали от стен, построек и воды`);
  }
  if (['fight', 'fork', 'special'].includes(p.role) && of('foe').length < 8) bad(`мест для врагов ${of('foe').length}, нужно не меньше 8`);
  if (p.role === 'passage') for (const kind of ['start', 'rest']) if (of(kind).length !== 1) bad(`в проходе нужно одно место ${kind}: он бывает и входом, и привалом`);
  if (p.role === 'arena') for (const kind of ['boss', 'beacon']) if (of(kind).length !== 1) bad(`на арене нужно одно место ${kind}`);

  const secrets = of('secret'), door = of('door');
  if (secrets.length > 1) bad('в расстановке больше одного секрета');
  if (!secrets.length && door.length) bad('door бывает только вместе с secret');
  for (const s of secrets) {
    const kind = SECRETS.find((k) => s.tags?.includes(k));
    if (!kind) { bad(`секрет ${at(s)}: нужна метка вида: ${SECRETS.join(', ')}`); continue; }
    const need = { crack: 'door', lever: 'lever', lamp: 'deadlamp', tracks: 'track', bush: 'door', sound: '' }[kind];
    if (need && !of(need).length) bad(`секрет «${kind}» ${at(s)}: нет места ${need}`);
    if ((kind === 'lever' || kind === 'lamp') && !door.length) bad(`секрет «${kind}» ${at(s)}: нет двери door`);
    if (door.length) {
      if (reach(s, 0.45, 1)) bad(`секрет ${at(s)} виден и доступен без двери: закрой нишу`);
      const open = pieceRaster(p, layout, [], false), k = snap(open, mouths[0].x, mouths[0].z, BODY, 1.5);
      if (snap(open, s.x, s.z, BODY, 1, flood(open, BODY, k < 0 ? [] : [k])) < 0) bad(`секрет ${at(s)}: дверь открыта, а дороги нет`);
    } else if (!reach(s, BODY, 1)) bad(`секрет ${at(s)}: герой не подойдёт`);
  }
  const rewards = list.filter((s) => REWARDS.includes(s.kind));
  const said = new Set<string>();
  const legs: { name: string; cells: number[] }[] = [];
  // Проход бывает входом: тогда дорога идёт от места старта. На арене дорога кончается у стража.
  const point = list.find((s) => s.kind === (p.role === 'passage' ? 'start' : p.role === 'arena' ? 'boss' : ''));
  p.exits.forEach((_, i) => {
    if (point) { const at = snapAll(shut, point.x, point.z, WIDE, 2, wide(i)); legs.push({ name: `${point.kind}–${i + 1}`, cells: ways(flood(shut, WIDE, at), wide(i), at) }); }
    if (p.role !== 'arena') p.exits.forEach((__, j) => { if (j > i) legs.push({ name: `${i + 1}–${j + 1}`, cells: road(p, layout, i, j).cells }); });
  });
  for (const w of legs) {
    for (const e of deadEnds(shut, w.cells)) {
      const key = `${Math.floor(e.x / 6)},${Math.floor(e.z / 6)}`;
      if (said.has(key) || rewards.some((s) => hypot(s.x - e.x, s.z - e.z) <= REWARD_NEAR)) continue;
      said.add(key);
      bad(`тупик у ${e.x},${e.z} дальше 15 м от дороги ${w.name} и без награды: поставь рядом chest, note или secret`);
    }
  }
}

/** Набор мира целиком: сколько кусков каждой роли, повторы, и каждый кусок отдельно. */
export function validateWorld(world: World5, pieces: PieceDef[]): string[] {
  const out: string[] = [];
  for (const [role, need] of Object.entries(SET)) {
    const have = pieces.filter((p) => p.role === role).length;
    if (have !== need) out.push(`${world}: кусков ${role} ${have}, а нужно ${need}`);
  }
  pieces.forEach((p, i) => {
    if (p.world !== world) out.push(`${p.id}: мир ${p.world}, а лежит в ${world}`);
    if (pieces.findIndex((o) => o.id === p.id) !== i) out.push(`${p.id}: id повторяется`);
    out.push(...validatePiece(p));
  });
  const kinds = new Set(pieces.flatMap((p) => p.layouts.flatMap((l) => l.spots.filter((s) => s.kind === 'secret').flatMap((s) => s.tags ?? []))));
  for (const k of SECRETS) if (!kinds.has(k)) out.push(`${world}: нет ни одного секрета «${k}»`);
  return out;
}
