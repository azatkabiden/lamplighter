import type { Content, Sim } from '../../../core/api.ts';
import { blow, shape } from '../../../core/make.ts';
import { atan2, hypot, turn } from '../../../core/math.ts';
import type { Actor, Prop } from '../../../core/types.ts';
import { FOREVER } from '../../../core/types.ts';
import { data } from '../../../data/index.ts';

const row = data.attacks['fonarnik.strike'], toss = data.attacks['fonarnik.toss'], snuff = data.attacks['fonarnik.snuff'], sweep = data.attacks['dvornik.sweep'];
const { dark, damage } = data.foes.fonarnik.numbers;
/** Огонь замечает на стольких метрах, гасит не чаще раза в столько секунд. Не дошёл за столько: бросает. */
const SEEK = { r: 14, every: 6, guard: 8, give: 5 };

/** Гаснет то, что зажигают на время, и любые лампы с окнами. Маяк, костры и тайные фонари не трогает. */
const burning = (p: Prop): boolean => !p.dead && p.light > 0 && p.def !== 'deadlamp' && (p.until < FOREVER || /lamp|window/.test(p.def));
/** Погасить, как если бы вышло время: предмет сам знает, как он гаснет. */
function out(s: Sim, p: Prop): void {
  const own = s.reg.props[p.def]?.expire;
  p.until = FOREVER;
  if (own) own(s, p); else { p.light = 0; s.level.setProp(p, 'idle'); }
  p.light = 0;
  s.emit('cue', { id: 'fonarnik.out', actor: 0, x: p.x, z: p.z, value: 0 });
}
function nearest(s: Sim, me: Actor): Prop | null {
  let best: Prop | null = null, d = SEEK.r;
  for (const p of s.w.props) { const at = hypot(p.x - me.x, p.z - me.z); if (at < d && burning(p)) { best = p; d = at; } }
  return best;
}
/** Идёт к огню и гасит. true: занят этим, драться ему сейчас некогда. */
function hunt(s: Sim, me: Actor, every: number): boolean {
  const d = me.data, now = s.w.time, p = now >= (d.snuffAt ??= now + 1) ? nearest(s, me) : null;
  if (!p) { d.goUntil = 0; return false; }
  if (me.action) return true;
  d.goUntil ||= now + SEEK.give;
  if (hypot(p.x - me.x, p.z - me.z) > snuff.numbers.reach + p.r && now < d.goUntil) { Object.assign(me.move, { mode: 'to', x: p.x, z: p.z, stop: snuff.numbers.reach + p.r - 0.4, speed: 1 }); return true; }
  // За краем экрана или не дошёл: в другой раз.
  d.snuffAt = now + (hypot(p.x - me.x, p.z - me.z) <= snuff.numbers.reach + p.r && s.ai.attack(me, snuff.id, p) ? every : 3);
  d.goUntil = 0;
  return true;
}

/** В чьей темноте он стоит: рядом Фонарник или лежит сметённая тьма. На свету темноты нет. */
function gloomy(s: Sim, me: Actor): boolean {
  return s.w.zones.some((z) => {
    if (z.dead || z.owner === me.id || (z.def !== 'fonarnik.dark' && z.def !== 'dvornik.dark')) return false;
    const at = hypot(me.x - z.x, me.z - z.z);
    return at <= z.shape.r && (z.shape.kind !== 'sector' || at < 1 || Math.abs(turn(z.face, atan2(me.z - z.z, me.x - z.x))) <= z.shape.arc / 2);
  }) && !s.level.lit(me.x, me.z);
}
/** Соседям в темноте вешает черту на удар. Она сама проверяет, где хозяин стоит. */
function shroud(s: Sim, z: { x: number; z: number; owner: number }, r: number): void {
  for (const a of s.near(z.x, z.z, r)) if (a.team === 'foe' && a.id !== z.owner && !a.perks.some((p) => p.id === 'fonarnik.gloom')) s.addPerk(a, 'fonarnik.gloom');
}

/** Фонарник и Дворник: гасят огни мира, в их темноте чужие кулаки тяжелее. Дворник ещё метёт тьму дугой, она гасит всё, что накрыла. */
export const fonarnik: Content = {
  mobs: {
    fonarnik: {
      spawn(s, me) { me.data.gloom = s.addZone({ def: 'fonarnik.dark', owner: me.id, team: 'none', x: me.x, z: me.z, follow: me.id, shape: shape({ r: dark }), until: FOREVER }).id; },
      think(s, me) { if (me.ai.state === 'chase') hunt(s, me, SEEK.every); },
    },
    dvornik: {
      spawn(_s, me) { me.data.turn = 3.2; },
      think(s, me) { me.data.own = hunt(s, me, SEEK.guard) ? 1 : 0; },
    },
  },
  perks: { 'fonarnik.gloom': { dealing(s, me, _p, hit) { if (gloomy(s, me)) hit.mul *= 1 + damage; } } },
  attacks: {
    'fonarnik.strike': { windup: row.windup, tail: row.tail, seat: row.seat, warn: row.warn!, blow: blow({ tag: row.id, base: row.damage, push: 0.5 }) },
    /** Тёмный фонарь летит вторую половину замаха и разбивается в круге. */
    'fonarnik.toss': { windup: toss.windup, tail: toss.tail, seat: toss.seat, warn: toss.warn!, atTarget: true, blow: blow({ tag: toss.id, kind: 'ranged', base: toss.damage, area: true, push: 0.5 }) },
    'fonarnik.snuff': {
      windup: snuff.windup, tail: snuff.tail, seat: 'free',
      touch(s, me, act) { for (const p of s.w.props) if (burning(p) && hypot(p.x - act.x, p.z - act.z) < 0.5 && hypot(p.x - me.x, p.z - me.z) <= snuff.numbers.reach + p.r + 0.5) out(s, p); },
    },
    'dvornik.sweep': {
      windup: sweep.windup, tail: sweep.tail, seat: 'free', warn: sweep.warn!, blow: blow({ tag: sweep.id, base: sweep.damage, heavy: sweep.heavy, area: true, push: 2 }),
      tailStep(s, me, act) {
        if (act.data.swept) return;
        act.data.swept = 1;
        const { r, arc } = sweep.warn!;
        s.addZone({ def: 'dvornik.dark', owner: me.id, team: 'none', x: me.x, z: me.z, face: act.face, shape: shape({ kind: 'sector', r: r!, arc: arc! }), until: s.w.time + sweep.numbers.dark });
        for (const p of s.w.props) if (burning(p) && hypot(p.x - me.x, p.z - me.z) < r! && Math.abs(turn(act.face, atan2(p.z - me.z, p.x - me.x))) < arc! / 2) out(s, p);
        s.emit('cue', { id: 'dvornik.dark', actor: 0, x: me.x, z: me.z, value: act.face });
      },
    },
  },
  zones: {
    'fonarnik.dark': { step(s, z) { const me = s.actor(z.owner); if (!me || me.dead) z.dead = true; else shroud(s, z, dark); } },
    'dvornik.dark': { step(s, z) { shroud(s, z, z.shape.r); } },
  },
};
