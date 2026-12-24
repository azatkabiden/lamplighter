// Слепой Бур. Числа атак лежат в data/bosses.ts, здесь порядок боя: где он роет, на что идёт и чем его остановить.
import type { Content, Sim } from '../../../core/api.ts';
import { blow, shape, status } from '../../../core/make.ts';
import { atan2, cos, hypot, sin, TAU, turn } from '../../../core/math.ts';
import type { Action, Actor, Prop, Vec } from '../../../core/types.ts';
import { data } from '../../../data/index.ts';
import { FOES } from '../../../data/rules.ts';
import { change, combo, prowl, ram, rammed, restock, settle, things, wake } from '../core/arena.ts';

const row = data.bosses.drill, N = row.numbers, surface = data.attacks['drill.surface'], claws = data.attacks['drill.claws'], rocks = data.attacks['drill.rocks'], rush = data.attacks['drill.rush'];
const burst = blow({ tag: surface.id, base: surface.damage, heavy: true, area: true }), swipe = blow({ tag: claws.id, base: claws.damage }), crush = blow({ tag: rush.id, base: rush.damage, heavy: true });
const rock = blow({ tag: rocks.id, kind: 'hazard', base: rocks.damage, area: true });
const LEN = rush.warn!.len!, WIDE = rush.warn!.w!, BELL = 'mines.bell';

/** Чего нет в таблице. Секунды и метры. */
const T = {
  dig: 0.6, change: 3.2, brood: 2, recall: 55,
  /** Под землёй быстрее героя, но не вечно: догнал или прошло столько, пора наверх. */
  under: 1.45, hunt: 1.3, close: 2.8, rise: 0.75,
  /** Наверху переваливается, издалека спешит подойти: вплотную бьёт когтями, издалека трясёт потолок. */
  walk: 0.7, hurry: 1.4, sidle: 0.4, stop: 2.9, arm: 4.4,
  /** По кругу перед рывком: радиус, секунды, скорость. */
  round: 11, circle: 1, spin: 1.45,
  /** На колокол идёт напролом. */
  charge: 0.9, run: 15,
  puff: [1.5, 1.5, 1.4],
  spread: [3.6, 9], gap: 3.4,
  /** Ложные бугры Ночи и темнота Тьмы вокруг него. */
  lies: 2, lie: 5.5, gloom: 8,
  bellAt: 9.5, asleep: 1.7,
};
/** Связки по фазам, идут по кругу. dive: ушёл под пол и вынырнул; lines: круг под полом и линии насквозь. */
const PLANS = [
  [['dive'], ['drill.claws'], ['drill.claws', 'drill.rocks'], ['drill.claws']],
  [['dive'], ['drill.claws'], ['drill.claws', 'drill.rocks'], ['dive'], ['drill.claws'], ['drill.rocks']],
  [['lines'], ['drill.claws'], ['drill.rocks'], ['drill.claws'], ['dive'], ['drill.claws', 'drill.rocks']],
];

const cue = (s: Sim, me: Actor, id: string, x = me.x, z = me.z, value = 0): void => s.emit('cue', { id, actor: me.id, x, z, value });
const from = (me: Actor) => ({ source: me.id, team: me.team, x: me.x, z: me.z });
const buried = (me: Actor): boolean => me.layer === 'under';
function depth(s: Sim, me: Actor, layer: 'under' | 'ground'): void {
  if (me.layer === layer) return;
  me.layer = layer;
  s.emit('layer', { actor: me.id, layer });
}

function begin(s: Sim, me: Actor, again: boolean): void {
  restock(s, me, BELL, { tag: BELL, arena: row.arena, count: N.bells, at: T.bellAt, prop: { solid: true, r: 0.8 } });
  for (const p of things(s, BELL)) { p.uses = p.light = 0; s.level.setProp(p, 'idle'); }
  me.data.dim = s.difficulty.rules() === 'dark' ? 1 : 0;
  wake(s, me, again);
}

/** Ударили в колокол. Со второй фазы он бросает всё и идёт на звон; отзвонивший дважды его уже не обманет. */
function ring(s: Sim, p: Prop): void {
  const me = s.boss.active();
  p.data.rungAt = s.w.time;
  s.emit('cue', { id: 'drill.ring', actor: 0, x: p.x, z: p.z, value: p.uses });
  if (me?.def !== 'drill' || s.boss.phase(me) === 0 || p.uses >= N.bellUses) return;
  me.data.bell = p.id;
  cue(s, me, 'drill.hark');
}
function crashed(s: Sim, me: Actor, p: Prop): void {
  p.uses++;
  if (p.uses >= N.bellUses) p.light = 7;
  s.level.setProp(p, p.uses >= N.bellUses ? 'lit' : 'half');
  cue(s, me, 'drill.crash', p.x, p.z);
  // От такого звона глохнут и его Осколки.
  for (const a of s.w.actors) if (a === me || (a.master === me.id && !a.dead)) s.combat.status(a, status({ id: 'stun', time: N.stun, scripted: true }), me.id, 0);
}
/** Крупных Осколков не осталось, и новой стае есть место рядом с малыми. */
function mayCall(s: Sim, me: Actor): boolean {
  const kids = s.w.actors.filter((a) => a.master === me.id && !a.dead);
  return kids.length + N.summon <= FOES.summoned && !kids.some((a) => a.def === 'oskolok' && !a.data.shard);
}
/** Слепой: своих Осколков под лапами не видит и давит. Замани его на них. */
function trample(s: Sim, me: Actor, x: number, z: number, r: number): void {
  for (const a of s.w.actors) if (a.master === me.id && !a.dead && hypot(a.x - x, a.z - z) < r + a.r) s.combat.kill(a, 0, 'drill.trample');
}
/** Рывок наверху: бьёт телом и встаёт, если упёрся. Колокол его глушит, откуда бы он в него ни влетел. */
function plough(s: Sim, me: Actor, act: Action): void {
  if (me.drive) trample(s, me, me.x, me.z, me.r);
  const how = ram(s, me, act, crush), p = how && rammed(s, me, BELL, how);
  if (!how) return;
  me.data.lines = 0;
  if (p && s.boss.phase(me) > 0 && p.uses < N.bellUses) crashed(s, me, p); else cue(s, me, 'drill.bump');
}

/** Ложные бугры расходятся от него и врут, где он. */
function lies(s: Sim, me: Actor): void {
  if (s.difficulty.rules() === 'dusk') return;
  for (let i = 0; i < T.lies; i++) s.addZone({ def: 'drill.lie', owner: me.id, team: me.team, x: me.x, z: me.z, face: me.face, shape: { r: 1.1 }, until: s.w.time + T.hunt + surface.windup + 0.4, data: { side: i % 2 ? 1 : -1 } });
}
/** Тьма: рядом с ним кристаллы гаснут. */
function gloom(s: Sim, me: Actor): void {
  for (const p of s.w.props) if (p.def === 'mines.crystal' && p.state === 'lit' && !p.dead && hypot(p.x - me.x, p.z - me.z) < T.gloom) { p.light = 0; s.level.setProp(p, 'idle'); cue(s, me, 'drill.gloom', p.x, p.z); }
}

function hunt(s: Sim, me: Actor, t: Vec): void {
  const d = me.data, now = s.w.time;
  Object.assign(me.move, { mode: 'to', x: t.x, z: t.z, stop: 0.5, speed: T.under });
  if (hypot(t.x - me.x, t.z - me.z) < T.close || now - d.dugAt > T.hunt) s.ai.attack(me, 'drill.surface', t);
}
/** По кругу под стенами, потом насквозь через героя. */
function circle(s: Sim, me: Actor, t: Vec): void {
  const d = me.data, { homeX, homeZ } = me.ai, a = atan2(me.z - homeZ, me.x - homeX) + d.way * 0.45, x = homeX + cos(a) * T.round, z = homeZ + sin(a) * T.round;
  Object.assign(me.move, { mode: 'to', x, z, stop: 0.1, speed: T.spin });
  if (s.w.time - d.dugAt < T.circle || hypot(me.x - homeX, me.z - homeZ) < T.round - 2.5) { if (s.w.time - d.dugAt < T.circle * 2) return; }
  d.lines = 0;
  s.ai.attack(me, 'drill.rush', t);
}

export const content: Content = {
  bosses: {
    drill: {
      phases: row.phases,
      start: begin,
      resume: (s, me) => begin(s, me, true),
      phase(s, me, n) {
        me.data.plan = me.data.bell = me.data.lines = me.data.busy = 0;
        // Добил яд или огонь под полом: облик меняет на виду.
        depth(s, me, 'ground');
        change(s, me, T.change);
        if (n === 1) { s.boss.summon(me, 'oskolok', N.summon); me.restUntil += T.brood; me.data.callAt = s.w.time + T.recall; }
      },
      think(s, me, phase) {
        const t = s.ai.target(me), now = s.w.time, d = me.data;
        if (!t) return;
        if (d.dim) gloom(s, me);
        if (me.action) { d.busy = 1; return; }
        const bell = d.bell ? s.prop(d.bell) : null;
        // Звон важнее всего: ни передышки, ни связки.
        if (bell && !bell.dead) { d.comboAt = d.link = 0; if (s.ai.attack(me, 'drill.bell', bell)) d.bell = 0; return; }
        if (buried(me)) { if (d.mode === 2) circle(s, me, t); else hunt(s, me, t); return; }
        if (d.busy && !d.comboAt) { d.busy = 0; me.restUntil += T.puff[phase]; }
        const far = hypot(t.x - me.x, t.z - me.z) > T.arm;
        prowl(s, me, t, T.stop, far ? T.hurry : T.walk, T.sidle);
        if (me.restUntil > now) return;
        if (phase === 1 && !d.comboAt && now >= (d.callAt ?? 0) && mayCall(s, me)) {
          s.boss.summon(me, 'oskolok', N.summon);
          cue(s, me, 'drill.call');
          d.callAt = now + T.recall; me.restUntil = now + T.brood;
          return;
        }
        const plans = PLANS[phase], plan = plans[(d.plan ?? 0) % plans.length], [head] = plan;
        if (head === 'dive' || head === 'lines') { d.mode = head === 'lines' ? 2 : 1; if (s.ai.attack(me, 'drill.dig')) d.plan = (d.plan ?? 0) + 1; return; }
        if (combo(s, me, plan.map((id) => (far && id === 'drill.claws' ? 'drill.rocks' : id))) && !d.comboAt) d.plan = (d.plan ?? 0) + 1;
      },
    },
  },
  attacks: {
    // Нырнул: пол закрылся, дальше виден только бугор.
    'drill.dig': {
      windup: T.dig, tail: 0.05, seat: 'free',
      touch(s, me) {
        depth(s, me, 'under');
        me.data.dugAt = s.w.time;
        const t = s.ai.target(me);
        // По кругу в ту сторону, где до края ближе.
        me.data.way = t && turn(atan2(me.z - me.ai.homeZ, me.x - me.ai.homeX), atan2(t.z - me.ai.homeZ, t.x - me.ai.homeX)) > 0 ? -1 : 1;
        if (me.data.mode === 1) lies(s, me);
      },
      end(s, me) { me.restUntil = s.w.time; },
    },
    'drill.surface': {
      windup: surface.windup, tail: surface.tail, seat: 'free', warn: surface.warn!, atTarget: true,
      start(s, me, act) {
        const at = s.nav.nearest(act.x, act.z, me.r), zone = s.zone(act.zone);
        act.x = at.x; act.z = at.z;
        if (zone) { zone.x = at.x; zone.z = at.z; }
        s.nav.dash(me, at.x, at.z, act.windup * T.rise, true);
      },
      touch(s, me, act) {
        s.place(me, act.x, act.z);
        depth(s, me, 'ground');
        s.combat.strike(shape(surface.warn!), act.x, act.z, 0, burst, { ...from(me), swing: act.swing });
        trample(s, me, act.x, act.z, surface.warn!.r!);
      },
    },
    'drill.claws': { windup: claws.windup, tail: claws.tail, seat: 'free', warn: claws.warn!, blow: swipe },
    'drill.rocks': {
      windup: rocks.windup, tail: rocks.tail, seat: 'free',
      // Первый камень на героя, остальные вразброс: между тенями всегда можно встать.
      start(s, me, act) {
        const { count, radius } = rocks.numbers, hitAt = s.w.time + act.windup, spots: Vec[] = [{ x: act.x, z: act.z }];
        for (let k = 0; k < 40 && spots.length < count; k++) {
          const a = s.rnd('boss') * TAU, r = T.spread[0] + (T.spread[1] - T.spread[0]) * s.rnd('boss'), x = act.x + cos(a) * r, z = act.z + sin(a) * r;
          if (hypot(x - me.ai.homeX, z - me.ai.homeZ) < row.arena / 2 && spots.every((o) => hypot(o.x - x, o.z - z) >= T.gap)) spots.push({ x, z });
        }
        for (const p of spots) s.addZone({ def: 'drill.rock', owner: me.id, team: me.team, x: p.x, z: p.z, face: s.rnd('boss') * TAU, shape: { r: radius }, hitAt, until: hitAt + 1.2, blow: rock, swing: act.swing });
      },
    },
    // Насквозь через зал: трещина с кристаллами показывает путь.
    'drill.rush': {
      windup: rush.windup, tail: rush.numbers.dash + rush.tail, seat: 'free',
      start(s, me, act) {
        const hitAt = s.w.time + act.windup;
        act.zone = s.addZone({ def: 'drill.fault', owner: me.id, team: me.team, x: me.x, z: me.z, face: act.face, shape: { kind: 'line', len: LEN, w: WIDE }, hitAt, until: hitAt + rush.numbers.dash + 0.5, blow: crush, swing: act.swing }).id;
        act.data.fixed = 1;
      },
      touch(s, me, act) { depth(s, me, 'ground'); s.nav.dash(me, me.x + cos(act.face) * LEN, me.z + sin(act.face) * LEN, rush.numbers.dash, true); },
      tailStep: plough,
      cancel(_s, me) { me.data.lines = 0; },
      end(s, me, act) {
        const n = (me.data.lines = (me.data.lines ?? 0) + 1), t = s.ai.target(me);
        if (act.data.stopped && s.combat.has(me, 'stun')) return;
        if (n < rush.numbers.lines && t) { depth(s, me, 'under'); if (s.ai.attack(me, 'drill.rush', t)) return; }
        me.data.lines = 0;
        depth(s, me, 'ground');
      },
    },
    'drill.bell': {
      windup: T.charge, tail: 0.6, seat: 'free',
      start(s, me, act) {
        const len = hypot(act.x - me.x, act.z - me.z), hitAt = s.w.time + act.windup;
        act.data.run = len / T.run;
        act.total = act.windup + act.data.run + 0.6;
        act.zone = s.addZone({ def: 'warn', owner: me.id, team: me.team, x: me.x, z: me.z, face: act.face, shape: { kind: 'line', len, w: WIDE }, hitAt, until: hitAt + 0.5, swing: act.swing }).id;
      },
      touch(s, me, act) { depth(s, me, 'ground'); s.nav.dash(me, act.x, act.z, Math.max(0.1, act.data.run), true); },
      tailStep: plough,
    },
  },
  zones: {
    'drill.rock': { hit(s, z) { s.combat.strike(z.shape, z.x, z.z, 0, z.blow!, { source: z.owner, team: z.team, x: z.x, z: z.z, via: z.id, swing: z.swing }); z.blow = null; s.emit('cue', { id: 'drill.rock', actor: 0, x: z.x, z: z.z, value: 0 }); } },
    // Бьёт не трещина, а он сам, когда пробегает.
    'drill.fault': { hit(_s, z) { z.blow = null; } },
    'drill.lie': {
      step(s, z, dt) {
        const h = s.hero.actor(), a = atan2(z.z - h.z, z.x - h.x) + z.data.side * 0.6, x = h.x + cos(a) * T.lie - z.x, z2 = h.z + sin(a) * T.lie - z.z, far = hypot(x, z2);
        if (far < 0.3) return;
        z.x += (x / far) * 6 * dt; z.z += (z2 / far) * 6 * dt; z.face = atan2(z2, x);
      },
    },
  },
  props: {
    [BELL]: { hit(s, p, hit) { if (hit.source === s.w.hero.id && s.w.time - (p.data.rungAt ?? -9) > 0.5) ring(s, p); } },
  },
  mobs: { drill: { died(s, me) { depth(s, me, 'ground'); settle(s, me, T.asleep); } } },
};
