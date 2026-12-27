import type { Profile } from '../../core/types.ts';
import { add } from './part.ts';
import type { StoryPart } from './part.ts';
import { isWho, keysOf, PEOPLE, textOf, WHEN } from './texts.ts';
import type { Who } from './texts.ts';

/** A line does not repeat sooner than this many talks. */
export const AGAIN = 6;
/** A secret is not trusted at once. */
const TRUST = 5;

/** Ignat sits down by the fire in the credits: before them their words are absent from loading too. */
export const known = (p: Profile): Who[] => (Object.keys(PEOPLE) as Who[]).filter((w) => p.unlocked.includes(`person:${w}`) && !(w === 'ignat' && p.parts.credits === 'due'));

/** What a villager can say now: business, occasion, plot up to the passed beacon, a secret to a close one, and only about what already stands. fail: only words about failure. */
export function pool(p: Profile, part: StoryPart, who: Who, fail = false): string[] {
  const start = `talk.${who}.`, said = part.last[who]?.length ?? 0;
  return keysOf(start).filter((k) => {
    const [topic, n] = k.slice(start.length).split('.');
    if (topic === 'fail' || fail) return topic === 'fail' && fail;
    const [from, to] = WHEN[k] ?? [0, 15];
    if (p.beacons.dusk < from || p.beacons.dusk > to) return false;
    return topic === 'plot' ? Number(n) <= p.beacons.dusk + p.beacons.night : topic !== 'secret' || said >= TRUST;
  });
}
/** A line unheard for long. All were recent: the oldest. */
export function pick(p: Profile, part: StoryPart, who: Who, rnd: () => number, fail = false): string {
  const last = part.last[who] ?? [], all = pool(p, part, who, fail), fresh = all.filter((k) => !last.includes(k));
  return fresh.length ? fresh[Math.floor(rnd() * fresh.length)] : last.find((k) => all.includes(k)) ?? '';
}
export function remember(part: StoryPart, who: Who, key: string): void {
  part.last[who] = [...(part.last[who] ?? []).filter((k) => k !== key), key].slice(-AGAIN);
}

export interface News { id: string; who: Who; text: string }
/** What villagers have not told yet: key 'open.<unlock>.<who>', plus Ignat's word on the Snuffer rematch. */
export function news(p: Profile, part: StoryPart): News[] {
  // the villager greets first, then talks business
  const hello = (id: string): number => (id.startsWith('person:') ? 0 : 1), ids = [...p.unlocked].sort((a, b) => hello(a) - hello(b)).map((id) => `open.${id}`);
  if (p.beacons.night === 14) ids.push('dream.night');
  if (p.beacons.dark === 14) ids.push('dream.dark');
  if ((p.counters['abyss.best'] ?? 0) >= 40) ids.push('dream.abyss');
  return ids.filter((id) => !part.said.includes(id)).flatMap((id) => keysOf(`${id}.`).slice(0, 1).flatMap((k) => {
    const who = k.slice(id.length + 1);
    return isWho(who) && p.unlocked.includes(`person:${who}`) ? [{ id, who, text: textOf(k) }] : [];
  }));
}
/** Talk with a villager: up to two pieces of news and one line. */
export function chat(p: Profile, part: StoryPart, who: Who, rnd: () => number): { lines: string[]; /** Remembers only what was seen: closed early, told another time. */ seen(line: number): void } {
  const fresh = news(p, part).filter((n) => n.who === who).slice(0, 2), key = pick(p, part, who, rnd);
  return {
    lines: [...fresh.map((n) => n.text), ...(key ? [textOf(key)] : [])],
    seen(i) { if (fresh[i]) add(part.said, fresh[i].id); else if (key) remember(part, who, key); },
  };
}
