import { fingerprint } from '../../src/sim/sim.ts';
import type { Found } from './guard.ts';
import { makePlay } from './play.ts';
import { readRecord } from './record.ts';
import { readPlan } from './scene.ts';

/** World fingerprint every this many ticks. */
const EVERY = 600;
export interface Trail { marks: number[]; steps: number; last: number; found: Found | null }

/** Run by plan words or input record. Same in Node and browser. code — current source fingerprint. */
export function open(what: string, code = '-'): ReturnType<typeof makePlay> {
  if (!what.startsWith('fonar-bot')) return makePlay(readPlan(what.split(' ')));
  const { plan, turns, changed } = readRecord(what, code);
  return makePlay(plan, turns, changed);
}
/** Reach step stop without doing it. */
export function goTo(play: ReturnType<typeof makePlay>, stop: number, seen: () => void = () => {}): void { while (play.game.steps < stop && play.step()) seen(); }

/** Whole path with marks: Node and browser are compared by them. */
export function follow(what: string, stop: number): Trail {
  const play = open(what), marks: number[] = [];
  goTo(play, stop, () => { if (play.game.steps % EVERY === 0) marks.push(fingerprint(play.game.s)); });
  const last = fingerprint(play.game.s), steps = play.game.steps;
  play.step();
  return { marks, steps, last, found: play.result.found };
}

/** What's happening, as lines: for a stop before a step. */
export function describe(play: ReturnType<typeof makePlay>): string {
  const { s, steps } = play.game, { run, hero: h, env } = s.w, me = s.hero.actor(), at = (o: { x: number; z: number }): string => `(${o.x.toFixed(2)}, ${o.z.toFixed(2)})`;
  const near = s.w.actors.filter((a) => a.id !== me.id && !a.dead).sort((a, b) => (a.x - me.x) ** 2 + (a.z - me.z) ** 2 - (b.x - me.x) ** 2 - (b.z - me.z) ** 2);
  return [
    `before step ${steps} (${(steps / 60).toFixed(1)} s, world ${play.game.worlds}, its step ${s.w.tick}): ${run.kind} ${run.level} ${run.difficulty}, seed ${run.seed}`,
    `hero ${at(me)} health ${me.hp.toFixed(1)}/${me.maxHp.toFixed(1)}, action ${me.action?.id ?? 'none'} ${me.action?.phase ?? ''}, attempts ${run.tries}, embers ${s.w.profile.embers}, flash ${h.flash.toFixed(0)}${env.dark ? ', dark' : ''}`,
    `foes ${near.length}${near.slice(0, 5).map((a) => `; ${a.def}#${a.id} ${at(a)} ${a.hp.toFixed(0)}/${a.maxHp.toFixed(0)} ${a.ai.state}`).join('')}`,
    `projectiles ${s.w.shots.length}, zones ${s.w.zones.length}, on the ground ${s.w.drops.length}; bot: ${play.goal || '—'}`,
  ].join('\n');
}
