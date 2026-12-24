import type { Sim } from '../../src/core/api.ts';
import type { GameEvent } from '../../src/core/events.ts';
import { atan2, cos, hypot, sin, TAU, turn } from '../../src/core/math.ts';
import type { Actor, Id, Wall } from '../../src/core/types.ts';
import { data } from '../../src/data/index.ts';
import { COMBAT, DIFFICULTY, FOES, HERO } from '../../src/data/rules.ts';
import { makeGrid } from '../../src/sim/nav/grid.ts';
import type { Grid } from '../../src/sim/nav/grid.ts';

/** Движение и замах: кто с какой скоростью идёт, за сколько бьёт, сквозь что не проходит и сколько может стоять. */
const CAP = COMBAT.caps, ROLL = HERO.dodge, STEP = 1 / 60, EPS = 1e-6;
/** Сколько враг может стоять без дела, если герой рядом и на виду, с. Дальше NEAR ему можно ждать своей очереди. */
const FROZEN = 3, NEAR = 5;
/** Голодный враг идёт быстрее, но не больше этого; страж и босс не быстрее стольких м/с. */
const HURRY = 1.3, BIG = [3, 4.5] as const;
/** Столько шагов ходьбы хватит, чтобы хоть раз набрать полную скорость. */
const WALK = 600;
const MOON = data.legends['moon-sickle'].numbers;
/** Замахи и снаряды набросков из sim/examples: в data их нет. */
const WINDUPS: Record<string, number> = { 'elite.throw': data.elites.thrower.numbers.windup };
const DRAFT_SHOT = 12;
/** Дальше стольких метров вперёд идущий на соседа не смотрит. */
const LINE = 5;
/** Новую скорость враг выбирает раз в шесть шагов. */
const THINK = 6 * STEP;
const N = { x: 0, z: 0 };

/** До середины стены. */
function away(w: Wall, x: number, z: number): number {
  const dx = w.x2 - w.x, dz = w.z2 - w.z, dd = dx * dx + dz * dz, k = dd ? Math.max(0, Math.min(1, ((x - w.x) * dx + (z - w.z) * dz) / dd)) : 0;
  return hypot(x - w.x - dx * k, z - w.z - dz * k);
}
const big = (a: Actor): boolean => a.rank === 'guard' || a.rank === 'boss';
/** Деваться некуда: стена, вода, сосед или сам герой со всех восьми сторон. */
function cornered(s: Sim, a: Actor): boolean {
  for (let k = 0; k < 8; k++) {
    const x = a.x + cos((k * TAU) / 8) * 0.5, z = a.z + sin((k * TAU) / 8) * 0.5;
    if (s.nav.free(x, z, a.r) && !s.w.actors.some((o) => o !== a && !o.dead && o.layer === 'ground' && hypot(o.x - x, o.z - z) < Math.min(o.r + a.r, hypot(o.x - a.x, o.z - a.z)))) return false;
  }
  return true;
}
/** Впереди свой, и он сам идёт медленнее: в узком месте за ним тянется вся колонна. */
const behind = (s: Sim, a: Actor): boolean => s.w.actors.some((o) => {
  const dx = o.x - a.x, dz = o.z - a.z, d = hypot(dx, dz);
  return o !== a && !o.dead && o.team === a.team && o.layer === a.layer && d < LINE && dx * a.vx + dz * a.vz > 0.5 * d * hypot(a.vx, a.vz) && hypot(o.vx, o.vz) < 0.9 * a.speed;
});
function paceOf(a: Actor): number {
  const row = data.foes[a.def] ?? data.foes[data.guards[a.def]?.base];
  return big(a) ? Math.max(BIG[0], Math.min(BIG[1], data.guards[a.def] ? row.speed : BIG[1])) : (row?.speed ?? 0);
}

export function makeMotion() {
  let grid: Grid, path = 0, limit = 0, steps = 0;
  const still = new Map<Id, { x: number; z: number; face: number; since: number }>();
  /** Кто идёт быстрее предела: с какого времени и какой предел был до этого. */
  const over = new Map<Id, { since: number; top: number }>();
  /** Чей замах когда начался и сколько длится. */
  const windups = new Map<Id, { id: string; at: number; time: number }>();
  /** Предел скорости каждого врага в прошлом шаге. */
  const pace = new Map<Id, number>();
  let swing = { at: -9, windup: 0, total: 0, open: false, broken: true };
  /** Лучшая доля полной скорости за шаги ходьбы: герой и каждый вид врагов. */
  const walked = new Map<string, { n: number; best: number }>();

  /** Стены, что уже стояли шаг назад. */
  let old = new Set<Id>();
  /** Откуда нарисован замах: прыгнувший в конце бьёт оттуда, а не с места, где приземлился. */
  const drawn = new Map<Id, { x: number; z: number }>();

  /** Удар врага сквозь стену: ни середины, ни боков героя из середины удара не видно. */
  function walls(s: Sim, events: readonly GameEvent[]): string {
    for (const e of events) {
      const row = e.type === 'hit' && e.target === s.w.hero.id && !e.secondary ? s.reg.attacks[e.tag] : null;
      if (e.type !== 'hit' || !row?.blow || !row.warn || row.touch || row.ground || row.atTarget) continue;
      const a = s.actor(e.source);
      if (!a || a.drive) continue;
      const seen = (o: { x: number; z: number }): boolean => {
        const dx = e.x - o.x, dz = e.z - o.z, d = hypot(dx, dz), k = d > 0 ? (0.8 * HERO.radius) / d : 0;
        return [0, k, -k].some((n) => grid.ray(o.x, o.z, e.x - dz * n, e.z + dx * n, true, N) === 1);
      };
      // Круг может лежать отдельно от тела: Хор прыгает в него, и бьёт он из своей середины.
      if (!seen(a) && !seen(drawn.get(a.id) ?? a) && !s.w.zones.some((z) => z.owner === a.id && z.blow?.tag === e.tag && seen(z))) return `${e.tag} из (${a.x.toFixed(1)}, ${a.z.toFixed(1)}) в (${e.x.toFixed(1)}, ${e.z.toFixed(1)}) сквозь стену`;
    }
    drawn.clear();
    for (const a of s.w.actors) { const z = a.action?.phase === 'windup' ? s.zone(a.action.zone) : null; if (z) drawn.set(a.id, { x: z.x, z: z.z }); }
    const me = s.hero.actor(), fresh = s.w.walls.filter((w) => !old.has(w.id));
    if (fresh.length || old.size !== s.w.walls.length) old = new Set(s.w.walls.map((w) => w.id));
    if (me.layer !== 'ground' || me.platform || (me.x === me.px && me.z === me.pz)) return '';
    // Стена выросла прямо на герое (Снежник) и вытолкнула его: сам он сквозь неё не шёл.
    if (fresh.some((w) => away(w, me.px, me.pz) < w.r + me.r)) return '';
    return grid.ray(me.px, me.pz, me.x, me.z, true, N) < 1 ? `герой прошёл сквозь стену из (${me.px.toFixed(1)}, ${me.pz.toFixed(1)}) в (${me.x.toFixed(1)}, ${me.z.toFixed(1)})` : '';
  }

  function gait(key: string, share: number, least: number): string {
    const w = walked.get(key) ?? { n: 0, best: 0 };
    walked.set(key, w);
    w.n++; w.best = Math.max(w.best, share);
    if (w.n < WALK) return '';
    walked.delete(key);
    return w.best < least ? `${key} за ${WALK / 60} с ходьбы не набрал и ${(w.best * 100).toFixed(0)}% своей скорости` : '';
  }
  /** Скорость по data и прибавкам: выше не бывает ни шага, а в полную силу идут хоть иногда. */
  function speed(s: Sim, events: readonly GameEvent[]): string {
    const me = s.hero.actor();
    for (const a of s.w.actors) {
      const hero = a === me, own = hero ? HERO.run : a.team === 'foe' ? paceOf(a) : 0;
      // На плоту и в клети везут: своим ходом там идти некуда.
      if (!own || a.drive || a.dead || a.platform) continue;
      const most = own * Math.max(0.1, 1 + Math.min(CAP.move, a.mods.move)), v = hypot(a.vx, a.vz);
      const fast = v > most * (hero ? 1 : HURRY) + 0.02 && (hero || a.mods.move >= 0) && v > own * (hero ? 0 : HURRY), was = over.get(a.id);
      const late = was ?? { since: s.w.time, top: pace.get(a.id) ?? 0 };
      if (!fast) over.delete(a.id); else over.set(a.id, late);
      // Замедлили или сняли прибавку на ходу: враг тормозит не сразу, но прежнего предела не превышает.
      const slowing = !hero && v <= late.top + EPS && s.w.time - late.since <= s.w.env.accel + THINK;
      pace.set(a.id, most * HURRY + 0.02);
      if (fast && !slowing) return `${a.def} идёт ${v.toFixed(2)} м/с, по данным не больше ${(most * (hero ? 1 : HURRY)).toFixed(2)}`;
      if (a.move.mode === 'stay' || a.action || a.tempo < 1 || a.mods.move < 0 || (!hero && (a.ai.state !== 'chase' || a.move.speed < 1))) continue;
      // У своей точки тормозит по праву: полной скорости nav даёт только за most / 6 м до остановки.
      if (a.move.mode === 'to' && hypot(a.move.x - a.x, a.move.z - a.z) <= a.move.stop + most / 6) continue;
      // Герой стоит или упёрся в преграду: это не ходьба.
      if (hero && (hypot(a.move.x, a.move.z) <= 0.95 || !grid.open(a.x, a.z, a.x + a.move.x * 0.5, a.z + a.move.z * 0.5, a.r, false))) continue;
      // На мели все, кроме болотных, медленнее по правилу топей.
      if (s.nav.ground(a.x, a.z) === 'shallow') continue;
      if (!hero && behind(s, a)) continue;
      const bad = gait(a.def, v / most, hero ? 0.95 : 0.6);
      // Клеть увезла героя: до него не дойти, и враг по праву стоит на берегу.
      if (bad && !hero && s.nav.distance(a, me) >= 1e6) continue;
      if (bad) return bad;
    }
    // Место меняется не быстрее, чем скорость, толчок и ветер вместе; толпа и стена двигают ещё немного.
    const d = me.drive, moved = hypot(me.x - me.px, me.z - me.pz);
    // «Нора» переносит сразу.
    if (d || events.some((e) => e.type === 'cue' && e.id === 'artifact.burrow.out') || me.platform || me.hp <= 0 || s.w.platforms.length) { path = limit = steps = 0; return ''; }
    path += moved; limit += (HERO.run * (1 + CAP.move) + hypot(me.fx, me.fz) + hypot(me.kx, me.kz) * 1.15) * STEP;
    if (++steps < 30) return '';
    const far = path, most = limit;
    path = limit = steps = 0;
    return far > most * 1.05 + 0.5 ? `герой прошёл ${far.toFixed(1)} м за полсекунды, а мог ${most.toFixed(1)}` : '';
  }

  /** Замах врага не короче таблицы, и удар не раньше замаха. */
  function telegraph(s: Sim, events: readonly GameEvent[]): string {
    const now = s.w.time;
    for (const e of events) {
      if (e.type === 'windup') {
        const row = data.attacks[e.id]?.windup ?? WINDUPS[e.id], a = s.actor(e.actor), dark = DIFFICULTY[s.w.run.difficulty];
        // Погиб в том же шаге: прибавок у него уже нет, и сверять замах не с чем.
        if (row === undefined || !a || a.dead) continue;
        const want = (a?.rank === 'boss' ? row : Math.min(row, Math.max(dark.minWindup, row * dark.windup))) * (1 + (a?.mods.windup ?? 0));
        if (Math.abs(e.time - want) > 0.01) return `${e.id}: замах ${e.time.toFixed(2)} с, по данным ${want.toFixed(2)}`;
        const was = windups.get(e.actor);
        // «Эхо» повторяет замах само, без передышки.
        if (was && was.id === e.id && a && !big(a) && !s.w.mod.ai.echoes.length && now - was.at < was.time + FOES.rest[0] / 2 && now - was.at > STEP / 2) return `${e.id}: новый замах через ${(now - was.at).toFixed(2)} с, передышки не было`;
        windups.set(e.actor, { id: e.id, at: now, time: e.time });
      }
      if (e.type === 'interrupted') windups.delete(e.actor);
      if (e.type === 'touch' && e.actor !== s.w.hero.id) {
        const w = windups.get(e.actor);
        if (w?.id === e.id && !s.w.mod.ai.echoes.length && now - w.at < w.time - 2 * STEP) return `${e.id} ударил через ${(now - w.at).toFixed(2)} с после начала замаха в ${w.time.toFixed(2)} с`;
      }
      if (e.type === 'shot') {
        const shot = s.w.shots.find((o) => o.id === e.shot), a = s.actor(e.owner);
        if (!shot || !a || a.team === 'none' || shot.total) continue;
        const list = (data.foes[a.def] ?? data.guards[a.def])?.attacks.map((id) => data.attacks[id].numbers.speed ?? 0) ?? [], most = a.id === s.w.hero.id ? data.ranged[e.def]?.speed : Math.max(DRAFT_SHOT, ...list);
        if (most && hypot(shot.vx, shot.vz) > most * 1.01) return `снаряд ${e.def} летит ${hypot(shot.vx, shot.vz).toFixed(1)} м/с, по данным ${most}`;
      }
    }
    return '';
  }

  /** «Лунный серп» ускоряет один этот удар: насколько, говорит его сигнал. */
  const moon = (events: readonly GameEvent[], hero: Id): number => { const e = events.find((o) => o.type === 'cue' && o.id === 'legend.moon-sickle' && o.actor === hero); return e?.type === 'cue' ? e.value * MOON.max : 0; };
  /** Темп ударов героя и длина переката. */
  function tempo(s: Sim, events: readonly GameEvent[]): string {
    const me = s.hero.actor(), now = s.w.time;
    for (const e of events) {
      if (e.type === 'swing' && e.actor === me.id) {
        const f = data.melee[e.id], time = f.hits[e.step].time, fast = 1 + Math.min(CAP.attackSpeed, me.mods.attackSpeed + moon(events, me.id)), late = HERO.swapTouch;
        if (e.total < time / fast - 0.005 || e.total > time / fast + late + 0.005) return `удар ${e.id} длится ${e.total.toFixed(2)} с, по данным ${(time / fast).toFixed(2)}`;
        if (!swing.broken && now - swing.at < swing.total - 2 * STEP) return `новый удар ${e.id} через ${(now - swing.at).toFixed(2)} с, прежний длится ${swing.total.toFixed(2)}`;
        swing = { at: now, windup: e.windup, total: e.total, open: true, broken: false };
      }
      if (e.type === 'touch' && e.actor === me.id && swing.open) {
        swing.open = false;
        if (now - swing.at < swing.windup - 2 * STEP) return `удар ${e.id} дошёл через ${(now - swing.at).toFixed(2)} с, замах ${swing.windup.toFixed(2)}`;
      }
      if (e.type === 'dodge' && e.actor === me.id) {
        // Плот и трамвай в этом же шаге увозят начало рывка или его конец.
        const d = me.drive, rode = s.w.platforms.reduce((most, p) => Math.max(most, hypot(p.x - p.px, p.z - p.pz)), 0);
        if (d?.mode === 'dash' && (hypot(d.x - d.x0, d.z - d.z0) > ROLL.distance + rode + 0.01 || Math.abs(d.time - ROLL.time) > EPS)) return `перекат на ${hypot(d.x - d.x0, d.z - d.z0).toFixed(1)} м за ${d.time.toFixed(2)} с, по данным ${ROLL.distance} м за ${ROLL.time}`;
      }
      // Перекат, вспышка, смена оружия, падение и гибель обрывают удар.
      if (['dodge', 'flash', 'equipped', 'heroDown'].includes(e.type) || (e.type === 'hit' && e.target === me.id && e.heavy)) swing.broken = true;
    }
    return '';
  }

  /** Живой враг рядом с героем не стоит столбом: идёт, бьёт или ждёт очереди на ходу. Раз в 10 шагов: точнее не нужно. */
  function frozen(s: Sim): string {
    const { w } = s, me = s.hero.actor(), now = w.time;
    if (w.tick % 10) return '';
    if (w.run.over || me.hp <= 0 || me.hidden) { still.clear(); return ''; }
    const alive = new Set<Id>();
    // Манекен под взглядом и Тень на свету замирают по правилу, а обманка Пень-Деда не ходит вовсе.
    // Герой плывёт на плоту или едет в клети: с берега до него не достать, ждать по праву.
    for (const a of w.actors) {
      const known = big(a) ? !!s.reg.bosses[a.def] : !!s.reg.mobs[a.def], far = hypot(a.x - me.x, a.z - me.z);
      if (a.team !== 'foe' || !known || a.layer !== 'ground' || a.tempo === 0 || !a.speed || a.action || a.drive || a.wardUntil > now || a.data.peace || a.data.still || a.data.lit || (me.platform && a.platform !== me.platform) || far > NEAR || now - a.bornAt < FROZEN || grid.ray(a.x, a.z, me.x, me.z, true, N) < 1) continue;
      alive.add(a.id);
      // Поворачиваться к герою, который кружит рядом, тоже дело: бьют только вперёд.
      const was = still.get(a.id), aside = Math.abs(turn(a.face, atan2(me.z - a.z, me.x - a.x))) > 0.4;
      if (!was || hypot(a.x - was.x, a.z - was.z) > 0.05 || (aside && a.face !== was.face)) { still.set(a.id, { x: a.x, z: a.z, face: a.face, since: now }); continue; }
      was.face = a.face;
      const time = now - was.since, most = FROZEN + (big(a) ? FOES.boss.rest[1] : 0);
      if (time > most && !cornered(s, a)) return `${a.def} стоит ${time.toFixed(1)} с в ${far.toFixed(1)} м от героя, состояние ${a.ai.state}`;
    }
    for (const id of still.keys()) if (!alive.has(id)) still.delete(id);
    return '';
  }

  return {
    enter(s: Sim): void {
      grid = makeGrid(s, s.map);
      still.clear(); over.clear(); pace.clear(); windups.clear(); drawn.clear(); path = limit = steps = 0; swing = { ...swing, open: false, broken: true };
    },
    /** Смена вещей обрывает удар. */
    command(): void { swing.broken = true; },
    walls,
    speed,
    beats: (s: Sim, events: readonly GameEvent[]): string => telegraph(s, events) || tempo(s, events),
    frozen,
  };
}
