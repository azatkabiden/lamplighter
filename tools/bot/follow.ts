import { fingerprint } from '../../src/sim/sim.ts';
import type { Found } from './guard.ts';
import { makePlay } from './play.ts';
import { readRecord } from './record.ts';
import { readPlan } from './scene.ts';

/** Отпечаток мира раз в столько шагов. */
const EVERY = 600;
export interface Trail { marks: number[]; steps: number; last: number; found: Found | null }

/** Прогон по словам плана или по записи ввода. Одинаковый в Node и в браузере. code — отпечаток нынешних исходников. */
export function open(what: string, code = '-'): ReturnType<typeof makePlay> {
  if (!what.startsWith('fonar-bot')) return makePlay(readPlan(what.split(' ')));
  const { plan, turns, changed } = readRecord(what, code);
  return makePlay(plan, turns, changed);
}
/** Дойти до шага stop, не делая его. */
export function goTo(play: ReturnType<typeof makePlay>, stop: number, seen: () => void = () => {}): void { while (play.game.steps < stop && play.step()) seen(); }

/** Весь путь с отметками: по ним сверяют Node и браузер. */
export function follow(what: string, stop: number): Trail {
  const play = open(what), marks: number[] = [];
  goTo(play, stop, () => { if (play.game.steps % EVERY === 0) marks.push(fingerprint(play.game.s)); });
  const last = fingerprint(play.game.s), steps = play.game.steps;
  play.step();
  return { marks, steps, last, found: play.result.found };
}

/** Что происходит, строками: для остановки перед шагом. */
export function describe(play: ReturnType<typeof makePlay>): string {
  const { s, steps } = play.game, { run, hero: h, env } = s.w, me = s.hero.actor(), at = (o: { x: number; z: number }): string => `(${o.x.toFixed(2)}, ${o.z.toFixed(2)})`;
  const near = s.w.actors.filter((a) => a.id !== me.id && !a.dead).sort((a, b) => (a.x - me.x) ** 2 + (a.z - me.z) ** 2 - (b.x - me.x) ** 2 - (b.z - me.z) ** 2);
  return [
    `перед шагом ${steps} (${(steps / 60).toFixed(1)} с, мир ${play.game.worlds}, его шаг ${s.w.tick}): ${run.kind} ${run.level} ${run.difficulty}, зерно ${run.seed}`,
    `герой ${at(me)} здоровье ${me.hp.toFixed(1)}/${me.maxHp.toFixed(1)}, действие ${me.action?.id ?? 'нет'} ${me.action?.phase ?? ''}, попыток ${run.tries}, угольки ${s.w.profile.embers}, вспышка ${h.flash.toFixed(0)}${env.dark ? ', темно' : ''}`,
    `врагов ${near.length}${near.slice(0, 5).map((a) => `; ${a.def}#${a.id} ${at(a)} ${a.hp.toFixed(0)}/${a.maxHp.toFixed(0)} ${a.ai.state}`).join('')}`,
    `снарядов ${s.w.shots.length}, зон ${s.w.zones.length}, на земле ${s.w.drops.length}; бот: ${play.goal || '—'}`,
  ].join('\n');
}
