import { t } from '../../core/text.ts';
import type { Sim } from '../../core/api.ts';
import type { GameEvent } from '../../core/events.ts';
import { HERO, LEVEL } from '../../data/rules.ts';
import { classCell, el, LOOK, num, relabel } from '../kit/index.ts';
import { makeBar } from './bar.ts';
import { makeBoss } from './boss.ts';
import { makeDown } from './down.ts';
import type { Kit } from './host.ts';
import { makeMap } from './map.ts';
import { makeMarks } from './marks.ts';
import { makeNews } from './news.ts';
import { makeOrder } from './order.ts';
import { openPause } from './pause.ts';
import { openResults } from './results.ts';
import { taskOf } from './task.ts';
import type { Task } from './task.ts';
import { makeZones } from './zones.ts';

export type { HudHost, Kit, Point } from './host.ts';
export { drawRooms } from './chart.ts';
export { hudCss } from './style.ts';
export { taskOf, wordsOf } from './task.ts';
export { LATE } from './words.ts';

/** World stands longer: pause, bar pulsing stops too. */
const STILL = 0.12;
/** Reread the level task once every this many world ticks. */
const TASK_EVERY = 6;

/**
 * Combat screen. Frame order: camera → hud.update(dt) → drawing.
 *   listeners: [(e) => hud.event(e)] when creating the world, hud.world(s) after it and at each new place.
 * At rest parts are translucent (Look.panels), only its own wakes each: wake.ts.
 * Measures sizes itself when ui.look() or the window changed them. Layout or bindings changed: relabel(), it updates open screens too.
 */
export function makeHud(root: HTMLElement, kit: Kit) {
  const { host } = kit, bar = makeBar(host), boss = makeBoss(), map = makeMap(), marks = makeMarks(host), down = makeDown(), news = makeNews((n) => host.sound?.(n)), order = makeOrder();
  const pulse = el('i', 'pulse'), top = el('div', 'top', boss.root, order.root, news.herald), hud = el('div', 'hud', marks.root, pulse, news.loot, top, map.root, bar.root, down.root);
  root.prepend(hud);
  const zones = makeZones(root, hud, { top, dock: bar.root, loot: news.loot, notices: kit.notices.root, onTight: news.tight });
  let s: Sim | null = null, tick = -1, still = 0, shown: unknown = null, walk = -1, walkText = '', task: Task | null = null, read = -TASK_EVERY;
  const frozen = classCell(hud, 'still'), low = classCell(pulse, 'on'), camp = classCell(hud, 'camp'), closed = classCell(hud, 'closed');
  const resize = (): void => { bar.resize(); map.resize(); zones.resize(); marks.resize(innerWidth, innerHeight, zones.rem, zones.at); };
  root.addEventListener(LOOK, resize);

  /** Stroll after beacon: how long until results. */
  function note(w: Sim['w']): string {
    if (!w.run.done || w.run.over || w.run.kind !== 'campaign' || w.mod.campaign.lightAt) return '';
    const left = Math.min(LEVEL.beaconWalk, Math.ceil((w.mod.campaign?.walkUntil ?? 0) - w.time));
    if (left !== walk) { walk = left; walkText = left > 0 ? t`Beacon lit. Home in ${num(left)}\u00a0s` : ''; }
    return walkText;
  }

  return {
    root: hud,
    /** New world: nothing of its own remains from the old, no numbers, screens or messages. */
    world(next: Sim): void {
      s = next; tick = walk = -1; still = 0; shown = null; walkText = ''; task = null; read = -TASK_EVERY;
      news.clear(); marks.reset(); boss.reset(); order.world(); bar.wake(); map.wake();
      for (const id of ['leave', 'pause', 'results']) kit.screens.close(id);
      for (const id of ['quit', 'home', 'refused', 'scrap']) kit.notices.drop(id);
      resize(); map.world(next);
    },
    event(e: GameEvent): void {
      if (!s) return;
      if (e.type === 'windup') marks.windup(s, e);
      else if (e.type === 'denied') { if (e.what !== 'artifact') bar.deny(e.what); else s.w.profile.artifactSlots.forEach((_, i) => { if (s!.w.hero.buffered[(['art1', 'art2', 'art3'] as const)[i]] === s!.w.time || s!.w.hero.held[(['art1', 'art2', 'art3'] as const)[i]]) bar.denySlot(i); }); }
      news.event(s, e);
    },
    /** Every frame, dt real, s. */
    update(dt: number): void {
      if (!s) return;
      const { w } = s, me = s.actor(w.hero.id);
      if (w.tick === tick) still += dt; else { still = 0; tick = w.tick; }
      frozen(still > STILL);
      camp(w.run.kind === 'camp');
      closed(w.run.over !== '');
      const real = still > STILL ? 0 : dt;
      bar.update(s, real);
      boss.update(s, real);
      if (w.tick - read >= TASK_EVERY || w.tick < read) { read = w.tick; task = w.run.done ? null : taskOf(s); }
      order.update(s, task, real);
      marks.update(s, task);
      map.update(s, note(w), real, marks.goal);
      down.update(s);
      const hp = me?.hp ?? 0;
      low(!!me && hp > 0 && hp / me.maxHp < HERO.lowHealth);
      if (real) news.update(real);
      const sum = w.mod.campaign?.summary;
      if (shown === null && (sum || w.run.over)) { shown = sum ?? w.run.over; openResults(s, kit); }
    },
    relabel(): void { relabel(root); },
    /** Called itself from ui.look() and the window. */
    resize,
    pause(): void { if (s && !kit.screens.open) openPause(s, kit); },
    dispose(): void { root.removeEventListener(LOOK, resize); zones.dispose(); hud.remove(); },
  };
}
export type Hud = ReturnType<typeof makeHud>;
