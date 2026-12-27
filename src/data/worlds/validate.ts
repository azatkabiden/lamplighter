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
/** How many exits a role needs: the generator closes extras. */
const EXITS = { fight: 2, passage: 2, fork: 3, special: 3, arena: 1 };
/** Per world: how many pieces of which role. */
export const SET = { fight: 9, passage: 5, fork: 2, special: 3, arena: 2 };
const FOE_ROOM = 0.9;
const GROUNDS: GroundKind[] = ['floor', 'shallow', 'deep', 'pit', 'lava', 'ice', 'rail'];
/** Spots that exist only in their role: in another the generator silently skips them. */
const HOME: Record<string, PieceDef['role']> = { start: 'passage', boss: 'arena', beacon: 'arena', rescue: 'special' };
/** Secret hints and keys and the kind they belong to. */
const KEYS: Record<string, string> = { lever: 'lever', deadlamp: 'lamp', track: 'tracks' };
type Spot = PieceDef['layouts'][number]['spots'][number];
const words = (s: Spot): string[] => (s.tags ?? []).filter((t) => !t.includes('='));

/** Piece errors in plain words. Empty list — the piece is good. */
export function validatePiece(p: PieceDef): string[] {
  const out: string[] = [], bad = (text: string): void => void out.push(`${p.id}: ${text}`);
  if (!p.id.startsWith(`${p.world}.`)) bad(`id starts with the world name: ${p.world}.…`);
  if (![24, 32, 40].includes(p.w) || ![24, 32].includes(p.d)) bad(`size ${p.w}×${p.d}, but it must be 24, 32 or 40 by 24 or 32`);
  if (p.exits.length < EXITS[p.role] || p.exits.length > 4) bad(`exits ${p.exits.length}, but role ${p.role} needs from ${EXITS[p.role]} to 4`);
  p.exits.forEach((e, i) => {
    const flat = e.side === 'n' || e.side === 's', at = flat ? e.x : e.z, line = flat ? e.z : e.x;
    const edge = e.side === 'e' ? p.w : e.side === 's' ? p.d : 0;
    if (line !== edge || (at - CELL / 2) % CELL || at < 0 || at > (flat ? p.w : p.d)) bad(`exit ${i + 1} (${e.x},${e.z}) is not in the middle of an 8 m cell on side ${e.side}`);
    if (e.width < 4 || e.width > 7) bad(`exit ${i + 1} is ${e.width} wide, but 4 to 7 m is allowed`);
    if (p.exits.findIndex((o) => o.x === e.x && o.z === e.z) !== i) bad(`exit ${i + 1} is repeated`);
  });
  for (const { at: [x, z, x2, z2, thick] } of p.walls) {
    const r = thick / 2;
    if (!(thick > 0)) bad(`wall ${x},${z} ${x2},${z2} has no thickness`);
    // The piece edge is itself a half-meter wall outward: beyond it is the other side.
    if (Math.min(x, x2) - r < -EDGE || Math.min(z, z2) - r < -EDGE || Math.max(x, x2) + r > p.w + EDGE || Math.max(z, z2) + r > p.d + EDGE) bad(`wall ${x},${z} ${x2},${z2} sticks out past the piece edge and will narrow the neighbor's passage`);
  }
  for (const g of p.grounds) {
    if (!(GROUNDS as string[]).includes(g.kind)) bad(`unknown ground “${g.kind}”, there are: ${GROUNDS.join(', ')}`);
    if (!(g.at[2] > 0 && g.at[3] > 0)) bad(`ground ${g.kind} ${g.at[0]},${g.at[1]} has no size`);
  }
  if (!p.layouts.length) bad('not a single layout');
  if (p.role === 'fight' && p.layouts.length !== 3) bad(`layouts ${p.layouts.length}, but a combat piece has 3`);
  if (out.length) return out;
  p.layouts.forEach((_, i) => validateLayout(p, i, (text) => bad(`layout ${i + 1}: ${text}`)));
  return out;
}

function validateLayout(p: PieceDef, layout: number, bad: (text: string) => void): void {
  const list = p.layouts[layout].spots, of = (kind: string) => list.filter((s) => s.kind === kind), at = (s: { x: number; z: number }): string => `${s.x},${s.z}`;
  for (const s of list) {
    if (!(KINDS as readonly string[]).includes(s.kind)) bad(`unknown spot kind “${s.kind}”`);
    if (!(s.x >= 0 && s.x <= p.w && s.z >= 0 && s.z <= p.d)) bad(`${s.kind} ${at(s)} is outside the piece`);
    if (HOME[s.kind] && HOME[s.kind] !== p.role) bad(`${s.kind} ${at(s)}: only happens in role ${HOME[s.kind]}, but the piece is ${p.role}`);
    if (['prop', 'zone', 'platform', 'block'].includes(s.kind) && !words(s).length) bad(`${s.kind} ${at(s)}: the first tag must be a kind`);
    if (s.kind === 'foe') for (const t of s.tags ?? []) if (t !== 'far') bad(`foe ${at(s)}: unknown tag “${t}”, there is only far`);
    for (const name of ['w', 'd', 'r', 'speed']) if (!(tag(s.tags, name, 1) > 0)) bad(`${s.kind} ${at(s)}: ${name} must be greater than zero`);
    if (s.kind === 'platform' && !of('path').some((q) => words(q).includes(words(s)[1]))) bad(`platform ${at(s)}: not a single path stop with tag “${words(s)[1] ?? ''}”`);
    if (s.kind === 'path' && !of('platform').some((q) => words(s).includes(words(q)[1]))) bad(`path ${at(s)}: no platform with tag “${words(s).join(' ')}”`);
    if (KEYS[s.kind] && !of('secret').some((q) => words(q).includes(KEYS[s.kind]))) bad(`${s.kind} ${at(s)}: needs secret “${KEYS[s.kind]}” in this same layout`);
    for (const t of s.tags ?? []) if (t.includes('=') && Number.isNaN(tag([t], t.split('=')[0], 0))) bad(`${s.kind} ${at(s)}: tag ${t} is not a number`);
  }
  const { shut, mouths, wide } = survey(p, layout);
  for (const s of of('lamp')) if (shut.clear[indexOf(shut, s.x, s.z)] < 0.2) bad(`lamp ${at(s)} stands in a wall, a structure or water`);
  for (const b of of('block').map(blockOf)) if (Math.min(b.x, b.x2) - b.r < -EDGE || Math.min(b.z, b.z2) - b.r < -EDGE || Math.max(b.x, b.x2) + b.r > p.w + EDGE || Math.max(b.z, b.z2) + b.r > p.d + EDGE) bad(`block ${at({ x: (b.x + b.x2) / 2, z: (b.z + b.z2) / 2 })} sticks out past the piece edge`);
  p.exits.forEach((e, i) => {
    const open = pieceRaster(p, layout, [e]), edge = mouth(e, 0.25), k = snap(open, mouths[i].x, mouths[i].z, WIDE, 1.5);
    const go = flood(open, WIDE, k < 0 ? [] : [k]);
    if (go[indexOf(open, edge.x, edge.z)] < 0) bad(`exit ${i + 1} (${e.side}) is blocked: a 3 m passage is needed at the edge`);
    p.exits.forEach((_, j) => { if (j > i && road(p, layout, i, j).length < 0) bad(`no 3 m wide road from exit ${i + 1} to exit ${j + 1}`); });
  });
  const main = wide(0), hero = flood(shut, 0.45, [...main.keys()].filter((k) => main[k] >= 0));
  // Slits are sought between walls: a chest mid glade does not narrow a passage, and the road past it was checked above.
  const bare = pieceRaster(p, layout, [], true, () => 0), from = snap(bare, mouths[0].x, mouths[0].z, WIDE, 1.5);
  for (const s of slits(bare, WIDE, 0.45, flood(bare, WIDE, from < 0 ? [] : [from])).slice(0, 4)) bad(`slit at ${s.x},${s.z}: the hero will pass, a heavy foe won't. Widen it to 3 m or close it`);

  // A chest does not always appear, so each one alone and all together. A note spot is also a chest in the Abyss.
  const boxes = list.filter((s) => ['chest', 'note', 'rescue'].includes(s.kind)), holes = new Map<string, string>();
  for (const set of [[], ...boxes.map((s) => [s]), boxes]) for (const h of nooksOf(p, layout, set)) if (!holes.has(at(h))) holes.set(at(h), set.length ? ` behind ${set.map((s) => `${s.kind} ${at(s)}`).join(', ')}` : '');
  for (const [h, by] of holes) bad(`pocket at ${h}${by}: the hero can squeeze in, but foes can't reach. Close the slit or leave a passage of at least 1.5 m`);

  const reach = (s: { x: number; z: number }, min: number, r: number): boolean => snap(shut, s.x, s.z, min, r, hero) >= 0;
  for (const s of list) {
    if (['start', 'rest', 'boss', 'beacon', 'descent', 'platform'].includes(s.kind) && !reach(s, WIDE, 1.5)) bad(`${s.kind} ${at(s)}: 3 m of free space is needed`);
    if (['chest', 'note', 'rescue', 'lever', 'deadlamp', 'npc'].includes(s.kind) && !reach(s, 0.45, 1.6)) bad(`${s.kind} ${at(s)}: the hero can't get close`);
    if (s.kind === 'foe' && !(shut.clear[indexOf(shut, s.x, s.z)] >= FOE_ROOM && reach(s, FOE_ROOM, 0.8))) bad(`foe ${at(s)}: the foe is cramped, a circle of ${FOE_ROOM} m away from walls, structures and water is needed`);
  }
  if (['fight', 'fork', 'special'].includes(p.role) && of('foe').length < 8) bad(`foe spots ${of('foe').length}, at least 8 needed`);
  if (p.role === 'passage') for (const kind of ['start', 'rest']) if (of(kind).length !== 1) bad(`a passage needs one ${kind} spot: it serves as both entrance and campfire`);
  if (p.role === 'arena') for (const kind of ['boss', 'beacon']) if (of(kind).length !== 1) bad(`an arena needs one ${kind} spot`);

  const secrets = of('secret'), door = of('door');
  if (secrets.length > 1) bad('more than one secret in the layout');
  if (!secrets.length && door.length) bad('door only comes together with secret');
  for (const s of secrets) {
    const kind = SECRETS.find((k) => s.tags?.includes(k));
    if (!kind) { bad(`secret ${at(s)}: a kind tag is required: ${SECRETS.join(', ')}`); continue; }
    const need = { crack: 'door', lever: 'lever', lamp: 'deadlamp', tracks: 'track', bush: 'door', sound: '' }[kind];
    if (need && !of(need).length) bad(`secret “${kind}” ${at(s)}: no spot ${need}`);
    if ((kind === 'lever' || kind === 'lamp') && !door.length) bad(`secret “${kind}” ${at(s)}: no door`);
    if (door.length) {
      if (reach(s, 0.45, 1)) bad(`secret ${at(s)} is visible and reachable without the door: close the niche`);
      const open = pieceRaster(p, layout, [], false), k = snap(open, mouths[0].x, mouths[0].z, BODY, 1.5);
      if (snap(open, s.x, s.z, BODY, 1, flood(open, BODY, k < 0 ? [] : [k])) < 0) bad(`secret ${at(s)}: the door is open, but there is no road`);
    } else if (!reach(s, BODY, 1)) bad(`secret ${at(s)}: the hero can't get close`);
  }
  const rewards = list.filter((s) => REWARDS.includes(s.kind));
  const said = new Set<string>();
  const legs: { name: string; cells: number[] }[] = [];
  // A passage may be the entrance: then the road goes from the start spot. In an arena the road ends at the guardian.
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
      bad(`dead end at ${e.x},${e.z} more than 15 m from the road ${w.name} and without a reward: put a chest, note or secret nearby`);
    }
  }
}

/** A world's whole set: how many pieces of each role, repeats, and each piece alone. */
export function validateWorld(world: World5, pieces: PieceDef[]): string[] {
  const out: string[] = [];
  for (const [role, need] of Object.entries(SET)) {
    const have = pieces.filter((p) => p.role === role).length;
    if (have !== need) out.push(`${world}: pieces ${role} ${have}, but ${need} needed`);
  }
  pieces.forEach((p, i) => {
    if (p.world !== world) out.push(`${p.id}: world ${p.world}, but it lies in ${world}`);
    if (pieces.findIndex((o) => o.id === p.id) !== i) out.push(`${p.id}: id is repeated`);
    out.push(...validatePiece(p));
  });
  const kinds = new Set(pieces.flatMap((p) => p.layouts.flatMap((l) => l.spots.filter((s) => s.kind === 'secret').flatMap((s) => s.tags ?? []))));
  for (const k of SECRETS) if (!kinds.has(k)) out.push(`${world}: not a single secret “${k}”`);
  return out;
}
