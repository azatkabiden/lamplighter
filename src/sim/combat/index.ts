import type { CombatApi, HitFrom, Module, Sim } from '../../core/api.ts';
import { inside } from '../../core/make.ts';
import type { Actor, Blow, Hit, Id, StatusId, Team } from '../../core/types.ts';
import { content } from './statuses.ts';
import { applyStatus, stepMods, stepStatuses } from './statuses.ts';
import { stepZones } from './zones.ts';
import { foeDamage, growth, RARITY } from '../../data/formulas.ts';

const blankHit = (): Hit => ({
  blow: null!, source: 0, target: 0, via: 0, swing: 0, x: 0, z: 0, dirX: 0, dirZ: 0, index: 0,
  add: 0, cond: 0, mul: 1, critChance: 0, critMul: 1.5, crit: false, amount: 0, absorbed: 0, cancelled: false,
});

function scaleOf(s: Sim, blow: Blow, source: Actor | null, target: Actor): number {
  if (blow.scale === 'raw') return 1;
  if (blow.scale === 'percent') return target.maxHp;
  if (blow.scale === 'foe') return foeDamage(source && source.team === 'foe' ? source.power : s.w.run.power);
  if (blow.scale === 'hero') return growth(s.hero.power());
  const item = s.hero.weapon(blow.scale);
  return item ? growth(item.power) * RARITY[item.rarity] : 1;
}

function addMods(h: Hit, source: Actor): void {
  const m = source.mods, kind = h.blow.kind;
  h.add += m.damage;
  if (kind === 'melee') h.add += m.meleeDamage;
  else if (kind === 'ranged') h.add += m.rangedDamage;
  else if (kind === 'flash') h.add += m.flashDamage;
  else if (kind === 'artifact') h.add += m.artifactDamage;
  if (h.blow.area) h.add += m.areaDamage;
  h.critChance += m.critChance + h.blow.critBonus;
  h.critMul += m.critMul;
}

function api(s: Sim): CombatApi {
  // Удар внутри крючка удара (шипы, эхо) берёт следующий объект.
  const hits: Hit[] = [];
  const lists: Actor[][] = [];
  let hitDepth = 0, listDepth = 0;

  function die(target: Actor, h: Hit, source: Actor | null): void {
    target.hp = 0;
    if (target.id === s.w.hero.id) return;
    target.dead = true;
    s.fire(target, 'died', h);
    s.reg.mobs[target.def]?.died?.(s, target, h);
    if (source) s.fire(source, 'kill', h, target);
    s.emit('kill', {
      source: h.source, target: target.id, def: target.def, rank: target.rank, weight: target.weight, kind: h.blow.kind, tag: h.blow.tag,
      reward: target.reward, charge: target.charge, power: target.power, x: target.x, z: target.z,
      elite: target.perks.filter((p) => p.id.startsWith('elite.')).map((p) => p.id),
    });
    for (const a of s.w.actors) if (a.body === target.id && !a.dead) die(a, h, null);
  }

  function resolve(h: Hit, target: Actor, blow: Blow, from: HitFrom): number {
    const source = s.actor(from.source);
    const dx = target.x - from.x, dz = target.z - from.z, d = Math.sqrt(dx * dx + dz * dz);
    Object.assign(h, blankHit(), {
      blow, source: from.source, target: target.id, via: from.via ?? 0, swing: from.swing ?? 0, x: from.x, z: from.z,
      dirX: d > 0 ? dx / d : 0, dirZ: d > 0 ? dz / d : 0, index: from.index ?? 0, mul: from.mul ?? 1, critChance: source?.id === s.w.hero.id ? 0.05 : 0,
    });
    const direct = blow.kind !== 'status' && blow.kind !== 'zone';
    if (direct && target.safeUntil > s.w.time) {
      h.cancelled = true;
      const rolling = target.drive?.mode === 'dash' && target.drive.ghost;
      if (rolling) {
        s.fire(target, 'dodgeThrough', h);
        s.emit('dodgedThrough', { actor: target.id, source: h.source });
      }
      s.emit('blocked', { source: h.source, target: target.id, why: rolling ? 'dodge' : 'invulnerable', x: target.x, z: target.z });
      return 0;
    }
    if (source) {
      addMods(h, source);
      s.fire(source, 'dealing', h, target);
    }
    s.fire(target, 'taking', h, source);
    if (h.cancelled) return 0;
    h.crit = s.rnd('combat') < Math.min(0.4, h.critChance);
    let amount = blow.base * scaleOf(s, blow, source, target) * h.mul * (1 + h.cond);
    if (blow.scale !== 'raw' && blow.scale !== 'percent') {
      amount *= 1 + Math.min(1, h.add);
      if (h.crit) amount *= Math.min(2, h.critMul);
      if (blow.area && h.index >= 5) amount *= Math.max(0.4, 1 - 0.15 * (h.index - 4));
      if (s.combat.has(target, 'light')) amount *= 1.1;
    }
    amount *= 1 - Math.min(0.6, Math.max(-1, target.mods.taken));

    const body = target.body ? (s.actor(target.body) ?? target) : target;
    if (target.shield > 0) {
      h.absorbed = Math.min(target.shield, amount);
      target.shield -= h.absorbed;
      s.emit('shield', { target: target.id, amount: h.absorbed, broken: target.shield <= 0 });
    }
    // Ровно на порог: вычитание с округлением могло бы остановиться чуть выше, и фаза не сменилась бы.
    const left = Math.min(body.hp, Math.max(body.hpFloor, body.hp - (amount - h.absorbed)));
    h.amount = body.hp - left;
    body.hp = left;
    if (direct && target.id === s.w.hero.id) target.safeUntil = s.w.time + 0.35;
    if (target.rank !== 'guard' && target.rank !== 'boss') {
      target.kx += h.dirX * blow.push * 8;
      target.kz += h.dirZ * blow.push * 8;
    }
    s.emit('hit', {
      source: h.source, target: target.id, targetDef: target.def, tag: blow.tag, kind: blow.kind, element: blow.element, amount: h.amount, absorbed: h.absorbed,
      crit: h.crit, heavy: blow.heavy, secondary: blow.secondary, last: blow.last, x: target.x, z: target.z, dirX: h.dirX, dirZ: h.dirZ,
    });
    for (const spec of blow.statuses) s.combat.status(target, spec, h.source, amount);
    if (source) s.fire(source, 'dealt', h, target);
    s.fire(target, 'taken', h, source);
    if (body.hp <= 0 && !body.dead) {
      s.fire(body, 'lethal', h);
      if (body.hp <= 0) die(body, h, source);
    }
    return h.amount;
  }

  const it: CombatApi = {
    canHit: (team: Team, target: Actor, blow: Blow) =>
      !target.dead && target.hp > 0 && target.layer !== 'under' && (target.layer !== 'air' || blow.hitsAir) && target.team !== 'none' && target.team !== team,
    hit(target, blow, from) {
      if (!it.canHit(from.team, target, blow)) return 0;
      if (hitDepth > 8) throw new Error(`Удары порождают друг друга: ${blow.tag}`);
      const h = (hits[hitDepth] ??= blankHit());
      hitDepth++;
      try { return resolve(h, target, blow, from); } finally { hitDepth--; }
    },
    strike(shape, x, z, face, blow, from) {
      const list = (lists[listDepth] ??= []);
      listDepth++;
      try {
        s.near(x, z, Math.max(shape.r, shape.len + shape.w), list);
        const dist = (a: Actor): number => (a.x - from.x) * (a.x - from.x) + (a.z - from.z) * (a.z - from.z);
        list.sort((a, b) => dist(a) - dist(b) || a.id - b.id);
        let count = 0;
        for (const a of list) {
          if (!it.canHit(from.team, a, blow) || from.hits?.includes(a.id) || !inside(shape, x, z, face, a.x, a.z, a.r)) continue;
          from.hits?.push(a.id);
          it.hit(a, blow, { ...from, index: count });
          count++;
        }
        for (const p of s.w.props) {
          const react = s.reg.props[p.def]?.hit;
          if (!react || p.dead || from.hits?.includes(p.id) || !inside(shape, x, z, face, p.x, p.z, p.r)) continue;
          from.hits?.push(p.id);
          react(s, p, Object.assign(blankHit(), { blow, source: from.source, target: p.id, via: from.via ?? 0, swing: from.swing ?? 0, x: from.x, z: from.z }));
        }
        return count;
      } finally { listDepth--; }
    },
    heal(target, amount, why) {
      const ctx = { amount, why };
      s.fire(target, 'healing', ctx);
      const before = target.hp;
      target.hp = Math.max(before, Math.min(before + ctx.amount, target.maxHp, target.hpCap));
      if (target.hp > before) s.emit('heal', { target: target.id, amount: target.hp - before, why });
      return target.hp - before;
    },
    status: (target, spec, source, damage) => applyStatus(s, target, spec, source, damage),
    cleanse(target) { target.statuses.length = 0; },
    has: (target, id: StatusId) => target.statuses.some((it2) => it2.id === id),
    shield(target, amount, time) { target.shield = amount; target.shieldUntil = s.w.time + time; },
    kill(target, source: Id, tag) {
      const h = Object.assign(blankHit(), { source, target: target.id });
      h.blow = { ...NO_BLOW, tag };
      if (!target.dead) die(target, h, s.actor(source));
    },
  };
  return it;
}
const NO_BLOW: Blow = { tag: '', kind: 'hazard', element: 'none', scale: 'raw', base: 0, secondary: true, area: false, heavy: false, hitsAir: true, push: 0, critBonus: 0, step: -1, last: false, statuses: [] };

/** Заглушка T11: урон, состояния, зоны. */
export const combat: Module<'combat'> = { name: 'combat', api, steps: { mods: stepMods, zones: stepZones, settle: stepStatuses }, content };
