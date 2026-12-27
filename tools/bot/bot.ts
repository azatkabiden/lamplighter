import type { Sim } from '../../src/core/api.ts';
import type { GameEvent } from '../../src/core/events.ts';
import { hypot } from '../../src/core/math.ts';
import { int, makeRng } from '../../src/core/rng.ts';
import type { Command, Input } from '../../src/core/commands.ts';
import type { Button, Vec } from '../../src/core/types.ts';
import { makeEyes } from './eyes.ts';
import type { Eyes } from './eyes.ts';
import { makeFight } from './fight.ts';
import type { Act, Fight } from './fight.ts';
import { errand, outfit, route, trials } from './menu.ts';
import { skills } from './skill.ts';
import { makeWalk } from './walk.ts';
import type { Walk } from './walk.ts';
import { DIFFICULTIES, makeInput, STAY } from './words.ts';
import type { Op, Turn } from './words.ts';

/** How long to gather leftovers after the beacon, s; pause between menu presses, ticks. */
const LOOT = 45, CLICK = 30;
/** Distance to talk to a townsperson, m. */
const TALK = 2.2;
/** Whom in camp to go to with this task. The rest open anywhere. */
const HOST: Partial<Record<Command['type'], string>> = {
  scrap: 'zahar', scrapCommit: 'zahar', upgrade: 'zahar', transfer: 'zahar', buy: 'galka', refreshShop: 'galka', potion: 'mint', recut: 'spark', recutPick: 'spark', travel: 'camp.board', trialStart: 'tikhon', trialPick: 'tikhon', abyssStart: 'ignat',
};
/** What gets presses first if fingers can't keep up. */
const URGENT: readonly Button[] = ['dodge', 'potion', 'flash', 'use', 'melee', 'ranged', 'art1', 'art2', 'art3'];

/** Player: looks at the screen, decides once every few ticks, holds the same between decisions. */
export function makeBot(kind: string, seed: number, goal: { diff: string; until: number; scene?: string }) {
  const skill = skills[kind], rng = makeRng(seed, 'bot'), diff = DIFFICULTIES.findIndex((d) => d === goal.diff);
  if (!skill) throw new Error(`No bot ${kind}, there are: ${Object.keys(skills).join(', ')}, hooligan`);
  let s: Sim | null = null, eyes: Eyes, fight: Fight, walk: Walk, run = '', memory = { skip: new Map<string, number>(), fails: new Map<string, number>(), ask: new Map<string, boolean>() };
  let wait = 0, click = 0, last: Input = makeInput(STAY, 0, 0), done = new Set<string>(), bag = -1, doneAt = 0, idle = 0, losses = 0, counted = false, restUntil = 0, using = 0, useAfter = 0, tried = 0, plan: Command | null = null, count = 0;
  /** When it pressed in the last second, by move. */
  const taps: number[] = [];

  function bind(next: Sim): void {
    const r = next.w.run, id = `${r.level} ${r.difficulty} ${r.seed}`, same = id === run;
    if (!same) { memory = { skip: new Map(), fails: new Map(), ask: new Map() }; done = new Set(); doneAt = 0; counted = false; restUntil = 0; }
    run = id;
    eyes = makeEyes(next, skill, rng, same && s ? eyes : null);
    fight = makeFight(next, eyes, skill, rng);
    walk = makeWalk(next, eyes, skill, rng, memory);
    s = next; bag = -1; wait = 0; idle = 0; using = 0; useAfter = 0; plan = null;
  }
  /** Hands: starting a hold is also a press, and no more than clicks presses per second. */
  function show(a: Act): Input {
    while (taps.length && taps[0] <= count - 60) taps.shift();
    const pressed: Button[] = [];
    for (const b of URGENT) {
      if (!a.pressed.includes(b) && !(a.held.includes(b) && !last.held[b])) continue;
      if (taps.length < skill.clicks) { taps.push(count); pressed.push(b); }
    }
    return (last = makeInput(a.dir, a.aim.x, a.aim.z, a.held.filter((b) => last.held[b] || pressed.includes(b)), pressed));
  }
  const stay = (at: Vec): Act => ({ dir: STAY, aim: { x: at.x, z: at.z }, held: [], pressed: [] });

  /** One menu press at a time. leave — nothing more to do on the level. */
  function menu(s: Sim, leave: boolean): Op[] {
    if (--click > 0) return [];
    click = CLICK;
    const { run: r } = s.w, send = (c: Op & { op: 'command' }): Op[] => [c];
    if (r.over) {
      if (!counted) { counted = true; losses = r.over === 'win' ? 0 : losses + 1; }
      leave = true;
    }
    if (leave) return send({ op: 'command', c: { type: 'goHome' } });
    // Inventory is opened when the bag grew and no foes are visible.
    const p = s.w.profile, n = p.bag.length * 100 + p.level * 10000 + p.artifacts.length;
    if (n === bag || s.hero.inCombat() || eyes.live.length) return [];
    const c = outfit(s, skill, rng);
    if (c) return send({ op: 'command', c });
    bag = n;
    return [];
  }

  /** Where from camp: descent, trial board or next level. */
  function away(s: Sim): Command | null {
    if (goal.scene === 'abyss') return { type: 'abyssStart', floor: 1 };
    if (goal.scene !== 'trial') return route(s, losses, goal.until, diff);
    const c = trials(s, seed, tried);
    if (c?.type === 'trialStart') tried++;
    return c;
  }
  /** Camp: thought of a task, walked to whoever does it, did it. */
  function visit(s: Sim): Turn {
    const me = s.hero.actor();
    if (!plan && --click <= 0) { click = CLICK; plan = errand(s, skill, rng, done) ?? away(s); }
    const host = plan && s.map.spots.find((p) => p.tags.includes(HOST[plan!.type] ?? '-')), far = host ? hypot(host.x - me.x, host.z - me.z) : 0;
    if (plan && far <= TALK) { const c = plan; plan = null; click = CLICK; return { ops: [{ op: 'command', c }], input: show(stay(host ?? me)) }; }
    if (!host) return { ops: [], input: show(stay(me)) };
    if (--wait <= 0) { wait = skill.think; eyes.look(); show({ dir: fight.toward(host.x, host.z), aim: host, held: [], pressed: [] }); }
    return { ops: [], input: { ...last, held: { ...last.held }, pressed: [] } };
  }

  function decide(s: Sim): Act {
    const me = s.hero.actor(), foes = fight.foes();
    if (foes.length) {
      idle = 0;
      // Hitting is useless or the main foe isn't visible: look for what on the arena can be switched on. Small stuff underfoot first, one thing at a time.
      const close = foes.some((a) => a.rank === 'plain' && hypot(a.x - me.x, a.z - me.z) < 4);
      if (!s.w.hero.useProp && using) { using = 0; useAfter = s.w.time + 6; }
      if (!close && s.w.time >= useAfter && (using || fight.stalled() || (s.w.env.dark && !!s.boss.active() && !foes.some((a) => a.rank !== 'plain')))) {
        // A straight line to the window past the arena wall is short, but you can't get there.
        eyes.road.flood(me, 30);
        const p = [...eyes.things.values()].filter((t) => t.kind === 'use' && hypot(t.x - me.x, t.z - me.z) < 14 && eyes.road.length(t.x, t.z, t.r + 1.2) >= 0).sort((a, b) => hypot(a.x - me.x, a.z - me.z) - hypot(b.x - me.x, b.z - me.z))[0];
        if (p) {
          const at = s.w.hero.useProp === p.id;
          if (at) using = p.id;
          const step = fight.dodge(at ? STAY : fight.toward(p.x, p.z));
          return { dir: step.dir, aim: p, held: at ? ['use'] : [], pressed: [...(step.roll ? ['dodge' as const] : []), ...(at && !s.w.hero.held.use ? ['use' as const] : [])] };
        }
      }
      const a = fight.act(foes);
      if (a) return a;
    }
    // Dangerous around even without foes: traps, puddles, projectiles from afar.
    const hp = me.hp / me.maxHp, out = !s.w.run.done && hp < skill.rest && !s.ready('potion') && s.w.time < (restUntil ||= s.w.time + 25) ? stay(me) : (walk.act() ?? stay(me));
    if (hp >= skill.rest) restUntil = 0;
    if (hp < skill.rest && s.ready('potion')) out.pressed.push('potion');
    if (eyes.threatened()) { const step = fight.dodge(out.dir); out.dir = step.dir; if (step.roll) out.pressed.push('dodge'); }
    if (out.dir === STAY && !out.held.length) idle++; else idle = 0;
    // Nowhere to go: walk everything again, maybe something opened.
    if (idle > 40) { idle = 0; memory.skip.clear(); out.dir = int(rng, 0, 8); }
    return out;
  }

  return {
    get goal(): string { return s ? walk.goal() : ''; },
    turn(now: Sim, events: readonly GameEvent[]): Turn {
      if (now !== s) bind(now);
      count++;
      if (now.w.run.kind === 'camp') return visit(now);
      fight.hear(events);
      const me = now.hero.actor(), r = now.w.run;
      // Abyss campfire: on the rest screen risks are taken while alive.
      if (now.w.mod.abyss.rest && !r.over && me.hp > 0) return { ops: --click > 0 ? [] : (click = CLICK, [{ op: 'command', c: { type: 'abyssChoice', risk: true } }]), input: show(stay(me)) };
      if (r.done) doneAt ||= now.w.time;
      const leave = r.done && !r.over && (now.w.time - doneAt > LOOT || (now.w.time - doneAt > 3 && !walk.goal())), ops = menu(now, leave);
      if (leave) return { ops, input: show(stay(me)) };
      if (r.over || me.hp <= 0) return { ops, input: show(stay(me)) };
      if (--wait > 0) return { ops, input: { ...last, held: { ...last.held }, pressed: [] } };
      wait = skill.think;
      eyes.look();
      return { ops, input: show(decide(now)) };
    },
  };
}
export type Bot = ReturnType<typeof makeBot>;
