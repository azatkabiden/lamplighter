import type { Content, HitFrom, Sim } from '../../core/api.ts';
import type { EventMap } from '../../core/events.ts';
import type { FlashCtx } from '../../core/hooks.ts';
import { blow, shape, status } from '../../core/make.ts';
import { atan2, cos, sin, TAU } from '../../core/math.ts';
import type { Actor, Blow, Id, StatusSpec } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { CHARGE } from '../../data/formulas.ts';
import { FLASH } from '../../data/rules.ts';
import { stateOf } from './state.ts';

const L = data.lenses;
/** Ширина луча, м, и сколько секунд он виден. */
const RAY = { width: 0.6, time: 0.3 };
/** Раз в столько секунд лечит круг Рассвета. */
const PULSE = 0.5;

const light = (id: string, statuses: StatusSpec[] = [], o: Partial<Blow> = {}): Blow =>
  blow({ tag: `lens.${id}`, kind: 'flash', element: 'light', scale: 'hero', base: L[id].damage, push: L[id].push, area: true, hitsAir: true, statuses, ...o });
const blows = {
  plain: light('plain', [], { tag: 'flash' }),
  heat: light('heat', [status({ id: 'fire', time: L.heat.numbers.time })], { element: 'fire' }),
  tide: light('tide', [status({ id: 'slow', time: L.tide.numbers.time, power: L.tide.numbers.slow })], { element: 'none' }),
  prism: light('prism'),
  /** Вспышка Призмы без лучей: гасит щиты и зажигает лампы в круге, как любая другая. */
  glare: light('prism', [], { tag: 'lens.glare', base: 0, push: 0 }),
  rime: light('rime', [status({ id: 'cold', stacks: L.rime.numbers.stacks })], { element: 'cold' }),
  sunrise: light('sunrise'),
};

export function flash(s: Sim): boolean {
  const h = s.w.hero, me = s.hero.actor(), lens = s.w.profile.lens;
  if (me.hp <= 0 || h.flash < FLASH.cost || !s.ready('flash')) { s.emit('denied', { what: 'flash' }); return false; }
  const ctx: FlashCtx = { lens, x: me.x, z: me.z, r: FLASH.radius, base: L[lens].damage, cost: FLASH.cost };
  s.melee.cancel('flash');
  s.fire(me, 'flash', ctx);
  h.flash = Math.max(0, h.flash - ctx.cost);
  s.cooldown('flash', FLASH.every);
  stateOf(s).power = ctx.base / L[lens].damage;
  // Спрятанных показывает и нити рвёт слушатель события, поэтому у всех линз круг один.
  s.emit('flash', { x: ctx.x, z: ctx.z, r: ctx.r, lens });
  s.reg.lenses[lens].flash(s, me, ctx.r);
  return true;
}

// ───────────── Заряд

/** Обычные враги дают заряд при гибели, страж и босс за потерянное здоровье и щит. */
export function onKill(s: Sim, e: EventMap['kill']): void {
  if (s.actor(e.target)?.team !== 'foe' || (e.rank !== 'plain' && e.rank !== 'elite')) return;
  s.hero.addFlash((e.rank === 'elite' ? CHARGE.elite : CHARGE[e.weight]) * e.charge);
}
export function onHit(s: Sim, e: EventMap['hit']): void {
  const a = s.actor(e.target);
  if (!a || a.team !== 'foe' || (a.rank !== 'guard' && a.rank !== 'boss')) return;
  const body = (a.body && s.actor(a.body)) || a;
  s.hero.addFlash((FLASH.bigCharge * (e.amount + e.absorbed)) / body.maxHp / FLASH.bigShare);
}

// ───────────── Линзы

const by = (s: Sim, me: Actor, o: Partial<HitFrom> = {}): HitFrom => ({ source: me.id, team: me.team, x: me.x, z: me.z, swing: s.newId(), mul: stateOf(s).power, ...o });
const burst = (b: Blow) => ({ flash(s: Sim, me: Actor, r: number): void { s.combat.strike(shape({ r }), me.x, me.z, 0, b, by(s, me)); } });

function prism(s: Sim, me: Actor, r: number): void {
  const { rays, bounce, perTarget, reach } = L.prism.numbers, h = s.w.hero;
  const done: Id[] = [], times = new Map<Id, number>();
  s.combat.strike(shape({ r }), me.x, me.z, 0, blows.glare, by(s, me));
  // Предметы круга уже получили свою вспышку, лучу остаются дальние.
  for (const p of s.w.props) if ((p.x - me.x) * (p.x - me.x) + (p.z - me.z) * (p.z - me.z) <= (r + p.r) * (r + p.r)) done.push(p.id);
  const aim = atan2(h.aimZ - me.z, h.aimX - me.x);
  for (let i = 0; i < rays; i++) {
    const face = aim + (i / rays) * TAU, swing = s.newId();
    let x = me.x, z = me.z, dx = cos(face), dz = sin(face), left = reach, index = 0;
    for (let part = 0; part <= bounce && left > 0.1; part++) {
      const k = s.nav.ray(x, z, x + dx * left, z + dz * left, false), n = { ...s.nav.normal() }, len = left * k;
      const line = shape({ kind: 'line', len, w: RAY.width }), at = atan2(dz, dx);
      // Каждый отрезок может задеть цель заново: луч, вернувшийся от стены, это второе попадание.
      const hits = [...done], known = hits.length;
      index += s.combat.strike(line, x, z, at, blows.prism, by(s, me, { x, z, swing, hits, index }));
      for (const id of hits.slice(known)) {
        const count = (times.get(id) ?? 0) + 1;
        times.set(id, count);
        if (count >= perTarget || s.prop(id)) done.push(id);
      }
      s.addZone({ def: 'prism-ray', owner: me.id, team: me.team, x, z, face: at, shape: line, light: true, until: s.w.time + RAY.time });
      if (k >= 1) break;
      const turn = 2 * (dx * n.x + dz * n.z);
      // Чуть отойти от стены, иначе отражённый луч начнётся внутри неё.
      x += dx * len + n.x * 0.05;
      z += dz * len + n.z * 0.05;
      dx -= turn * n.x;
      dz -= turn * n.z;
      left -= len;
    }
  }
}

export const lenses: Content = {
  lenses: {
    plain: burst(blows.plain),
    heat: burst(blows.heat),
    tide: burst(blows.tide),
    prism: { flash: prism },
    rime: burst(blows.rime),
    sunrise: {
      flash(s, me, r) {
        burst(blows.sunrise).flash(s, me, r);
        s.addZone({ def: 'sunrise', owner: me.id, team: me.team, x: me.x, z: me.z, shape: { r }, light: true, every: PULSE, nextTick: s.w.time + PULSE, until: s.w.time + L.sunrise.numbers.time });
      },
    },
  },
  zones: {
    sunrise: { tick(s, _z, a) { if (a.id === s.w.hero.id) s.combat.heal(a, a.maxHp * L.sunrise.numbers.heal * PULSE, 'zone'); } },
  },
};
