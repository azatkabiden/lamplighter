import type { Sim } from '../../src/core/api.ts';
import type { EventMap, GameEvent } from '../../src/core/events.ts';
import type { Id, StatusId } from '../../src/core/types.ts';
import { data } from '../../src/data/index.ts';

/** Состояния: сколько длятся, с какой силой жгут, как часто тикают. Сроки и доли из data. */
const T = data.statuses, TICK = 0.5, EPS = 1e-6, STEP = 1 / 60;
/** Дольше таблицы: Жар, Прилив, Банка светлячков, оглохший Рогач и газ у пасти Жабы. */
const LONGER: Partial<Record<StatusId, number>> = { fire: data.lenses.heat.numbers.time, slow: data.lenses.tide.numbers.time, light: data.artifacts['glow-jar'].numbers.time, stun: 4, 'chill-immune': T.frozen.time + T['chill-immune'].time };
/** Эти держатся не меньше срока: другого источника с меньшим сроком нет. */
const SURE = new Set<StatusId>(['fire', 'poison', 'cold', 'frozen', 'smolder']);
/** Доля урона удара, которую огонь и яд дают в секунду, самая большая из всех источников. */
const RATE: Partial<Record<StatusId, number>> = {
  fire: Math.max(data.charms.coal.levels.fire[0], data.charms.fuel.levels.fire[0], T.fire.power) / T.fire.time,
  poison: T.poison.power, smolder: T.smolder.power / T.smolder.time,
};
/** Состояние снимают раньше срока: лекарство, возврат, смена фазы и конец боя. */
const CLEANSE = new Set(['potion', 'revive', 'phase', 'bossEnd', 'bossStart', 'travel']);

interface Mark { until: number; power: number; stacks: number; since: number; burnt: number; last: number }

/** Во сколько раз больше видимого числа весил сам удар: кадило бьёт сразу только частью, а поджигает и тлеет от целого. */
const whole = (e: EventMap['hit']): number => (e.amount + e.absorbed) / (e.tag === 'censer' ? data.melee.censer.numbers.now : 1);
/** Наибольшая сила состояния после ударов этого шага. */
function renewed(id: StatusId, m: Mark, target: Id, armor: number, events: readonly GameEvent[]): number {
  let power = m.power, stacks = m.stacks;
  for (const e of events) {
    if (e.type === 'hit' && e.target === target && e.kind !== 'status') power = Math.max(power, (whole(e) / armor) * (RATE[id] ?? 0));
    if (e.type === 'status' && e.target === target && e.status === id && e.on) stacks = Math.max(stacks, e.stacks);
  }
  return power * stacks;
}

export function statusRules() {
  const marks = new Map<string, Mark>(), keyOf = (id: Id, st: StatusId): string => `${id} ${st}`;

  return {
    look(s: Sim): void {
      const now = s.w.time, seen = new Set<string>();
      for (const a of s.w.actors) for (const st of a.statuses) {
        const key = keyOf(a.id, st.id), was = marks.get(key), again = seen.has(key);
        seen.add(key);
        // Тлений и замедлений бывает несколько: сила складывается, срок по самому долгому.
        marks.set(key, { until: Math.max(st.until, again ? was!.until : 0), power: st.power + (again ? was!.power : 0), stacks: st.stacks, since: was?.since ?? now, burnt: was?.burnt ?? now, last: was?.last ?? -9 });
      }
      for (const key of marks.keys()) if (!seen.has(key)) marks.delete(key);
    },
    /** Тик огня, яда или тления: не больше силы состояния за полсекунды и остаток, и не чаще двух в секунду. */
    tick(s: Sim, e: EventMap['hit'], clean: number, lit: number, armor: number, events: readonly GameEvent[]): string {
      const now = s.w.time;
      const id = e.tag.slice('status.'.length) as StatusId, m = marks.get(keyOf(e.target, id));
      if (!m) return clean > EPS ? `${e.tag} по ${e.targetDef} без состояния` : '';
      // Заряд мог добавиться в этом же шаге, раньше тика.
      const st = s.actor(e.target)?.statuses.find((o) => o.id === id);
      // Тик добил цель, и нового состояния уже не прочесть: поднять силу мог только удар этого же шага.
      const fresh = st ? st.power * st.stacks : s.actor(e.target) ? 0 : renewed(id, m, e.target, armor, events);
      const most = Math.max(m.power * m.stacks, fresh) * (TICK + 0.2) * lit;
      if (clean > most * 1.01 + EPS && id !== 'smolder') return `${e.tag} по ${e.targetDef} ${clean.toFixed(2)} за тик, по силе состояния не больше ${most.toFixed(2)}`;
      if (id !== 'smolder' && now - m.last < TICK - 2 * STEP && m.until > now + 2 * STEP) return `${e.tag} по ${e.targetDef} тикнул через ${(now - m.last).toFixed(2)} с`;
      m.last = m.burnt = now;
      return '';
    },
    check(s: Sim, events: readonly GameEvent[]): string {
      const now = s.w.time, hero = s.w.hero.id, clean = events.some((e) => CLEANSE.has(e.type)), hurt = new Map<Id, number>();
      for (const e of events) if (e.type === 'hit' && e.kind !== 'status') hurt.set(e.target, Math.max(hurt.get(e.target) ?? 0, whole(e)));
      for (const a of s.w.actors) {
        if (a.dead) continue;
        for (const st of a.statuses) {
          const row = T[st.id], left = st.until - now, was = marks.get(keyOf(a.id, st.id)), short = 1 - Math.min(0.9, a.mods.statusTime);
          const most = Math.max(row.time, LONGER[st.id] ?? 0);
          if (left > most + 2 * STEP) return `${st.id} на ${a.def} ещё ${left.toFixed(1)} с, по данным ${most}`;
          if (!was && SURE.has(st.id) && left < (a.id === hero ? row.heroTime || row.time : row.time) * short - 2 * STEP) return `${st.id} на ${a.def} всего ${left.toFixed(1)} с, по данным ${row.time}`;
          if (st.stacks > row.max) return `${st.id} на ${a.def}: зарядов ${st.stacks}, предел ${row.max}`;
          // Сила растёт только от удара этого шага. Недобитый и прикрытый порогом потерял меньше, чем весил удар, а сам порог в этом шаге мог уже уйти со сменой фазы.
          const rate = RATE[st.id], hit = hurt.get(a.id);
          // «Осиное жало» травит само, перекатом: сила яда не от удара этого шага.
          const stung = st.id === 'poison' && events.some((e) => e.type === 'cue' && e.id === 'legend.wasp' && e.actor === a.id);
          if (rate && hit && !stung && !events.some((e) => e.type === 'phase') && (!was || st.power > was.power * (1 + EPS)) && a.hp > a.hpFloor + EPS && events.filter((e) => e.type === 'hit' && e.target === a.id).length === 1) {
            const cap = (hit * rate) / Math.max(0.1, 1 - Math.max(-1, a.mods.taken));
            if (st.power > cap * 1.01) return `${st.id} на ${a.def} жжёт ${st.power.toFixed(2)} в секунду от удара ${hit.toFixed(1)}, по данным не больше ${cap.toFixed(2)}`;
          }
          // Горит, а не жжёт. Под землёй, в неуязвимости и на пороге здоровья урона нет.
          if ((st.id === 'fire' || st.id === 'poison') && was) {
            if (a.wardUntil > now || a.layer === 'under' || a.tempo < 0 || a.hp <= a.hpFloor + EPS || st.power < 0.05) was.burnt = now;
            if (now - was.burnt > 3 * TICK) return `${st.id} на ${a.def} уже ${(now - was.since).toFixed(1)} с, а урона нет`;
          }
        }
        for (const id of ['fire', 'poison', 'light'] as const) {
          const was = marks.get(keyOf(a.id, id));
          if (was && was.until > now + 2 * STEP && !clean && !a.statuses.some((st) => st.id === id)) return `${id} на ${a.def} снялся за ${(was.until - now).toFixed(1)} с до срока`;
        }
      }
      // Снятое и наложенное заново в том же шаге тикает по новому счёту.
      for (const e of events) if (e.type === 'status' && !e.on) marks.delete(keyOf(e.target, e.status));
      return '';
    },
  };
}
