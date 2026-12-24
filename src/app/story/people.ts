import type { Profile } from '../../core/types.ts';
import { add } from './part.ts';
import type { StoryPart } from './part.ts';
import { isWho, keysOf, PEOPLE, textOf, WHEN } from './texts.ts';
import type { Who } from './texts.ts';

/** Раньше чем через столько разговоров реплика не повторяется. */
export const AGAIN = 6;
/** Секрет доверяют не сразу. */
const TRUST = 5;

/** Игнат садится к костру в титрах: до них его слов нет и на загрузке. */
export const known = (p: Profile): Who[] => (Object.keys(PEOPLE) as Who[]).filter((w) => p.unlocked.includes(`person:${w}`) && !(w === 'ignat' && p.parts.credits === 'due'));

/** Что житель может сказать сейчас: дело, случай, сюжет до пройденного маяка, секрет близкому, и только о том, что уже стоит. fail: только слова о неудаче. */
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
/** Реплика, которой давно не было. Все были недавно: самая давняя. */
export function pick(p: Profile, part: StoryPart, who: Who, rnd: () => number, fail = false): string {
  const last = part.last[who] ?? [], all = pool(p, part, who, fail), fresh = all.filter((k) => !last.includes(k));
  return fresh.length ? fresh[Math.floor(rnd() * fresh.length)] : last.find((k) => all.includes(k)) ?? '';
}
export function remember(part: StoryPart, who: Who, key: string): void {
  part.last[who] = [...(part.last[who] ?? []).filter((k) => k !== key), key].slice(-AGAIN);
}

export interface News { id: string; who: Who; text: string }
/** Что жители ещё не рассказали: ключ 'open.<открытие>.<кто>', плюс слово Игната о повторе Гасильщика. */
export function news(p: Profile, part: StoryPart): News[] {
  // сперва житель здоровается, потом говорит о делах
  const hello = (id: string): number => (id.startsWith('person:') ? 0 : 1), ids = [...p.unlocked].sort((a, b) => hello(a) - hello(b)).map((id) => `open.${id}`);
  if (p.beacons.night === 14) ids.push('dream.night');
  if (p.beacons.dark === 14) ids.push('dream.dark');
  if ((p.counters['abyss.best'] ?? 0) >= 40) ids.push('dream.abyss');
  return ids.filter((id) => !part.said.includes(id)).flatMap((id) => keysOf(`${id}.`).slice(0, 1).flatMap((k) => {
    const who = k.slice(id.length + 1);
    return isWho(who) && p.unlocked.includes(`person:${who}`) ? [{ id, who, text: textOf(k) }] : [];
  }));
}
/** Разговор у жителя: до двух новостей и одна реплика. */
export function chat(p: Profile, part: StoryPart, who: Who, rnd: () => number): { lines: string[]; /** Помнит только то, что увидели: закрыл раньше, скажут в другой раз. */ seen(line: number): void } {
  const fresh = news(p, part).filter((n) => n.who === who).slice(0, 2), key = pick(p, part, who, rnd);
  return {
    lines: [...fresh.map((n) => n.text), ...(key ? [textOf(key)] : [])],
    seen(i) { if (fresh[i]) add(part.said, fresh[i].id); else if (key) remember(part, who, key); },
  };
}
