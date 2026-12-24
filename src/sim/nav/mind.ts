import type { Sim } from '../../core/api.ts';
import { hypot } from '../../core/math.ts';
import type { Actor } from '../../core/types.ts';
import { aloof, mustQueue, steer } from './crowd.ts';
import type { Crowd } from './crowd.ts';
import type { Grid } from './grid.ts';
import { cm, GOING, HERE, mm, QUEUED, trouble } from './paths.ts';
import type { Agent, Paths } from './paths.ts';
import { bumps } from './search.ts';

/** Столько секунд без хода значит пробка: искать путь вокруг. Дважды столько: пора протискиваться. */
const JAM = 0.7;
/** К этому времени путь вокруг уже искали. */
const WEDGED = 1;
/** Бьющий ближе этого к цели занимает место. Замерший без дела (манекен под взглядом) только там, где встал бы сам идущий: иначе за ним ждали бы вечно. */
const TAKEN = 3;
/** Столько секунд ждёт за стоящим без дела. Дальше обходит: манекен под взглядом и отдыхающий близнец сами не отойдут. */
const PATIENCE = 1;
/** Один и тот же герой или место, м. */
const SAME = 1.5;
/** Дольше путь не живёт: мир вокруг уже другой. */
const OLD = 6;
/** Думает раз в столько шагов, каждый в свой черёд. */
export const EVERY = 6;
/** Стоящий в толкотне пробует пойти раз в столько раздумий. */
const PAUSE = 4;

/** Мысли идущих врагов: куда повернуть, ждать ли, как разойтись. */
export function makeMind(s: Sim, paths: Paths, c: Crowd, list: Actor[], minds: (Agent | null)[]) {
  let g: Grid;

  /** Сколько ещё идти. */
  function ahead(j: number): number {
    const path = minds[j]?.path ?? [];
    let x = c.x[j], z = c.z[j], sum = 0;
    for (let k = 0; k < path.length; k += 2) { sum += hypot(path[k] - x, path[k + 1] - z); x = path[k]; z = path[k + 1]; }
    return path.length ? sum : hypot(c.gx[j] - x, c.gz[j] - z);
  }
  const sameGoal = (i: number, j: number): boolean => hypot(c.gx[j] - c.gx[i], c.gz[j] - c.gz[i]) < SAME;

  /** Вокруг стража и босса место есть всегда: за его спиной не ждут, а обходят. */
  const giant = (j: number): boolean => list[j].rank === 'boss' || list[j].rank === 'guard';

  /** Кто рядом стоит или сам застрял: путь ляжет вокруг них. */
  function standing(i: number): number[] {
    const out: number[] = [];
    for (let j = 0; j < c.n; j++) {
      if (j === i || c.layer[j] !== c.layer[i] || (c.going[j] && !c.settled[j] && list[j].move.stuck < JAM / 2)) continue;
      const idle = minds[i]!.idle > 0 && !c.going[j] && !list[j].action;
      // Попутчик к той же цели не пробка, а очередь.
      if ((!idle && sameGoal(i, j) && !aloof(c, i, j, ahead(j))) || hypot(c.x[j] - c.x[i], c.z[j] - c.z[i]) > 6) continue;
      // Стоящий у самой цели обычно сам займёт место. Кого ждать надоело, того путь обходит и там.
      if (!idle && hypot(c.gx[i] - c.x[j], c.gz[i] - c.z[j]) < c.r[j] + list[i].move.stop) continue;
      out.push(cm(c.x[j]), cm(c.z[j]), c.r[j]);
    }
    return out;
  }

  /** Держаться пути: подвинуть хвост за целью, срезать пройденное, попросить новый, если этот испортился. */
  function follow(a: Actor, ag: Agent, fly: boolean): void {
    const m = a.move, path = ag.path, n = path.length, old = s.w.time - ag.made;
    let lost = false;
    if (hypot(m.x - path[n - 2], m.z - path[n - 1]) > 0.3) {
      const px = n > 2 ? path[n - 4] : a.x, pz = n > 2 ? path[n - 3] : a.z;
      if (g.open(px, pz, m.x, m.z, a.r, fly)) { path[n - 2] = cm(m.x); path[n - 1] = cm(m.z); }
      else if (n < 60 && g.open(path[n - 2], path[n - 1], m.x, m.z, a.r, fly)) path.push(cm(m.x), cm(m.z));
      else lost = hypot(m.x - path[n - 2], m.z - path[n - 1]) > a.r + 1;
    }
    let skip = 0;
    for (; skip < 8 && skip + 2 < path.length; skip += 2) {
      const close = hypot(path[skip] - a.x, path[skip + 1] - a.z) < 0.3, x = path[skip + 2], z = path[skip + 3];
      if (!close && (!g.open(a.x, a.z, x, z, a.r, fly) || (ag.trouble && bumps(ag.trouble.avoid, a.x, a.z, x, z, a.r)))) break;
    }
    if (skip) path.splice(0, skip);
    if (old > OLD || (old > 1 && (lost || !g.open(a.x, a.z, path[0], path[1], a.r, fly)))) paths.ask(a.id);
  }

  /** Направление на цель или на точку обхода. */
  function route(i: number, a: Actor, ag: Agent, dist: number): void {
    const m = a.move, now = s.w.time, fly = a.layer === 'air';
    let x = m.x, z = m.z;
    if (a.platform && s.platform(a.platform)?.moving) ag.path = [];
    else {
      if (m.stuck > JAM && now >= (ag.trouble?.again ?? 0)) {
        const t = trouble(ag);
        t.detour = cm(now + 3);
        t.again = cm(now + 1.5);
        t.avoid = standing(i);
        paths.ask(a.id);
      }
      // Проверять до самой цели нельзя: большой не поместится там, где у стены стоит малый.
      const k = dist > 0 ? Math.max(0, dist - Math.max(m.stop, a.r)) / dist : 0;
      if (!(ag.trouble && ag.trouble.detour > now) && g.open(a.x, a.z, a.x + (x - a.x) * k, a.z + (z - a.z) * k, a.r, fly) && s.nav.ray(a.x, a.z, x, z, true) === 1) {
        if (ag.path.length) ag.path = [];
        if (ag.trouble && ag.trouble.soft <= now && ag.trouble.again <= now) ag.trouble = null;
      } else if (ag.path.length) {
        follow(a, ag, fly);
        x = ag.path[0];
        z = ag.path[1];
        // Путь кончился, не дойдя до цели: тела перегородили всё. Ждать нового, уже сквозь них, а не кружить на месте.
        if (ag.path.length === 2 && hypot(x - a.x, z - a.z) < 0.4 && hypot(x - m.x, z - m.z) > a.r + 1) {
          if (ag.trouble?.avoid.length || now > ag.made + 1) { if (ag.trouble) ag.trouble.avoid = []; paths.ask(a.id); }
          x = a.x; z = a.z;
        }
      } else if (now >= (ag.trouble?.again ?? 0) || ag.trouble!.detour > now) paths.ask(a.id);
    }
    const dx = x - a.x, dz = z - a.z, len = hypot(dx, dz);
    ag.dx = len > 0.05 ? mm(dx / len) : 0;
    ag.dz = len > 0.05 ? mm(dz / len) : 0;
  }

  /** Двоим в узком проходе не разойтись: протискиваются, пока не выйдут друг из друга. Великан отдыхает поодаль от цели и запер мелкого у стены: застрял только мелкий, протискивается мимо. */
  function squeeze(i: number, ag: Agent): void {
    const stuck = list[i].move.stuck;
    for (let j = 0; j < c.n; j++) {
      // Героя не протиснуть: он сам себе хозяин.
      if (j === i || !minds[j] || c.layer[j] !== c.layer[i]) continue;
      const dx = c.x[j] - c.x[i], dz = c.z[j] - c.z[i], R = c.r[i] + c.r[j], dd = dx * dx + dz * dz;
      if (dd > (R + 0.4) * (R + 0.4)) continue;
      if (stuck > WEDGED && c.r[j] > 2 * c.r[i] && sameGoal(i, j) && aloof(c, i, j, ahead(j))) { trouble(ag).soft = trouble(minds[j]!).soft = cm(s.w.time + 1); continue; }
      const meet = stuck > 2 * JAM && list[j].move.stuck > 2 * JAM && !sameGoal(i, j) && (c.dx[j] * ag.dx + c.dz[j] * ag.dz < -0.5 || stuck > 4 * JAM);
      if (meet || (c.soft[j] && dd < R * R && (stuck > 2 * JAM || c.soft[i]))) trouble(ag).soft = cm(s.w.time + 1);
    }
  }

  return {
    use(grid: Grid): void { g = grid; },
    think(i: number, a: Actor, ag: Agent, speed: number): void {
      const m = a.move, stop = (rest: Agent['rest']): void => { ag.rest = rest; ag.tx = ag.tz = 0; };
      let left = 1e9;
      ag.mode = m.mode as Agent['mode']; ag.mx = cm(m.x); ag.mz = cm(m.z);
      if (m.mode === 'dir') {
        const len = hypot(m.x, m.z);
        ag.dx = len > 0.01 ? mm(m.x / len) : 0;
        ag.dz = len > 0.01 ? mm(m.z / len) : 0;
        speed *= Math.min(1, len);
        if (ag.path.length) ag.path = [];
      } else {
        const dist = hypot(m.x - a.x, m.z - a.z);
        left = Math.max(0, dist - m.stop);
        // Дошедший не срывается с места из-за каждого шага цели. Через стену «дошёл» не считается.
        if (left <= (ag.rest === HERE ? 0.05 + Math.min(0.3, m.stop * 0.3) : 0.04) && s.nav.ray(a.x, a.z, m.x, m.z, m.stop < 3) === 1) {
          ag.path = [];
          ag.idle = 0;
          ag.dx = ag.dz = 0;
          if (ag.trouble && ag.trouble.soft <= s.w.time) ag.trouble = null;
          stop(HERE);
          return;
        }
        route(i, a, ag, dist);
        // Разным радиусам путь разный, поэтому долго упёршийся сравнивает длину с запасом. Ненадолго: иначе двое ждали бы друг друга.
        if (ag.rest === QUEUED || ag.gain < 0.25 * speed) {
          const slack = m.stuck > 2 * JAM ? 4 : 0, near = Math.min(TAKEN, m.stop + a.r);
          if (mustQueue(c, i, ag.dx, ag.dz, ahead, slack, (j) => (!list[j].action ? 0 : giant(j) ? near : TAKEN))) { ag.idle = 0; stop(QUEUED); return; }
          if (!mustQueue(c, i, ag.dx, ag.dz, ahead, slack, () => near)) ag.idle = 0;
          else {
            ag.idle ||= cm(s.w.time);
            if (s.w.time - ag.idle < PATIENCE) { stop(QUEUED); return; }
          }
        }
        if (ag.path.length) left = 1e9; else if (left < 1) speed = Math.min(speed, Math.max(0.3, left * 6));
      }
      if (!speed || (!ag.dx && !ag.dz)) { stop(GOING); return; }
      ag.rest = GOING;
      if (m.stuck > WEDGED || (ag.trouble && ag.trouble.soft > s.w.time)) squeeze(i, ag);
      // Остановился в толкотне: осмотреться не сразу. Иначе топчется туда-сюда.
      if (!ag.tx && !ag.tz && m.stuck > 0.05 && m.stuck < 2 * JAM && Math.floor((s.w.tick + a.id) / EVERY) % PAUSE) return;
      steer(c, g, i, ag, ag.dx, ag.dz, speed, left, 1 / (1 + Math.max(0, m.stuck - 0.5)), a.layer === 'air');
      ag.tx = mm(ag.tx); ag.tz = mm(ag.tz);
    },
  };
}
