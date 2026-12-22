import type { Content, Sim } from '../../core/api.ts';
import { STATS } from '../../core/types.ts';
import { blow } from '../../core/make.ts';
import type { Actor, Id, StatusId, StatusSpec } from '../../core/types.ts';

const TIME: Record<StatusId, number> = { fire: 3, cold: 4, frozen: 1.5, 'chill-immune': 6, poison: 5, stun: 1, slow: 3, light: 4, smolder: 3 };
const MAX: Partial<Record<StatusId, number>> = { cold: 5, poison: 4 };
const TICK = 0.5;

const ticks = {
  fire: blow({ tag: 'status.fire', kind: 'status', element: 'fire', scale: 'raw', base: 1, secondary: true, hitsAir: true }),
  poison: blow({ tag: 'status.poison', kind: 'status', element: 'poison', scale: 'raw', base: 1, secondary: true, hitsAir: true }),
  smolder: blow({ tag: 'status.smolder', kind: 'status', element: 'fire', scale: 'raw', base: 1, secondary: true, hitsAir: true }),
};
export const content: Content = {};

export function applyStatus(s: Sim, a: Actor, given: StatusSpec, source: Id, damage: number): void {
  const spec = { ...given };
  s.fire(a, 'statusOn', spec);
  if (spec.chance < 1 && s.rnd('combat') >= spec.chance) return;
  const big = a.rank === 'guard' || a.rank === 'boss';
  let { id, power } = spec;
  let time = spec.time || TIME[id];
  if (id === 'cold' && s.combat.has(a, 'chill-immune')) return;
  if (id === 'stun' && a.id === s.w.hero.id) return;
  if ((id === 'stun' || id === 'frozen') && big && !spec.scripted) { id = 'slow'; power = 0.2; }
  if (id === 'fire') power = ((power || 0.3) * damage) / time;
  else if (id === 'poison') power = (power || 0.08) * damage;
  else if (id === 'smolder') power = (power * damage) / time;
  else if (id === 'slow') power ||= 0.3;
  time *= 1 - Math.min(0.9, a.mods.statusTime);
  const until = s.w.time + time;
  const old = a.statuses.find((it) => it.id === id);
  if (old) {
    old.stacks = Math.min(MAX[id] ?? 1, old.stacks + spec.stacks);
    old.until = Math.max(old.until, until);
    old.power = Math.max(old.power, power);
    old.source = source;
  } else a.statuses.push({ id, stacks: Math.min(MAX[id] ?? 1, spec.stacks), until, power, source, nextTick: s.w.time + TICK, scripted: spec.scripted });
  const now = a.statuses.find((it) => it.id === id)!;
  s.emit('status', { target: a.id, status: id, stacks: now.stacks, on: true });
  if (id === 'cold' && now.stacks >= 5) {
    a.statuses = a.statuses.filter((it) => it !== now);
    applyStatus(s, a, { ...spec, id: 'frozen', time: a.id === s.w.hero.id ? 0.8 : 0, chance: 1 }, source, 0);
    applyStatus(s, a, { ...spec, id: 'chill-immune', time: 0, chance: 1 }, source, 0);
  }
}

export function stepMods(s: Sim): void {
  for (const a of s.w.actors) {
    const m = a.mods;
    for (const k of STATS) m[k] = 0;
    a.tempo = a.team !== 'foe' ? 1 : a.rank === 'boss' || a.rank === 'guard' ? s.w.env.bossTempo : s.w.env.foeTempo;
    for (const st of a.statuses) {
      if (st.id === 'stun' || st.id === 'frozen') a.tempo = 0;
      else if (st.id === 'slow') m.move -= st.power;
      else if (st.id === 'cold') m.move -= 0.1 * st.stacks;
    }
    s.fire(a, 'mods', m);
    s.fire(a, 'step', 1 / 60);
  }
}

export function stepStatuses(s: Sim): void {
  const now = s.w.time;
  for (const a of s.w.actors) {
    if (a.shield > 0 && a.shieldUntil <= now) a.shield = 0;
    if (!a.statuses.length) continue;
    for (const st of a.statuses) {
      if (st.id !== 'fire' && st.id !== 'poison' && st.id !== 'smolder') continue;
      if (st.nextTick > now || a.dead) continue;
      st.nextTick += TICK;
      const team = a.team === 'hero' ? 'foe' : 'hero';
      s.combat.hit(a, ticks[st.id], { source: st.source, team, x: a.x, z: a.z, mul: st.power * st.stacks * TICK, secondary: true });
    }
    let n = 0;
    for (const st of a.statuses) {
      if (st.until > now) a.statuses[n++] = st;
      else s.emit('status', { target: a.id, status: st.id, stacks: 0, on: false });
    }
    a.statuses.length = n;
  }
}
