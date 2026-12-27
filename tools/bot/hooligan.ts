import type { Sim } from '../../src/core/api.ts';
import type { Command, Input } from '../../src/core/commands.ts';
import type { GameEvent } from '../../src/core/events.ts';
import { chance, int, makeRng, next, pick } from '../../src/core/rng.ts';
import { BUTTONS } from '../../src/core/types.ts';
import type { Button } from '../../src/core/types.ts';
import { data } from '../../src/data/index.ts';
import { makeBot } from './bot.ts';
import { DIFFICULTIES, makeInput, STAY } from './words.ts';
import type { Op, Turn } from './words.ts';

/** On average every this many ticks: a mistimed command, exit with return, leaving the level. */
const CLICK = 45, QUIT = 2400, LEAVE = 25000;
/** Pause, minimized window, sent clock, aim assist toggle. */
const PAUSE = 1500, HIDE = 1800, CLOCK = 900, ASSIST = 1200;
/** Clock around this moment: a day back and forth, as if reset, flew across zones or not played for long. */
const DAY = 86400000, TODAY = 1893456000000;
/** In camp it digs in items more and doesn't leave for this many ticks: almost all commands are there. */
const CAMP = { click: 10, stay: 2400 };

/** Hooligan: now plays seriously to get farther, now mashes everything, runs into walls, digs in items and quits the game. */
export function makeHooligan(seed: number, goal: { diff: string; until: number }) {
  const sane = makeBot('medium', seed, goal), rng = makeRng(seed, 'hooligan');
  let mood: 'sane' | 'chaos' | 'wall' = 'sane', left = 0, dir = STAY, held: Button[] = [], aimX = 0, aimZ = 0, camped = 0, assist = true;
  const DIFF = DIFFICULTIES, bit = (): 0 | 1 => int(rng, 0, 1) as 0 | 1, three = (): 0 | 1 | 2 => int(rng, 0, 2) as 0 | 1 | 2;

  function command(s: Sim): Command {
    const p = s.w.profile, all = [...p.bag, ...p.bag, ...p.chest, ...p.wagon], uid = (): string => (all.length && !chance(rng, 0.05) ? pick(rng, all).uid : 'i0');
    const box = (): 'bag' | 'chest' => pick(rng, ['bag', 'chest'] as const);
    const list: (() => Command)[] = [
      () => ({ type: 'equip', uid: uid() }), () => ({ type: 'equip', uid: uid() }), () => ({ type: 'equip', uid: uid() }),
      () => { const id = uid(), from = p.wagon.some((it) => it.uid === id) ? 'wagon' : p.chest.some((it) => it.uid === id) ? 'chest' : 'bag'; return { type: 'take', uid: id, from, to: chance(rng, 0.2) ? box() : from === 'bag' ? 'chest' : 'bag' }; },
      () => ({ type: 'scrap', uids: chance(rng, 0.5) ? [uid()] : [uid(), uid()] }), () => ({ type: 'scrapUndo' }), () => ({ type: 'scrapCommit' }),
      () => ({ type: 'upgrade', uid: uid() }), () => ({ type: 'transfer', legend: uid(), from: uid() }),
      () => ({ type: 'buy', index: int(rng, -1, 4) }), () => ({ type: 'refreshShop' }), () => ({ type: 'lock', uid: uid(), on: chance(rng, 0.3) }), () => ({ type: 'seen', uid: uid() }),
      () => ({ type: 'charmPick', uid: uid(), place: int(rng, 0, 3), option: bit() }), () => ({ type: 'charmLevel', uid: uid(), place: int(rng, 0, 3), level: int(rng, 0, 3) as 0 | 1 | 2 | 3 }), () => ({ type: 'charmsReset', uid: uid() }),
      () => ({ type: 'recut', uid: uid(), place: int(rng, 0, 3) }), () => ({ type: 'recutPick', option: three() }),
      () => ({ type: 'potion', id: pick(rng, Object.keys(data.potions)) }), () => ({ type: 'lens', id: pick(rng, Object.keys(data.lenses)) }),
      () => ({ type: 'artifactSlot', slot: three(), id: chance(rng, 0.2) ? '' : pick(rng, p.artifacts.length ? p.artifacts : Object.keys(data.artifacts)) }),
      () => ({ type: 'travel', level: chance(rng, 0.3) ? '1-1' : pick(rng, Object.keys(data.levels)), difficulty: pick(rng, DIFF) }),
      () => ({ type: 'abyssStart', floor: int(rng, 0, 9) }), () => ({ type: 'abyssChoice', risk: chance(rng, 0.5) }), () => ({ type: 'trialStart', index: three(), date: '2030-01-01' }), () => ({ type: 'trialPick', index: three() }),
      () => ({ type: 'decor', id: pick(rng, Object.keys(data.decor)) }),
    ];
    return pick(rng, list)();
  }

  function clock(): Command {
    const now = TODAY + int(rng, -40, 40) * DAY + int(rng, 0, DAY - 1);
    return { type: 'clock', date: new Date(now).toISOString().slice(0, 10), now };
  }

  return {
    get goal(): string { return mood === 'sane' ? sane.goal : mood; },
    turn(s: Sim, events: readonly GameEvent[]): Turn {
      const me = s.hero.actor(), ops: Op[] = [];
      if (--left <= 0) {
        mood = pick(rng, ['sane', 'sane', 'sane', 'chaos', 'wall'] as const);
        left = mood === 'sane' ? int(rng, 300, 1200) : int(rng, 60, 360);
        dir = int(rng, 0, 8);
      }
      const home = s.w.run.kind === 'camp';
      camped = home ? camped + 1 : 0;
      if (chance(rng, 1 / (home ? CAMP.click : CLICK))) for (let n = int(rng, 1, 3); n > 0; n--) ops.push({ op: 'command', c: command(s) });
      // Until it has sat enough, it doesn't ask for open levels, Abyss and trials, but always barges into closed levels.
      const open = (c: Command): boolean => c.type === 'abyssStart' || c.type === 'trialStart' || (c.type === 'travel' && data.levels[c.level].number <= s.w.profile.beacons[c.difficulty] && (c.difficulty === 'dusk' || s.w.profile.unlocked.includes(`difficulty:${c.difficulty}`)));
      const early = (o: Op): boolean => !(home && camped < CAMP.stay && o.op === 'command' && open(o.c));
      ops.splice(0, ops.length, ...ops.filter(early));
      if (chance(rng, 1 / LEAVE)) ops.push({ op: 'command', c: { type: 'goHome' } });
      if (chance(rng, 1 / CLOCK)) ops.push({ op: 'command', c: clock() });
      if (chance(rng, 1 / ASSIST)) assist = !assist;
      // On pause digs in items, ticks stand. Minimized or paused: all buttons released.
      const away = chance(rng, 1 / PAUSE) ? 'pause' : chance(rng, 1 / HIDE) ? 'hide' : null;
      if (away) { ops.unshift({ op: away }); if (away === 'pause') for (let n = int(rng, 0, 4); n > 0; n--) ops.push({ op: 'command', c: command(s) }); }
      // Exit first: commands then go into the loaded world.
      if (chance(rng, 1 / QUIT)) ops.unshift({ op: 'reload' });
      const input = (i: Input): Input => ({ ...i, assist });
      if (away) { held = []; return { ops: ops.filter(early), input: input(makeInput(STAY, me.x, me.z)) }; }
      if (mood === 'sane') { const t = sane.turn(s, events); return { ops: [...ops, ...t.ops.filter(early)], input: input(t.input) }; }
      const pressed: Button[] = BUTTONS.filter(() => chance(rng, 0.06));
      if (chance(rng, 0.1)) held = BUTTONS.filter(() => chance(rng, 0.3));
      if (mood === 'chaos' && chance(rng, 0.15)) dir = int(rng, 0, 8);
      if (chance(rng, 0.1)) { aimX = me.x + (next(rng) - 0.5) * 20; aimZ = me.z + (next(rng) - 0.5) * 20; }
      return { ops, input: input(makeInput(dir, aimX, aimZ, held, pressed)) };
    },
  };
}
