import type { Sim } from '../../core/api.ts';
import type { GameEvent } from '../../core/events.ts';
import { data } from '../../data/index.ts';
import { byId } from '../../data/units.ts';
import { sampleOf } from '../../data/worlds/sample/index.ts';
import { readBot } from '../../../tools/bot/index.ts';
import type { Turn } from '../../../tools/bot/index.ts';
import { firstRun } from '../../sim/campaign/index.ts';
import { starter } from '../../sim/loot/index.ts';
import { createSim, newProfile } from '../../sim/sim.ts';
import { capture, leave, resume } from '../save/world.ts';
import type { Body } from '../save/world.ts';
import { makeStory } from './index.ts';
import type { Story } from './index.ts';
import { quietView } from './view.ts';

// Обучение проверяется на пробных кусках: настоящие меняются вместе с уровнями.
for (const id in data.pieces) delete data.pieces[id];
Object.assign(data.pieces, byId((['forest', 'swamp', 'mines', 'pass', 'city'] as const).flatMap((w) => sampleOf(w))));

export interface Card { id: string; from: number; to: number; done: boolean; /** Оборвали конец вылазки, гибель или новое место. */ cut?: boolean }
export interface Played { s: Sim; story: Story; cards: Card[]; lines: string[]; worlds: number; bad: string[] }

/** Игра без картинки с обучением, для проверок. change правит ход бота. until: когда хватит. */
export function play(bot: string, seed: number, minutes: number, change: (t: Turn, now: Played) => Turn, until: (p: Played) => boolean = () => false): Played {
  const events: GameEvent[] = [], cards: Card[] = [], lines: string[] = [], bad: string[] = [];
  const view = quietView(), story = makeStory(view, { label: (k) => `<${k}>`, random: () => 0.3 }), o = { listeners: [(e: GameEvent) => { events.push(e); story.event(e); }] };
  const brain = readBot(`${bot}:${seed}`), out = { story, cards, lines, worlds: 0, bad } as unknown as Played;
  let s = createSim(firstRun(seed), starter(newProfile()), o), heard: GameEvent[] = [], clock = 0;
  out.s = s;
  const enter = (next: Sim): void => { const c = cards.at(-1); if (c && !c.to) { c.to = clock; c.cut = true; } out.s = s = next; out.worlds++; story.world(s); };
  story.world(s);
  for (let i = 0; i < minutes * 3600 && !until(out); i++) {
    const turn = change(brain.turn(s, heard), out);
    events.length = 0;
    for (const it of turn.ops) {
      if (it.op === 'reload') { const back = resume(JSON.parse(capture(s)) as Body, o); if (!back.sim) throw new Error('вылазка не продолжилась'); enter(back.sim); } else if (it.op === 'command') s.command(it.c);
    }
    s.step(turn.input);
    heard = [...events];
    clock += 1 / 60;
    story.update(1 / 60);
    const { hint, talk } = story.now, last = cards.at(-1);
    if (last && !last.to && hint?.id !== last.id) { last.to = clock; last.cut = s.w.run.over !== '' || s.hero.actor().hp <= 0; }
    if (hint && last?.done && !last.to && !hint.done) { last.to = clock; }
    if (hint && (!last || last.to)) cards.push({ id: hint.id, from: clock, to: 0, done: hint.done });
    if (hint?.done) cards.at(-1)!.done = true;
    if (talk) {
      const key = `${talk.talk.id}:${talk.at}`;
      if (lines.at(-1) !== key) lines.push(key);
      if (s.hero.inCombat() && !talk.talk.loud) bad.push(`в бою говорит ${key}`);
      if (hint) bad.push(`подсказка поверх реплики: ${hint.id}`);
    }
    if (hint && s.w.run.over) bad.push(`подсказка на итогах: ${hint.id}`);
    const go = events.find((e) => e.type === 'travel');
    if (go?.type === 'travel') enter(createSim(go.spec, leave(s), o));
  }
  const last = cards.at(-1);
  if (last) last.to ||= clock;
  return out;
}
