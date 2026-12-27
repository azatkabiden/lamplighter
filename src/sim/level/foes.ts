import { round } from '../../core/math.ts';
import { chance, int, range } from '../../core/rng.ts';
import type { RngState } from '../../core/rng.ts';
import type { FoeDef } from '../../data/types.ts';
import { FOES, LEVEL } from '../../data/rules.ts';
import { shuffle } from './frame.ts';

/** How many of each per level. rare: kind multiplier: "Iron" doubles shieldbearers. */
export interface Budget { small: number; normal: number; heavy: number; elites: number; rare: Record<string, number>; easyStart: boolean }
export interface Wave { room: number; wave: number; mood: Mood; foes: { id: string; elite: boolean }[] }
/** Fight mood: light, crowd, kind combo, elite. */
type Mood = 'light' | 'crowd' | 'mix' | 'elite';

const MOODS: Record<string, Mood[]> = { fight: ['light', 'crowd', 'mix'], fork: ['light', 'mix', 'crowd'], danger: ['mix', 'crowd', 'elite'], special: ['crowd', 'mix', 'elite'], elite: ['light', 'elite', 'mix'] };
/** How much more eagerly the fight takes small and normal. */
const TASTE: Record<Mood, { small: number; normal: number }> = { light: { small: 5, normal: 1.5 }, crowd: { small: 8, normal: 1.5 }, mix: { small: 3.5, normal: 4 }, elite: { small: 3, normal: 2.5 } };

/** No heavies in the marshes and pass: the same weight and foe count are filled with normals. */
function light(b: Budget): Budget {
  const swap = round((b.heavy * 2) / 3);
  return { ...b, heavy: 0, normal: b.normal + b.heavy + swap, small: b.small - swap };
}

/** Split the foe quota into fights: 6–12 per fight, 2–3 fights per piece, at most four kinds. */
export function plan(rng: RngState, roles: readonly string[], foes: readonly FoeDef[], budget: Budget): Wave[] {
  const b = foes.some((f) => f.weight === 'heavy') ? budget : light(budget);
  const rooms = roles.map((_, i) => i).filter((i) => MOODS[roles[i]]);
  if (!rooms.length) return [];
  const [least, most] = LEVEL.fight, sum = b.small + b.normal + b.heavy + b.elites;
  const [few, many] = LEVEL.waves;
  // About eight foes a fight: fewer is boring, more is crowded.
  const want = Math.max(rooms.length * few, Math.min(rooms.length * many, round(sum / 7.8)));
  const extra = new Set(shuffle(rng, rooms).slice(0, want - rooms.length * few));
  let fights = 0;
  const waves: (Wave & { small: number; normal: number; heavy: number; elites: number })[] = rooms.flatMap((room) => {
    const start = roles[room] === 'fight' ? Math.min(1, fights++) : 0, moods = MOODS[roles[room]];
    return Array.from({ length: extra.has(room) ? many : few }, (_, i) => ({ room, wave: i + 1, mood: moods[Math.min(moods.length - 1, i + start)], foes: [], small: 0, normal: 0, heavy: 0, elites: 0 }));
  });
  const size = (w: (typeof waves)[number]): number => w.small + w.normal + w.heavy + w.elites;
  const best = (list: typeof waves, cost: (w: (typeof waves)[number]) => number): (typeof waves)[number] => {
    const open = list.filter((w) => size(w) < most), from = open.length ? open : list;
    return from.reduce((a, c) => (cost(c) < cost(a) ? c : a));
  };
  const noise = new Map(waves.map((w) => [w, range(rng, 0.8, 1.25)]));

  const eliteFirst = ['elite', 'danger', 'special', 'fork', 'fight'];
  const last = waves.filter((w) => !waves.some((o) => o.room === w.room && o.wave > w.wave)).sort((x, y) => eliteFirst.indexOf(roles[x.room]) - eliteFirst.indexOf(roles[y.room]));
  for (let i = 0; i < b.elites; i++) last[i % last.length].elites++;
  const strong = waves.filter((w) => w.mood === 'mix' || w.mood === 'elite'), brave = strong.length ? strong : waves;
  for (let i = 0; i < b.heavy; i++) best(brave, (w) => w.heavy * 10 + w.elites * 3 + noise.get(w)!).heavy++;
  for (let i = 0; i < b.normal; i++) best(waves, (w) => ((w.normal + 0.5) / TASTE[w.mood].normal) * noise.get(w)!).normal++;
  for (let i = 0; i < b.small; i++) {
    const thin = waves.filter((w) => size(w) < least);
    best(thin.length ? thin : waves, (w) => ((w.small + 0.5) / TASTE[w.mood].small) * noise.get(w)!).small++;
  }

  // Swarmers (numbers.swarm) come only as whole swarms. Their fight takes small ones from a neighbor in exchange for normals: fight sizes and quotas don't change.
  const swarm = foes.find((f) => f.weight === 'small' && f.numbers.swarm > 0), pack = swarm?.numbers.swarm ?? 0, flocks = new Set<(typeof waves)[number]>();
  if (swarm) {
    // Enough swarms that their kind gets its share of small ones.
    const want = round(b.small / foes.filter((f) => f.weight === 'small').length / pack);
    const fit = waves.filter((w, i) => !(b.easyStart && i === 0) && w.small + w.normal >= pack).sort((x, y) => y.small - x.small || noise.get(x)! - noise.get(y)!);
    for (const w of fit) {
      if (flocks.size >= want) break;
      while (w.small < pack) {
        const from = waves.filter((o) => o !== w && !flocks.has(o) && o.small > 0).sort((x, y) => y.small - x.small)[0];
        if (!from || !w.normal) break;
        from.small--; w.small++; w.normal--; from.normal++;
      }
      if (w.small >= pack) flocks.add(w);
    }
  }

  const of = (weight: FoeDef['weight'], common = false): FoeDef[] => foes.filter((f) => f !== swarm && f.weight === weight && (!common || f.world === 'all'));
  for (const w of waves) {
    // The level's first fight introduces: only those found everywhere.
    const easy = b.easyStart && w === waves[0] && of('small', true).length > 0 && of('normal', true).length > 0;
    const kinds = (weight: FoeDef['weight'], n: number, count: number): string[] => {
      const pool = shuffle(rng, of(weight, easy)), out: string[] = [];
      while (out.length < Math.min(n, count) && pool.length) {
        let at = range(rng, 0, pool.reduce((s, f) => s + (b.rare[f.id] ?? 1), 0)), i = 0;
        while (i < pool.length - 1 && (at -= b.rare[pool[i].id] ?? 1) >= 0) i++;
        out.push(pool.splice(i, 1)[0].id);
      }
      return out;
    };
    const heavy = kinds('heavy', w.heavy || w.elites ? 1 : 0, 1), bold = w.elites > 0 && w.heavy === 0 && (w.wave + w.room) % 2 === 0;
    // A swarm takes one of the fight's small kinds, the rest of the small ones go to others.
    const flock = flocks.has(w) ? pack : 0;
    const two = w.mood === 'crowd' || chance(rng, 0.4), small = kinds('small', flock ? 1 : two ? 2 : 1, w.small - flock);
    const extra = flock && !small.length ? w.small - flock : 0;
    const left = FOES.kinds - small.length - (flock ? 1 : 0) - (w.heavy || !bold ? heavy.length : 0);
    // An elite without heavies takes a normal kind, even when all the fight's normals went to a neighbor for the swarm.
    const normal = kinds('normal', Math.min(left, w.mood === 'light' ? 1 : int(rng, 1, 2)), Math.max(w.normal, bold || (w.elites && !heavy.length) ? 1 : 0));
    const mix = (list: string[], n: number, elite = false): void => { for (let i = 0; i < n; i++) w.foes.push({ id: list[i % list.length] ?? normal[0] ?? small[0], elite }); };
    mix(bold || !heavy.length ? normal : heavy, w.elites, true);
    mix(heavy, w.heavy);
    mix(normal, w.normal);
    if (flock) mix([swarm!.id], flock + extra);
    mix(small, w.small - flock - extra);
  }
  return waves.map(({ room, wave, mood, foes: list }) => ({ room, wave, mood, foes: list }));
}
