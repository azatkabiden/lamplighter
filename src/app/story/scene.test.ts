// World, story and a quiet screen in one line. Checks nothing itself.
import type { Sim } from '../../core/api.ts';
import type { GameEvent } from '../../core/events.ts';
import type { Profile } from '../../core/types.ts';
import type { Key } from '../../ui/talk/index.ts';
import { emptyInput } from '../../sim/examples/fight.ts';
import { homeRun } from '../../sim/campaign/index.ts';
import { starter } from '../../sim/loot/index.ts';
import { createSim, newProfile } from '../../sim/sim.ts';
import { makeStory } from './index.ts';
import type { StoryOptions } from './index.ts';
import { quietView } from './view.ts';

export const DT = 1 / 60;
export const profile = (dusk = 0): Profile => { const p = starter(newProfile()); p.beacons.dusk = dusk; return p; };
export const camp = (p: Profile, o = {}): Sim => createSim(homeRun(p, { difficulty: 'dusk', power: 1 }, 1), p, o);
export function stage(p: Profile, make: (o: object) => Sim, label: (k: Key) => string = (k) => k, more: Partial<StoryOptions> = {}) {
  const view = quietView(), story = makeStory(view, { label, random: () => 0, ...more }), o = { listeners: [(e: GameEvent) => story.event(e)] }, s = make(o);
  story.world(s);
  const wait = (seconds: number, top = ''): string[] => { const out: string[] = []; for (let t = 0; t < seconds; t += DT) { s.step(emptyInput()); story.update(DT, top); const l = view.seen.line?.text; if (l && l !== out.at(-1)) out.push(l); } return out; };
  return { view, story, s, o, wait };
}
export const lineOf = (v: ReturnType<typeof quietView>): string => v.seen.line?.text ?? '';
export const field = (p: Profile) => (o: object): Sim => createSim({ kind: 'trial', level: 'test', difficulty: 'dusk', power: 1, seed: 1, conditions: [] }, p, o);
