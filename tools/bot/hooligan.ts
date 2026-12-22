import type { Sim } from '../../src/core/api.ts';
import type { Command } from '../../src/core/commands.ts';
import type { GameEvent } from '../../src/core/events.ts';
import { chance, int, makeRng, next, pick } from '../../src/core/rng.ts';
import { BUTTONS } from '../../src/core/types.ts';
import type { Button } from '../../src/core/types.ts';
import { data } from '../../src/data/index.ts';
import { makeBot } from './bot.ts';
import { DIFFICULTIES, makeInput, STAY } from './words.ts';
import type { Op, Turn } from './words.ts';

/** Раз в сколько шагов в среднем: команда невпопад, выход с возвратом, уход с уровня. */
const CLICK = 45, QUIT = 2400, LEAVE = 25000;
/** В лагере роется в вещах чаще и не уходит столько шагов: там почти все команды. */
const CAMP = { click: 10, stay: 2400 };

/** Хулиган: то играет всерьёз, чтобы уйти подальше, то жмёт всё подряд, упирается в стены, роется в вещах и выходит из игры. */
export function makeHooligan(seed: number, goal: { diff: string; until: number }) {
  const sane = makeBot('medium', seed, goal), rng = makeRng(seed, 'hooligan');
  let mood: 'sane' | 'chaos' | 'wall' = 'sane', left = 0, dir = STAY, held: Button[] = [], aimX = 0, aimZ = 0, camped = 0;
  const DIFF = DIFFICULTIES, bit = (): 0 | 1 => int(rng, 0, 1) as 0 | 1, three = (): 0 | 1 | 2 => int(rng, 0, 2) as 0 | 1 | 2;

  function command(s: Sim): Command {
    const p = s.w.profile, all = [...p.bag, ...p.bag, ...p.chest, ...p.wagon], uid = (): string => (all.length && !chance(rng, 0.05) ? pick(rng, all).uid : 'i0');
    const box = (): 'bag' | 'chest' => pick(rng, ['bag', 'chest'] as const);
    const list: (() => Command)[] = [
      () => ({ type: 'equip', uid: uid() }), () => ({ type: 'equip', uid: uid() }), () => ({ type: 'equip', uid: uid() }),
      () => ({ type: 'take', uid: uid(), from: pick(rng, ['wagon', 'chest', 'bag'] as const), to: box() }),
      () => ({ type: 'scrap', uids: chance(rng, 0.5) ? [uid()] : [uid(), uid()] }), () => ({ type: 'scrapUndo' }), () => ({ type: 'scrapCommit' }),
      () => ({ type: 'upgrade', uid: uid() }), () => ({ type: 'transfer', legend: uid(), from: uid() }),
      () => ({ type: 'buy', index: int(rng, -1, 4) }), () => ({ type: 'refreshShop' }), () => ({ type: 'lock', uid: uid(), on: chance(rng, 0.3) }), () => ({ type: 'seen', uid: uid() }),
      () => ({ type: 'charmPick', uid: uid(), place: int(rng, 0, 3), option: bit() }), () => ({ type: 'charmLevel', uid: uid(), place: int(rng, 0, 3), level: int(rng, 0, 3) as 0 | 1 | 2 | 3 }), () => ({ type: 'charmsReset', uid: uid() }),
      () => ({ type: 'recut', uid: uid(), place: int(rng, 0, 3) }), () => ({ type: 'recutPick', option: three() }),
      () => ({ type: 'potion', id: pick(rng, Object.keys(data.potions)) }), () => ({ type: 'lens', id: pick(rng, Object.keys(data.lenses)) }),
      () => ({ type: 'artifactSlot', slot: three(), id: chance(rng, 0.2) ? '' : pick(rng, p.artifacts.length ? p.artifacts : Object.keys(data.artifacts)) }),
      () => ({ type: 'travel', level: pick(rng, Object.keys(data.levels)), difficulty: pick(rng, DIFF) }),
      () => ({ type: 'abyssStart', floor: int(rng, 0, 9) }), () => ({ type: 'abyssChoice', risk: chance(rng, 0.5) }), () => ({ type: 'trialStart', index: three(), date: '2030-01-01' }), () => ({ type: 'trialPick', index: three() }),
      () => ({ type: 'decor', id: pick(rng, Object.keys(data.decor)) }),
    ];
    return pick(rng, list)();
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
      const early = (o: Op): boolean => !(home && camped < CAMP.stay && o.op === 'command' && o.c.type === 'travel');
      ops.splice(0, ops.length, ...ops.filter(early));
      if (chance(rng, 1 / LEAVE)) ops.push({ op: 'command', c: { type: 'goHome' } });
      // Выход первым: команды потом идут уже в загруженный мир.
      if (chance(rng, 1 / QUIT)) ops.unshift({ op: 'reload' });
      if (mood === 'sane') { const t = sane.turn(s, events); return { ops: [...ops, ...t.ops.filter(early)], input: t.input }; }
      const pressed: Button[] = BUTTONS.filter(() => chance(rng, 0.06));
      if (chance(rng, 0.1)) held = BUTTONS.filter(() => chance(rng, 0.3));
      if (mood === 'chaos' && chance(rng, 0.15)) dir = int(rng, 0, 8);
      if (chance(rng, 0.1)) { aimX = me.x + (next(rng) - 0.5) * 20; aimZ = me.z + (next(rng) - 0.5) * 20; }
      return { ops, input: makeInput(dir, aimX, aimZ, held, pressed) };
    },
  };
}
