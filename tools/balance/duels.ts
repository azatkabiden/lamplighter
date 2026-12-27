import type { GameEvent } from '../../src/core/events.ts';
import type { Sim } from '../../src/core/api.ts';
import { data } from '../../src/data/index.ts';
import { foeHealth } from '../../src/data/formulas.ts';
import { makeBot } from '../bot/bot.ts';
import { nameOf, parse, world } from './build.ts';
import type { WorldOptions } from './build.ts';
import type { Meter } from './meter.ts';
import { KILL } from './norms.ts';
import type { Desk } from './probe.ts';
import type { Out } from './stands.ts';
import { mean, median } from './stats.ts';

/** Bot one on one with an elite. */

/** Ordinary player build on Darkness: no legendaries, no picking. */
export const TYPICAL = 'sword+sharp3+tempo3+precise3 bow+aim3+fuel3 cloak+tough3+temper3 thunder-jar bell';
const LIMIT = 300;
/**
 * Bot vs one elite. text: 'mannequin:light-shield,fast medium'. A foe without behavior stands, still useful to know how long it takes to fall.
 * The hero doesn't die: only time is measured.
 */
export function champ(text: string, o: WorldOptions): Out {
  const [who, kind = 'medium', ...rest] = text.split(' '), [foe, props = ''] = who.split(':'), s: Sim = world(parse(rest.join(' ') || TYPICAL), { ...o, walls: true });
  const me = s.hero.actor(), at = s.nav.nearest(9, 0, 1), a = s.ai.spawn(foe, at.x, at.z), bot = makeBot(kind, o.seed, { diff: o.diff, until: 15 });
  s.elite.make(a, props.split(',').filter(Boolean).map((id) => `elite.${id}`));
  a.ai.state = 'chase';
  let events: GameEvent[] = [], n = 0, shield = 0, last = 0;
  const hp = data.foes[foe] && a.maxHp / foeHealth(o.power);
  for (; n < LIMIT * 60 && s.w.actors.some((x) => x.team === 'foe' && !x.dead); n++) {
    if (me.hp < me.maxHp * 0.6) me.hp = me.maxHp;
    s.step(bot.turn(s, events).input);
    events = [...s.events];
    if (a.shield > last) shield += a.shield - last;
    last = a.shield;
  }
  return { time: n / 60, hp, shield: shield / a.maxHp };
}

/** Elites the bot takes too long on. Ordinary traits singly and pairs with shield: it alone returns health to all. */
export async function champs(m: Meter, d: Desk, deep: boolean): Promise<void> {
  const foes = Object.keys(data.foes), traits = Object.values(data.elites), n = 3;
  const list = foes.flatMap((f) => ['', ...(deep ? traits.map((t) => t.id) : ['light-shield', 'vampire']), ...traits.filter((t) => t.id !== 'light-shield' && !t.forbids.includes('light-shield') && (deep || t.id === 'fast')).map((t) => `light-shield,${t.id}`)].map((p) => `${f}:${p}`));
  const got = await Promise.all(list.map(async (text) => ({ text, runs: (await m.runs('champ', text, n, 'high')).map((o) => o.time) })));
  const slow = got.filter((g) => median(g.runs) > KILL.elite[1] * 2).sort((a, b) => median(b.runs) - median(a.runs)).slice(0, deep ? 12 : 5);
  got.forEach(({ text, runs }) => d.log({ id: text, what: 'bot against a single elite on Darkness, s', lo: KILL.elite[0], hi: KILL.elite[1] }, { v: mean(runs), err: (Math.max(...runs) - Math.min(...runs)) / 2, n, cv: 0 }));
  await Promise.all(slow.map(({ text }) => { const [f, p] = text.split(':'); return d.judge({ id: `${f}:${p}`, what: `elite ${nameFoe(f)}${p ? ` (${p.split(',').map((x) => data.elites[x].name).join(', ')})` : ''}, average bot on Darkness, s`, law: false, hi: KILL.elite[1] * 2, place: 'high', a: { stand: 'champ', build: text, field: 'time' }, n: 6, max: 12, repeat: `champ ${text}` }); }));
}
export const nameFoe = (id: string): string => data.foes[id]?.name ?? nameOf(id);
