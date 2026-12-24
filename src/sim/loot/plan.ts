import type { Sim } from '../../core/api.ts';
import { chance, int, makeRng, next } from '../../core/rng.ts';
import type { RngState } from '../../core/rng.ts';
import type { Difficulty, Item, Profile, Rank } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { ARTIFACT_GIFTS, DIFFICULTY, LOOT, START } from '../../data/rules.ts';
import { addCharms, blank, memoryOf, remember, roll } from './roll.ts';
import { limitOf, lootFrom, missing, parts, state } from './state.ts';
import type { Plan } from './state.ts';

/** Откуда на уровне берутся находки. */
export interface Sources {
  power: number; from: Difficulty; limit?: number;
  /** Сколько вещей за вылазку. */
  count: readonly [number, number];
  bonus: number;
  /** Сундуков с вещью и всего, элитных. */
  items: number; chests: number; elites: number;
  final: '' | 'guard' | 'boss';
  /** Уровень кампании или ''. */
  level: string;
}

/** Вещи за этаж Бездны: треть вылазки. */
const FLOOR = [2, 3] as const;

export function sourcesOf(s: Sim): Sources {
  const { run, profile } = s.w, level = data.levels[run.level], spots = s.map.spots;
  const boxes = spots.filter((p) => p.kind === 'chest' || (p.kind === 'rescue' && (run.kind !== 'campaign' || !level?.rescue || profile.beacons.dusk > level.number)));
  const foes = spots.filter((p) => p.kind === 'foe'), floor = run.kind === 'abyss';
  return {
    power: run.power, from: lootFrom(s), limit: limitOf(s), count: floor ? FLOOR : [LOOT.perRun[0], LOOT.perRun[1]], bonus: state(s).bonus,
    items: boxes.filter((p) => p.tags.includes('item')).length, chests: boxes.length,
    // На пробной арене мест для врагов нет.
    elites: foes.length ? foes.filter((p) => p.tags.includes('elite')).length : DIFFICULTY[run.difficulty].elites[1],
    final: floor ? (spots.some((p) => p.kind === 'boss') ? 'boss' : '') : level?.boss ? 'boss' : 'guard',
    level: run.kind === 'campaign' ? run.level : '',
  };
}

export function makePlan(rng: RngState, p: Profile, o: Sources): Plan {
  const m = memoryOf(p), mine = parts(p);
  const find = (rank: Rank, rarity?: Item['rarity']): Item => { const it = roll(rng, p, m, { power: o.power, rank, from: o.from, rarity, limit: o.limit }); remember(m, it); return it; };
  const plan: Plan = { chests: [], elites: Array.from({ length: o.elites }, () => []), final: [], boxes: [], artifact: '', hammer: false };

  const total = Math.floor(int(rng, o.count[0], o.count[1]) * (1 + o.bonus) + next(rng));
  if (o.level === '1-1' && !mine.hammer && o.items > 0) {
    const { slot, family, rarity, power } = START.firstChest;
    plan.chests.push(addCharms(rng, blank(slot, family, power, rarity, '')));
    plan.hammer = true;
  }
  while (plan.chests.length < o.items) plan.chests.push(find('plain'));
  let left = total - o.items;
  if (o.final) { plan.final.push(find(o.final)); left--; }
  // Не каждому элитному хватит вещи: кому, решает зерно. Лишнее у стража, а без него у элитных по второму кругу.
  const order = plan.elites.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) { const k = int(rng, 0, i); [order[i], order[k]] = [order[k], order[i]]; }
  for (let i = 0; i < left && (o.final || order.length); i++) {
    if (i >= order.length && o.final) plan.final.push(find(o.final));
    else plan.elites[order[i % order.length]].push(find('elite'));
  }

  // Сундук можно не найти, а мимо стража и босса не пройти: обещанная у него.
  const all = o.final ? [plan.final] : [...plan.elites, plan.chests];
  if (mine.dry >= LOOT.pity && !all.some((list) => list.some((it) => it.rarity === 'legendary'))) {
    const list = all.find((l) => l.length > 0);
    if (list) list[list.length - 1] = find(list === plan.final && o.final ? o.final : list === plan.chests ? 'plain' : 'elite', 'legendary');
  }

  const pool = missing(p), draw = (): string => pool.splice(int(rng, 0, pool.length - 1), 1)[0] ?? '';
  const gift = ARTIFACT_GIFTS[o.level] ?? '', promised = p.artifacts.includes(gift) ? '' : gift;
  if (pool.includes(promised)) pool.splice(pool.indexOf(promised), 1);
  // Волчок обещан со стража, остальные в первом сундуке уровня. Чего игрок не открыл, campaign отдаёт в лагере.
  const guard = o.level === '1-1' ? promised : '';
  for (let i = 0; i < o.chests; i++) plan.boxes.push(i === 0 && !guard ? promised : '');
  if (o.final === 'guard') plan.artifact = guard || (chance(rng, LOOT.artifact.guard) ? draw() : '');
  for (let i = 0; i < o.chests; i++) if (!plan.boxes[i] && chance(rng, LOOT.artifact.chest)) plan.boxes[i] = draw();
  return plan;
}

/** План этой вылазки. Свой поток случайности: ход боя и выход из игры его не меняют. */
export function planOf(s: Sim): Plan | null {
  const { run, profile } = s.w, mine = state(s);
  if (run.kind === 'camp' || mine.barren) return null;
  return (mine.plan ??= makePlan(makeRng(run.seed, `loot:${run.level}`), profile, sourcesOf(s)));
}
